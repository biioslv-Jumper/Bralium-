// PAINEL DE ADMINISTRAÇÃO do Rafa AI: o que aprendeu, mudanças, tempo de treino, sugestões, PCs e tarefas.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Cloud, Session } from '../cloud/cloud';
import { Dev, Ev, fmtDuration, Job, overview, Run, suggest } from './suggest';
import { FEEDBACK_TAGS } from '../learning/learning';
import { Viewer3D } from '../three/Viewer3D';
const tagLabel = (t: string) => FEEDBACK_TAGS.find((x) => x.id === t)?.label || t;

declare const __SUPABASE_URL__: string;
declare const __SUPABASE_KEY__: string;
const LS = 'rafa-admin';
function loadLS(): { url: string; key: string; session: Session | null } {
  try { const j = JSON.parse(localStorage.getItem(LS) || '{}'); return { url: j.url || __SUPABASE_URL__, key: j.key || __SUPABASE_KEY__, session: j.session || null }; }
  catch { return { url: __SUPABASE_URL__, key: __SUPABASE_KEY__, session: null }; }
}
function saveLS(p: Partial<ReturnType<typeof loadLS>>) {
  try { localStorage.setItem(LS, JSON.stringify({ ...loadLS(), ...p })); } catch { /* armazenamento bloqueado */ }
}

type Tab = 'geral' | 'aprendizado' | 'treinos' | 'mudancas' | 'sugestoes' | 'pcs' | 'claude';
const TABS: [Tab, string][] = [['geral', 'Visão geral'], ['aprendizado', 'Aprendizado'], ['treinos', 'Treinos'], ['mudancas', 'Mudanças'], ['sugestoes', 'Sugestões'], ['pcs', 'PCs e tarefas'], ['claude', 'Claude']];

interface Rule { key: string; label: string; value: number; n: number; explicit: boolean; active: boolean; updated_at: string; user_email: string }
interface Hist { id: number; key: string; label: string; active: boolean; at: string; user_email: string }
interface Change { id: number; at: string; kind: string; title: string; details: string | null; author: string | null }
interface Sug { id: string; fingerprint: string | null; title: string; details: string | null; status: string; source: string; at: string }
interface Data { evs: (Ev & { user_email: string; summary: string | null; note: string | null; id: string })[]; rules: Rule[]; hist: Hist[]; runs: (Run & { id: string; device_id: string | null; kind: string; metrics: Record<string, number>; notes: string | null })[]; changes: Change[]; sugs: Sug[]; devs: (Dev & { kind: string; roles: string[]; specs: Record<string, unknown> })[]; jobs: (Job & { id: string; device_id: string | null; payload: Record<string, unknown>; needs_confirmation: boolean; result: JobResult | null; progress?: number; log?: string | null; claimed_by?: string | null })[]; toks: { device_id: string; created_at: string }[]; keys: { id: string; label: string; created_at: string; last_used_at: string | null; revoked: boolean; created_by: string | null }[] }
interface JobResult { files?: { name: string; path: string; type: string; size: number }[]; preview?: string; erro?: string; aviso?: string; spec?: Record<string, unknown> }

const when = (s: string | null) => (s ? new Date(s).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');
const ago = (s: string | null) => {
  if (!s) return 'nunca';
  const m = (Date.now() - Date.parse(s)) / 60000;
  return m < 2 ? 'agora' : m < 60 ? `${Math.round(m)} min atrás` : m < 1440 ? `${Math.round(m / 60)} h atrás` : `${Math.round(m / 1440)} d atrás`;
};

export function Admin() {
  const [cfg, setCfg] = useState(loadLS);
  const cloud = useMemo(() => new Cloud({ url: cfg.url, key: cfg.key }, cfg.session, (s) => { saveLS({ session: s }); setCfg((c) => ({ ...c, session: s })); }), [cfg.url, cfg.key, cfg.session?.access_token]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (location.hash.includes('access_token') && cloud.takeSessionFromHash(location.hash)) history.replaceState(null, '', location.pathname); }, [cloud]);
  if (!cfg.url || !cfg.key) return <Setup onSave={(url, key) => { saveLS({ url, key }); setCfg(loadLS()); }} />;
  if (!cloud.signedIn) return <Login cloud={cloud} />;
  return <Panel cloud={cloud} />;
}

