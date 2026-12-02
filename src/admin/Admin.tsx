// PAINEL DE ADMINISTRAÇÃO do Rafa AI: o que aprendeu, mudanças, tempo de treino, sugestões, PCs e tarefas.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Cloud, Session } from '../cloud/cloud';
import { Dev, Ev, fmtDuration, Job, overview, Run, suggest } from './suggest';
import { FEEDBACK_TAGS } from '../learning/learning';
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

type Tab = 'geral' | 'aprendizado' | 'treinos' | 'mudancas' | 'sugestoes' | 'pcs';
const TABS: [Tab, string][] = [['geral', 'Visão geral'], ['aprendizado', 'Aprendizado'], ['treinos', 'Treinos'], ['mudancas', 'Mudanças'], ['sugestoes', 'Sugestões'], ['pcs', 'PCs e tarefas']];

interface Rule { key: string; label: string; value: number; n: number; explicit: boolean; active: boolean; updated_at: string; user_email: string }
interface Hist { id: number; key: string; label: string; active: boolean; at: string; user_email: string }
interface Change { id: number; at: string; kind: string; title: string; details: string | null; author: string | null }
interface Sug { id: string; fingerprint: string | null; title: string; details: string | null; status: string; source: string; at: string }
interface Data { evs: (Ev & { user_email: string; summary: string | null; note: string | null; id: string })[]; rules: Rule[]; hist: Hist[]; runs: (Run & { id: string; device_id: string | null; kind: string; metrics: Record<string, number>; notes: string | null })[]; changes: Change[]; sugs: Sug[]; devs: (Dev & { kind: string; roles: string[]; specs: Record<string, unknown> })[]; jobs: (Job & { id: string; device_id: string | null; payload: Record<string, unknown>; needs_confirmation: boolean; result: unknown })[] }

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
      const [evs, rules, hist, runs, changes, sugs, devs, jobs] = await Promise.all([
        cloud.select('learning_events', 'select=*&order=at.desc&limit=1000'),
        cloud.select('learned_rules', 'select=*&order=updated_at.desc'),
        cloud.select('rule_history', 'select=*&order=at.desc&limit=200'),
        cloud.select('training_runs', 'select=*&order=started_at.desc&limit=200'),
        cloud.select('changes', 'select=*&order=at.desc&limit=200'),
        cloud.select('suggestions', 'select=*&order=at.desc&limit=200'),
        cloud.select('devices', 'select=*&order=last_seen.desc.nullslast'),
        cloud.select('jobs', 'select=*&order=created_at.desc&limit=200'),
      ]);
      setD({ evs, rules, hist, runs, changes, sugs, devs, jobs } as unknown as Data); setErr('');
    } catch (e) { setErr((e as Error).message); }
  }, [cloud]);
  useEffect(() => { load(); const t = setInterval(load, 20000); return () => clearInterval(t); }, [load]);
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
          {tab === 'treinos' && <Training d={d} />}
          {tab === 'mudancas' && <Changes d={d} cloud={cloud} reload={load} />}
          {tab === 'sugestoes' && <Suggestions d={d} cloud={cloud} reload={load} />}
          {tab === 'pcs' && <Pcs d={d} cloud={cloud} reload={load} />}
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

function Training({ d }: { d: Data }) {
  const total = d.runs.reduce((s, r) => s + (r.duration_s ?? (r.status === 'executando' ? (Date.now() - Date.parse(r.started_at)) / 1000 : 0)), 0);
  return (
    <>
      <div className="stats">
        <Stat v={fmtDuration(total)} l="tempo total aprendendo" />
        <Stat v={d.runs.filter((r) => r.status === 'concluido').length} l="treinos concluídos" />
        <Stat v={d.runs.filter((r) => r.status === 'executando').length} l="treinando agora" />
      </div>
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

function Pcs({ d, cloud, reload }: { d: Data; cloud: Cloud; reload: () => void }) {
  const act = async (id: string, patch: Record<string, unknown>) => { await cloud.update('jobs', `id=eq.${id}`, { ...patch, updated_at: new Date().toISOString() }); reload(); };
  return (
    <>
      <section className="card">
        <h3>Aparelhos</h3>
        {!d.devs.length && <p className="muted">Nenhum ainda. Conecte o Rafa Studio à nuvem (Configurações → Nuvem e painel) e, depois, o agente dos PCs.</p>}
        <div className="devs" data-testid="adm-devs">{d.devs.map((x) => {
          const on = x.last_seen && Date.now() - Date.parse(x.last_seen) < 10 * 60000;
          return <div key={x.id} className="dev"><span className={'dot ' + (on ? 'on' : '')} /><div><b>{x.name}</b><div className="muted small">{x.kind}{x.roles?.length ? ' · ' + x.roles.join(', ') : ''} · {ago(x.last_seen)}</div>{x.specs && Object.keys(x.specs).length ? <div className="muted small">{[x.specs.cpu, x.specs.gpu, x.specs.ramMB ? Math.round(Number(x.specs.ramMB) / 1024) + ' GB' : ''].filter(Boolean).join(' · ')}</div> : null}</div></div>;
        })}</div>
      </section>
      <section className="card">
        <h3>Tarefas</h3>
        {!d.jobs.length && <p className="muted">Nenhuma tarefa ainda. Quando o assistente pedir algo aos PCs (renderizar, gerar 3D, comandos), aparece aqui — e o que for arriscado espera a sua confirmação.</p>}
        <table className="tbl" data-testid="adm-jobs"><tbody>{d.jobs.map((j) => (
          <tr key={j.id}><td className="nowrap">{when(j.created_at)}</td><td><b>{j.kind}</b><div className="muted small">{JSON.stringify(j.payload).slice(0, 120)}</div></td><td><span className={'pill ' + j.status}>{j.status.replace('_', ' ')}</span></td>
            <td className="nowrap">{j.status === 'aguardando_confirmacao' && <><button className="b small primary" onClick={() => act(j.id, { status: 'pendente', confirmed_at: new Date().toISOString() })} data-testid="adm-job-confirm">Permitir</button> <button className="b small ghost" onClick={() => act(j.id, { status: 'cancelado' })}>Negar</button></>}
              {j.status === 'pendente' && <button className="b small ghost" onClick={() => act(j.id, { status: 'cancelado' })}>Cancelar</button>}</td></tr>
        ))}</tbody></table>
      </section>
    </>
  );
}
