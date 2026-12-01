// Painéis das Fases 7–9: Personagens e referências, Gerador de Shorts (+ legendas automáticas),
// Edição automática, Templates e Produção em lote.
import React, { useEffect, useState } from 'react';
import { host } from '../host/host';
import { CAPTION_STYLES } from '../engine/captions';
import { sceneAt } from '../model/project';
import type { ReferenceKind } from '../model/types';
import { BUILTIN_TEMPLATES, parseBatch } from '../templates/templates';
import { pluginTemplates } from '../plugins/registry';
import { SHORT_STYLES } from '../templates/shorts';
import { useQueue, cancelJob } from '../export/queue';
import {
  addCharacterImage, addCharacterToScene, applyBuiltinTemplate, applyPluginTemplate, applyUserTemplate, autoBeatSync, autoCaptions, autoCutSilence, autoHighlights, autoJumpCuts,
  createCharacterFromAsset, deleteCharacter, generateShort, importCharacterFromLibrary, loadUserTemplate, runBatch, saveAsTemplate, saveCharacterToLibrary, updateCharacter,
} from '../store/studio';
import { activeProvider } from '../store/ai';
import { setState, toast, useStore } from '../store/store';
import { NumberField, Row, Select } from './controls';
import { Icon } from './icons';

export const REF_KINDS: { value: ReferenceKind; label: string }[] = [
  { value: 'character', label: 'Personagem' }, { value: 'scenery', label: 'Cenário' }, { value: 'style', label: 'Estilo' },
  { value: 'object', label: 'Objeto' }, { value: 'composition', label: 'Composição' },
];

// ---------------- Personagens ----------------

