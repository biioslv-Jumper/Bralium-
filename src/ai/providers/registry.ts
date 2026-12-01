// Registro de AI Providers. O editor não depende de nenhum fornecedor: cada capacidade tem um provider ativo
// (configurável) e o interpretador local é sempre o fallback para texto.
export type Capability = 'text' | 'image' | 'tts' | 'stt' | 'music' | 'sfx' | 'video';

export interface ProviderField { key: string; label: string; type: 'text' | 'password' | 'path'; placeholder?: string }

export interface ProviderInfo {
  id: string;
  label: string;
  kind: 'local' | 'cloud';
  capabilities: Capability[];
  fields: ProviderField[];
  note: string;
}

export const PROVIDERS: ProviderInfo[] = [
  { id: 'local', label: 'Interpretador local (regras)', kind: 'local', capabilities: ['text'], fields: [], note: 'Funciona offline e sem custo. Entende comandos em português por regras — não é IA generativa.' },
  { id: 'system', label: 'Vozes do sistema', kind: 'local', capabilities: ['tts'], fields: [], note: 'Windows (System.Speech), macOS (say) ou Linux (espeak-ng).' },
  {
    id: 'ollama', label: 'Ollama (modelo local)', kind: 'local', capabilities: ['text'],
    fields: [{ key: 'baseUrl', label: 'URL', type: 'text', placeholder: 'http://127.0.0.1:11434' }, { key: 'model', label: 'Modelo', type: 'text', placeholder: 'llama3.1' }],
    note: 'LLM rodando no seu computador (CPU/GPU). Instale o Ollama e baixe um modelo.',
  },
  {
    id: 'whisperLocal', label: 'Whisper local (whisper.cpp)', kind: 'local', capabilities: ['stt'],
    fields: [{ key: 'binPath', label: 'whisper-cli', type: 'path', placeholder: 'C:\\whisper\\whisper-cli.exe' }, { key: 'modelPath', label: 'Modelo', type: 'path', placeholder: 'C:\\whisper\\ggml-base.bin' }],
    note: 'Legendas automáticas offline com tempos por palavra.',
  },
  {
    id: 'openai', label: 'OpenAI', kind: 'cloud', capabilities: ['text', 'image', 'tts', 'stt'],
    fields: [{ key: 'apiKey', label: 'Chave de API', type: 'password' }, { key: 'model', label: 'Modelo de texto', type: 'text' }, { key: 'imageModel', label: 'Modelo de imagem', type: 'text' }, { key: 'ttsVoice', label: 'Voz (TTS)', type: 'text' }],
    note: 'Texto (Director/chat), imagens, narração e transcrição.',
  },
  {
    id: 'anthropic', label: 'Anthropic (Claude)', kind: 'cloud', capabilities: ['text'],
    fields: [{ key: 'apiKey', label: 'Chave de API', type: 'password' }, { key: 'model', label: 'Modelo', type: 'text' }],
    note: 'Texto (Director/chat).',
  },
  {
    id: 'google', label: 'Google (Gemini)', kind: 'cloud', capabilities: ['text'],
    fields: [{ key: 'apiKey', label: 'Chave de API', type: 'password' }, { key: 'model', label: 'Modelo', type: 'text' }],
    note: 'Texto (Director/chat).',
  },
  {
    id: 'stability', label: 'Stability AI', kind: 'cloud', capabilities: ['image'],
    fields: [{ key: 'apiKey', label: 'Chave de API', type: 'password' }, { key: 'model', label: 'Modelo (core, ultra, sd3)', type: 'text' }],
    note: 'Geração de imagens.',
  },
  {
    id: 'custom', label: 'Personalizado (compatível com OpenAI)', kind: 'cloud', capabilities: ['text', 'image', 'tts', 'stt'],
    fields: [{ key: 'baseUrl', label: 'URL base', type: 'text', placeholder: 'http://localhost:1234/v1' }, { key: 'apiKey', label: 'Chave (opcional)', type: 'password' }, { key: 'model', label: 'Modelo de texto', type: 'text' }, { key: 'imageModel', label: 'Modelo de imagem', type: 'text' }],
    note: 'LM Studio, vLLM, OpenRouter, Groq e outros servidores compatíveis.',
  },
];

/** Capacidades ainda sem provider integrado (arquitetura pronta, aguardando um provider). */
export const PENDING_CAPABILITIES: { cap: Capability; label: string }[] = [
  { cap: 'music', label: 'Geração de música' },
  { cap: 'sfx', label: 'Geração de efeitos sonoros' },
  { cap: 'video', label: 'Geração de vídeo' },
];

export function providersFor(cap: Capability) { return PROVIDERS.filter((p) => p.capabilities.includes(cap)); }
