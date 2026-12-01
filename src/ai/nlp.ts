// Utilitários de linguagem natural (português) para o interpretador local.
export function norm(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

const NUM_WORDS: Record<string, number> = {
  um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12,
  quinze: 15, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, noventa: 90, meio: 0.5, meia: 0.5,
};

/** Lê um número escrito com dígitos ou por extenso ("cinco", "2,5"). */
export function parseNumber(tok: string): number | null {
  const t = norm(tok).replace(',', '.');
  if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t);
  return NUM_WORDS[t] ?? null;
}

/** Procura "N segundos" / "Ns" / "N min". */
export function findSeconds(text: string): number | null {
  const t = norm(text);
  const m = /(\d+(?:[.,]\d+)?|\b(?:um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|quinze|vinte|trinta|quarenta|cinquenta|sessenta|noventa)\b)\s*(segundos?|seg|s\b|minutos?|min\b)/.exec(t);
  if (!m) return null;
  const n = parseNumber(m[1]);
  if (n == null) return null;
  return /min/.test(m[2]) ? n * 60 : n;
}

export function findAllNumbers(text: string): number[] {
  return [...norm(text).matchAll(/\b(\d+(?:[.,]\d+)?|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez)\b/g)].map((m) => parseNumber(m[1])!).filter((n) => n != null);
}

export const COLORS: Record<string, string> = {
  vermelho: '#ff3b30', vermelha: '#ff3b30', azul: '#2f7bff', verde: '#2ecc71', amarelo: '#ffe14d', amarela: '#ffe14d', branco: '#ffffff', branca: '#ffffff',
  preto: '#000000', preta: '#000000', roxo: '#9b5cff', roxa: '#9b5cff', rosa: '#ff4fa3', laranja: '#ff8a00', cinza: '#9aa0aa', dourado: '#ffc94d', dourada: '#ffc94d',
  ciano: '#2ee6d6', prata: '#d7dbe6', marrom: '#8b5a2b',
};

export function findColor(text: string): string | null {
  const t = norm(text);
  const hex = /#[0-9a-f]{6}\b/.exec(t);
  if (hex) return hex[0];
  for (const [k, v] of Object.entries(COLORS)) if (new RegExp(`\\b${k}\\b`).test(t)) return v;
  return null;
}

/** Texto entre aspas ("…", “…”, '…'). */
export function quoted(text: string): string | null {
  const m = /["“”']([^"“”']{1,200})["“”']/.exec(text);
  return m ? m[1].trim() : null;
}

export function has(t: string, re: RegExp) { return re.test(t); }
