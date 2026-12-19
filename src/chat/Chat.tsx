// Rafa AI — chat no estilo ChatGPT, com o cérebro rodando no PC (Ollama) e ferramentas
// (vídeo no Rafa Studio, reunião no Meet Flare, tarefas nos PCs com confirmação).
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Cloud, Session } from '../cloud/cloud';
import { I } from '../meet/ui/icons';
import { Brain, ChatMsg, converse, explain, learnedOf, testBrain, ToolCard } from './llm';
import { OFFLINE_HELP, routeOffline } from './offline';
import { allSkills, installFromUrl, removeSkill, setEnabled, skillsPrompt, type Skill } from './skills';
import { Viewer3D } from '../three/Viewer3D';
import { generateInBrowser } from '../three/viewer';
import { Markdown } from './markdown';
import { makeTools, type Mem, SYSTEM } from './tools';
import { canListen, canSpeak, listen, speak, stopSpeaking } from './voice';
import { ACCEPT, type Att, attContext, describeImage, describeImageCloud, readAttachment } from './attach';
import { describeImageLocal } from './eye';
import { wantsCode } from './intent';
import { lastHtmlBlock, makeSiteTools } from './sitetools';
import { analisarImagemNoNavegador } from './visionBrowser';

declare const __SUPABASE_URL__: string;
declare const __SUPABASE_KEY__: string;

interface Msg extends ChatMsg { id: string; atts?: Att[]; cards?: ToolCard[]; tools?: { name: string; done: boolean; arg?: string }[]; rating?: 1 | -1; error?: string; at: number; think?: string; took?: number }
interface Conv { id: string; title: string; updated: number; msgs: Msg[] }
interface Store { brain: Brain; backup?: Brain; search?: string; deep?: boolean; vision?: string; voice?: boolean; convs: Conv[]; current: string | null; session: Session | null; url: string; key: string }

const LS = 'rafa-chat';
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
function load(): Store {
  let j: Partial<Store> = {};
  try { j = JSON.parse(localStorage.getItem(LS) || '{}'); } catch { /* vazio */ }
  const q = new URLSearchParams(location.search);
  return { brain: j.brain || { url: q.get('brain') || '', model: q.get('model') || 'qwen2.5:7b' }, backup: j.backup || (q.get('reserva') ? { url: q.get('reserva')!, model: q.get('reserva_model') || 'qwen2.5:3b' } : { url: '', model: 'qwen2.5:3b' }), search: j.search || q.get('busca') || '', convs: j.convs || [], current: j.current || null, session: j.session || null, url: q.get('sb') || j.url || __SUPABASE_URL__, key: q.get('k') || j.key || __SUPABASE_KEY__ };
}
// imagens grandes e modelos 3D ficam só na memória (o armazenamento do navegador é pequeno)
const slim = (m: Msg): Msg => (m.atts ? { ...m, atts: m.atts.map(({ image, glb, ...a }) => a) } : m);
function persist(s: Store) {
  const data = (n: number) => JSON.stringify({ ...s, convs: s.convs.slice(0, n).map((c) => ({ ...c, msgs: c.msgs.map(slim) })) });
  try { localStorage.setItem(LS, data(100)); } catch { try { localStorage.setItem(LS, data(30)); } catch { /* cheio */ } }
}

const SUGGEST = [
  'Crie um vídeo vertical de 15 segundos de um dragão voando sobre uma cidade à noite',
  'Crie uma reunião chamada "Planejamento" para 4 pessoas',
  'Peça para o PC Xeon renderizar o projeto "dragão"',
  'Me explique de forma simples como funciona o treino de uma IA',
];

