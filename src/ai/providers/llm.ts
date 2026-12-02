// Adaptador LLM: envia o pedido + contexto do projeto e recebe uma lista de operações (JSON).
// As operações são validadas antes de chegar ao executor — a IA só altera o projeto.
import { host } from '../../host/host';
import type { Project } from '../../model/types';
import { buildContext } from '../context';
import type { AiPlan, Op } from '../types';

const OPS = ['setFormat', 'setProjectName', 'addScene', 'setScene', 'deleteScene', 'duplicateScene', 'clearProject', 'addText', 'addImage', 'addParticles', 'addAudio',
  'setClip', 'animate', 'retime', 'replaceAsset', 'deleteClip', 'duplicateClip', 'addEffect', 'removeEffects', 'camera', 'cameraSpeed', 'transition', 'captions', 'setTotalDuration'];

export const OP_SCHEMA = `Operações disponíveis (JSON):
- {"op":"setFormat","preset":"tiktok|shorts|reels|youtube|square|youtube4k"}
- {"op":"addScene","name":"…","duration":4,"background":"#rrggbb","notes":"…","at":"start|end|N"}  (cenas criadas viram "$1","$2"… neste lote)
- {"op":"setScene","scene":N|"current"|"$1","duration":5,"name":"…","background":"#…"}
- {"op":"deleteScene","scene":N} · {"op":"duplicateScene","scene":N} · {"op":"clearProject"}
- {"op":"addText","scene":…,"text":"…","preset":"titulo|shorts|destaque|caixa|sutil|neon","start":0,"duration":3,"x":0,"y":0,"animIn":"fade|slideUp|zoom|pop|bounce|typewriter|glitch|shake","label":"t1"}
- {"op":"addImage","scene":…,"asset":"<id ou nome do asset de imagem>","x":0,"y":0,"scale":100,"animIn":"pop","label":"el1"}
- {"op":"addParticles","scene":…,"preset":"smoke|fire|rain|snow|dust|sparks|stars|magic","label":"p1"}
- {"op":"addAudio","asset":"<id, nome ou *>","role":"music|voice|sfx|ambient","scene":1,"start":0,"volume":80}
- {"op":"setClip","clip":"<id>|selected|@label","x":"+100","y":0,"scale":"*1.3","rotation":15,"opacity":100,"duration":5,"text":"…","size":"*1.2","color":"#ff0000","font":"Impact","animIn":"pop"}
- {"op":"animate","clip":…,"prop":"x|y|scale|scaleX|scaleY|rotation|opacity|blur","from":0,"to":"+300","start":0,"end":3,"easing":"linear|easeIn|easeOut|easeInOut|cubic|back|elastic|bounce"}
- {"op":"replaceAsset","clip":…,"asset":"<id ou nome>"} (troca imagem/vídeo/áudio do elemento)
- {"op":"retime","clip":…,"duration":5} · {"op":"deleteClip","clip":…} · {"op":"duplicateClip","clip":…}
- {"op":"addEffect","scene":…|"clip":…,"effect":"blur|glow|shadow|brightness|contrast|saturation|vignette|noise|rgbSplit|glitch|shake","params":{…}}
- {"op":"removeEffects","scene":…|"clip":…,"effect":"…"}
- {"op":"camera","scene":…,"preset":"pan|zoomIn|zoomOut|dolly|shake|rotate|cinematic|reveal","focus":"<clip>","intensity":1}
- {"op":"cameraSpeed","scene":…,"factor":1.5} · {"op":"transition","scene":N,"type":"fade|dissolve|slideLeft|slideUp|zoom|wipe|flash|none","duration":0.5}
- {"op":"captions","text":"…","styleId":"classico|moderno|shorts|tiktok|cinema|destaque","from":0,"to":10}
- {"op":"setTotalDuration","seconds":30}
Valores relativos em texto: "+100", "-50", "*1.2". Coordenadas em pixels com (0,0) no centro do quadro.`;

function system(mode: 'director' | 'chat') {
  return `Você é o ${mode === 'director' ? 'AI DIRECTOR' : 'assistente de edição'} do Rafa Studio AI, um editor de vídeo.
Responda SOMENTE com JSON no formato {"reply":"texto curto em português para o usuário","ops":[…],"actions":[]}.
"actions" aceita apenas "undo", "redo", "export", "play". Nunca invente assets: use somente os que estão no contexto.
${mode === 'director' ? 'Crie a estrutura completa do vídeo descrito (cenas, câmera, textos, partículas, efeitos, transições, áudio). Use "clearProject" quando o pedido for um vídeo novo.' : 'Altere o projeto conforme o pedido, usando o contexto para achar o elemento certo. Se o pedido for ambíguo, prefira o elemento selecionado.'}
${OP_SCHEMA}`;
}

export function parsePlan(text: string, provider: string): AiPlan {
  const m = /\{[\s\S]*\}/.exec(text);
  if (!m) throw new Error('A IA não retornou JSON.');
  const j = JSON.parse(m[0]);
  const ops = (Array.isArray(j.ops) ? j.ops : []).filter((o: Op) => o && OPS.includes(o.op));
  const actions = (Array.isArray(j.actions) ? j.actions : []).filter((a: string) => ['undo', 'redo', 'export', 'play'].includes(a));
  return { ops, reply: String(j.reply || ''), actions, provider };
}

export async function planWithLLM(provider: string, mode: 'director' | 'chat', prompt: string, p: Project, env: { time: number; selectedClipId: string | null }, history: { role: 'user' | 'assistant'; content: string }[] = [], learned = ''): Promise<AiPlan> {
  const ctx = buildContext(p, env);
  const messages = [...history.slice(-8), { role: 'user' as const, content: `CONTEXTO DO PROJETO:\n${JSON.stringify(ctx)}\n\nPEDIDO:\n${prompt}` }];
  const text = await host.aiChat({ provider, system: system(mode) + learned, messages, json: true });
  return parsePlan(text, provider);
}
