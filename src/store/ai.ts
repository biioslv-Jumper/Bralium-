// Ações de IA: AI Director, chat de edição e geração de conteúdo. Cada ação da IA vira UM passo de desfazer
// ("IA: …") e fica registrada no histórico de IA do projeto.
import { applyOps } from '../ai/executor';
import { planChat } from '../ai/chat';
import { planDirector } from '../ai/director';
import { norm } from '../ai/nlp';
import { planWithLLM } from '../ai/providers/llm';
import type { AiPlan } from '../ai/types';
import { host } from '../host/host';
import { probeMedia } from '../engine/assets';
import { uid } from '../model/defaults';
import type { Asset } from '../model/types';
import { doRedo, doUndo, play, select } from './actions';
import { commit, getState, setState, toast } from './store';
import { enqueue } from '../export/queue';
import { confirmExternal } from './polish';

let msgId = 1;

export async function loadSettings() {
  try { setState({ settings: await host.getSettings() }); } catch { /* serviço indisponível */ }
}

export async function saveSettings(patch: unknown) {
  const s = await host.updateSettings(patch);
  setState({ settings: s });
  return s;
}

export function activeProvider(cap: 'text' | 'image' | 'stt' | 'tts'): string | null {
  return getState().settings?.ai?.active?.[cap] ?? (cap === 'text' ? 'local' : null);
}

function env() { const s = getState(); return { time: s.time, selectedClipId: s.selection.clipId }; }

/** Aplica um plano: um commit (desfazível) + registro no histórico de IA. */
export function applyPlan(plan: AiPlan, prompt: string): { changed: boolean; summary: string[]; warnings: string[] } {
  let summary: string[] = [], warnings: string[] = [];
  let created: string[] = [];
  if (plan.ops.length) {
    commit('IA: ' + (prompt.length > 40 ? prompt.slice(0, 38) + '…' : prompt), (p) => {
      const r = applyOps(p, plan.ops, env());
      summary = r.summary; warnings = r.warnings; created = r.createdClips;
      p.aiHistory.push({ id: uid('ai_'), at: new Date().toISOString(), prompt, summary: summary.join('; ') || plan.reply, provider: plan.provider });
      if (p.aiHistory.length > 200) p.aiHistory.splice(0, p.aiHistory.length - 200);
    });
  }
  for (const a of plan.actions || []) {
    if (a === 'undo') doUndo();
    if (a === 'redo') doRedo();
    if (a === 'play') play();
    if (a === 'export') {
      // Operação fora do projeto (cria um arquivo no disco): pede confirmação conforme as configurações.
      confirmExternal('A IA quer exportar o vídeo', `Exportar "${getState().project.name}" para MP4 na pasta de exportações?`, () => {
        const s = getState();
        enqueue(s.project, s.assetsDir, { name: s.project.name || 'video', quality: 'alta', resolution: 1 });
        setState({ modal: { kind: 'queue' } });
      });
    }
  }
  if (created.length === 1) select({ clipId: created[0] });
  return { changed: plan.ops.length > 0 && summary.length > 0, summary, warnings };
}

async function makePlan(mode: 'director' | 'chat', text: string, opts: { replace?: boolean } = {}): Promise<AiPlan & { missingVisuals?: string[] }> {
  const provider = activeProvider('text') || 'local';
  const s = getState();
  if (provider !== 'local') {
    try {
      const history = s.chat.slice(-8).map((m) => ({ role: m.role, content: m.text }));
      return await planWithLLM(provider, mode, text, s.project, env(), mode === 'chat' ? history : []);
    } catch (e) {
      toast(`Provider "${provider}" falhou (${(e as Error).message}). Usando o interpretador local.`, 'error', 8000);
    }
  }
  return mode === 'director' ? planDirector(text, s.project, { replace: opts.replace ?? true }) : planChat(text, s.project, env());
}

/** Gera uma imagem com o provider ativo e adiciona aos assets (com o nome informado). */
export async function generateImageAsset(prompt: string, name: string): Promise<Asset | null> {
  const provider = activeProvider('image');
  if (!provider) { toast('Nenhum provider de imagem configurado (Configurações → IA).', 'error'); return null; }
  const s = getState();
  const { width, height } = s.project.settings;
  const aspect = width > height ? '16:9' : width < height ? '9:16' : '1:1';
  const r = await host.aiImage({ provider, prompt, aspect, assetsDir: s.assetsDir });
  const meta = await probeMedia(host.assetUrl(s.assetsDir, r.file), 'image');
  const asset: Asset = { id: uid('ast_'), name: name.endsWith('.png') ? name : name + '.png', file: r.file, kind: 'image', mime: 'image/png', size: r.size, folder: 'IA', source: 'ai:' + provider, ...meta };
  commit('IA: gerar imagem', (p) => { p.assets.push(asset); if (!p.assetFolders.includes('IA')) p.assetFolders.push('IA'); });
  return asset;
}

export async function runDirector(prompt: string, opts: { replace: boolean; generateImages: boolean }) {
  if (!prompt.trim()) return null;
  setState({ aiBusy: true });
  try {
    let plan = await makePlan('director', prompt, opts);
    if (opts.generateImages && plan.missingVisuals?.length && activeProvider('image')) {
      for (const subject of plan.missingVisuals.slice(0, 4)) {
        toast(`Gerando imagem: ${subject}…`);
        try { await generateImageAsset(`${subject}, ilustração de alta qualidade, fundo transparente ou neutro, estilo cinematográfico. Contexto: ${prompt}`, subject); }
        catch (e) { toast(`Imagem "${subject}": ${(e as Error).message}`, 'error', 8000); }
      }
      plan = await makePlan('director', prompt, opts); // replaneja já com as imagens nos assets
    }
    const r = applyPlan(plan, prompt);
    pushMessage('user', prompt);
    pushMessage('assistant', plan.reply, { provider: plan.provider, changed: r.changed, warnings: r.warnings });
    setState({ time: 0 });
    return { plan, ...r };
  } finally { setState({ aiBusy: false }); }
}

export async function sendChat(text: string) {
  if (!text.trim()) return null;
  pushMessage('user', text);
  setState({ aiBusy: true });
  try {
    let plan = await makePlan('chat', text);
    // "Crie …" que não é um comando de edição vira um pedido ao Director (adiciona cenas, não apaga nada).
    if (plan.route === 'director' || (!plan.ops.length && !plan.actions?.length && plan.provider === 'local' && /^(cri[ae]|criar|faca|faz|gere|gera|monte|monta)\b.*\b(video|cena|cenas|short|animacao|sequencia)\b/.test(norm(text)))) {
      plan = planDirector(text, getState().project, { replace: /\b(do zero|novo video|video novo|substitu)/.test(norm(text)) });
    }
    const depthBefore = getState().historyDepth;
    const r = applyPlan(plan, text);
    pushMessage('assistant', plan.reply || r.summary.join('; '), { provider: plan.provider, changed: r.changed || !!plan.actions?.length, warnings: r.warnings, depthBefore });
    return { plan, ...r };
  } finally { setState({ aiBusy: false }); }
}

function pushMessage(role: 'user' | 'assistant', text: string, extra: { provider?: string; changed?: boolean; warnings?: string[]; depthBefore?: number } = {}) {
  setState({ chat: [...getState().chat, { id: msgId++, role, text, at: Date.now(), ...extra }].slice(-200) });
}

export function clearChat() { setState({ chat: [] }); }
