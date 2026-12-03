package com.rafa.meet

import android.app.Activity
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.graphics.PixelFormat
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.ImageReader
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import android.os.SystemClock
import android.util.Base64
import java.io.ByteArrayOutputStream
import kotlin.math.max
import kotlin.math.roundToInt

/**
 * Serviço em primeiro plano (exigido pelo Android para gravar a tela). Captura a tela com MediaProjection,
 * reduz para no máximo [EXTRA_MAX] px no lado maior, comprime em JPEG e manda para a página.
 */
class ScreenCaptureService : Service() {

    private var projection: MediaProjection? = null
    private var display: VirtualDisplay? = null
    private var reader: ImageReader? = null
    private var thread: HandlerThread? = null
    private var lastFrame = 0L
    private var intervalMs = 100L

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) { stopSelf(); return START_NOT_STICKY }
        startForegroundNow()
        val code = intent?.getIntExtra(EXTRA_CODE, 0) ?: 0
        @Suppress("DEPRECATION")
        val data: Intent? = if (Build.VERSION.SDK_INT >= 33) intent?.getParcelableExtra(EXTRA_DATA, Intent::class.java) else intent?.getParcelableExtra(EXTRA_DATA)
        if (code != Activity.RESULT_OK || data == null || projection != null) {
            if (projection == null) { sink?.invoke("RAFA:S:denied"); stopSelf() }
            return START_NOT_STICKY
        }
        val fps = (intent?.getIntExtra(EXTRA_FPS, 10) ?: 10).coerceIn(2, 20)
        intervalMs = (1000L / fps)
        val maxSize = intent?.getIntExtra(EXTRA_MAX, 1280) ?: 1280
        try {
            start(code, data, maxSize)
            running = true
            sink?.invoke("RAFA:S:started")
        } catch (e: Exception) {
            sink?.invoke("RAFA:S:error:" + (e.message ?: "erro").take(120))
            stopSelf()
        }
        return START_NOT_STICKY
    }

    private fun startForegroundNow() {
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(CHANNEL, "Compartilhamento de tela", NotificationManager.IMPORTANCE_LOW))
        val stop = PendingIntent.getService(this, 1, Intent(this, ScreenCaptureService::class.java).setAction(ACTION_STOP), PendingIntent.FLAG_IMMUTABLE)
        val open = PendingIntent.getActivity(this, 2, Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE)
        val n = Notification.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat)
            .setContentTitle("Rafa Meet")
            .setContentText("Você está compartilhando a tela")
            .setOngoing(true)
            .setContentIntent(open)
            .addAction(Notification.Action.Builder(null as android.graphics.drawable.Icon?, "Parar", stop).build())
            .build()
        if (Build.VERSION.SDK_INT >= 29) startForeground(NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION)
        else startForeground(NOTIF_ID, n)
    }

    private fun start(code: Int, data: Intent, maxSize: Int) {
        val mpm = getSystemService(MediaProjectionManager::class.java)
        val p = mpm.getMediaProjection(code, data) ?: throw IllegalStateException("sem permissão de tela")
        projection = p
        val t = HandlerThread("rafa-tela").also { it.start() }
        thread = t
        val handler = Handler(t.looper)
        // Android 14+: é obrigatório registrar o callback antes de criar a tela virtual
        p.registerCallback(object : MediaProjection.Callback() {
            override fun onStop() { stopSelf() }
        }, handler)

        val dm = resources.displayMetrics
        val scale = minOf(1f, maxSize.toFloat() / max(dm.widthPixels, dm.heightPixels))
        val w = (dm.widthPixels * scale).roundToInt().coerceAtLeast(2) and 1.inv()
        val h = (dm.heightPixels * scale).roundToInt().coerceAtLeast(2) and 1.inv()
        val r = ImageReader.newInstance(w, h, PixelFormat.RGBA_8888, 2)
        reader = r
        r.setOnImageAvailableListener({ ir -> onImage(ir, w, h) }, handler)
        display = p.createVirtualDisplay("RafaMeetTela", w, h, dm.densityDpi, DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR, r.surface, null, handler)
    }

    private val jpeg = ByteArrayOutputStream(256 * 1024)
    private var bitmap: Bitmap? = null

    private fun onImage(ir: ImageReader, w: Int, h: Int) {
        val image = runCatching { ir.acquireLatestImage() }.getOrNull() ?: return
        try {
            val now = SystemClock.elapsedRealtime()
            if (now - lastFrame < intervalMs) return
            lastFrame = now
            val plane = image.planes[0]
            val rowPx = plane.rowStride / plane.pixelStride
            val bmp = bitmap?.takeIf { it.width == rowPx && it.height == h } ?: Bitmap.createBitmap(rowPx, h, Bitmap.Config.ARGB_8888).also { bitmap = it }
            plane.buffer.rewind()
            bmp.copyPixelsFromBuffer(plane.buffer)
            val frame = if (rowPx == w) bmp else Bitmap.createBitmap(bmp, 0, 0, w, h)
            jpeg.reset()
            frame.compress(Bitmap.CompressFormat.JPEG, 70, jpeg)
            if (frame !== bmp) frame.recycle()
            sink?.invoke("RAFA:F:" + Base64.encodeToString(jpeg.toByteArray(), Base64.NO_WRAP))
        } catch (_: Exception) {
            // quadro perdido: segue no próximo
        } finally {
            image.close()
        }
    }

    override fun onDestroy() {
        running = false
        runCatching { display?.release() }
        runCatching { reader?.close() }
        runCatching { projection?.stop() }
        thread?.quitSafely()
        bitmap?.recycle()
        display = null; reader = null; projection = null; thread = null; bitmap = null
        sink?.invoke("RAFA:S:stopped")
        super.onDestroy()
    }

    companion object {
        const val EXTRA_CODE = "code"
        const val EXTRA_DATA = "data"
        const val EXTRA_FPS = "fps"
        const val EXTRA_MAX = "max"
        private const val ACTION_STOP = "com.rafa.meet.STOP_SCREEN"
        private const val CHANNEL = "tela"
        private const val NOTIF_ID = 7

        @Volatile var running = false
        /** Para onde vão as mensagens (a MainActivity repassa para a página). */
        @Volatile var sink: ((String) -> Unit)? = null
    }
}
