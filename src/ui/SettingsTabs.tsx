// Tela de Configurações — categorias Geral, Projeto, Prévia, Desempenho/GPU, Áudio, Exportação, Atalhos,
// Aparência, Plugins e Diagnóstico (a categoria IA fica em Settings.tsx).
import React, { useEffect, useState } from 'react';
import { host, PluginInfo, SystemInfo } from '../host/host';
import { FORMAT_PRESETS, FPS_OPTIONS } from '../model/defaults';
import { loadPlugins } from '../plugins/registry';
import { saveSettings } from '../store/ai';
import { getState, setState, toast, useStore } from '../store/store';
import { recentLogs } from '../utils/log';
import { PERF_MODES, perfId, recommendMode } from '../utils/perf';
import { comboOf, SHORTCUT_ACTIONS, shortcutFor } from '../utils/shortcuts';
import { ColorField, NumberField, Row, Select } from './controls';
import { activeRules } from '../learning/learning';
import { exportDataset, forgetRule, learning, resetLearning, setLearningEnabled } from '../store/learn';
import { cloud, cloudSettings, DEFAULT_CLOUD, syncNow } from '../store/cloudSync';

export const SETTINGS_TABS: { id: string; label: string }[] = [
  { id: 'general', label: 'Geral' },
  { id: 'project', label: 'Projeto' },
  { id: 'preview', label: 'Prévia' },
  { id: 'performance', label: 'Desempenho e GPU' },
  { id: 'audio', label: 'Áudio' },
  { id: 'export', label: 'Exportação' },
  { id: 'ai', label: 'IA' },
  { id: 'learning', label: 'Aprendizado' },
  { id: 'cloud', label: 'Nuvem e painel' },
  { id: 'shortcuts', label: 'Atalhos' },
  { id: 'appearance', label: 'Aparência' },
  { id: 'plugins', label: 'Plugins' },
  { id: 'diagnostics', label: 'Diagnóstico' },
];

function useSection<T = any>(key: string): [T, (patch: Partial<T>) => void] { // eslint-disable-line @typescript-eslint/no-explicit-any
  const s = useStore((st) => st.settings?.[key]);
  return [s || {}, (patch) => { saveSettings({ [key]: patch }); }];
}

export function GeneralTabs({ tab }: { tab: string }) {
  switch (tab) {
    case 'general': return <General />;
    case 'project': return <ProjectDefaults />;
    case 'preview': return <PreviewTab />;
    case 'performance': return <PerformanceTab />;
    case 'audio': return <AudioTab />;
    case 'export': return <ExportTab />;
    case 'shortcuts': return <ShortcutsTab />;
    case 'appearance': return <AppearanceTab />;
    case 'plugins': return <PluginsTab />;
    case 'diagnostics': return <DiagnosticsTab />;
    case 'learning': return <LearningTab />;
    case 'cloud': return <CloudTab />;
    default: return null;
  }
}

function General() {
  const [g, set] = useSection('general');
  return (
    <>
      <h4>Geral</h4>
      <Row label="Idioma"><Select value={g.language || 'pt-BR'} options={[{ value: 'pt-BR', label: 'Português (Brasil)' }]} onChange={() => {}} /></Row>
      <Row label="Salvamento automático"><NumberField value={g.autosaveSeconds ?? 2} min={1} max={120} unit="s" onChange={(v) => set({ autosaveSeconds: v })} testId="set-autosave" /></Row>
      <Row label="Confirmações"><label className="check"><input type="checkbox" checked={g.confirmExternal !== false} onChange={(e) => set({ confirmExternal: e.target.checked })} data-testid="set-confirm" /> pedir confirmação quando a IA fizer operações fora do projeto (ex.: exportar arquivos)</label></Row>
      <p className="hint">Alterações dentro do projeto (feitas por você ou pela IA) sempre podem ser desfeitas com Ctrl+Z. A recuperação automática guarda o projeto se o programa fechar inesperadamente.</p>
    </>
  );
}