function Setup({ onSave }: { onSave: (url: string, key: string) => void }) {
  const [url, setUrl] = useState(''); const [key, setKey] = useState('');
  return (
    <div className="center"><div className="card login">
      <Logo />
      <h2>Conectar ao Supabase</h2>
      <p className="muted">Cole a URL do projeto e a chave pública (Project Settings → API). Fica salvo só neste navegador.</p>
      <input className="in" placeholder="https://xxxx.supabase.co" value={url} onChange={(e) => setUrl(e.target.value)} data-testid="adm-url" />
      <input className="in" placeholder="Chave pública (sb_publishable_… ou anon)" value={key} onChange={(e) => setKey(e.target.value)} data-testid="adm-key" />
      <button className="b primary" disabled={!url || !key} onClick={() => onSave(url.trim(), key.trim())} data-testid="adm-save">Salvar</button>
    </div></div>
  );
}

function Login({ cloud }: { cloud: Cloud }) {
  const [email, setEmail] = useState(''); const [code, setCode] = useState(''); const [sent, setSent] = useState(false); const [err, setErr] = useState('');
  const go = async (fn: () => Promise<unknown>) => { setErr(''); try { await fn(); } catch (e) { setErr((e as Error).message); } };
  return (
    <div className="center"><div className="card login">
      <Logo />
      <h2>Painel de administração</h2>
      <p className="muted">Entre com o e-mail liberado. Você recebe um link e um código de 6 dígitos.</p>
      <input className="in" type="email" placeholder="seu@email.com" value={email} onChange={(e) => setEmail(e.target.value)} data-testid="adm-email" />
      {!sent ? <button className="b primary" disabled={!email} onClick={() => go(async () => { await cloud.sendLogin(email.trim(), location.origin + location.pathname); setSent(true); })} data-testid="adm-send">Enviar acesso</button>
        : <>
          <input className="in" inputMode="numeric" placeholder="Código de 6 dígitos" value={code} onChange={(e) => setCode(e.target.value)} data-testid="adm-code" />
          <button className="b primary" disabled={code.length < 6} onClick={() => go(() => cloud.verifyCode(email.trim(), code.trim()))} data-testid="adm-verify">Entrar</button>
          <p className="muted small">Ou toque no link do e-mail neste aparelho.</p>
        </>}
      {err && <p className="err">{err}</p>}
    </div></div>
  );
}

function Logo() { return <div className="logo"><span>▶</span> Rafa AI</div>; }

function Panel({ cloud }: { cloud: Cloud }) {
  const [tab, setTab] = useState<Tab>(() => (location.hash.slice(1) as Tab) || 'geral');
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState('');
  const load = useCallback(async () => {
    try {
      const [evs, rules, hist, runs, changes, sugs, devs, jobs, toks, keys] = await Promise.all([
        cloud.select('learning_events', 'select=*&order=at.desc&limit=1000'),
        cloud.select('learned_rules', 'select=*&order=updated_at.desc'),
        cloud.select('rule_history', 'select=*&order=at.desc&limit=200'),
        cloud.select('training_runs', 'select=*&order=started_at.desc&limit=200'),
        cloud.select('changes', 'select=*&order=at.desc&limit=200'),
        cloud.select('suggestions', 'select=*&order=at.desc&limit=200'),
        cloud.select('devices', 'select=*&order=last_seen.desc.nullslast'),
        cloud.select('jobs', 'select=*&order=created_at.desc&limit=200'),
        cloud.select('device_tokens', 'select=device_id,created_at').catch(() => []),
        cloud.select('mcp_keys', 'select=id,label,created_at,last_used_at,revoked,created_by&order=created_at.desc').catch(() => []),
      ]);
      setD({ evs, rules, hist, runs, changes, sugs, devs, jobs, toks, keys } as unknown as Data); setErr('');
    } catch (e) { setErr((e as Error).message); }
  }, [cloud]);
  const busy = !!d?.jobs.some((j) => j.status === 'executando' || (j.status === 'pendente' && (!j.needs_confirmation || j.confirmed_at)));
  useEffect(() => { load(); const t = setInterval(load, busy ? 4000 : 20000); return () => clearInterval(t); }, [load, busy]);
  useEffect(() => { history.replaceState(null, '', '#' + tab); }, [tab]);
  return (
    <div className="app">
      <header className="top">
        <Logo />
        <span className="muted small hide-sm">{cloud.session?.email}</span>
        <button className="b ghost" onClick={load} data-testid="adm-refresh">Atualizar</button>
        <button className="b ghost" onClick={() => cloud.signOut()}>Sair</button>
      </header>
      <nav className="tabs">{TABS.map(([id, l]) => <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)} data-testid={'adm-tab-' + id}>{l}{id === 'sugestoes' && d ? <Badge n={openSugs(d).length} /> : null}{id === 'pcs' && d ? <Badge n={d.jobs.filter((j) => j.status === 'aguardando_confirmacao').length} /> : null}</button>)}</nav>
      {err && <div className="card err" data-testid="adm-error">Não consegui ler os dados: {err}{/permission|42501|401/.test(err) ? ' — este e-mail está liberado na tabela allowed_emails?' : ''}</div>}
      {!d ? <p className="muted pad">Carregando…</p> : (
        <main className="main">
          {tab === 'geral' && <Overview d={d} go={setTab} />}
          {tab === 'aprendizado' && <Learning d={d} />}
          {tab === 'treinos' && <Training d={d} cloud={cloud} reload={load} />}
          {tab === 'mudancas' && <Changes d={d} cloud={cloud} reload={load} />}
          {tab === 'sugestoes' && <Suggestions d={d} cloud={cloud} reload={load} />}
          {tab === 'pcs' && <Pcs d={d} cloud={cloud} reload={load} />}
          {tab === 'claude' && <ClaudeTab d={d} cloud={cloud} reload={load} />}
        </main>
      )}
    </div>
  );
}