export function ChatApp() {
  const [st, setSt] = useState<Store>(load);
  const set = (fn: (s: Store) => Store) => setSt((s) => { const n = fn(s); persist(n); return n; });
  const cloud = useMemo(() => (st.url && st.key ? new Cloud({ url: st.url, key: st.key }, st.session, (session) => set((s) => ({ ...s, session }))) : null), [st.url, st.key, st.session?.access_token]); // eslint-disable-line react-hooks/exhaustive-deps
  const cloudRef = useRef(cloud); cloudRef.current = cloud;
  const searchRef = useRef(st.search || ''); searchRef.current = st.search || '';
  const imgRef = useRef<string | null>(null);
  const curRef = useRef<Msg | null>(null);
  const baseRef = useRef<Msg[]>([]);
  const tools = useMemo(() => [
    ...makeTools(() => cloudRef.current, () => searchRef.current, () => imgRef.current),
    ...makeSiteTools(() => cloudRef.current, () => lastHtmlBlock([...baseRef.current.map((m) => m.content), curRef.current?.content || ''].join('\n\n'))),
  ], []);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [modal, setModal] = useState<null | 'brain' | 'login' | 'skills' | 'memory' | 'sites'>(null);
  const [status, setStatus] = useState<'?' | 'ok' | 'off'>('?');
  const [active, setActive] = useState<'main' | 'backup' | null>(null); // quem está respondendo: PC ou reserva
  const [editing, setEditing] = useState<string | null>(null);
  const [pending, setPending] = useState<(Att & { loading?: boolean })[]>([]);
  const [drag, setDrag] = useState(false);
  const [mic, setMic] = useState<null | (() => void)>(null);
  const [micErr, setMicErr] = useState('');
  const [speaking, setSpeaking] = useState<string | null>(null);
  const viaVoice = useRef(false);
  const startMic = () => {
    if (mic) { mic(); return; }
    stopSpeaking(); setSpeaking(null); setMicErr('');
    const stop = listen({
      text: (t) => setInput(t),
      end: (t) => { setMic(null); if (t) { viaVoice.current = true; send(t); } },
      error: (m) => { setMic(null); if (m) setMicErr(m); },
    });
    setMic(() => stop);
  };
  const fileIn = useRef<HTMLInputElement>(null);
  const addFiles = (files: File[]) => {
    for (const f of files.slice(0, 10)) {
      const tmp = { id: Math.random().toString(36).slice(2), name: f.name || 'imagem colada.png', kind: 'outro' as const, size: f.size, loading: true };
      setPending((p) => [...p, tmp].slice(-10));
      readAttachment(f.name ? f : new File([f], tmp.name, { type: f.type })).then((a) => setPending((p) => p.map((x) => (x.id === tmp.id ? a : x))));
    }
  };
  const abort = useRef<AbortController | null>(null);
  const learned = useRef('');
  const list = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const conv = st.convs.find((c) => c.id === st.current) || null;

  useEffect(() => {
    if (location.hash.includes('access_token') && cloud?.takeSessionFromHash(location.hash)) history.replaceState(null, '', location.pathname);
  }, [cloud]);
  const backup = st.backup?.url ? st.backup : null;
  // cérebro UNIVERSAL: quem não configurou nada usa o PC do Rafa (e a nuvem se o PC estiver desligado) pela função "cerebro"
  const universal: Brain | null = !st.brain.url && !backup && st.url ? { url: `${st.url.replace(/\/+$/, '')}/functions/v1/cerebro`, model: st.brain.model || 'qwen2.5:7b' } : null;
  const signedIn = !!cloud?.signedIn;
  // reserva na nuvem do Ollama (função "cerebro" do Supabase): usa o login da pessoa como chave
  const keyed = async (b: Brain): Promise<Brain> => (/\/functions\/v1\/cerebro\/?$/.test(b.url) && cloud?.signedIn ? (await cloud.ensureFresh().catch(() => null), { ...b, key: cloud.session?.access_token, apikey: st.key }) : b);
  // Escolhe o cérebro: o PC primeiro; se estiver desligado, a reserva (Oracle). Confere de novo a cada minuto.
  useEffect(() => {
    let alive = true;
    const pick = async () => {
      if (st.brain.url) {
        const r = await testBrain(st.brain);
        if (!alive) return;
        if (r.ok) { setActive('main'); setStatus('ok'); learnedOf(st.brain).then((l) => { learned.current = l; }); return; }
      }
      if (backup) { const r = await testBrain(await keyed(backup)); if (!alive) return; if (r.ok) { setActive('backup'); setStatus('ok'); return; } }
      if (universal && signedIn) { const r = await testBrain(await keyed(universal)); if (!alive) return; if (r.ok) { setActive('main'); setStatus('ok'); return; } }
      if (alive) { setActive(null); setStatus('off'); }
    };
    pick();
    const t = setInterval(pick, 60000);
    return () => { alive = false; clearInterval(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [st.brain.url, st.brain.model, backup?.url, backup?.model, universal?.url, signedIn]);
  useEffect(() => { if (stick.current) list.current?.scrollTo({ top: list.current.scrollHeight }); });

  const patchConv = (id: string, fn: (c: Conv) => Conv) => set((s) => ({ ...s, convs: s.convs.map((c) => (c.id === id ? fn(c) : c)).sort((a, b) => b.updated - a.updated) }));

  /** Sem cérebro: executa comandos diretos com as ferramentas. Devolve true se tratou a mensagem. */
  async function runOffline(convId: string, base: Msg[], note: string, always: boolean) {
    const lastUser = [...base].reverse().find((m) => m.role === 'user');
    const text = lastUser?.content || '';
    imgRef.current = [...base].reverse().flatMap((m) => (m.atts || []).filter((a) => a.kind === 'imagem' && a.image).map((a) => a.image!))[0] || null;
    const route = routeOffline(text, !!(imgRef.current && lastUser?.atts?.some((a) => a.kind === 'imagem')));
    if (!route && !always) return false;
    const msg: Msg = { id: uid(), role: 'assistant', content: '', at: Date.now(), cards: [], tools: [] };
    const show = (m: Msg) => patchConv(convId, (c) => ({ ...c, updated: Date.now(), msgs: [...base, m] }));
    if (!route) { show({ ...msg, content: `${note}${OFFLINE_HELP}` }); return true; }
    const tool = tools.find((x) => x.name === route.tool)!;
    show({ ...msg, tools: [{ name: tool.name, done: false }] });
    try {
      const out = await tool.run(route.args);
      show({ ...msg, content: `${note}${out.text}`, tools: [{ name: tool.name, done: true }], cards: out.card ? [out.card] : [] });
    } catch (e) { show({ ...msg, content: note, error: (e as Error).message, tools: [{ name: tool.name, done: true }] }); }
    return true;
  }

  async function run(convId: string, base: Msg[], nudge = false): Promise<void> {
    if (!st.brain.url && !backup && !(universal && signedIn)) {
      setBusy(true);
      try { await runOffline(convId, base, universal && cloud ? '**Entre na sua conta** (botão "Entrar") para conversar com a IA — ela usa o cérebro do Rafa sem você configurar nada.\n\n' : '', true); } finally { setBusy(false); }
      return;
    }
    // ordem de tentativa: quem respondeu por último primeiro; se falhar antes de começar a responder, passa para o outro
    const order: { b: Brain; who: 'main' | 'backup' }[] = [];
    if (active !== 'backup' && st.brain.url) order.push({ b: st.brain, who: 'main' });
    if (backup) order.push({ b: await keyed(backup), who: 'backup' });
    if (active === 'backup' && st.brain.url) order.push({ b: st.brain, who: 'main' });
    if (!order.length && universal) order.push({ b: await keyed(universal), who: 'main' });
    const aid = uid();
    let cur: Msg = { id: aid, role: 'assistant', content: '', at: Date.now(), cards: [], tools: [] };
    baseRef.current = base;
    const push = () => { curRef.current = cur; patchConv(convId, (c) => ({ ...c, updated: Date.now(), msgs: [...base, ...done, cur] })); };
    const done: Msg[] = [];
    stick.current = true;
    setBusy(true);
    const ac = new AbortController(); abort.current = ac;
    try {
      // imagens: o modelo de visão do PC descreve antes (assim qualquer cérebro "enxerga", e as ferramentas continuam valendo)
      const lastU = [...base].reverse().find((m) => m.role === 'user');
      const toSee = (lastU?.atts || []).filter((a) => a.kind === 'imagem' && !a.text && a.image);
      const viaCloud = !!(cloud?.signedIn && st.url);
      if (toSee.length) {
        const vision = st.vision || 'gemma3:4b';
        // 1º a nuvem (função "visao", não precisa do PC); se não der, o modelo de visão do PC
        const see = async (img: string) => {
          const errs: string[] = [];
          if (viaCloud) {
            try { await cloud!.ensureFresh().catch(() => null); return await describeImageCloud(`${st.url.replace(/\/+$/, '')}/functions/v1/visao`, cloud!.session!.access_token, st.key, img, lastU!.content, ac.signal); }
            catch (e) { if ((e as Error).name === 'AbortError') throw e; errs.push((e as Error).message); }
          }
          if (order.length) {
            try { return await describeImage(order[0].b, vision, img, lastU!.content, ac.signal); }
            catch (e) { if ((e as Error).name === 'AbortError') throw e; errs.push(`no PC: ${(e as Error).message}`); }
          }
          // 3º o olho embutido no navegador: não depende de login, do PC nem de chave
          try {
            return await describeImageLocal(img, (pct, what) => {
              cur = { ...cur, tools: (cur.tools || []).map((t) => (t.name === 'ver_imagem' && !t.done ? { ...t, arg: `${what}${pct != null ? ` ${pct}%` : ''}` } : t)) }; push();
            }, ac.signal);
          } catch (e) { if ((e as Error).name === 'AbortError') throw e; errs.push(`no navegador: ${(e as Error).message}`); }
          throw new Error(errs.join(' · '));
        };
        // análise instantânea por Canvas (cores exatas, silhueta, contornos): sempre roda e vai junto
        const canvasInfo = async (img: string) => { try { return (await analisarImagemNoNavegador(img)).resumoTexto; } catch { return ''; } };
        for (const a of toSee) {
          cur = { ...cur, tools: [...(cur.tools || []), { name: 'ver_imagem', done: false, arg: a.name }] }; push();
          const quick = await canvasInfo(a.image!);
          try { const d = await see(a.image!); a.text = quick ? `${d}\n\n${quick}` : d; }
          catch (e) {
            if ((e as Error).name === 'AbortError') throw e;
            if (quick) { a.text = `(Só a análise local de cores e formas: nenhum modelo de visão disponível agora — diga isso se precisar de detalhes do conteúdo.)\n${quick}`; cur = { ...cur, cards: [...(cur.cards || []), { kind: 'erro', title: 'Vi só cores e formas (os modelos de visão falharam)', detail: (e as Error).message }] }; }
            else { a.error = (e as Error).message; cur = { ...cur, cards: [...(cur.cards || []), { kind: 'erro', title: 'Não consegui ver a imagem', detail: (e as Error).message }] }; }
          }
          cur = { ...cur, tools: (cur.tools || []).map((t) => (t.name === 'ver_imagem' && !t.done ? { ...t, done: true } : t)) }; push();
        }
        patchConv(convId, (c) => ({ ...c, msgs: c.msgs.map((m) => (m.id === lastU!.id ? { ...m, atts: [...(m.atts || [])] } : m)) }));
      }
      // memória de longo prazo: traz o que a IA já sabe sobre o assunto (silencioso; se não der, segue sem)
      let mem = '';
      if (cloud?.signedIn && lastU?.content) {
        try {
          // o que combina com a pergunta + as preferências (valem sempre)
          const [hit, pref] = await Promise.race([Promise.all([
            cloud.rpc<Mem[]>('memory_search', { q: lastU.content, n: 6 }),
            cloud.select<Mem>('memories', 'select=id,kind,content,ref,updated_at,created_at,source&kind=eq.preferencia&order=updated_at.desc&limit=5').catch(() => [] as Mem[]),
          ]), new Promise<never>((_, rej) => setTimeout(() => rej(new Error('lento')), 2500))]);
          const rows = [...pref, ...hit].filter((m, i, a) => a.findIndex((x) => x.id === m.id) === i);
          if (rows?.length) mem = '\n\n### Memória de longo prazo (o que você já sabe; use se for relevante, sem citar que é "memória")\n' + rows.map((m) => `- ${m.content}`).join('\n');
        } catch { /* sem memória instalada ou offline */ }
      }
      // modo rápido: pede para modelos que pensam (qwen3, deepseek-r1…) responderem direto, sem o raciocínio longo
      const history: ChatMsg[] = [{ role: 'system', content: SYSTEM + skillsPrompt() + (learned.current ? '\n\n' + learned.current : '') + mem + (st.deep ? '' : '\n\nModo rápido: responda direto, sem raciocínio longo. /no_think') + (nudge ? '\n\nIMPORTANTE: a resposta anterior saiu em outro idioma por engano. Responda SOMENTE em português do Brasil.' : '') }, ...base.filter((m) => !m.error).map(({ role, content, tool_calls, tool_call_id, name, atts }) => ({ role, content: atts?.length ? `${content}\n\n${attContext(atts)}` : content, ...(tool_calls ? { tool_calls } : {}), ...(tool_call_id ? { tool_call_id, name } : {}) }))];
      // última imagem da conversa (para imagem_para_3d)
      imgRef.current = [...base].reverse().flatMap((m) => (m.atts || []).filter((a) => a.kind === 'imagem' && a.image).map((a) => a.image!))[0] || null;
      // pedido de PROGRAMA (calculadora, site, jogo…): tira a calculadora de contas desta vez e lembra o modelo de escrever o código
      const coding = wantsCode(lastU?.content || '');
      const turnTools = coding ? tools.filter((t) => t.name !== 'calcular') : tools;
      if (imgRef.current && lastU?.atts?.some((a) => a.kind === 'imagem') && /\b3d\b|modelo|tridimension|refer[eê]ncia|escultur/i.test(lastU.content)) history[0] = { ...history[0], content: history[0].content + '\n\nA pessoa anexou uma imagem e quer um 3D dela: chame imagem_para_3d (não criar_3d).' };
      if (coding) history[0] = { ...history[0], content: history[0].content + '\n\nA pessoa quer um PROGRAMA. Escreva o código completo e funcionando (para algo com tela: um único arquivo em bloco ```html com CSS e JavaScript juntos). Não faça contas de exemplo: entregue o programa. Se for um SITE, página ou loja para colocar no ar, depois do bloco html chame publicar_site.' };
      let pending = '';
      let timer: ReturnType<typeof setTimeout> | null = null;
      let added: ChatMsg[] = [];
      for (let i = 0; i < order.length; i++) {
        const { b, who } = order[i];
        try {
          if (who === 'backup' && order[0].who === 'main' && i > 0) cur = { ...cur, content: '_(PC desligado — respondeu a reserva na nuvem.)_\n\n' };
          added = await converse(b, history, turnTools, {
        think: (t) => { cur = { ...cur, think: (cur.think || '') + t }; if (!timer) timer = setTimeout(() => { cur = { ...cur, content: cur.content + pending }; pending = ''; timer = null; push(); }, 40); },
        token: (t) => { pending += t; if (!timer) timer = setTimeout(() => { cur = { ...cur, content: cur.content + pending }; pending = ''; timer = null; push(); }, 40); },
        toolStart: (name, args) => { const arg = String(args.consulta || args.url || args.pedido || args.expressao || args.nome || args.detalhes || '').slice(0, 120); cur = { ...cur, content: cur.content + pending, tools: [...(cur.tools || []), { name, done: false, arg }] }; pending = ''; push(); },
        toolEnd: (name, out) => { cur = { ...cur, tools: (cur.tools || []).map((t) => (t.name === name && !t.done ? { ...t, done: true } : t)), cards: out.card ? [...(cur.cards || []), out.card] : cur.cards }; push(); },
          }, ac.signal);
          setActive(who);
          break;
        } catch (e) {
          const started = cur.content.replace(/^_\(PC desligado[^\n]*\n\n/, '') || pending || (cur.tools || []).length;
          if ((e as Error).name === 'AbortError' || started || i === order.length - 1) throw e;
        }
      }
      if (timer) clearTimeout(timer);
      // guarda as mensagens de ferramenta no histórico (o modelo precisa delas no próximo turno); mostra só o texto final
      const visible = added.filter((m) => m.role === 'assistant');
      const hidden = added.filter((m) => m.role !== 'assistant' || m.tool_calls);
      const note = cur.content.match(/^_\(PC desligado[^\n]*\n\n/)?.[0] || '';
      const final: Msg = { ...cur, took: Date.now() - cur.at, content: note + visible.map((m) => m.content).filter(Boolean).join('\n\n') };
      // o modelo "escorregou" para chinês/japonês sem a pessoa pedir: refaz uma vez, pedindo português
      const lastUser = [...base].reverse().find((m) => m.role === 'user')?.content || '';
      const cjk = (t: string) => (t.match(/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/g) || []).length;
      if (!nudge && cjk(final.content) > 20 && cjk(final.content) > final.content.length * 0.08 && !cjk(lastUser)) {
        patchConv(convId, (c) => ({ ...c, msgs: base }));
        setBusy(false); abort.current = null;
        return run(convId, base, true);
      }
      patchConv(convId, (c) => ({ ...c, updated: Date.now(), msgs: [...base, ...hidden.map((m) => ({ ...m, id: uid(), at: Date.now(), hidden: true } as Msg & { hidden: boolean })), final] }));
      setStatus('ok');
      if ((st.voice || viaVoice.current) && final.content && canSpeak()) { setSpeaking(final.id); speak(final.content, () => setSpeaking((x) => (x === final.id ? null : x))); }
      viaVoice.current = false;
    } catch (e) {
      if ((e as Error).name === 'AbortError') { cur = { ...cur, content: cur.content + ' …' }; push(); }
      else {
        setStatus('off');
        // cérebro desligado: se for um comando direto, faz mesmo assim
        if (!cur.content && !(cur.tools || []).length && await runOffline(convId, base, '_(Cérebro desligado — fiz pelo modo sem cérebro.)_\n\n', false)) return;
        cur = { ...cur, error: explain(e) }; push();
      }
    } finally { setBusy(false); abort.current = null; }
  }

  function send(text = input) {
    const atts = pending.filter((a) => !a.loading && !a.error);
    const t = text.trim() || (atts.length ? (atts.some((a) => a.kind === 'imagem') ? 'O que tem nesta imagem?' : 'Analise o anexo.') : '');
    if (!t || busy || pending.some((a) => a.loading)) return;
    setInput(''); setPending([]); stopSpeaking(); setSpeaking(null);
    const m: Msg = { id: uid(), role: 'user', content: t, at: Date.now(), ...(atts.length ? { atts } : {}) };
    let id = conv?.id;
    if (!id) {
      id = uid();
      const c: Conv = { id, title: (text.trim() || atts[0]?.name || t).slice(0, 48), updated: Date.now(), msgs: [m] };
      set((s) => ({ ...s, current: c.id, convs: [c, ...s.convs] }));
      run(id, [m]);
    } else {
      const base = [...conv!.msgs, m];
      patchConv(id, (c) => ({ ...c, msgs: base, updated: Date.now() }));
      run(id, base);
    }
  }
  const regenerate = () => {
    if (!conv || busy) return;
    const lastUser = [...conv.msgs].reverse().findIndex((m) => m.role === 'user');
    if (lastUser < 0) return;
    const base = conv.msgs.slice(0, conv.msgs.length - lastUser);
    run(conv.id, base);
  };
  const editAndResend = (mid: string, text: string) => {
    if (!conv) return;
    const i = conv.msgs.findIndex((m) => m.id === mid);
    const base = [...conv.msgs.slice(0, i), { ...conv.msgs[i], content: text.trim(), at: Date.now() }];
    setEditing(null);
    patchConv(conv.id, (c) => ({ ...c, msgs: base }));
    run(conv.id, base);
  };
  const rate = async (m: Msg, r: 1 | -1, note?: string) => {
    if (!conv) return;
    patchConv(conv.id, (c) => ({ ...c, msgs: c.msgs.map((x) => (x.id === m.id ? { ...x, rating: r } : x)) }));
    const i = conv.msgs.findIndex((x) => x.id === m.id);
    const prompt = [...conv.msgs.slice(0, i)].reverse().find((x) => x.role === 'user')?.content || '';
    // vira dado de treino (painel → Aprendizado; exportação JSONL)
    if (cloud?.signedIn) {
      await cloud.insert('learning_events', [{ local_key: `chat:${m.id}`, app: 'rafa-chat', mode: 'chat', prompt: prompt.slice(0, 4000), summary: m.content.slice(0, 4000), rating: r, note: note || null, tags: [] }], { upsert: true, onConflict: 'local_key' }).catch(() => {});
    }
  };

  const visible = (conv?.msgs || []).filter((m) => !(m as Msg & { hidden?: boolean }).hidden && m.role !== 'tool');
  const lastAssistant = [...visible].reverse().find((m) => m.role === 'assistant');

  return (
    <div className={'chat ' + (drawer ? 'drawer' : '')}>
      <aside className="side" aria-label="Conversas">
        <div className="sideh"><span className="brand"><span className="logo"><I n="chat" s={16} /></span>Rafa AI</span><button className="ib only-sm" onClick={() => setDrawer(false)} aria-label="Fechar menu"><I n="close" /></button></div>
        <button className="newc" onClick={() => { set((s) => ({ ...s, current: null })); setDrawer(false); }} data-testid="new-chat"><I n="plus" s={18} /> Nova conversa</button>
        <div className="convs" data-testid="conv-list">
          {st.convs.map((c) => (
            <div key={c.id} className={'conv ' + (c.id === st.current ? 'on' : '')}>
              <button className="ct" onClick={() => { set((s) => ({ ...s, current: c.id })); setDrawer(false); }}>{c.title}</button>
              <button className="ib small" aria-label="Apagar conversa" onClick={() => set((s) => ({ ...s, convs: s.convs.filter((x) => x.id !== c.id), current: s.current === c.id ? null : s.current }))}><I n="close" s={14} /></button>
            </div>
          ))}
        </div>
        <div className="sidef">
          <button className="sidelink" onClick={() => { setModal(cloud?.signedIn ? 'sites' : 'login'); setDrawer(false); }} data-testid="sites-btn">🌐 Meus sites (WordPress)</button>
          <button className="sidelink" onClick={() => { setModal(cloud?.signedIn ? 'memory' : 'login'); setDrawer(false); }} data-testid="memory-btn">🧠 Memória da IA</button>
          <a className="sidelink" href="/meet">Meet Flare</a><a className="sidelink" href="/">Rafa Studio</a><a className="sidelink" href="/admin.html">Painel</a>
          {cloud?.signedIn ? <button className="sidelink" onClick={() => cloud.signOut()} data-testid="chat-logout">Sair ({cloud.session?.email})</button>
            : <button className="sidelink" onClick={() => setModal('login')} data-testid="chat-login">Entrar</button>}
        </div>
      </aside>
      <div className="scrim" onClick={() => setDrawer(false)} />
      <main className="main">
        <header className="top">
          <button className="ib only-sm" onClick={() => setDrawer(true)} aria-label="Conversas"><I n="more" /></button>
          <button className={'brainb mode ' + (st.deep ? 'deep' : '')} onClick={() => set((s) => ({ ...s, deep: !s.deep }))} data-testid="mode-btn" title={st.deep ? 'Pensar: mais lento, raciocina antes de responder. Clique para o modo rápido.' : 'Rápido: responde direto. Clique para ela pensar antes (mais lento, melhor em problemas difíceis).'}>{st.deep ? '🧠 Pensar' : '⚡ Rápido'}</button>
          {canSpeak() && <button className={'brainb mode ' + (st.voice ? 'deep' : '')} onClick={() => { if (st.voice) stopSpeaking(); set((s) => ({ ...s, voice: !s.voice })); }} data-testid="voice-btn" title={st.voice ? 'Lendo as respostas em voz alta. Clique para desligar.' : 'Ler as respostas em voz alta'}>{st.voice ? '🔊 Voz' : '🔈 Voz'}</button>}
          <button className="brainb" onClick={() => setModal('skills')} data-testid="skills-btn" title="Skills">Skills</button>
          <button className="brainb" onClick={() => setModal('brain')} data-testid="brain-btn"><span className={'dot ' + status} />{active === 'backup' && backup ? `reserva · ${backup.model}` : st.brain.url ? st.brain.model : backup ? `reserva · ${backup.model}` : 'Conectar cérebro'}</button>
        </header>
        <div className="msgs" ref={list} onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; }} data-testid="messages">
          {!visible.length && (
            <div className="empty">
              <span className="logo"><I n="chat" s={30} /></span>
              <h1>Como posso ajudar?</h1>
              <p className="muted">Converso, crio vídeos, reuniões e mando tarefas para os seus PCs.</p>
              <div className="sugs">{SUGGEST.map((s) => <button key={s} onClick={() => send(s)}>{s}</button>)}</div>
            </div>
          )}
          {visible.map((m) => (
            <div key={m.id} className={'row ' + m.role} data-testid={'msg-' + m.role}>
              {m.role === 'user' ? (
                editing === m.id ? <EditBox text={m.content} onCancel={() => setEditing(null)} onSave={(t) => editAndResend(m.id, t)} />
                  : <div className="bubble">{!!m.atts?.length && <Atts atts={m.atts} />}<p>{m.content}</p><button className="edit" onClick={() => setEditing(m.id)} aria-label="Editar mensagem" disabled={busy}>editar</button></div>
              ) : (
                <><span className="aav" aria-hidden="true"><I n="chat" s={17} /></span><div className="answer">
                  <Thinking m={m} live={busy && m === visible[visible.length - 1] && !m.error} />
                  {m.content && <Markdown text={m.content} />}
                  {(m.cards || []).map((c, i) => <CardView key={i} c={c} />)}
                  {m.error && <div className="err" role="alert" data-testid="chat-error">{m.error} <button className="link" onClick={() => setModal('brain')}>Configurar</button></div>}
                  {!busy && m.content && <Actions m={m} last={m === lastAssistant} onCopy={() => navigator.clipboard.writeText(m.content)} onRegen={regenerate} onRate={rate}
                    speaking={speaking === m.id} onSpeak={canSpeak() ? () => { if (speaking === m.id) { stopSpeaking(); setSpeaking(null); } else { setSpeaking(m.id); speak(m.content, () => setSpeaking((x) => (x === m.id ? null : x))); } } : undefined} />}
                </div></>
              )}
            </div>
          ))}
        </div>
        {!!pending.length && (
          <div className="pend" data-testid="pending">
            {pending.map((a) => (
              <div key={a.id} className={'pchip ' + (a.error ? 'bad' : '')} title={a.error || a.name} data-testid="pending-att">
                {a.thumb ? <img src={a.thumb} alt="" /> : <span className="pico">{a.loading ? <span className="tspin sm" /> : ICON[a.kind]}</span>}
                <span className="pname">{a.name}<small>{a.loading ? 'lendo…' : a.error ? a.error : a.kind === 'imagem' ? 'imagem' : a.truncated ? `${a.kind} · grande, vou ler o começo` : a.kind}</small></span>
                <button type="button" className="ib small" aria-label={`Tirar ${a.name}`} onClick={() => setPending((p) => p.filter((x) => x.id !== a.id))}><I n="close" s={14} /></button>
              </div>
            ))}
          </div>
        )}
        <form className={'composer ' + (drag ? 'drag' : '')} onSubmit={(e) => { e.preventDefault(); send(); }}
          onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setDrag(true); } }} onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); addFiles([...e.dataTransfer.files]); }}>
          <input ref={fileIn} type="file" multiple accept={ACCEPT} hidden onChange={(e) => { addFiles([...(e.target.files || [])]); e.target.value = ''; }} data-testid="file-input" />
          <button type="button" className="attb" onClick={() => fileIn.current?.click()} aria-label="Anexar arquivo ou imagem" title="Anexar imagem, PDF, Word, Excel, PowerPoint, texto, código ou modelo 3D (ou cole/arraste aqui)" data-testid="attach-btn"><I n="plus" s={20} /></button>
          <textarea value={input} onChange={(e) => setInput(e.target.value)} placeholder="Pergunte, cole uma imagem ou anexe um arquivo" rows={1} data-testid="chat-input"
            onPaste={(e) => { const fs = [...e.clipboardData.files]; if (fs.length) { e.preventDefault(); addFiles(fs); } }}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !(e.nativeEvent as KeyboardEvent).isComposing) { e.preventDefault(); send(); } }}
            ref={(el) => { if (el) { el.style.height = 'auto'; el.style.height = Math.min(200, el.scrollHeight) + 'px'; } }} />
          {canListen() && !busy && <button type="button" className={'micb ' + (mic ? 'on' : '')} onClick={startMic} aria-label={mic ? 'Parar de ouvir' : 'Falar'} title={mic ? 'Ouvindo… clique para parar' : 'Falar em vez de digitar'} data-testid="mic-btn"><I n={mic ? 'micOff' : 'mic'} s={19} /></button>}
          {busy ? <button type="button" className="sendb stop" onClick={() => abort.current?.abort()} aria-label="Parar" data-testid="chat-stop"><span /></button>
            : <button className="sendb" disabled={(!input.trim() && !pending.some((a) => !a.error && !a.loading)) || pending.some((a) => a.loading)} aria-label="Enviar" data-testid="chat-send"><I n="send" s={18} /></button>}
        </form>
        {micErr && <p className="foot err" role="alert" data-testid="mic-err">{micErr}</p>}
        {mic && <p className="foot listening" data-testid="listening">🎙️ Ouvindo… fale e eu envio quando você parar.</p>}
        <p className="foot muted">O Rafa AI roda nos seus PCs e pode errar. Tarefas nos PCs só rodam depois da sua confirmação.</p>
      </main>
      {modal === 'brain' && <BrainModal cloudUrl={st.url ? `${st.url.replace(/\/+$/, '')}/functions/v1/cerebro` : ''} keyed={keyed} brain={st.brain} backup={st.backup || { url: '', model: 'qwen2.5:3b' }} search={st.search || ''} vision={st.vision || 'gemma3:4b'} onVision={(v) => set((s) => ({ ...s, vision: v }))} onClose={() => setModal(null)} onSave={(b, r, q) => { set((s) => ({ ...s, brain: b, backup: r, search: q })); setModal(null); }} />}
      {modal === 'skills' && <SkillsModal onClose={() => setModal(null)} />}
      {modal === 'memory' && cloud && <MemoryModal cloud={cloud} onClose={() => setModal(null)} />}
      {modal === 'sites' && cloud && <SitesModal cloud={cloud} onClose={() => setModal(null)} onAsk={(t) => { setModal(null); send(t); }} />}
      {modal === 'login' && cloud && <LoginModal cloud={cloud} onClose={() => setModal(null)} />}
    </div>
  );
}