function ProjectDefaults() {
  const [p, set] = useSection('project');
  return (
    <>
      <h4>Novos projetos</h4>
      <Row label="Formato padrão"><Select value={p.defaultPreset || 'tiktok'} options={FORMAT_PRESETS.map((f) => ({ value: f.id, label: `${f.label} · ${f.width}×${f.height}` }))} onChange={(v) => set({ defaultPreset: v })} testId="set-default-preset" /></Row>
      <Row label="FPS padrão"><Select value={p.defaultFps || 30} options={FPS_OPTIONS.map((f) => ({ value: f, label: `${f} fps` }))} onChange={(v) => set({ defaultFps: v })} /></Row>
      <Row label="Duração da cena"><NumberField value={p.defaultSceneDuration ?? 4} min={0.5} max={60} step={0.5} precision={1} unit="s" onChange={(v) => set({ defaultSceneDuration: v })} testId="set-scene-duration" /></Row>
      <h4>Formato do arquivo</h4>
      <p className="muted small">Projetos são salvos como .rafa (formato v3, JSON legível) com a pasta _assets ao lado. Ao salvar por cima, a versão anterior fica em .rafa.bak. Arquivos de versões antigas são convertidos ao abrir.</p>
    </>
  );
}

function PreviewTab() {
  const [p, set] = useSection('preview');
  return (
    <>
      <h4>Prévia</h4>
      <Row label="Qualidade inicial"><Select value={p.quality || 'auto'} options={[{ value: 'auto', label: 'Automática' }, { value: 'high', label: 'Alta' }, { value: 'medium', label: 'Média' }, { value: 'low', label: 'Baixa (sem efeitos pesados)' }]} onChange={(v) => { set({ quality: v }); setState({ previewQuality: v }); }} /></Row>
      <p className="hint">A prévia sempre renderiza na resolução da tela (nunca em 1080p/4K inteiros), o que mantém a edição fluida. A exportação usa a resolução completa.</p>
    </>
  );
}

function PerformanceTab() {
  const [p, set] = useSection('performance');
  const [info, setInfo] = useState<SystemInfo | null>(null);
  useEffect(() => { host.systemInfo().then(setInfo).catch(() => {}); }, []);
  const rec = recommendMode(info);
  const gl = (() => { try { const c = document.createElement('canvas').getContext('webgl'); const e = c?.getExtension('WEBGL_debug_renderer_info'); return c ? String(c.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : c.RENDERER)) : null; } catch { return null; } })();
  return (
    <>
      <h4>Modo de desempenho</h4>
      <div className="perfgrid">
        <button className={`perfcard ${(p.mode || 'auto') === 'auto' ? 'on' : ''}`} onClick={() => set({ mode: 'auto' })} data-testid="perf-auto"><b>Automático</b><span>Usa o recomendado para este computador: <b>{PERF_MODES.find((m) => m.id === rec)?.label}</b></span></button>
        {PERF_MODES.map((m) => <button key={m.id} className={`perfcard ${p.mode === m.id ? 'on' : ''}`} onClick={() => set({ mode: m.id })} data-testid={'perf-' + m.id}><b>{m.label}</b><span>{m.desc}</span></button>)}
      </div>
      <p className="muted small">Ativo agora: <b data-testid="perf-active">{PERF_MODES.find((m) => m.id === perfId())?.label}</b></p>
      <h4>Hardware detectado</h4>
      {info ? (
        <div className="sysgrid">
          <div className="sysrow"><span className="dot ok" /><b>CPU</b><span>{info.cpu} · {info.cores} núcleos</span></div>
          <div className="sysrow"><span className="dot ok" /><b>RAM</b><span>{(info.ramTotalMB / 1024).toFixed(1)} GB</span></div>
          <div className="sysrow"><span className={`dot ${info.gpu || info.electronGpu || gl ? 'ok' : 'no'}`} /><b>GPU</b><span>{info.gpu || info.electronGpu || gl || 'não detectada'}</span></div>
          <div className="sysrow"><span className={`dot ${info.vramMB ? 'ok' : 'no'}`} /><b>VRAM</b><span>{info.vramMB ? (info.vramMB / 1024).toFixed(1) + ' GB' : 'não detectada'}</span></div>
          <div className="sysrow"><span className={`dot ${info.disk ? 'ok' : 'no'}`} /><b>Disco</b><span>{info.disk ? `${(info.disk.freeMB / 1024).toFixed(1)} GB livres de ${(info.disk.totalMB / 1024).toFixed(0)} GB` : 'não detectado'}</span></div>
          <div className="sysrow"><span className="dot ok" /><b>Sistema</b><span>{info.platform}</span></div>
        </div>
      ) : <p className="muted">Detectando…</p>}
      <p className="hint">A prévia usa o Canvas 2D do Chromium, que é acelerado pela GPU quando disponível (aceleração por hardware). Os modos ajustam a resolução da prévia, a densidade de pixels, os efeitos durante a reprodução, o cache de imagens e quantos quadros são processados em paralelo na exportação.</p>
    </>
  );
}