function Badge({ n }: { n: number }) { return n ? <span className="badge">{n}</span> : null; }
function openSugs(d: Data) {
  const done = new Set(d.sugs.filter((s) => s.status !== 'aberta').map((s) => s.fingerprint));
  const auto = suggest(d.evs, d.runs, d.devs, d.jobs).filter((s) => !done.has(s.fingerprint));
  return [...auto.map((a) => ({ ...a, stored: null as Sug | null })), ...d.sugs.filter((s) => s.status === 'aberta' && !auto.some((a) => a.fingerprint === s.fingerprint)).map((s) => ({ fingerprint: s.fingerprint || s.id, title: s.title, details: s.details || '', priority: 50, source: s.source as 'auto', stored: s }))];
}

function Stat({ v, l, t }: { v: React.ReactNode; l: string; t?: string }) { return <div className="stat" title={t}><b>{v}</b><span>{l}</span></div>; }

function Overview({ d, go }: { d: Data; go: (t: Tab) => void }) {
  const o = overview(d.evs, d.runs);
  const max = Math.max(1, ...o.days.map((x) => x.n));
  const online = d.devs.filter((x) => x.last_seen && Date.now() - Date.parse(x.last_seen) < 10 * 60000).length;
  const sugs = openSugs(d).slice(0, 3);
  return (
    <>
      <div className="stats" data-testid="adm-stats">
        <Stat v={o.actions} l="ações de IA" t={`${o.week} nesta semana`} />
        <Stat v={o.approval == null ? '—' : o.approval + '%'} l={`aprovação (${o.rated} notas)`} />
        <Stat v={d.rules.filter((r) => r.active).length} l="preferências ativas" />
        <Stat v={fmtDuration(o.trainHours * 3600)} l={`treinando (${o.runs} treinos)`} />
        <Stat v={`${online}/${d.devs.length}`} l="aparelhos online" />
        <Stat v={o.corrections} l="ações corrigidas" />
      </div>
      <section className="card">
        <h3>Atividade (14 dias)</h3>
        <div className="bars" data-testid="adm-chart">
          {o.days.map((x) => (
            <div key={x.day} className="bar" title={`${x.day}: ${x.n} ações, ${x.up} 👍, ${x.down} 👎`}>
              <div className="col"><i style={{ height: `${(x.n / max) * 100}%` }}><em style={{ height: `${x.n ? (x.up / x.n) * 100 : 0}%` }} /></i></div>
              <span>{x.day.slice(8)}</span>
            </div>
          ))}
        </div>
        <p className="muted small">Altura = ações de IA no dia · parte verde = aprovadas (👍).</p>
      </section>
      <div className="grid2">
        <section className="card">
          <h3>Sugestões <button className="link" onClick={() => go('sugestoes')}>ver todas</button></h3>
          {!sugs.length && <p className="muted">Nenhuma no momento.</p>}
          {sugs.map((s) => <div key={s.fingerprint} className="sug"><b>{s.title}</b><p>{s.details}</p></div>)}
        </section>
        <section className="card">
          <h3>Últimas mudanças no aprendizado <button className="link" onClick={() => go('aprendizado')}>ver</button></h3>
          {!d.hist.length && <p className="muted">Ainda nada.</p>}
          <ul className="timeline">{d.hist.slice(0, 6).map((h) => <li key={h.id}><span className="when">{ago(h.at)}</span>{h.active === false ? <s>{h.label}</s> : h.label}</li>)}</ul>
        </section>
      </div>
    </>
  );
}

