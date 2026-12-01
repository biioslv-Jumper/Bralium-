// Carrega plugins habilitados e registra suas contribuições (efeitos, estilos, templates, formatos).
import { CAPTION_STYLES } from '../engine/captions';
import { registerEffect, unregisterPluginEffects } from '../effects/registry';
import { host, PluginInfo } from '../host/host';
import { TEXT_STYLE_PRESETS } from '../model/defaults';
import { log } from '../utils/log';

export interface PluginTemplate { id: string; plugin: string; label: string; emoji: string; description: string; duration: number; fields: { key: string; label: string; default: string }[]; ops: unknown[] }
export interface ExportFormat { id: string; label: string; ext: string; plugin?: string }

export let pluginTemplates: PluginTemplate[] = [];
export let exportFormats: ExportFormat[] = [{ id: '', label: 'MP4 (H.264 + AAC)', ext: 'mp4' }];
let loaded: PluginInfo[] = [];

export function loadedPlugins() { return loaded; }

export async function loadPlugins(): Promise<PluginInfo[]> {
  try { loaded = await host.pluginsList(); } catch (e) { log('error', 'plugins', 'Falha ao listar plugins', e); loaded = []; }
  unregisterPluginEffects();
  for (let i = TEXT_STYLE_PRESETS.length - 1; i >= 0; i--) if ((TEXT_STYLE_PRESETS[i] as { plugin?: string }).plugin) TEXT_STYLE_PRESETS.splice(i, 1);
  for (let i = CAPTION_STYLES.length - 1; i >= 0; i--) if ((CAPTION_STYLES[i] as { plugin?: string }).plugin) CAPTION_STYLES.splice(i, 1);
  pluginTemplates = [];
  exportFormats = [{ id: '', label: 'MP4 (H.264 + AAC)', ext: 'mp4' }];
  for (const p of loaded) {
    if (p.error) { log('warn', 'plugins', `Plugin "${p.name}" desativado: ${p.error}`); continue; }
    if (!p.enabled) continue;
    try {
      for (const e of p.contributes.effects) {
        registerEffect({ type: e.type as `plugin:${string}`, label: e.label, pipeline: e.tint ? 'layer' : 'filter', params: e.params, custom: { filters: e.filters, tint: e.tint, plugin: p.id } });
      }
      for (const t of p.contributes.textPresets) TEXT_STYLE_PRESETS.push({ id: `${p.id}/${t.id}`, label: t.label, style: t.style, plugin: p.id } as never);
      for (const c of p.contributes.captionStyles) CAPTION_STYLES.push({ id: `${p.id}/${c.id}`, label: c.label, style: c.style, highlight: c.highlight, anim: c.anim as never, plugin: p.id } as never);
      for (const t of p.contributes.templates) pluginTemplates.push({ ...t, id: `${p.id}/${t.id}`, plugin: p.id });
      for (const x of p.contributes.exportPresets) exportFormats.push({ id: `${p.id}/${x.id}`, label: x.label, ext: x.ext, plugin: p.id });
    } catch (e) {
      log('error', 'plugins', `Plugin "${p.name}" falhou ao registrar`, e);
    }
  }
  return loaded;
}

/** Substitui {{campos}} nas operações de um template de plugin. */
export function fillOps(ops: unknown[], values: Record<string, string>) {
  return JSON.parse(JSON.stringify(ops).replace(/\{\{\s*([\p{L}\w-]+)\s*\}\}/gu, (_, k) => (values[k] ?? '').replace(/["\\]/g, (c) => '\\' + c)));
}