function AudioTab() {
  const [a, set] = useSection('audio');
  return (
    <>
      <h4>Áudio</h4>
      <Row label="Volume da prévia"><NumberField value={a.masterVolume ?? 100} min={0} max={200} unit="%" onChange={(v) => set({ masterVolume: v })} testId="set-master-volume" /></Row>
      <p className="hint">Afeta só o que você ouve durante a edição. A exportação usa a mixagem do projeto (volumes, fades e keyframes de cada clipe). Saída final: AAC 48 kHz estéreo.</p>
    </>
  );
}

function ExportTab() {
  const [x, set] = useSection('export');
  return (
    <>
      <h4>Exportação</h4>
      <Row label="Qualidade padrão"><Select value={x.quality || 'alta'} options={[{ value: 'alta', label: 'Alta (CRF 18)' }, { value: 'media', label: 'Média (CRF 21)' }, { value: 'rapida', label: 'Rápida (CRF 24)' }]} onChange={(v) => set({ quality: v })} testId="set-export-quality" /></Row>
      <Row label="Ao terminar"><label className="check"><input type="checkbox" checked={!!x.openFolderWhenDone} onChange={(e) => set({ openFolderWhenDone: e.target.checked })} /> abrir a pasta do arquivo</label></Row>
      <p className="hint">Outros formatos (WebM, GIF…) vêm de plugins de exportação. O FFmpeg é localizado automaticamente (pacote ffmpeg-static, PATH do sistema ou a variável RAFA_FFMPEG).</p>
    </>
  );
}

function ShortcutsTab() {
  const overrides = useStore((s) => s.settings?.shortcuts) || {};
  const [capturing, setCapturing] = useState<string | null>(null);
  useEffect(() => {
    if (!capturing) return;
    const on = (e: KeyboardEvent) => {
      e.preventDefault(); e.stopPropagation();
      if (e.key === 'Escape') { setCapturing(null); return; }
      const c = comboOf(e);
      if (!c) return;
      const clash = SHORTCUT_ACTIONS.find((a) => a.id !== capturing && shortcutFor(a.id, overrides).toUpperCase() === c.toUpperCase());
      if (clash) { toast(`"${c}" já é usado por "${clash.label}".`, 'error'); return; }
      saveSettings({ shortcuts: { [capturing]: c } });
      setCapturing(null);
    };
    window.addEventListener('keydown', on, true);
    return () => window.removeEventListener('keydown', on, true);
  }, [capturing, overrides]);
  return (
    <>
      <h4>Atalhos de teclado</h4>
      <div className="shortcutlist">
        {SHORTCUT_ACTIONS.map((a) => (
          <div className="shortcut" key={a.id}>
            <span>{a.label}</span>
            <button className={`kbd ${capturing === a.id ? 'capturing' : ''}`} onClick={() => setCapturing(a.id)} data-testid={'sc-' + a.id}>{capturing === a.id ? 'Pressione…' : shortcutFor(a.id, overrides)}</button>
            {overrides[a.id] && <button className="linkbtn" onClick={() => { const next = { ...overrides }; delete next[a.id]; saveSettings({ shortcuts: { [a.id]: a.default } }); }}>padrão</button>}
          </div>
        ))}
      </div>
    </>
  );
}