const LABEL: Record<string, string> = { usar_skill: 'Lendo a skill', calcular: 'Calculando', lembrar: 'Guardando na memória', recordar: 'Lembrando', esquecer: 'Esquecendo', ver_imagem: 'Olhando a imagem', pesquisar_web: 'Pesquisando na web', ler_pagina: 'Lendo a página', criar_3d: 'Gerando o modelo 3D', criar_video: 'Criando o vídeo', criar_reuniao: 'Criando a reunião', tarefa_no_pc: 'Enviando tarefa para o PC' };

const ICON: Record<string, string> = { imagem: '🖼️', pdf: '📕', documento: '📄', planilha: '📊', apresentacao: '📽️', texto: '📝', '3d': '🧊', outro: '📎' };
function Atts({ atts }: { atts: Att[] }) {
  return (
    <div className="atts" data-testid="msg-atts">
      {atts.map((a) => a.kind === 'imagem' && (a.image || a.thumb)
        ? <a key={a.id} className="aimg" href={a.image || a.thumb} target="_blank" rel="noreferrer" title={a.text ? 'Visto pela IA: ' + a.text.slice(0, 300) : a.name}><img src={a.thumb || a.image} alt={a.name} /></a>
        : a.kind === '3d' && a.glb ? <div key={a.id} className="a3d"><Viewer3D bytes={a.glb} name={a.name} height={220} /></div>
        : <span key={a.id} className={'achip ' + (a.error ? 'bad' : '')} title={a.error || (a.truncated ? 'Arquivo grande: a IA leu só o começo' : a.name)}>{ICON[a.kind]} {a.name}</span>)}
    </div>
  );
}

