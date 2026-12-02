// Tela de CONFIGURAÇÕES. Categoria IA: providers, chaves e provider ativo por capacidade.
import React, { useEffect, useState } from 'react';
import { PENDING_CAPABILITIES, PROVIDERS, providersFor } from '../ai/providers/registry';
import { host } from '../host/host';
import { loadSettings, saveSettings } from '../store/ai';
import { setState, toast, useStore } from '../store/store';
import { Row, Select } from './controls';
import { Icon } from './icons';
import { SETTINGS_TABS, GeneralTabs } from './SettingsTabs';

export function SettingsDialog({ tab: initial }: { tab?: string }) {
  const settings = useStore((s) => s.settings);
  const [tab, setTab] = useState(initial || SETTINGS_TABS[0].id);
  useEffect(() => { if (!settings) loadSettings(); }, [settings]);
  return (
    <div className="modal-back" onPointerDown={(e) => { if (e.target === e.currentTarget) setState({ modal: null }); }}>
      <div className="modal settings" role="dialog" aria-label="Configurações" data-testid="settings-dialog">
        <header><h3>Configurações</h3><button className="mini" onClick={() => setState({ modal: null })} aria-label="Fechar"><Icon name="close" size={14} /></button></header>
        <div className="settingsbody">
          <nav className="settingsnav">
            {SETTINGS_TABS.map((t) => <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)} data-testid={'settings-tab-' + t.id}>{t.label}</button>)}
          </nav>
          <div className="settingspane">
            {!settings ? <p className="muted">Carregando…</p> : tab === 'ai' ? <AiSettings /> : <GeneralTabs tab={tab} />}
          </div>
        </div>
      </div>
    </div>
  );
}

function AiSettings() {
  const settings = useStore((s) => s.settings);
  const active = settings.ai.active;
  const [open, setOpen] = useState<string | null>(null);
  const setActive = (cap: string, id: string | null) => saveSettings({ ai: { active: { [cap]: id } } });
  return (
    <>
      <h4>Provider ativo por capacidade</h4>
      <Row label="Texto (Director/chat)"><Select value={active.text || 'local'} options={providersFor('text').map((p) => ({ value: p.id, label: p.label }))} onChange={(v) => setActive('text', v)} testId="active-text" /></Row>
      <Row label="Imagem"><Select value={active.image || ''} options={[{ value: '', label: 'Nenhum' }, ...providersFor('image').map((p) => ({ value: p.id, label: p.label }))]} onChange={(v) => setActive('image', v || null)} testId="active-image" /></Row>
      <Row label="Voz (TTS)"><Select value={active.tts || 'system'} options={providersFor('tts').map((p) => ({ value: p.id, label: p.label }))} onChange={(v) => setActive('tts', v)} /></Row>
      <Row label="Transcrição (STT)"><Select value={active.stt || ''} options={[{ value: '', label: 'Nenhum' }, ...providersFor('stt').map((p) => ({ value: p.id, label: p.label }))]} onChange={(v) => setActive('stt', v || null)} testId="active-stt" /></Row>
      <p className="hint">Sem provider externo, o Director e o chat usam o interpretador local (offline). {settings.secureStorage ? 'Chaves de API ficam criptografadas pelo sistema operacional.' : 'Neste modo as chaves ficam no arquivo de configurações local (no app desktop são criptografadas pelo sistema).'}</p>
      <h4>Providers</h4>
      {PROVIDERS.filter((p) => p.fields.length && !(host.kind === 'browser' && p.kind === 'local' && p.id !== 'ollama')).map((p) => (
        <ProviderCard key={p.id} id={p.id} open={open === p.id} onToggle={() => setOpen(open === p.id ? null : p.id)} />
      ))}
      <h4>Em preparação</h4>
      <p className="muted small">{PENDING_CAPABILITIES.map((c) => c.label).join(', ')}: a arquitetura de providers aceita essas capacidades, mas ainda não há provider integrado.</p>
    </>
  );
}

function ProviderCard({ id, open, onToggle }: { id: string; open: boolean; onToggle: () => void }) {
  const info = PROVIDERS.find((p) => p.id === id)!;
  const cfg = useStore((s) => s.settings.ai.providers[id] || {});
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [testing, setTesting] = useState(false);
  const val = (k: string) => draft[k] ?? (k === 'apiKey' ? '' : cfg[k] ?? '');
  async function save() {
    await saveSettings({ ai: { providers: { [id]: { ...draft } } } });
    setDraft({});
    toast(`${info.label}: configurações salvas`, 'success');
  }
  async function test() {
    setTesting(true);
    try {
      if (!info.capabilities.includes('text')) { toast('Teste automático disponível só para providers de texto.'); return; }
      const r = await host.aiChat({ provider: id, system: 'Responda apenas com JSON {"ok":true}.', messages: [{ role: 'user', content: 'teste' }], json: true });
      toast(`${info.label} respondeu: ${r.slice(0, 80)}`, 'success', 6000);
    } catch (e) { toast(`${info.label}: ${(e as Error).message}`, 'error', 9000); }
    finally { setTesting(false); }
  }
  return (
    <div className="provcard" data-testid={'prov-' + id}>
      <button className="provhead" onClick={onToggle}>
        <b>{info.label}</b><span className="muted small">{info.capabilities.join(' · ')}</span>
        {cfg.hasKey && <span className="qstatus done">chave salva {cfg.keyHint}</span>}
        <Icon name={open ? 'up' : 'down'} size={12} />
      </button>
      {open && (
        <div className="provbody">
          <p className="muted small">{info.note}</p>
          {info.fields.map((f) => (
            <Row key={f.key} label={f.label}>
              <input className="text" type={f.type === 'password' ? 'password' : 'text'} value={val(f.key)} placeholder={f.key === 'apiKey' && cfg.hasKey ? `(salva ${cfg.keyHint}) — digite para trocar` : f.placeholder || ''}
                onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })} data-testid={`prov-${id}-${f.key}`} />
            </Row>
          ))}
          <div className="btnrow">
            <button className="btn primary small" onClick={save} disabled={!Object.keys(draft).length} data-testid={`prov-${id}-save`}>Salvar</button>
            <button className="btn small" onClick={test} disabled={testing}>{testing ? 'Testando…' : 'Testar conexão'}</button>
            {cfg.hasKey && <button className="btn small danger" onClick={() => saveSettings({ ai: { providers: { [id]: { clearKey: true } } } })}>Remover chave</button>}
          </div>
        </div>
      )}
    </div>
  );
}