function AppearanceTab() {
  const [a, set] = useSection('appearance');
  return (
    <>
      <h4>Aparência</h4>
      <Row label="Tema"><Select value={a.theme || 'dark'} options={[{ value: 'dark', label: 'Escuro' }, { value: 'oled', label: 'Preto (OLED)' }, { value: 'light', label: 'Claro' }]} onChange={(v) => set({ theme: v })} testId="set-theme" /></Row>
      <Row label="Cor de destaque"><ColorField value={a.accent || '#7c5cff'} onChange={(v) => set({ accent: v })} testId="set-accent" /></Row>
      <Row label="Escala da interface"><NumberField value={a.uiScale ?? 100} min={75} max={150} step={5} unit="%" onChange={(v) => set({ uiScale: v })} testId="set-uiscale" /></Row>
      <Row label="Animações"><label className="check"><input type="checkbox" checked={!!a.reduceMotion} onChange={(e) => set({ reduceMotion: e.target.checked })} /> reduzir animações da interface</label></Row>
    </>
  );
}

function PluginsTab() {
  const [list, setList] = useState<PluginInfo[] | null>(null);
  const [dir, setDir] = useState('');
  const refresh = async () => { setList(await loadPlugins()); };
  useEffect(() => { refresh(); host.defaultPaths().then((p) => setDir(p.plugins)).catch(() => {}); }, []);
  return (
    <>
      <h4>Plugins</h4>
      <p className="muted small">Pasta de plugins do usuário: <code>{dir}</code>. Cada plugin é uma pasta com <code>plugin.json</code> (veja o exemplo em <code>plugins/exemplo-rafa</code> do programa). Plugins são declarativos e validados: um plugin com erro fica desativado e não afeta o programa.</p>
      <div className="btnrow"><button className="btn small" onClick={refresh} data-testid="plugins-reload">Recarregar plugins</button></div>
      {!list && <p className="muted">Carregando…</p>}
      {list?.map((p) => (
        <div className="provcard" key={p.id} data-testid={'plugin-' + p.id}>
          <div className="provhead" style={{ cursor: 'default' }}>
            <b>{p.name}</b><span className="muted small">{p.version} · {p.source}</span>
            {p.error ? <span className="qstatus error">erro</span> : <label className="check"><input type="checkbox" checked={p.enabled} onChange={async (e) => { await host.pluginsSetEnabled({ id: p.id, enabled: e.target.checked }); refresh(); }} data-testid={'plugin-toggle-' + p.id} /> ativo</label>}
          </div>
          <div className="provbody">
            {p.description && <p className="muted small" style={{ margin: 0 }}>{p.description}</p>}
            {p.error ? <p className="warn">{p.error}</p> : (
              <p className="small" style={{ margin: 0 }}>
                {p.contributes.effects.length} efeito(s) · {p.contributes.templates.length} template(s) · {p.contributes.textPresets.length} estilo(s) de texto · {p.contributes.captionStyles.length} estilo(s) de legenda · {p.contributes.exportPresets.length} formato(s) de exportação
              </p>
            )}
          </div>
        </div>
      ))}
    </>
  );
}

function DiagnosticsTab() {
  const [diag, setDiag] = useState<any>(null); // eslint-disable-line @typescript-eslint/no-explicit-any
  const [server, setServer] = useState<{ t: string; level: string; source: string; message: string }[]>([]);
  const [info, setInfo] = useState<SystemInfo | null>(null);
  useEffect(() => {
    host.diagnostics().then(setDiag).catch(() => {});
    host.logsTail({ limit: 150 }).then(setServer).catch(() => {});
    host.systemInfo().then(setInfo).catch(() => {});
  }, []);
  const s = getState();
  const report = JSON.stringify({ app: s.project.metadata.appVersion, host: diag, system: info, project: { name: s.project.name, scenes: s.project.scenes.length, assets: s.project.assets.length }, logs: server.slice(0, 50), ui: recentLogs().slice(0, 50) }, null, 2);
  return (
    <>
      <h4>Diagnóstico</h4>
      {diag && <p className="muted small">Serviço local: Node {diag.node} · {diag.platform}/{diag.arch} · memória {diag.memoryMB} MB · ativo há {diag.uptime}s · logs em <code>{diag.paths.logs}</code></p>}
      {info && <p className="muted small">FFmpeg: {info.ffmpeg.found ? `${info.ffmpeg.version} (${info.ffmpeg.hasX264 ? 'H.264' : 'sem H.264'})` : 'não encontrado — ' + info.ffmpeg.help}</p>}
      <div className="btnrow">
        <button className="btn small" onClick={() => { navigator.clipboard?.writeText(report).then(() => toast('Relatório copiado', 'success')).catch(() => toast('Não foi possível copiar', 'error')); }} data-testid="diag-copy">Copiar relatório</button>
        <button className="btn small" onClick={() => host.logsTail({ limit: 150 }).then(setServer)}>Atualizar</button>
      </div>
      <div className="loglist" data-testid="diag-logs">
        {[...recentLogs().map((l) => ({ ...l, source: 'interface:' + l.source })), ...server].sort((a, b) => b.t.localeCompare(a.t)).slice(0, 150).map((l, i) => (
          <div key={i} className={`logline ${l.level}`}><span>{l.t.slice(11, 19)}</span><b>{l.level}</b><em>{l.source}</em><span>{l.message}</span></div>
        ))}
      </div>
    </>
  );
}