/** Painel "pensando": mostra que a IA está trabalhando (etapas, tempo e o raciocínio, quando o modelo pensa). */
function Thinking({ m, live }: { m: Msg; live: boolean }) {
  const [, tick] = useState(0);
  const [open, setOpen] = useState<boolean | null>(null);
  useEffect(() => { if (!live) return; const i = setInterval(() => tick((x) => x + 1), 500); return () => clearInterval(i); }, [live]);
  const steps = m.tools || [];
  if (!live && !steps.length && !m.think) return null;
  const secs = Math.max(0, Math.round(((live ? Date.now() : m.at + (m.took || 0)) - m.at) / 1000));
  const runningTool = steps.find((t) => !t.done);
  const now = runningTool ? LABEL[runningTool.name] || runningTool.name : m.content ? 'Escrevendo a resposta' : m.think ? 'Raciocinando' : 'Pensando';
  const show = open ?? live;
  return (
    <div className={'think ' + (live ? 'live' : '')} data-testid="thinking">
      <button className="thead" onClick={() => setOpen(!show)} aria-expanded={show}>
        {live ? <span className="tspin" aria-hidden="true" /> : <span className="tok">✓</span>}
        <span>{live ? `${now}…` : `Pensou por ${secs}s`}</span>
        {live && <span className="muted small">{secs}s</span>}
        <span className="chev" aria-hidden="true">{show ? '▾' : '▸'}</span>
      </button>
      {show && (
        <div className="tbody">
          {steps.map((t, i) => <div key={i} className={'tstep ' + (t.done ? 'done' : '')} data-testid="tool-chip">{t.done ? '✓' : <span className="tspin sm" />}<span>{LABEL[t.name] || t.name}{t.arg ? <em> — {t.arg}</em> : null}</span></div>)}
          {m.think && <div className="tthink">{m.think.trim()}</div>}
          {live && !steps.length && !m.think && <div className="tstep"><span className="typing" aria-label="pensando"><i /><i /><i /></span><span className="muted">Lendo o seu pedido e montando a resposta</span></div>}
        </div>
      )}
    </div>
  );
}

