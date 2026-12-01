// Registro de erros e eventos: memória (diagnóstico) + arquivo de log no serviço local.
import { host } from '../host/host';

export interface LogEntry { t: string; level: 'info' | 'warn' | 'error'; source: string; message: string; extra?: unknown }
const ring: LogEntry[] = [];

export function log(level: LogEntry['level'], source: string, message: string, extra?: unknown) {
  const e = { t: new Date().toISOString(), level, source, message: String(message).slice(0, 2000), extra };
  ring.push(e);
  if (ring.length > 300) ring.shift();
  if (level === 'error') console.error(`[${source}]`, message, extra ?? '');
  host.log({ level, source, message: e.message, extra: extra instanceof Error ? { stack: extra.stack } : extra }).catch(() => { /* serviço indisponível */ });
}

export function recentLogs() { return [...ring].reverse(); }

/** Mensagem amigável para erros comuns. */
export function friendly(err: unknown): string {
  const m = err instanceof Error ? err.message : String(err);
  if (/Failed to fetch|NetworkError|ECONNREFUSED/i.test(m)) return 'O serviço local não respondeu. Feche e abra o Rafa Studio novamente.';
  if (/QuotaExceeded|out of memory/i.test(m)) return 'Memória insuficiente. Feche outros programas ou reduza a qualidade da prévia (Configurações → Desempenho).';
  return m;
}