function LearningTab() {
  useStore((s) => s.settings?.learning);
  const L = learning();
  const rules = activeRules({ ...L, enabled: true });
  const rated = L.events.filter((e) => e.rating);
  const up = rated.filter((e) => e.rating === 1).length;
  const corr = L.events.filter((e) => e.corrections?.length).length;
  return (
    <>
      <h4>Aprendizado</h4>
      <Row label="Aprender comigo"><label className="check"><input type="checkbox" checked={L.enabled} onChange={(e) => setLearningEnabled(e.target.checked)} data-testid="learn-enabled" /> ajustar o Director pelo meu gosto (notas 👍/👎 e correções que eu faço)</label></Row>
      <p className="hint">O app não treina um modelo sozinho: ele aprende as suas <b>preferências</b>. Um motivo marcado no 👎 vale na hora; uma correção que você faz depois da IA vira padrão quando se repete 2 vezes. Tudo fica neste aparelho.</p>
      <div className="statrow" data-testid="learn-stats">
        <div><b>{L.events.length}</b><span>ações de IA</span></div>
        <div><b>{up}/{rated.length}</b><span>aprovadas</span></div>
        <div><b>{corr}</b><span>com correções</span></div>
      </div>
      <h4>O que eu já aprendi</h4>
      {!rules.length && <p className="muted small">Nada ainda. Avalie os resultados do AI Director e do chat (👍/👎) ou corrija o que ele criou — eu vou percebendo.</p>}
      <div className="learnlist" data-testid="learn-rules">
        {rules.map((r) => (
          <div key={r.key} className="learnrule">
            <span>{r.label}</span>
            <span className="muted small">{r.explicit ? 'você pediu' : `visto ${r.n}×`}</span>
            <button className="linkbtn" onClick={() => forgetRule(r.key)} data-testid={'learn-forget-' + r.key}>esquecer</button>
          </div>
        ))}
      </div>
      <h4>Treinar nos seus PCs</h4>
      <p className="muted small">Exporta tudo (pedidos, o que a IA fez, notas e correções) em JSONL — o formato usado para treinar modelos. Use no PC com placa de vídeo, junto com as imagens aprovadas.</p>
      <div className="btnrow">
        <button className="btn small" onClick={exportDataset} disabled={!L.events.length} data-testid="learn-export">Exportar dados de treino</button>
        <button className="btn small danger" onClick={() => setState({ modal: { kind: 'confirm', title: 'Apagar aprendizado', message: 'Apagar tudo o que o app aprendeu (preferências, notas e exemplos)? Isso não pode ser desfeito.', confirmLabel: 'Apagar', onConfirm: () => { resetLearning(); toast('Aprendizado apagado'); } } })} data-testid="learn-reset">Apagar tudo</button>
      </div>
    </>
  );
}