function Learning({ d }: { d: Data }) {
  const active = d.rules.filter((r) => r.active);
  const last = d.evs.slice(0, 30);
  return (
    <>
      <section className="card">
        <h3>O que a IA aprendeu ({active.length})</h3>
        {!active.length && <p className="muted">Ainda nada. Avalie os resultados no Rafa Studio (👍/👎) e corrija o que não gostar.</p>}
        <table className="tbl" data-testid="adm-rules"><tbody>
          {active.map((r) => <tr key={r.user_email + r.key}><td>{r.label}</td><td className="muted">{r.explicit ? 'você pediu' : `visto ${r.n}×`}</td><td className="muted nowrap">{ago(r.updated_at)}</td></tr>)}
        </tbody></table>
      </section>
      <section className="card">
        <h3>Histórico de mudanças do aprendizado</h3>
        <ul className="timeline" data-testid="adm-history">{d.hist.map((h) => <li key={h.id}><span className="when">{when(h.at)}</span>{h.active === false ? <><s>{h.label}</s> <em className="muted">(desativada)</em></> : h.label}</li>)}</ul>
      </section>
      <section className="card">
        <h3>Últimas ações de IA</h3>
        <div className="evs">{last.map((e) => (
          <div key={e.id} className="ev">
            <div className="evh"><span className={'rate ' + (e.rating === 1 ? 'up' : e.rating === -1 ? 'down' : '')}>{e.rating === 1 ? '👍' : e.rating === -1 ? '👎' : '·'}</span><b>{e.prompt.slice(0, 140)}</b><span className="muted small nowrap">{ago(e.at)}</span></div>
            {e.summary && <p className="muted small">{e.summary.slice(0, 200)}</p>}
            {(e.tags?.length || e.note || e.corrections?.length) ? <p className="small">{e.tags?.map(tagLabel).join(', ')}{e.note ? ` · "${e.note}"` : ''}{e.corrections?.length ? ` · ${e.corrections.length} correção(ões)` : ''}</p> : null}
          </div>
        ))}</div>
      </section>
    </>
  );
}

