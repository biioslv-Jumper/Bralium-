// Utilitários compartilhados pelos testes ponta a ponta.
import { chromium } from 'playwright';
import { spawn, spawnSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

export const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const shots = path.join(root, 'tests', 'output');
fs.mkdirSync(shots, { recursive: true });

export function makeHome(prefix) { return fs.mkdtempSync(path.join(os.tmpdir(), prefix)); }

export function checker() {
  let failures = 0;
  const ok = (cond, msg) => { console.log(`${cond ? '  ✔' : '  ✘'} ${msg}`); if (!cond) failures++; };
  return { ok, fail: () => failures++, count: () => failures };
}

export async function startApp(home, port, opts = {}) {
  const server = spawn(process.execPath, [path.join(root, 'web/server.js')], { env: { ...process.env, RAFA_HOME: home, RAFA_PORT: String(port) }, stdio: 'pipe' });
  await new Promise((r) => server.stdout.on('data', (d) => d.toString().includes('http://') && r()));
  const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 960 }, ignoreHTTPSErrors: !!opts.ignoreHTTPSErrors });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.waitForSelector('.loading', { state: 'detached' });
  return { server, browser, page, errors, url: `http://127.0.0.1:${port}`, close: async () => { await browser.close(); server.kill(); } };
}

export function helpers(page) {
  const state = () => page.evaluate(() => window.rafaDebug.getState());
  const canvasHash = () => page.evaluate(() => {
    const c = document.querySelector('[data-testid=preview-canvas]');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let h = 0; for (let i = 0; i < d.length; i += 53) h = (h * 31 + d[i]) >>> 0; return h;
  });
  const setField = async (testId, value) => {
    const el = page.getByTestId(testId).first();
    await el.click(); await el.fill(String(value)); await el.press('Enter');
  };
  const seekTo = async (t) => {
    await page.getByTestId('time-slider').evaluate((el, t) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setter.call(el, String(t)); el.dispatchEvent(new Event('input', { bubbles: true }));
    }, t);
    await page.waitForTimeout(60);
  };
  /** Converte coordenadas do quadro (px do projeto) para coordenadas da tela. */
  const frameToClient = async (x, y) => {
    const { W, H, r } = await page.evaluate(() => {
      const c = document.querySelector('[data-testid=preview-canvas]').getBoundingClientRect();
      const s = window.rafaDebug.getState().project.settings;
      return { W: s.width, H: s.height, r: { left: c.left, top: c.top, width: c.width, height: c.height } };
    });
    return { x: r.left + (x / W) * r.width, y: r.top + (y / H) * r.height };
  };
  const drawn = (id) => page.evaluate((id) => window.rafaDebug.drawn().find((d) => d.clipId === id), id);
  const newProject = async (name, preset) => {
    await page.getByTestId('btn-new').click();
    await page.getByTestId('new-name').fill(name);
    await page.getByTestId('preset-' + preset).click();
    await page.getByTestId('create-project').click();
    await page.waitForFunction((n) => window.rafaDebug.getState().project.name === n, name);
  };
  return { state, canvasHash, setField, seekTo, frameToClient, drawn, newProject };
}

export function ffprobe(file) {
  return JSON.parse(spawnSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file], { encoding: 'utf8' }).stdout);
}

export function frameAt(file, t, out, width = 480) {
  spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(t), '-i', file, '-frames:v', '1', '-vf', `scale=${width}:-1`, out]);
  return out;
}

/** Média de brilho de um PNG (via ffmpeg signalstats) — usada para comparar quadros exportados. */
export function meanLuma(file) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-f', 'lavfi', '-i', `movie=${file},signalstats`, '-show_entries', 'frame_tags=lavfi.signalstats.YAVG', '-of', 'csv=p=0'], { encoding: 'utf8' });
  return Number((r.stdout || '0').trim().split('\n')[0]);
}

export function makeTestImage(dir, name = 'objeto.png', size = '800x600', src = 'testsrc2') {
  const f = path.join(dir, name);
  spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', `${src}=s=${size}`, '-frames:v', '1', f]);
  return f;
}