function CloudTab() {
  const c = useStore((st) => st.settings?.cloud) as Record<string, any> || {}; // eslint-disable-line @typescript-eslint/no-explicit-any
  const status = useStore((st) => (st as unknown as { cloudStatus?: string }).cloudStatus);
  const [url, setUrl] = useState(c.url || DEFAULT_CLOUD.url);
  const [key, setKey] = useState(c.key || DEFAULT_CLOUD.key);
  const [email, setEmail] = useState(c.session?.email || '');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const signed = !!c.session;
  const run = async (fn: () => Promise<unknown>) => { setBusy(true); try { await fn(); } catch (e) { toast((e as Error).message, 'error', 8000); } finally { setBusy(false); } };
  const adminUrl = (host.kind === 'browser' ? location.origin : 'https://rafa-studio-ai.vercel.app') + '/admin.html';
  return (
    <>
      <h4>Nuvem (Supabase) e painel de administração</h4>
      <p className="hint">Envia o aprendizado deste aparelho (notas, correções e preferências) para o seu banco no Supabase. Lá o <b>painel de administração</b> mostra o que a IA aprendeu, as mudanças, os treinos dos PCs e sugestões. Só os e-mails liberados entram.</p>
      <Row label="URL do projeto"><input className="text" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://xxxx.supabase.co" data-testid="cloud-url" /></Row>
      <Row label="Chave pública"><input className="text" value={key} onChange={(e) => setKey(e.target.value)} placeholder="sb_publishable_… (anon)" data-testid="cloud-key" /></Row>
      {(url !== (c.url || DEFAULT_CLOUD.url) || key !== (c.key || DEFAULT_CLOUD.key)) && <div className="btnrow"><button className="btn small" onClick={() => saveSettings({ cloud: { url: url.trim(), key: key.trim(), session: null } })} data-testid="cloud-save">Salvar conexão</button></div>}
      {!signed ? (
        <>
          <Row label="Seu e-mail"><input className="text" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@email.com" data-testid="cloud-email" /></Row>
          <div className="btnrow">
            <button className="btn primary small" disabled={busy || !email || !url || !key} data-testid="cloud-send" onClick={() => run(async () => { await saveSettings({ cloud: { url: url.trim(), key: key.trim() } }); await cloud().sendLogin(email.trim(), host.kind === 'browser' ? location.origin + '/' : undefined); setSent(true); toast('Enviei um e-mail com o link e o código de acesso.'); })}>Enviar link de acesso</button>
          </div>
          {sent && (
            <Row label="Código do e-mail"><div className="btnrow"><input className="text" value={code} onChange={(e) => setCode(e.target.value)} placeholder="123456" inputMode="numeric" data-testid="cloud-code" /><button className="btn small" disabled={busy || code.length < 6} data-testid="cloud-verify" onClick={() => run(async () => { await cloud().verifyCode(email.trim(), code.trim()); await syncNow(); toast('Conectado à nuvem!'); })}>Entrar</button></div></Row>
          )}
        </>
      ) : (
        <>
          <Row label="Conectado como"><span data-testid="cloud-user"><b>{c.session.email}</b> <button className="linkbtn" onClick={() => { cloud().signOut(); }}>sair</button></span></Row>
          <Row label="Nome deste aparelho"><input className="text" defaultValue={c.deviceName || ''} placeholder="ex.: Celular do Rafa" onBlur={(e) => saveSettings({ cloud: { deviceName: e.target.value.trim() } })} /></Row>
          <Row label="Sincronização"><label className="check"><input type="checkbox" checked={c.enabled !== false} onChange={(e) => saveSettings({ cloud: { enabled: e.target.checked } })} /> enviar aprendizado automaticamente</label></Row>
          <div className="btnrow">
            <button className="btn small" disabled={busy} onClick={() => run(async () => { const r = await syncNow(); if (r) toast(`Sincronizado: ${r.events} ações, ${r.rules} preferências.`); })} data-testid="cloud-sync">Sincronizar agora</button>
            <a className="btn small" href={adminUrl} target="_blank" rel="noreferrer" data-testid="cloud-admin">Abrir painel de administração</a>
          </div>
          <p className="muted small" data-testid="cloud-status">{status ? `Status: ${status}` : ''}{c.lastSync ? ` · última sincronização: ${new Date(c.lastSync).toLocaleString()}` : ''}</p>
        </>
      )}
      <p className="hint">Primeira vez? Veja o guia <b>docs/NUVEM.md</b> (criar o projeto no Supabase, liberar os e-mails e colocar a URL aqui).</p>
    </>
  );
}
