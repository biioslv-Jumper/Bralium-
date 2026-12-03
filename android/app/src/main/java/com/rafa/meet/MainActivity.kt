package com.rafa.meet

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.View
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebMessage
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast

/**
 * Rafa Meet para Android: abre a mesma chamada do site dentro do app e acrescenta o que o navegador do
 * celular não tem — compartilhar a tela (MediaProjection do Android). As imagens da tela vão para a página
 * pela ponte "RafaAndroid", e a página as transmite na chamada como se fosse uma tela de computador.
 */
class MainActivity : Activity() {

    private lateinit var web: WebView
    private var pendingWebPermission: PermissionRequest? = null
    private var screenFps = 10
    private var screenMax = 1280

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)

        web = WebView(this)
        web.setBackgroundColor(0xFF0F1218.toInt())
        setContentView(web)

        with(web.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            mediaPlaybackRequiresUserGesture = false
            setSupportMultipleWindows(false)
            userAgentString = "$userAgentString RafaMeetApp/${BuildConfig.VERSION_NAME}"
        }
        web.addJavascriptInterface(Bridge(), "RafaAndroid")

        web.webViewClient = object : WebViewClient() {
            // Só o Rafa fica dentro do app; outros links abrem no navegador.
            override fun shouldOverrideUrlLoading(view: WebView, req: WebResourceRequest): Boolean {
                val u = req.url
                if (u.scheme == "https" && u.host == BuildConfig.HOST) return false
                runCatching { startActivity(Intent(Intent.ACTION_VIEW, u)) }
                return true
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest) {
                runOnUiThread {
                    if (request.origin.host != BuildConfig.HOST) { request.deny(); return@runOnUiThread }
                    val need = mutableListOf<String>()
                    if (request.resources.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE) && !has(Manifest.permission.CAMERA)) need += Manifest.permission.CAMERA
                    if (request.resources.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE) && !has(Manifest.permission.RECORD_AUDIO)) need += Manifest.permission.RECORD_AUDIO
                    if (need.isEmpty()) grantWeb(request)
                    else { pendingWebPermission = request; requestPermissions(need.toTypedArray(), REQ_MEDIA) }
                }
            }
        }

        ScreenCaptureService.sink = { msg -> runOnUiThread { post(msg) } }

        if (Build.VERSION.SDK_INT >= 33 && !has(Manifest.permission.POST_NOTIFICATIONS)) {
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), REQ_NOTIF)
        }
        if (savedInstanceState != null) web.restoreState(savedInstanceState) else web.loadUrl(startUrl(intent))
    }

    private fun startUrl(i: Intent?): String {
        val d = i?.data
        return if (d != null && d.scheme == "https" && d.host == BuildConfig.HOST) d.toString() else BuildConfig.START_URL
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        if (intent.data != null) web.loadUrl(startUrl(intent))
    }

    private fun has(p: String) = checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED

    private fun grantWeb(r: PermissionRequest) {
        val ok = r.resources.filter {
            (it == PermissionRequest.RESOURCE_VIDEO_CAPTURE && has(Manifest.permission.CAMERA)) ||
                (it == PermissionRequest.RESOURCE_AUDIO_CAPTURE && has(Manifest.permission.RECORD_AUDIO))
        }
        if (ok.isEmpty()) r.deny() else r.grant(ok.toTypedArray())
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == REQ_MEDIA) pendingWebPermission?.let { grantWeb(it) }.also { pendingWebPermission = null }
    }

    /** Envia uma mensagem para a página (recebida em window.onmessage). */
    private fun post(msg: String) {
        runCatching { web.postWebMessage(WebMessage(msg), Uri.parse("*")) }
    }

    // ---------- compartilhar a tela ----------
    private fun askScreen() {
        if (ScreenCaptureService.running) { post("RAFA:S:started"); return }
        val mpm = getSystemService(MediaProjectionManager::class.java)
        runCatching { startActivityForResult(mpm.createScreenCaptureIntent(), REQ_SCREEN) }
            .onFailure { post("RAFA:S:denied") }
    }

    @Deprecated("API antiga, suficiente aqui")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != REQ_SCREEN) return
        if (resultCode != RESULT_OK || data == null) { post("RAFA:S:denied"); return }
        val i = Intent(this, ScreenCaptureService::class.java)
            .putExtra(ScreenCaptureService.EXTRA_CODE, resultCode)
            .putExtra(ScreenCaptureService.EXTRA_DATA, data)
            .putExtra(ScreenCaptureService.EXTRA_FPS, screenFps)
            .putExtra(ScreenCaptureService.EXTRA_MAX, screenMax)
        startForegroundService(i)
    }

    inner class Bridge {
        @JavascriptInterface
        fun startScreen(maxSize: Int, fps: Int) {
            screenMax = maxSize.coerceIn(480, 1920)
            screenFps = fps.coerceIn(2, 20)
            runOnUiThread { askScreen() }
        }

        @JavascriptInterface
        fun stopScreen() {
            runOnUiThread { stopService(Intent(this@MainActivity, ScreenCaptureService::class.java)) }
        }

        @JavascriptInterface
        fun isSharing(): Boolean = ScreenCaptureService.running

        @JavascriptInterface
        fun version(): String = BuildConfig.VERSION_NAME

        @JavascriptInterface
        fun toast(text: String) {
            runOnUiThread { Toast.makeText(this@MainActivity, text.take(200), Toast.LENGTH_SHORT).show() }
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (web.canGoBack()) web.goBack() else moveTaskToBack(true) // não derruba a chamada
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }

    override fun onDestroy() {
        ScreenCaptureService.sink = null
        stopService(Intent(this, ScreenCaptureService::class.java))
        web.visibility = View.GONE
        web.destroy()
        super.onDestroy()
    }

    companion object {
        private const val REQ_MEDIA = 1
        private const val REQ_SCREEN = 2
        private const val REQ_NOTIF = 3
    }
}