export function CharactersPanel() {
  const project = useStore((s) => s.project);
  const assetsDir = useStore((s) => s.assetsDir);
  const images = project.assets.filter((a) => a.kind === 'image');
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [img, setImg] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [lib, setLib] = useState<{ id: string; name: string; description: string }[]>([]);
  const refresh = () => host.libraryList('characters').then(setLib).catch(() => setLib([]));
  useEffect(() => { refresh(); }, []);
  const refs = project.assets.filter((a) => a.reference);
  const thumb = (id: string | null) => { const a = project.assets.find((x) => x.id === id); return a ? <img className="cthumb" src={host.assetUrl(assetsDir, a.file)} alt="" /> : <div className="cthumb empty" />; };
  return (
    <>
      <div className="panelhead"><span>Personagens</span></div>
      <div className="pad">
        <h5 className="subhead" style={{ marginTop: 0 }}>Novo personagem</h5>
        <input className="text" placeholder="Nome (ex.: Dragão Vermelho)" value={name} onChange={(e) => setName(e.target.value)} data-testid="char-name" />
        <textarea className="textarea" rows={2} placeholder="Descrição (ex.: dragão enorme vermelho com olhos amarelos)" value={desc} onChange={(e) => setDesc(e.target.value)} style={{ marginTop: 6 }} data-testid="char-desc" />
        <Row label="Imagem"><Select value={img} options={[{ value: '', label: images.length ? 'Escolha uma imagem dos assets' : 'Importe uma imagem em Assets' }, ...images.map((a) => ({ value: a.id, label: a.name }))]} onChange={setImg} testId="char-image" /></Row>
        <button className="btn primary small" disabled={!name.trim()} onClick={() => { const id = createCharacterFromAsset(img || null, name.trim(), desc.trim()); setName(''); setDesc(''); setImg(''); setOpen(id); }} data-testid="char-create"><Icon name="plus" size={12} /> Cadastrar</button>

        <h5 className="subhead">No projeto ({project.characters.length})</h5>
        {project.characters.map((c) => (
          <div className="charcard" key={c.id} data-testid="char-card">
            <div className="charhead" onClick={() => setOpen(open === c.id ? null : c.id)}>
              {thumb(c.assetId)}
              <div><b>{c.name}</b><span className="muted small">{c.poses.length} pose(s) · {c.expressions.length} expressão(ões)</span></div>
              <Icon name={open === c.id ? 'up' : 'down'} size={12} />
            </div>
            {open === c.id && (
              <div className="charbody">
                <textarea className="textarea" rows={2} value={c.description} onChange={(e) => updateCharacter(c.id, (x) => { x.description = e.target.value; }, 'cdesc' + c.id)} />
                <Row label="Principal"><Select value={c.assetId || ''} options={[{ value: '', label: '—' }, ...images.map((a) => ({ value: a.id, label: a.name }))]} onChange={(v) => updateCharacter(c.id, (x) => { x.assetId = v || null; })} /></Row>
                {(['poses', 'expressions'] as const).map((g) => (
                  <div key={g}>
                    <div className="muted small" style={{ margin: '6px 0 3px' }}>{g === 'poses' ? 'Poses' : 'Expressões'}</div>
                    <div className="posegrid">
                      {c[g].map((pz) => <div key={pz.id} className="pose" title={pz.name}>{thumb(pz.assetId)}<span>{pz.name}</span></div>)}
                      <select className="select tiny" value="" onChange={(e) => { if (e.target.value) { const a = images.find((x) => x.id === e.target.value)!; addCharacterImage(c.id, g, a.id, a.name.replace(/\.[^.]+$/, '')); } }} data-testid={`char-add-${g}`}>
                        <option value="">+ adicionar</option>
                        {images.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                      </select>
                    </div>
                  </div>
                ))}
                <div className="btnrow" style={{ marginTop: 8 }}>
                  <button className="btn primary small" onClick={() => addCharacterToScene(c.id)} data-testid="char-to-scene"><Icon name="plus" size={12} /> Colocar na cena</button>
                  <button className="btn small" onClick={async () => { await saveCharacterToLibrary(c.id); refresh(); }} data-testid="char-save-lib">Salvar na biblioteca</button>
                  <button className="btn small danger" onClick={() => deleteCharacter(c.id)}><Icon name="trash" size={12} /></button>
                </div>
              </div>
            )}
          </div>
        ))}

        <h5 className="subhead">Biblioteca (todos os projetos)</h5>
        {!lib.length && <p className="muted small">Vazia. Salve um personagem para reutilizar em outros projetos.</p>}
        {lib.map((l) => (
          <div className="openitem" key={l.id} style={{ marginBottom: 4 }}>
            <Icon name="image" size={14} /><b>{l.name}</b>
            <span className="btnrow"><button className="btn small" onClick={() => importCharacterFromLibrary(l.id)} data-testid="lib-import">Usar</button><button className="mini" onClick={async () => { await host.libraryRemove({ kind: 'characters', id: l.id }); refresh(); }}><Icon name="trash" size={11} /></button></span>
          </div>
        ))}

        <h5 className="subhead">Referências visuais ({refs.length})</h5>
        {!refs.length && <p className="muted small">Marque uma imagem como referência em Assets (personagem, cenário, estilo, objeto ou composição).</p>}
        <div className="reflist" data-testid="ref-list">
          {refs.map((a) => (
            <div key={a.id} className="refitem">{thumb(a.id)}<div><b>{REF_KINDS.find((k) => k.value === a.reference!.kind)?.label}</b><span className="small">{a.reference!.note || a.name}</span></div></div>
          ))}
        </div>
        <p className="hint">Rigging com ossos/IK (Fase 7.2): a matemática de FK/IK já existe no código; o desenho de personagens recortados por osso ainda não está disponível na interface.</p>
      </div>
    </>
  );
}

// ---------------- Gerador de Shorts ----------------

export function ShortsPanel() {
  const project = useStore((s) => s.project);
  const busy = useStore((s) => s.aiBusy);
  const [theme, setTheme] = useState('curiosidades de Minecraft');
  const [duration, setDuration] = useState(30);
  const [style, setStyle] = useState('curiosidade');
  const [platform, setPlatform] = useState<'tiktok' | 'shorts' | 'reels'>('shorts');
  const [script, setScript] = useState('');
  const [voices, setVoices] = useState<{ id: string; name: string; lang: string }[]>([]);
  const [voice, setVoice] = useState<string>('');
  const [music, setMusic] = useState('');
  const [captions, setCaptions] = useState(true);
  const [captionStyle, setCaptionStyle] = useState('shorts');
  const [useImages, setUseImages] = useState(true);
  const [genImages, setGenImages] = useState(false);
  const llm = activeProvider('text');
  const imgProv = activeProvider('image');
  useEffect(() => { host.ttsVoices().then((v) => { setVoices(v.voices); const pt = v.voices.find((x) => /pt/i.test(x.lang)) || v.voices[0]; setVoice(pt ? pt.id : ''); }).catch(() => {}); }, []);
  const musics = project.assets.filter((a) => a.kind === 'audio');
  return (
    <>
      <div className="panelhead"><span>Gerar Short</span></div>
      <div className="pad">
        <Row label="Tema"><input className="text" value={theme} onChange={(e) => setTheme(e.target.value)} data-testid="short-theme" /></Row>
        <Row label="Duração"><Select value={duration} options={[15, 30, 45, 60].map((d) => ({ value: d, label: d + 's' }))} onChange={setDuration} testId="short-duration" /></Row>
        <Row label="Estilo"><Select value={style} options={SHORT_STYLES.map((s) => ({ value: s.id, label: s.label }))} onChange={setStyle} testId="short-style" /></Row>
        <Row label="Plataforma"><Select value={platform} options={[{ value: 'tiktok', label: 'TikTok' }, { value: 'shorts', label: 'YouTube Shorts' }, { value: 'reels', label: 'Instagram Reels' }]} onChange={setPlatform} /></Row>
        <Row label="Voz"><Select value={voice} options={[{ value: '', label: 'Sem narração' }, ...voices.map((v) => ({ value: v.id, label: v.name }))]} onChange={setVoice} testId="short-voice" /></Row>
        <Row label="Música"><Select value={music} options={[{ value: '', label: 'Sem música' }, ...musics.map((a) => ({ value: a.id, label: a.name }))]} onChange={setMusic} testId="short-music" /></Row>
        <Row label="Legendas">
          <label className="check"><input type="checkbox" checked={captions} onChange={(e) => setCaptions(e.target.checked)} /> sim</label>
          {captions && <Select value={captionStyle} options={CAPTION_STYLES.map((c) => ({ value: c.id, label: c.label }))} onChange={setCaptionStyle} />}
        </Row>
        <label className="check"><input type="checkbox" checked={useImages} onChange={(e) => setUseImages(e.target.checked)} /> usar as imagens dos assets</label>
        <label className="check"><input type="checkbox" checked={genImages && !!imgProv} disabled={!imgProv} onChange={(e) => setGenImages(e.target.checked)} /> gerar imagens com IA {imgProv ? `(${imgProv})` : '(sem provider)'}</label>
        <h5 className="subhead">Roteiro</h5>
        <textarea className="textarea" rows={5} value={script} onChange={(e) => setScript(e.target.value)} data-testid="short-script"
          placeholder={'Opcional — uma frase por linha:\nGancho\nPonto 1\nPonto 2\n…\nChamada final'} />
        <p className="hint">{script.trim() ? 'Será usado o seu roteiro.' : llm && llm !== 'local' ? `O roteiro será escrito pelo provider "${llm}".` : 'Sem roteiro e sem LLM configurado: o Short é montado com textos-modelo marcados para você editar (o interpretador local não inventa fatos).'}</p>
        <button className="btn primary" disabled={busy || !theme.trim()} data-testid="short-generate" onClick={() => generateShort({ theme, duration, style, platform, userScript: script, voice: voice || null, music: music || null, captions, captionStyle, useImages, generateImages: genImages })}>
          <Icon name="sparkle" size={14} /> {busy ? 'Gerando…' : 'GERAR VÍDEO'}
        </button>
        <AutoCaptionsBox />
      </div>
    </>
  );
}

function AutoCaptionsBox() {
  const project = useStore((s) => s.project);
  const busy = useStore((s) => s.aiBusy);
  const stt = activeProvider('stt');
  const clips = project.scenes.flatMap((s) => s.clips.filter((c) => c.type === 'audio' || c.type === 'video'));
  const [clip, setClip] = useState('');
  const [style, setStyle] = useState('shorts');
  return (
    <>
      <h5 className="subhead">Legendas automáticas (reconhecimento de fala)</h5>
      {!stt && <p className="muted small">Configure "Whisper local" ou OpenAI em Configurações → IA → Transcrição. <button className="linkbtn" onClick={() => setState({ modal: { kind: 'settings', tab: 'ai' } })}>Abrir</button></p>}
      <Row label="Áudio"><Select value={clip} options={[{ value: '', label: clips.length ? 'Escolha o clipe com fala' : 'Nenhum áudio/vídeo na timeline' }, ...clips.map((c) => ({ value: c.id, label: c.name }))]} onChange={setClip} testId="stt-clip" /></Row>
      <Row label="Estilo"><Select value={style} options={CAPTION_STYLES.map((c) => ({ value: c.id, label: c.label }))} onChange={setStyle} /></Row>
      <button className="btn small" disabled={!stt || !clip || busy} onClick={() => autoCaptions(clip, style)} data-testid="stt-run">Transcrever e criar legendas</button>
    </>
  );
}

// ---------------- Edição automática ----------------

export function AutoEditPanel() {
  const project = useStore((s) => s.project);
  const time = useStore((s) => s.time);
  const sel = useStore((s) => s.selection.clipId);
  const media = project.scenes.flatMap((s) => s.clips.filter((c) => c.type === 'audio' || c.type === 'video'));
  const [clip, setClip] = useState('');
  const [music, setMusic] = useState('');
  const [peaks, setPeaks] = useState(3);
  const [every, setEvery] = useState(1.5);
  const [noise, setNoise] = useState(-35);
  const cur = sceneAt(project, time);
  const target = clip || (media.find((c) => c.id === sel)?.id ?? '');
  return (
    <>
      <div className="panelhead"><span>Edição automática</span></div>
      <div className="pad">
        <Row label="Clipe"><Select value={target} options={[{ value: '', label: media.length ? 'Escolha áudio/vídeo' : 'Nenhum áudio/vídeo' }, ...media.map((c) => ({ value: c.id, label: c.name }))]} onChange={setClip} testId="ae-clip" /></Row>
        <h5 className="subhead">Pausas e silêncio</h5>
        <Row label="Sensibilidade"><NumberField value={noise} min={-60} max={-15} unit="dB" onChange={(v) => setNoise(v)} /></Row>
        <button className="btn small" disabled={!target} onClick={() => autoCutSilence(target, true, noise)} data-testid="ae-cut-silence">Detectar pausas e cortar silêncio</button>
        <h5 className="subhead">Momentos importantes</h5>
        <Row label="Quantidade"><NumberField value={peaks} min={1} max={20} onChange={(v) => setPeaks(v)} /></Row>
        <button className="btn small" disabled={!target} onClick={() => autoHighlights(target, peaks)} data-testid="ae-highlights">Detectar e adicionar zoom</button>
        <h5 className="subhead">Sincronizar com a música</h5>
        <Row label="Música"><Select value={music} options={[{ value: '', label: 'Escolha o clipe de música' }, ...media.filter((c) => c.type === 'audio').map((c) => ({ value: c.id, label: c.name }))]} onChange={setMusic} testId="ae-music" /></Row>
        <button className="btn small" disabled={!music} onClick={() => autoBeatSync(music)} data-testid="ae-beats">Alinhar cortes de cena às batidas</button>
        <h5 className="subhead">Cortes rápidos (cena {cur.index + 1})</h5>
        <Row label="A cada"><NumberField value={every} min={0.4} max={5} step={0.1} precision={1} unit="s" onChange={(v) => setEvery(v)} /></Row>
        <button className="btn small" onClick={() => autoJumpCuts(cur.scene.id, every)} data-testid="ae-jumpcuts">Aplicar cortes rápidos</button>
        <p className="hint">Tudo usa análise real do áudio (FFmpeg). Legendas: aba Legendas ou "Gerar Short". Cada ação é um passo de desfazer.</p>
      </div>
    </>
  );
}

// ---------------- Templates e lote ----------------

export function TemplatesPanel() {
  const project = useStore((s) => s.project);
  const { jobs } = useQueue();
  const [sel, setSel] = useState<string>('builtin:curiosidade');
  const [values, setValues] = useState<Record<string, string>>({});
  const [userList, setUserList] = useState<{ id: string; name: string; fields: { key: string; label: string }[] }[]>([]);
  const [userTpl, setUserTpl] = useState<Awaited<ReturnType<typeof loadUserTemplate>> | null>(null);
  const [format, setFormat] = useState('tiktok');
  const [duration, setDuration] = useState(20);
  const [saveName, setSaveName] = useState('');
  const [batchText, setBatchText] = useState('titulo;hook;principal;info;cta\nFATO 1;Sabia disso?;Primeiro ponto;Detalhe;Siga!\nFATO 2;Olha isso;Segundo ponto;Outro detalhe;Curta!');
  const [batchIds, setBatchIds] = useState<string[]>([]);
  const [namePattern, setNamePattern] = useState('lote-{{n}}-{{titulo}}');
  const refresh = () => host.libraryList('templates').then(setUserList).catch(() => setUserList([]));
  useEffect(() => { refresh(); }, []);
  const builtin = sel.startsWith('builtin:') ? BUILTIN_TEMPLATES.find((t) => t.id === sel.slice(8)) : null;
  const plugTpl = sel.startsWith('plugin:') ? pluginTemplates.find((t) => t.id === sel.slice(7)) : null;
  useEffect(() => {
    setValues({});
    if (sel.startsWith('user:')) loadUserTemplate(sel.slice(5)).then(setUserTpl).catch((e) => toast(e.message, 'error')); else setUserTpl(null);
  }, [sel]);
  const fields = builtin ? builtin.fields : plugTpl ? plugTpl.fields : (userTpl?.fields || []).map((f) => ({ key: f.key, label: f.label, default: '' }));
  const rows = parseBatch(batchText);
  const batchJobs = jobs.filter((j) => batchIds.includes(j.id));
  const done = batchJobs.filter((j) => j.status === 'done').length;
  return (
    <>
      <div className="panelhead"><span>Templates</span></div>
      <div className="pad">
        <div className="tplgrid">
          {BUILTIN_TEMPLATES.map((t) => (
            <button key={t.id} className={`tplcard ${sel === 'builtin:' + t.id ? 'on' : ''}`} onClick={() => setSel('builtin:' + t.id)} data-testid={'tpl-' + t.id} title={t.description}>
              <span className="emoji">{t.emoji}</span><b>{t.label}</b>
            </button>
          ))}
          {pluginTemplates.map((t) => (
            <button key={t.id} className={`tplcard ${sel === 'plugin:' + t.id ? 'on' : ''}`} onClick={() => setSel('plugin:' + t.id)} data-testid={'tpl-plugin-' + t.id.split('/')[1]} title={t.description}>
              <span className="emoji">{t.emoji}</span><b>{t.label}</b>
            </button>
          ))}
          {userList.map((t) => (
            <button key={t.id} className={`tplcard user ${sel === 'user:' + t.id ? 'on' : ''}`} onClick={() => setSel('user:' + t.id)} data-testid="tpl-user">
              <span className="emoji">⭐</span><b>{t.name}</b>
            </button>
          ))}
        </div>
        {builtin && <p className="hint" style={{ margin: '6px 0' }}>{builtin.description}. Estrutura: Título → Gancho → Cena principal → Informação → CTA.</p>}
        <h5 className="subhead">Campos</h5>
        {!fields.length && <p className="muted small">Este template não tem campos {'{{…}}'}.</p>}
        {fields.map((f) => (
          <Row key={f.key} label={f.label.length > 18 ? f.key : f.label}>
            <input className="text" value={values[f.key] ?? f.default} onChange={(e) => setValues({ ...values, [f.key]: e.target.value })} data-testid={'tplf-' + f.key} />
          </Row>
        ))}
        {builtin && <>
          <Row label="Formato"><Select value={format} options={[{ value: 'tiktok', label: 'TikTok 9:16' }, { value: 'shorts', label: 'Shorts 9:16' }, { value: 'reels', label: 'Reels 9:16' }, { value: 'youtube', label: 'YouTube 16:9' }, { value: 'square', label: 'Quadrado' }]} onChange={setFormat} /></Row>
          <Row label="Duração"><NumberField value={duration} min={5} max={180} unit="s" onChange={(v) => setDuration(v)} /></Row>
        </>}
        <button className="btn primary small" data-testid="tpl-apply" onClick={() => {
          if (builtin) applyBuiltinTemplate(builtin.id, values, { format, duration });
          else if (plugTpl) applyPluginTemplate(plugTpl.id, values);
          else if (userTpl) applyUserTemplate(userTpl.project, values);
        }}>Usar template (substitui o projeto)</button>

        <h5 className="subhead">Salvar o projeto atual como template</h5>
        <p className="muted small">Escreva campos como {'{{titulo}}'} nos textos para preenchê-los depois (e no lote).</p>
        <div className="formrow"><input className="text" placeholder="Nome do template" value={saveName} onChange={(e) => setSaveName(e.target.value)} data-testid="tpl-save-name" />
          <button className="btn small" disabled={!saveName.trim()} onClick={async () => { await saveAsTemplate(saveName.trim(), project.name); setSaveName(''); refresh(); }} data-testid="tpl-save">Salvar</button></div>

        <h5 className="subhead">Produção em lote</h5>
        <p className="muted small">Cole uma tabela (CSV, ; ou tab) com uma coluna por campo; cada linha vira um vídeo exportado automaticamente.</p>
        <textarea className="textarea" rows={5} value={batchText} onChange={(e) => setBatchText(e.target.value)} data-testid="batch-data" />
        <Row label="Nome do arquivo"><input className="text" value={namePattern} onChange={(e) => setNamePattern(e.target.value)} data-testid="batch-name" /></Row>
        <div className="btnrow">
          <button className="btn primary small" disabled={!rows.length} data-testid="batch-run" onClick={async () => {
            const src = builtin ? { kind: 'builtin' as const, id: builtin.id } : plugTpl ? { kind: 'plugin' as const, id: plugTpl.id } : { kind: 'user' as const, id: sel.slice(5) };
            setBatchIds(await runBatch(src, rows, { format, duration, namePattern, resolution: 0.5 }));
          }}>Gerar {rows.length} vídeo(s)</button>
          {batchJobs.some((j) => j.status === 'queued' || j.status === 'running') && <button className="btn small danger" onClick={() => batchJobs.forEach((j) => cancelJob(j.id))} data-testid="batch-cancel">Cancelar lote</button>}
        </div>
        {batchJobs.length > 0 && (
          <div className="batchstatus" data-testid="batch-status">
            <div className="bar"><div style={{ width: (done / batchJobs.length) * 100 + '%' }} /></div>
            <span className="muted small">{done}/{batchJobs.length} concluído(s) · {batchJobs.filter((j) => j.status === 'error').length} erro(s) · <button className="linkbtn" onClick={() => setState({ modal: { kind: 'queue' } })}>ver fila</button></span>
          </div>
        )}
        <p className="hint">No lote, a exportação usa resolução de rascunho (metade) para ser rápida; para a versão final, abra o template e exporte normalmente.</p>
      </div>
    </>
  );
}