function TrainNow({ d, cloud, reload }: { d: Data; cloud: Cloud; reload: () => void }) {
  const trainers = d.devs.filter((x) => (x.roles || []).includes('treino'));
  const [pc, setPc] = useState(''); const [modo, setModo] = useState<'exemplos' | 'lora'>('exemplos');
  const [base, setBase] = useState('qwen2.5:7b'); const [nome, setNome] = useState('rafa-ai'); const [msg, setMsg] = useState('');
  const running = d.jobs.some((j) => j.kind === 'treino' && (j.status === 'pendente' || j.status === 'executando'));
  const rated = d.evs.filter((e) => e.rating === 1 || e.rating === -1).length;
  const go = async () => {
    setMsg('');
    try {
      await cloud.insert('jobs', [{ kind: 'treino', device_id: pc || null, needs_confirmation: true, confirmed_at: new Date().toISOString(), status: 'pendente',
        payload: { modo, base: base.trim(), nome: nome.trim() || 'rafa-ai', detalhes: `Treinar "${nome.trim() || 'rafa-ai'}" (${modo === 'lora' ? 'LoRA' : 'por exemplos'}) a partir de ${base.trim()}` } }]);
      setMsg('Treino enviado. O PC de treino começa assim que estiver ligado (acompanhe em "PCs e tarefas").'); reload();
    } catch (e) { setMsg((e as Error).message); }
  };
  return (
    <section className="card" data-testid="adm-train">
      <h3>Treinar agora</h3>
      <p className="muted small">Usa as suas avaliações ({rated} até agora) e as preferências aprendidas para criar um modelo seu no Ollama do PC. <b>Por exemplos</b>: rápido, funciona em qualquer PC (ensina preferências e exemplos aprovados). <b>LoRA</b>: ajusta os pesos de verdade; precisa de Python com PyTorch (ROCm na placa AMD) e de muitos exemplos 👍 — se o PC não tiver, ele faz por exemplos.</p>
      {!trainers.length && <p className="muted small">Nenhum PC com o papel de treino. Ligue o agente com <code>node rafa-agent.js --papeis 3d,treino</code>.</p>}
      <div className="row wrap">
        <select className="in" value={pc} onChange={(e) => setPc(e.target.value)} data-testid="adm-train-pc"><option value="">Qualquer PC de treino</option>{trainers.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
        <select className="in" value={modo} onChange={(e) => setModo(e.target.value as 'exemplos' | 'lora')} data-testid="adm-train-mode"><option value="exemplos">Por exemplos (rápido)</option><option value="lora">LoRA (pesos, precisa de GPU)</option></select>
        <input className="in" value={base} onChange={(e) => setBase(e.target.value)} placeholder="modelo base" title="Modelo base no Ollama" style={{ width: 150 }} />
        <input className="in" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="nome" title="Nome do modelo treinado" style={{ width: 120 }} />
        <button className="b primary" onClick={go} disabled={running} data-testid="adm-train-go">{running ? 'Treinando…' : 'Treinar'}</button>
      </div>
      {msg && <p className="muted small" data-testid="adm-train-msg">{msg}</p>}
    </section>
  );
}

function Training({ d, cloud, reload }: { d: Data; cloud: Cloud; reload: () => void }) {
  const total = d.runs.reduce((s, r) => s + (r.duration_s ?? (r.status === 'executando' ? (Date.now() - Date.parse(r.started_at)) / 1000 : 0)), 0);
  return (
    <>
      <div className="stats">
        <Stat v={fmtDuration(total)} l="tempo total aprendendo" />
        <Stat v={d.runs.filter((r) => r.status === 'concluido').length} l="treinos concluídos" />
        <Stat v={d.runs.filter((r) => r.status === 'executando').length} l="treinando agora" />
      </div>
      <TrainNow d={d} cloud={cloud} reload={reload} />
      <section className="card">
        <h3>Treinos nos PCs</h3>
        {!d.runs.length && <p className="muted">Nenhum treino ainda. Quando o PC de treino rodar, cada sessão aparece aqui com duração, dados usados e resultado.</p>}
        <table className="tbl" data-testid="adm-runs"><thead><tr><th>Início</th><th>Modelo</th><th>PC</th><th>Duração</th><th>Exemplos</th><th>Status</th><th>Resultado</th></tr></thead><tbody>
          {d.runs.map((r) => <tr key={r.id}><td className="nowrap">{when(r.started_at)}</td><td>{r.model}<div className="muted small">{r.kind}</div></td><td>{d.devs.find((x) => x.id === r.device_id)?.name || r.device_id || '—'}</td><td className="nowrap">{r.status === 'executando' ? <span className="live">{fmtDuration((Date.now() - Date.parse(r.started_at)) / 1000)}…</span> : fmtDuration(r.duration_s)}</td><td>{r.dataset_size ?? '—'}</td><td><span className={'pill ' + r.status}>{r.status}</span></td><td className="small">{Object.entries(r.metrics || {}).map(([k, v]) => `${k}: ${typeof v === 'number' ? Math.round(v * 1000) / 1000 : v}`).join(' · ') || r.notes || ''}</td></tr>)}
        </tbody></table>
      </section>
    </>
  );
}

function Changes({ d, cloud, reload }: { d: Data; cloud: Cloud; reload: () => void }) {
  const [title, setTitle] = useState(''); const [kind, setKind] = useState('app');
  // mudanças do aprendizado também entram na linha do tempo
  const all = [...d.changes.map((c) => ({ at: c.at, kind: c.kind, title: c.title, details: c.details })), ...d.hist.map((h) => ({ at: h.at, kind: 'regra', title: (h.active === false ? 'Esqueceu: ' : 'Aprendeu: ') + h.label, details: null as string | null }))]
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 200);
  return (
    <>
      <section className="card">
        <h3>Registrar mudança</h3>
        <div className="row">
          <select className="in" value={kind} onChange={(e) => setKind(e.target.value)}><option value="app">App</option><option value="modelo">Modelo</option><option value="treino">Treino</option><option value="pc">PC</option><option value="deploy">Deploy</option></select>
          <input className="in grow" placeholder="O que mudou?" value={title} onChange={(e) => setTitle(e.target.value)} data-testid="adm-change-title" />
          <button className="b primary" disabled={!title.trim()} onClick={async () => { await cloud.insert('changes', [{ kind, title: title.trim() }]); setTitle(''); reload(); }} data-testid="adm-change-add">Adicionar</button>
        </div>
      </section>
      <section className="card">
        <h3>Linha do tempo</h3>
        <ul className="timeline" data-testid="adm-changes">{all.map((c, i) => <li key={i}><span className="when">{when(c.at)}</span><span className={'pill k-' + c.kind}>{c.kind}</span> {c.title}{c.details ? <div className="muted small">{c.details}</div> : null}</li>)}</ul>
      </section>
    </>
  );
}