function Model3dCard({ c }: { c: ToolCard }) {
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [name, setName] = useState('modelo.glb');
  useEffect(() => {
    let alive = true;
    if (c.img) import('./img3d').then(({ imageTo3d }) => imageTo3d(c.img!, { espessura: Number(c.pedido) || 0.45, nome: c.title.replace(/^3D da imagem: /, '') })).then((r) => { if (alive) { setBytes(r.bytes); setName(`${c.title.replace(/^3D da imagem: /, '').replace(/\W+/g, '-') || 'modelo'}.glb`); } }).catch(() => {});
    else generateInBrowser(c.pedido || c.detail || '', c.tipo).then((r) => { if (alive) { setBytes(r.bytes); setName(`${r.spec.kind}${r.spec.color ? '-' + r.spec.color : ''}.glb`); } });
    return () => { alive = false; };
  }, [c.pedido, c.detail, c.tipo, c.img]);
  return (
    <div className="card modelo3d" data-testid="tool-card">
      <b>{c.title}</b>
      {bytes ? <Viewer3D bytes={bytes} name={name} height={300} /> : <p>Gerando…</p>}
    </div>
  );
}

function CardView({ c }: { c: ToolCard }) {
  if (c.kind === 'skill') return <div className="skillchip" data-testid="skill-chip">Usando a skill <b>{c.title}</b></div>;
  if (c.kind === 'modelo3d') return <Model3dCard c={c} />;
  if (c.kind === 'memoria') return <div className="memchip" data-testid="memory-chip" title={c.detail}>🧠 {c.title}{c.detail ? <span> — {c.detail.slice(0, 140)}</span> : null}</div>;
  if (c.kind === 'fontes') return (
    <div className="card fontes" data-testid="tool-card">
      <b>{c.title}</b>{c.detail && <p>{c.detail}</p>}
      {!!c.links?.length && <ol className="srcs">{c.links.map((l, i) => <li key={i}><a href={l.url} target="_blank" rel="noreferrer noopener">{l.title}</a><span className="muted small">{(() => { try { return new URL(l.url).hostname.replace(/^www\./, ''); } catch { return ''; } })()}</span></li>)}</ol>}
    </div>
  );
  if (c.kind === 'calc') return <div className="card calc" data-testid="tool-card">{c.detail && <p>{c.detail}</p>}<b data-testid="calc-result">{c.title}</b></div>;
  return (
    <div className={'card ' + c.kind} data-testid="tool-card">
      <b>{c.title}</b>{c.detail && <p>{c.detail}</p>}
      {!!c.links?.length && <ul className="srcs">{c.links.map((l, i) => <li key={i}><a href={l.url} target="_blank" rel="noreferrer noopener">{l.title}</a></li>)}</ul>}
      {c.href && <a className="btn primary small" href={c.href} target="_blank" rel="noreferrer">{c.cta || 'Abrir'}</a>}
    </div>
  );
}

function Actions({ m, last, onCopy, onRegen, onRate, onSpeak, speaking }: { m: Msg; last: boolean; onCopy: () => void; onRegen: () => void; onRate: (m: Msg, r: 1 | -1, note?: string) => void; onSpeak?: () => void; speaking?: boolean }) {
  const [why, setWhy] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  return (
    <>
      <div className="acts">
        <button onClick={() => { onCopy(); setCopied(true); setTimeout(() => setCopied(false), 1200); }} aria-label="Copiar resposta">{copied ? 'Copiado' : 'Copiar'}</button>
        {onSpeak && <button onClick={onSpeak} aria-label={speaking ? 'Parar de falar' : 'Ouvir a resposta'} data-testid="speak-btn">{speaking ? '⏹ Parar' : '🔈 Ouvir'}</button>}
        {last && <button onClick={onRegen} data-testid="regen">Refazer</button>}
        <button className={m.rating === 1 ? 'on' : ''} onClick={() => onRate(m, 1)} aria-label="Boa resposta" data-testid="rate-up">👍</button>
        <button className={m.rating === -1 ? 'on' : ''} onClick={() => setWhy('')} aria-label="Resposta ruim" data-testid="rate-down">👎</button>
      </div>
      {why !== null && (
        <form className="why" onSubmit={(e) => { e.preventDefault(); onRate(m, -1, why.trim()); setWhy(null); }}>
          <input className="in" autoFocus value={why} onChange={(e) => setWhy(e.target.value)} placeholder="O que ficou ruim? (ajuda no treino)" data-testid="rate-why" />
          <button className="btn small primary">Enviar</button>
        </form>
      )}
    </>
  );
}

function EditBox({ text, onSave, onCancel }: { text: string; onSave: (t: string) => void; onCancel: () => void }) {
  const [t, setT] = useState(text);
  return (
    <div className="editbox">
      <textarea className="in" value={t} onChange={(e) => setT(e.target.value)} rows={3} autoFocus data-testid="edit-input" />
      <div className="row2"><button className="btn small" onClick={onCancel}>Cancelar</button><button className="btn small primary" disabled={!t.trim()} onClick={() => onSave(t)} data-testid="edit-send">Enviar</button></div>
    </div>
  );
}

function BrainModal({ cloudUrl, keyed, brain, backup, search, vision, onVision, onSave, onClose }: { cloudUrl: string; keyed: (b: Brain) => Promise<Brain>; brain: Brain; backup: Brain; search: string; vision: string; onVision: (v: string) => void; onSave: (b: Brain, r: Brain, q: string) => void; onClose: () => void }) {
  const [vis, setVis] = useState(vision);
  const [b, setB] = useState(brain);
  const [q, setQ] = useState(search);
  const [r, setR] = useState(backup);
  const [test, setTest] = useState<Record<string, string>>({});
  const [models, setModels] = useState<string[]>([]);
  const check = async (which: 'pc' | 'reserva', x: Brain) => {
    setTest((t) => ({ ...t, [which]: 'Testando…' }));
    const res = await testBrain(which === 'reserva' ? await keyed(x) : x); setModels((m) => [...new Set([...m, ...res.models])]);
    setTest((t) => ({ ...t, [which]: res.ok ? `Conectado! Modelos: ${res.models.join(', ') || '(nenhum)'}${res.models.length && !res.models.includes(x.model) ? ` — "${x.model}" não está instalado.` : ''}` : res.error || 'Falhou' }));
  };
  return (
    <div className="mback" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-label="Cérebro da IA">
        <h2>Cérebro da IA</h2>
        <p className="muted small">Endereços do Ollama pelo Tailscale (HTTPS), ex.: <code>https://pc-amigo.seu-tailnet.ts.net</code>. Guias: <b>docs/PCS.md</b> e <b>docs/ORACLE.md</b>.</p>
        <h3 className="mh">PC (principal)</h3>
        <label>Endereço<input className="in" value={b.url} onChange={(e) => setB({ ...b, url: e.target.value.trim() })} placeholder="https://…ts.net" data-testid="brain-url" /></label>
        <label>Modelo<input className="in" value={b.model} onChange={(e) => setB({ ...b, model: e.target.value.trim() })} list="models" data-testid="brain-model" /></label>
        {test.pc && <p className="note" data-testid="brain-test">{test.pc}</p>}
        <button className="btn" onClick={() => check('pc', b)} disabled={!b.url} data-testid="brain-test-btn">Testar PC</button>
        <label>Modelo para ver imagens no PC <small className="muted small">(logado, a IA vê pela nuvem primeiro)</small><input className="in" value={vis} onChange={(e) => setVis(e.target.value.trim())} list="models" placeholder="gemma3:4b" data-testid="vision-model" /></label>
        <p className="muted small">Quando você manda uma imagem, este modelo do PC olha e descreve para o cérebro. Instale no PC com <code>ollama pull {vis || 'gemma3:4b'}</code>.</p>
        <h3 className="mh">Pesquisa própria, sem limite (opcional)</h3>
        <p className="muted small">Ponte no seu PC (com ou sem Docker) — guia em <b>pesquisa-local/LEIA-ME.md</b>. Vazio = usa a pesquisa do Ollama.</p>
        <label>Endereço<input className="in" value={q} onChange={(e) => setQ(e.target.value.trim())} placeholder="https://seu-pc.seu-tailnet.ts.net:8443" data-testid="search-url" /></label>
        {test.busca && <p className="note" data-testid="search-test">{test.busca}</p>}
        <button className="btn" disabled={!q} data-testid="search-test-btn" onClick={async () => {
          setTest((t) => ({ ...t, busca: 'Testando…' }));
          try { const r = await fetch(q.replace(/\/+$/, '') + '/search?max=1&q=teste', { signal: AbortSignal.timeout(20000) }); const j = await r.json(); setTest((t) => ({ ...t, busca: r.ok ? `Funcionando! ${j.results?.length ? 'Primeiro resultado: ' + j.results[0].title : 'Sem resultados para "teste" (a pesquisa pode estar começando).'}` : j.error || `Falhou (${r.status})` })); }
          catch { setTest((t) => ({ ...t, busca: 'Não consegui acessar. A janela da busca (ou o Docker) está aberta, o "tailscale serve" da porta 8443 foi feito e o Tailscale está ligado neste aparelho?' })); }
        }}>Testar pesquisa</button>
        <h3 className="mh">Reserva — usada quando o PC estiver desligado</h3>
        {cloudUrl && <div className="row2" style={{ justifyContent: 'flex-start' }}>
          <button className="btn small" type="button" onClick={() => setR({ url: cloudUrl, model: /cloud|gpt-oss|qwen3-coder|deepseek|kimi|glm|minimax/.test(r.model) ? r.model : 'gpt-oss:120b' })} data-testid="backup-cloud">☁️ Usar a nuvem do Ollama</button>
          <span className="muted small">grátis com limite de uso · precisa estar logado no chat</span>
        </div>}
        <label>Endereço<input className="in" value={r.url} onChange={(e) => setR({ ...r, url: e.target.value.trim() })} placeholder="nuvem do Ollama (botão acima) ou outro PC: https://….ts.net" data-testid="backup-url" /></label>
        <label>Modelo<input className="in" value={r.model} onChange={(e) => setR({ ...r, model: e.target.value.trim() })} list="models" data-testid="backup-model" /></label>
        {test.reserva && <p className="note" data-testid="backup-test">{test.reserva}</p>}
        <datalist id="models">{models.map((m) => <option key={m} value={m} />)}</datalist>
        <div className="row2">
          <button className="btn" onClick={() => check('reserva', r)} disabled={!r.url} data-testid="backup-test-btn">Testar reserva</button>
          <button className="btn primary" onClick={() => { onVision(vis || 'gemma3:4b'); onSave(b, r, q); }} disabled={(!b.url || !b.model) && (!r.url || !r.model)} data-testid="brain-save">Salvar</button>
        </div>
      </div>
    </div>
  );
}

const authMsg = (m: string) => /rate limit|429/i.test(m) ? 'O Supabase já mandou e-mails demais na última hora (limite do plano grátis). Entre com a senha, ou espere cerca de 1 hora para pedir outro link.'
  : /Invalid login|invalid_credentials|400/i.test(m) ? 'E-mail ou senha incorretos. Se você nunca criou senha, use a mesma conta do Meet Flare ou entre pelo link.'
  : /not confirmed/i.test(m) ? 'Confirme o e-mail primeiro (link que chegou na sua caixa de entrada).'
  : /Failed to fetch|NetworkError/i.test(m) ? 'Sem conexão com o servidor.' : m.replace(/^Supabase \d+: /, '');