function Suggestions({ d, cloud, reload }: { d: Data; cloud: Cloud; reload: () => void }) {
  const list = openSugs(d);
  const decide = async (s: { fingerprint: string; title: string; details: string; stored: Sug | null }, status: 'aceita' | 'ignorada') => {
    if (s.stored) await cloud.update('suggestions', `id=eq.${s.stored.id}`, { status });
    else await cloud.insert('suggestions', [{ fingerprint: s.fingerprint, title: s.title, details: s.details, status, source: 'auto' }], { upsert: true, onConflict: 'fingerprint' });
    reload();
  };
  const decided = d.sugs.filter((s) => s.status !== 'aberta');
  return (
    <>
      <section className="card">
        <h3>Sugestões abertas ({list.length})</h3>
        {!list.length && <p className="muted">Nada por enquanto. As sugestões aparecem conforme você usa e avalia a IA.</p>}
        <div data-testid="adm-sugs">{list.map((s) => (
          <div key={s.fingerprint} className="sug">
            <b>{s.title}</b><p>{s.details}</p>
            <div className="row"><button className="b small primary" onClick={() => decide(s, 'aceita')} data-testid="adm-sug-accept">Vou fazer</button><button className="b small ghost" onClick={() => decide(s, 'ignorada')}>Ignorar</button></div>
          </div>
        ))}</div>
      </section>
      {!!decided.length && <section className="card"><h3>Decididas</h3><ul className="timeline">{decided.map((s) => <li key={s.id}><span className="when">{when(s.at)}</span><span className={'pill ' + s.status}>{s.status}</span> {s.title}</li>)}</ul></section>}
    </>
  );
}

function ClaudeTab({ d, cloud, reload }: { d: Data; cloud: Cloud; reload: () => void }) {
  const [label, setLabel] = useState('Claude');
  const [made, setMade] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState('');
  const url = made ? `${cloud.url.replace(/\/$/, '')}/functions/v1/mcp/k/${made}` : '';
  const make = async () => {
    setErr('');
    try {
      const b = crypto.getRandomValues(new Uint8Array(24));
      const key = 'rk_' + Array.from(b).map((x) => x.toString(16).padStart(2, '0')).join('');
      await cloud.insert('mcp_keys', [{ key_hash: await sha256hex(key), label: label.trim() || 'Claude' }]);
      setMade(key); reload();
    } catch (e) { setErr((e as Error).message); }
  };
  const copy = (t: string, k: string) => navigator.clipboard?.writeText(t).then(() => { setCopied(k); setTimeout(() => setCopied(''), 1500); });
  const revoke = async (id: string) => { if (!confirm('Revogar esta chave? O Claude perde o acesso na hora.')) return; await cloud.update('mcp_keys', `id=eq.${id}`, { revoked: true }); reload(); };
  const active = (d.keys || []).filter((k) => !k.revoked);
  return (
    <>
      <section className="card" data-testid="adm-mcp">
        <h3>Conectar o Claude à sua ferramenta</h3>
        <p className="muted small">Com o conector, o Claude (no claude.ai, no app ou no Claude Code) consegue ver o status dos seus PCs, o que a IA aprendeu, os treinos e as tarefas — e pedir 3D ou treino aos PCs. <b>Ele não aprova nada:</b> o que ele pedir fica aguardando o seu "Permitir" em PCs e tarefas.</p>
        {!made ? (
          <div className="row"><input className="in" value={label} onChange={(e) => setLabel(e.target.value.slice(0, 40))} placeholder="Nome (ex.: Claude do Rafa)" style={{ width: 200 }} /><button className="b primary" onClick={make} data-testid="adm-mcp-new">Gerar link do conector</button></div>
        ) : (
          <ol className="steps">
            <li>Copie o link (ele é a senha — não compartilhe; aparece só agora):
              <div className="codebox"><code data-testid="adm-mcp-url">{url}</code><button className="b small ghost" onClick={() => copy(url, 'url')}>{copied === 'url' ? 'Copiado' : 'Copiar'}</button></div></li>
            <li><b>claude.ai / app do Claude:</b> Configurações → Conectores → <i>Adicionar conector personalizado</i> → cole o link (nome: Rafa AI) → Adicionar. Depois, numa conversa, ative o "Rafa AI" no menu de ferramentas.</li>
            <li><b>Claude Code:</b> <div className="codebox"><code data-testid="adm-mcp-cmd">{`claude mcp add --transport http rafa-ai ${url}`}</code><button className="b small ghost" onClick={() => copy(`claude mcp add --transport http rafa-ai ${url}`, 'cmd')}>{copied === 'cmd' ? 'Copiado' : 'Copiar'}</button></div></li>
            <li>Teste pedindo ao Claude: "use o Rafa AI e me diga o status dos meus PCs".</li>
          </ol>
        )}
        {made && <button className="b small ghost" onClick={() => setMade(null)}>Pronto</button>}
        {err && <p className="err">{err}{/mcp_keys|relation|404/.test(err) ? ' — falta criar a tabela no Supabase (migração 005).' : ''}</p>}
      </section>
      <section className="card">
        <h3>Chaves ({active.length} ativa{active.length === 1 ? '' : 's'})</h3>
        {!d.keys?.length && <p className="muted">Nenhuma chave ainda.</p>}
        <table className="tbl" data-testid="adm-mcp-keys"><tbody>{(d.keys || []).map((k) => (
          <tr key={k.id}><td><b>{k.label}</b><div className="muted small">criada {when(k.created_at)}{k.created_by ? ` por ${k.created_by}` : ''}</div></td><td className="small">{k.last_used_at ? `usada ${ago(k.last_used_at)}` : 'nunca usada'}</td>
            <td>{k.revoked ? <span className="pill cancelado">revogada</span> : <button className="b small ghost" onClick={() => revoke(k.id)} data-testid="adm-mcp-revoke">Revogar</button>}</td></tr>
        ))}</tbody></table>
      </section>
    </>
  );
}