function LoginModal({ cloud, onClose }: { cloud: Cloud; onClose: () => void }) {
  const [tab, setTab] = useState<'senha' | 'link'>('senha');
  const [email, setEmail] = useState(''); const [pass, setPass] = useState(''); const [code, setCode] = useState(''); const [sent, setSent] = useState(false); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>) => { setErr(''); setBusy(true); try { await fn(); } catch (e) { setErr(authMsg((e as Error).message)); } finally { setBusy(false); } };
  return (
    <div className="mback" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-label="Entrar">
        <h2>Entrar</h2>
        <p className="muted small">Use o e-mail liberado no painel. Serve a mesma conta do Meet Flare.</p>
        <div className="seg"><button className={tab === 'senha' ? 'on' : ''} onClick={() => { setTab('senha'); setErr(''); }} data-testid="login-tab-pass">Com senha</button><button className={tab === 'link' ? 'on' : ''} onClick={() => { setTab('link'); setErr(''); }} data-testid="login-tab-link">Link por e-mail</button></div>
        <input className="in" type="email" autoComplete="email" placeholder="seu@email.com" value={email} onChange={(e) => setEmail(e.target.value)} data-testid="login-email" />
        {tab === 'senha' ? (
          <form onSubmit={(e) => { e.preventDefault(); run(async () => { await cloud.signInPassword(email.trim(), pass); onClose(); }); }}>
            <input className="in" type="password" autoComplete="current-password" placeholder="Senha" value={pass} onChange={(e) => setPass(e.target.value)} data-testid="login-pass" style={{ marginTop: 10 }} />
            <button className="btn primary" disabled={!email || !pass || busy} data-testid="login-pass-btn">Entrar</button>
          </form>
        ) : !sent ? <button className="btn primary" disabled={!email || busy} onClick={() => run(async () => { await cloud.sendLogin(email.trim(), location.origin + '/chat'); setSent(true); })} data-testid="login-send">Enviar acesso</button>
          : <><input className="in" inputMode="numeric" placeholder="Código de 6 dígitos (se veio no e-mail)" value={code} onChange={(e) => setCode(e.target.value)} data-testid="login-code" style={{ marginTop: 10 }} />
            <button className="btn primary" disabled={code.length < 6 || busy} onClick={() => run(async () => { await cloud.verifyCode(email.trim(), code.trim()); onClose(); })} data-testid="login-verify">Entrar</button>
            <p className="muted small">Ou toque no link do e-mail neste aparelho.</p></>}
        {err && <p className="err" data-testid="login-err">{err}</p>}
      </div>
    </div>
  );
}

const KINDS: Record<string, string> = { preferencia: 'Preferência', fato: 'Fato', procedimento: 'Procedimento', projeto: 'Projeto', pesquisa: 'Pesquisa' };
/** O que a IA guardou na memória de longo prazo: ver, procurar, adicionar e apagar (cada pessoa só vê as próprias). */
function MemoryModal({ cloud, onClose }: { cloud: Cloud; onClose: () => void }) {
  const [list, setList] = useState<Mem[] | null>(null);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [add, setAdd] = useState(''); const [kind, setKind] = useState('fato');
  const load = () => (q.trim() ? cloud.rpc<Mem[]>('memory_search', { q, n: 20 }) : cloud.select<Mem>('memories', 'select=id,kind,content,source,ref,updated_at,created_at&order=updated_at.desc&limit=200'))
    .then((r) => { setList(r); setErr(''); })
    .catch((e) => { setList([]); setErr(/404|PGRST20/.test((e as Error).message) ? 'A memória ainda não foi instalada no banco (falta aplicar a atualização do Supabase).' : /401|403|42501/.test((e as Error).message) ? 'O seu e-mail não está liberado (lista allowed_emails).' : (e as Error).message); });
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="mback" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal wide" role="dialog" aria-label="Memória da IA" data-testid="memory-modal">
        <h2>🧠 Memória da IA</h2>
        <p className="muted small">O que a IA lembra entre conversas. Ela guarda quando você pede ("lembra que…") ou quando aprende algo útil numa pesquisa. Só você vê as suas memórias.</p>
        <form className="row2" style={{ justifyContent: 'stretch' }} onSubmit={(e) => { e.preventDefault(); load(); }}><input className="in" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Procurar na memória" data-testid="memory-search" /><button className="btn small">Procurar</button></form>
        {err && <p className="err">{err}</p>}
        <div className="memlist" data-testid="memory-list">
          {list === null ? <p className="muted">Carregando…</p> : !list.length && !err ? <p className="muted">Nada guardado ainda.</p> : list.map((m) => (
            <div key={m.id} className="memrow" data-testid="memory-row">
              <span className="memk">{KINDS[m.kind] || m.kind}</span>
              <span className="memt">{m.content}{m.ref && <a href={m.ref} target="_blank" rel="noreferrer noopener"> fonte</a>}<small className="muted"> · {new Date(m.updated_at).toLocaleDateString('pt-BR')}</small></span>
              <button className="ib small" aria-label="Apagar memória" title="Apagar" onClick={() => cloud.remove('memories', `id=eq.${m.id}`).then(load).catch((e) => setErr((e as Error).message))} data-testid="memory-del"><I n="close" s={14} /></button>
            </div>
          ))}
        </div>
        <form className="row2" style={{ justifyContent: 'stretch', marginTop: 10 }} onSubmit={(e) => { e.preventDefault(); if (!add.trim()) return; cloud.insert('memories', [{ content: add.trim().slice(0, 1000), kind, source: 'manual' }], { upsert: true, ignoreDuplicates: true }).then(() => { setAdd(''); load(); }).catch((er) => setErr((er as Error).message)); }}>
          <select className="in" style={{ width: 150 }} value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Tipo">{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <input className="in" style={{ flex: 1 }} value={add} onChange={(e) => setAdd(e.target.value)} placeholder="Ensinar algo à IA (ex.: meu PC tem uma RX 7600)" data-testid="memory-add" />
          <button className="btn small primary" disabled={!add.trim()}>Guardar</button>
        </form>
        <div className="row2"><button className="btn" onClick={onClose}>Fechar</button></div>
      </div>
    </div>
  );
}

type SiteInfo = { id: string; slug: string; title: string; description: string | null; published: boolean; pages: { path: string; title: string | null }[]; posts: { slug: string; title: string; status: string; publish_at: string }[] };
const SITE_KINDS: Record<string, string> = { site: 'Site de empresa/negócio', blog: 'Blog', portfolio: 'Portfólio', pessoal: 'Página pessoal', evento: 'Evento / convite', loja: 'Loja (vitrine)' };

/** "WordPress" da IA: lista, cria e cuida dos sites. Criar e mudar é sempre pedindo para a IA (os botões escrevem o pedido). */
function SitesModal({ cloud, onClose, onAsk }: { cloud: Cloud; onClose: () => void; onAsk: (text: string) => void }) {
  const [list, setList] = useState<SiteInfo[] | null>(null);
  const [err, setErr] = useState('');
  const [nome, setNome] = useState(''); const [tipo, setTipo] = useState('site'); const [sobre, setSobre] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [pedido, setPedido] = useState<{ site: string; kind: 'post' | 'pagina' | 'mudar' } | null>(null);
  const [texto, setTexto] = useState('');
  const link = (slug: string, rest = '') => `${location.origin}/s/${slug}${rest ? '/' + rest : ''}`;
  const me = (cloud.session?.email || '').toLowerCase();
  const load = async () => {
    try {
      const sites = await cloud.select<SiteInfo>('sites', `owner=eq.${encodeURIComponent(me)}&select=id,slug,title,description,published&order=updated_at.desc`);
      for (const s of sites) {
        s.pages = await cloud.select('site_pages', `site_id=eq.${s.id}&select=path,title&order=path.asc`);
        s.posts = await cloud.select('site_posts', `site_id=eq.${s.id}&select=slug,title,status,publish_at&order=publish_at.desc`);
      }
      setList(sites); setErr('');
    } catch (e) {
      setList([]);
      const m = (e as Error).message;
      setErr(/404|PGRST20|42P01|does not exist/.test(m) ? 'O construtor de sites ainda não foi instalado no banco: rode o arquivo atualizacao-rafa-ai.sql no SQL Editor do Supabase.' : m);
    }
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const act = (p: Promise<unknown>) => p.then(load).catch((e) => setErr((e as Error).message));
  const criar = () => onAsk(`Crie um ${SITE_KINDS[tipo].toLowerCase()} chamado "${nome.trim()}". ${sobre.trim() ? `Sobre: ${sobre.trim()}. ` : ''}Faça uma página inicial completa, bonita e responsiva (celular e PC) num bloco html e publique com publicar_site usando o nome "${nome.trim()}".${tipo === 'blog' ? ' Depois escreva o primeiro post com escrever_post.' : ''}${tipo === 'loja' ? ' Mostre os produtos com preço e um botão de pedir pelo WhatsApp (sem pagamento online por enquanto).' : ''}`);
  const enviarPedido = () => {
    if (!pedido || !texto.trim()) return;
    const s = list?.find((x) => x.slug === pedido.site);
    const nomeSite = s?.title || pedido.site;
    onAsk(pedido.kind === 'post' ? `Escreva um post no blog do site "${nomeSite}" sobre: ${texto.trim()}. Use escrever_post.`
      : pedido.kind === 'pagina' ? `Crie uma nova página no site "${nomeSite}": ${texto.trim()}. Escreva o HTML completo no mesmo estilo do site e publique com publicar_site (site "${nomeSite}", escolha um nome curto para a página) e adicione o link no menu se fizer sentido.`
      : `Mude o site "${nomeSite}": ${texto.trim()}. Escreva a página inteira de novo já com a mudança num bloco html e publique com publicar_site no mesmo site e página.`);
  };
  return (
    <div className="mback" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal wide" role="dialog" aria-label="Meus sites" data-testid="sites-modal">
        <h2>🌐 Meus sites</h2>
        <p className="muted small">Como um WordPress: você pede e a IA cria, publica e atualiza. Cada site tem um link próprio que qualquer pessoa pode abrir.</p>
        {err && <p className="err" data-testid="sites-err">{err}</p>}
        <div className="memlist" data-testid="sites-list">
          {list === null ? <p className="muted">Carregando…</p> : !list.length && !err ? <p className="muted">Você ainda não tem sites. Crie o primeiro aqui embaixo.</p> : list.map((s) => (
            <div key={s.id} className="siterow" data-testid="site-row">
              <div className="sitehead">
                <button className="sitename" onClick={() => setOpen(open === s.id ? null : s.id)}>{open === s.id ? '▾' : '▸'} <b>{s.title}</b> {s.published ? <span className="pill ok">no ar</span> : <span className="pill">fora do ar</span>}</button>
                <a className="btn small" href={link(s.slug)} target="_blank" rel="noreferrer" data-testid="site-open">Abrir</a>
              </div>
              <div className="muted small sitelink">{link(s.slug)} · {s.pages.length} página(s) · {s.posts.length} post(s)</div>
              {open === s.id && <div className="sitebody">
                <div className="row2 wrap" style={{ justifyContent: 'flex-start' }}>
                  <button className="btn small primary" onClick={() => { setPedido({ site: s.slug, kind: 'post' }); setTexto(''); }} data-testid="site-new-post">✍️ Novo post</button>
                  <button className="btn small" onClick={() => { setPedido({ site: s.slug, kind: 'pagina' }); setTexto(''); }} data-testid="site-new-page">📄 Nova página</button>
                  <button className="btn small" onClick={() => { setPedido({ site: s.slug, kind: 'mudar' }); setTexto(''); }} data-testid="site-change">✏️ Pedir mudança</button>
                  <button className="btn small" onClick={() => navigator.clipboard?.writeText(link(s.slug))}>Copiar link</button>
                  <button className="btn small" onClick={() => act(cloud.update('sites', `id=eq.${s.id}`, { published: !s.published, updated_at: new Date().toISOString() }))} data-testid="site-toggle">{s.published ? 'Tirar do ar' : 'Colocar no ar'}</button>
                </div>
                {pedido?.site === s.slug && <form className="row2" style={{ justifyContent: 'stretch' }} onSubmit={(e) => { e.preventDefault(); enviarPedido(); }}>
                  <input className="in" style={{ flex: 1 }} autoFocus value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={pedido.kind === 'post' ? 'Sobre o que é o post?' : pedido.kind === 'pagina' ? 'Que página? (ex.: contato com mapa e WhatsApp)' : 'O que mudar? (ex.: cores azul e branco, mais fotos)'} data-testid="site-ask-input" />
                  <button className="btn small primary" disabled={!texto.trim()} data-testid="site-ask-send">Pedir à IA</button>
                </form>}
                <p className="small"><b>Páginas</b></p>
                {s.pages.length ? s.pages.map((p) => <div key={p.path} className="memrow"><span className="memt"><a href={link(s.slug, p.path)} target="_blank" rel="noreferrer">{p.path ? '/' + p.path : 'Início'}</a>{p.title ? <small className="muted"> · {p.title}</small> : null}</span>
                  <button className="ib small" aria-label="Apagar página" title="Apagar página" onClick={() => confirm(`Apagar a página "${p.path || 'inicial'}"?`) && act(cloud.remove('site_pages', `site_id=eq.${s.id}&path=eq.${p.path}`))}><I n="close" s={14} /></button></div>) : <p className="muted small">Nenhuma página ainda (a inicial mostra os posts).</p>}
                <p className="small"><b>Posts do blog</b> · <a href={link(s.slug, 'blog')} target="_blank" rel="noreferrer">ver blog</a></p>
                {s.posts.length ? s.posts.map((p) => <div key={p.slug} className="memrow" data-testid="site-post"><span className="memk">{p.status === 'rascunho' ? 'rascunho' : new Date(p.publish_at) > new Date() ? 'agendado' : 'no ar'}</span><span className="memt"><a href={link(s.slug, 'blog/' + p.slug)} target="_blank" rel="noreferrer">{p.title}</a><small className="muted"> · {new Date(p.publish_at).toLocaleString('pt-BR')}</small></span>
                  <button className="ib small" aria-label="Apagar post" title="Apagar post" onClick={() => confirm(`Apagar o post "${p.title}"?`) && act(cloud.remove('site_posts', `site_id=eq.${s.id}&slug=eq.${p.slug}`))}><I n="close" s={14} /></button></div>) : <p className="muted small">Nenhum post ainda.</p>}
              </div>}
            </div>
          ))}
        </div>
        <h3 style={{ margin: '14px 0 6px' }}>Criar site novo</h3>
        <form className="sitenew" onSubmit={(e) => { e.preventDefault(); if (nome.trim().length >= 3) criar(); }}>
          <input className="in" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome (ex.: Barbearia do Zé)" data-testid="site-name" />
          <select className="in" value={tipo} onChange={(e) => setTipo(e.target.value)} aria-label="Tipo de site" data-testid="site-kind">{Object.entries(SITE_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <textarea className="in" rows={2} value={sobre} onChange={(e) => setSobre(e.target.value)} placeholder="Conte do que é (serviços, cores, contato, estilo…)" data-testid="site-about" />
          <button className="btn primary" disabled={nome.trim().length < 3} data-testid="site-create">✨ Criar com a IA</button>
        </form>
        <div className="row2"><button className="btn" onClick={onClose}>Fechar</button></div>
      </div>
    </div>
  );
}

function SkillsModal({ onClose }: { onClose: () => void }) {
  const [list, setList] = useState<Skill[]>(() => allSkills());
  const [url, setUrl] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const refresh = () => setList(allSkills());
  const install = async () => {
    setBusy(true); setMsg('');
    try { const s = await installFromUrl(url); setMsg(`Instalada: ${s.name}`); setUrl(''); refresh(); }
    catch (e) { setMsg('Não deu: ' + (e as Error).message); }
    finally { setBusy(false); }
  };
  return (
    <div className="mback" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal wide" role="dialog" aria-label="Skills">
        <h2>Skills</h2>
        <p className="muted small">Instruções especializadas que o cérebro consulta quando o pedido combina (ex.: script do Blender, personagem animado, roteiro de vídeo). Precisam do cérebro ligado.</p>
        <div className="skills" data-testid="skills-list">{list.map((s) => (
          <div key={s.name} className="skill" data-testid="skill-row">
            <label className="sw"><input type="checkbox" checked={s.enabled} onChange={(e) => { setEnabled(s.name, e.target.checked); refresh(); }} data-testid={`skill-on-${s.name}`} /> <b>{s.name}</b></label>
            <span className="muted small">{s.source === 'rafa' ? 'do Rafa' : 'instalada'}</span>
            <p className="small">{s.description}</p>
            <div className="row2">
              <button className="link" onClick={() => setOpen(open === s.name ? null : s.name)}>{open === s.name ? 'Fechar' : 'Ver instruções'}</button>
              {s.source !== 'rafa' && <button className="link" onClick={() => { removeSkill(s.name); refresh(); }} data-testid={`skill-del-${s.name}`}>Remover</button>}
            </div>
            {open === s.name && <pre className="skillbody">{s.body}</pre>}
          </div>
        ))}</div>
        <h3 className="mh">Instalar do GitHub</h3>
        <p className="muted small">Cole o link da pasta da skill (ou do arquivo SKILL.md). Instale só skills de quem você confia: elas viram instruções para a IA.</p>
        <div className="row2">
          <input className="in" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://github.com/dono/repo/tree/main/skills/nome" data-testid="skill-url" />
          <button className="btn primary" onClick={install} disabled={!url.trim() || busy} data-testid="skill-install">{busy ? 'Instalando…' : 'Instalar'}</button>
        </div>
        {msg && <p className="note" data-testid="skill-msg">{msg}</p>}
        <div className="row2"><button className="btn" onClick={onClose}>Fechar</button></div>
      </div>
    </div>
  );
}