const CODE_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
async function sha256hex(t: string) { const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return Array.from(new Uint8Array(d)).map((b) => b.toString(16).padStart(2, '0')).join(''); }

function PairPc({ cloud, reload }: { cloud: Cloud; reload: () => void }) {
  const [code, setCode] = useState<{ code: string; exp: number } | null>(null);
  const [name, setName] = useState('ryzen');
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState(false);
  const make = async () => {
    setErr('');
    try {
      const r = crypto.getRandomValues(new Uint8Array(8));
      const c = Array.from(r).map((x) => CODE_ABC[x % CODE_ABC.length]).join('');
      await cloud.insert('device_pairings', [{ code_hash: await sha256hex(c) }]);
      setCode({ code: c, exp: Date.now() + 15 * 60000 });
      setTimeout(reload, 30000);
    } catch (e) { setErr((e as Error).message); }
  };
  const shown = code ? code.code.slice(0, 4) + '-' + code.code.slice(4) : '';
  const slugName = name.trim().replace(/\s+/g, '-').replace(/[^\w-]/g, '') || 'pc';
  const cmd = `node rafa-agent.js --parear ${shown} --nome ${slugName}`;
  return (
    <section className="card" data-testid="adm-pair">
      <h3>Conectar um PC</h3>
      <p className="muted small">O agente fica ligado no PC, pega as tarefas que você aprovar aqui e devolve o resultado (modelos 3D animados, prévias e vídeos). Ele só faz tarefas de uma lista fechada — não roda comandos livres no seu PC.</p>
      {!code ? <button className="b primary" onClick={make} data-testid="adm-pair-new">Gerar código de pareamento</button> : (
        <ol className="steps">
          <li>Instale o <b>Node.js</b> (versão LTS, em nodejs.org) no PC. Para gerar vídeos, instale também o <b>ffmpeg</b> (opcional).</li>
          <li><a href="rafa-agent.js" download data-testid="adm-pair-download">Baixe o agente (rafa-agent.js)</a> e coloque numa pasta, por exemplo <code>C:\RafaAI</code>.</li>
          <li>Nome deste PC: <input className="in inline" value={name} onChange={(e) => setName(e.target.value.slice(0, 30))} style={{ width: 140 }} /></li>
          <li>Abra o terminal nessa pasta e rode (vale 15 minutos, uma vez só):
            <div className="codebox"><code data-testid="adm-pair-cmd">{cmd}</code><button className="b small ghost" onClick={() => { navigator.clipboard?.writeText(cmd).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }); }}>{copied ? 'Copiado' : 'Copiar'}</button></div>
            <div className="muted small">Código: <b className="paircode" data-testid="adm-pair-code">{shown}</b></div>
          </li>
          <li>Depois, para deixar ligado: <code>node rafa-agent.js</code> (com o Ollama: <code>node rafa-agent.js --cerebro http://127.0.0.1:11434</code>).</li>
        </ol>
      )}
      {code && <button className="b small ghost" onClick={make}>Gerar outro código</button>}
      {err && <p className="err">{err}</p>}
    </section>
  );
}

function JobFiles({ job, cloud }: { job: Data['jobs'][number]; cloud: Cloud }) {
  const files = job.result?.files || [];
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [open3d, setOpen3d] = useState(false);
  useEffect(() => {
    let alive = true;
    Promise.all(files.map(async (f) => [f.path, await cloud.signedUrl('resultados', f.path).catch(() => '')] as const)).then((pairs) => alive && setUrls(Object.fromEntries(pairs)));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job.id, files.length]);
  if (!files.length) return null;
  const glb = files.find((f) => f.type === 'glb'), png = files.find((f) => f.type === 'png'), mp4 = files.find((f) => f.type === 'mp4');
  return (
    <div className="jobfiles" data-testid="adm-job-files">
      {png && urls[png.path] && !open3d && <img src={urls[png.path]} alt="prévia" className="jobprev" onClick={() => glb && setOpen3d(true)} data-testid="adm-job-preview" />}
      {open3d && glb && urls[glb.path] && <Viewer3D url={urls[glb.path]} name={glb.name} height={280} />}
      <div className="row">
        {glb && <button className="b small primary" onClick={() => setOpen3d(!open3d)} data-testid="adm-job-3d">{open3d ? 'Fechar 3D' : 'Ver em 3D'}</button>}
        {mp4 && urls[mp4.path] && <a className="b small ghost" href={urls[mp4.path]} target="_blank" rel="noreferrer">Vídeo .mp4</a>}
        {glb && urls[glb.path] && !open3d && <a className="b small ghost" href={urls[glb.path]} download={glb.name}>Baixar .glb</a>}
      </div>
    </div>
  );
}

function Pcs({ d, cloud, reload }: { d: Data; cloud: Cloud; reload: () => void }) {
  const act = async (id: string, patch: Record<string, unknown>) => { await cloud.update('jobs', `id=eq.${id}`, { ...patch, updated_at: new Date().toISOString() }); reload(); };
  const hasTok = new Set((d.toks || []).map((t) => t.device_id));
  const revoke = async (id: string) => { if (!confirm(`Desconectar o PC "${id}"? Ele para de receber tarefas até ser pareado de novo.`)) return; await cloud.remove('device_tokens', `device_id=eq.${encodeURIComponent(id)}`); reload(); };
  return (
    <>
      <PairPc cloud={cloud} reload={reload} />
      <section className="card">
        <h3>Aparelhos</h3>
        {!d.devs.length && <p className="muted">Nenhum ainda. Conecte um PC acima, ou o Rafa Studio à nuvem (Configurações → Nuvem e painel).</p>}
        <div className="devs" data-testid="adm-devs">{d.devs.map((x) => {
          const on = x.last_seen && Date.now() - Date.parse(x.last_seen) < 3 * 60000 && x.status !== 'offline';
          return <div key={x.id} className="dev"><span className={'dot ' + (on ? 'on' : '')} /><div style={{ flex: 1 }}><b>{x.name}</b><div className="muted small">{x.kind}{x.roles?.length ? ' · ' + x.roles.join(', ') : ''} · {ago(x.last_seen)}</div>{x.specs && Object.keys(x.specs).length ? <div className="muted small">{[x.specs.cpu, x.specs.gpu, x.specs.ramMB ? Math.round(Number(x.specs.ramMB) / 1024) + ' GB' : '', x.specs.ffmpeg === false ? 'sem ffmpeg' : ''].filter(Boolean).join(' · ')}</div> : null}</div>
            {hasTok.has(x.id) && <button className="b small ghost" onClick={() => revoke(x.id)} data-testid="adm-dev-revoke">Desconectar</button>}</div>;
        })}</div>
      </section>
      <section className="card">
        <h3>Tarefas</h3>
        {!d.jobs.length && <p className="muted">Nenhuma tarefa ainda. Peça no chat (ex.: "gera um dragão vermelho voando em 3D no PC") — aparece aqui e só roda depois que você permitir.</p>}
        <table className="tbl" data-testid="adm-jobs"><tbody>{d.jobs.map((j) => (
          <tr key={j.id} data-testid="adm-job-row"><td className="nowrap">{when(j.created_at)}</td>
            <td><b>{j.kind}</b>{j.device_id ? <span className="muted small"> → {j.device_id}</span> : null}<div className="muted small">{String(j.payload?.detalhes ?? JSON.stringify(j.payload)).slice(0, 160)}</div>
              {j.status === 'executando' && <div className="progress" data-testid="adm-job-progress"><i style={{ width: (j.progress || 0) + '%' }} /></div>}
              {j.log && <div className="muted small joblog">{j.log.split('\n').slice(-1)[0]}{j.claimed_by ? ` — ${j.claimed_by}` : ''}</div>}
              {j.result?.erro && <div className="err small">{j.result.erro}</div>}
              {j.result?.aviso && <div className="muted small">{j.result.aviso}</div>}
              {j.status === 'feito' && <JobFiles job={j} cloud={cloud} />}
            </td>
            <td><span className={'pill ' + j.status}>{j.status.replace('_', ' ')}{j.status === 'executando' ? ` ${j.progress || 0}%` : ''}</span></td>
            <td className="nowrap">{j.status === 'aguardando_confirmacao' && <><button className="b small primary" onClick={() => act(j.id, { status: 'pendente', confirmed_at: new Date().toISOString() })} data-testid="adm-job-confirm">Permitir</button> <button className="b small ghost" onClick={() => act(j.id, { status: 'cancelado' })}>Negar</button></>}
              {(j.status === 'pendente' || j.status === 'executando') && <button className="b small ghost" onClick={() => act(j.id, { status: 'cancelado' })} data-testid="adm-job-cancel">Cancelar</button>}</td></tr>
        ))}</tbody></table>
      </section>
    </>
  );
}
