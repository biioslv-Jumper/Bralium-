// Calculadora exata do Rafa AI (sem eval): expressões, funções, inteiros gigantes, estatística e equações.
// A IA chama esta ferramenta em vez de "chutar" contas. Também funciona no modo sem cérebro.

type Val = number | bigint;
interface Tok { t: 'num' | 'id' | 'op' | '(' | ')' | ',' | '!' | '%'; v: string }

const FUNCS: Record<string, (a: number[]) => number> = {
  sqrt: ([x]) => Math.sqrt(x), raiz: ([x, n]) => (n === undefined ? Math.sqrt(x) : nthRoot(x, n)), cbrt: ([x]) => Math.cbrt(x),
  abs: ([x]) => Math.abs(x), exp: ([x]) => Math.exp(x), ln: ([x]) => Math.log(x),
  log: ([x, b]) => (b === undefined ? Math.log10(x) : Math.log(x) / Math.log(b)), log2: ([x]) => Math.log2(x), log10: ([x]) => Math.log10(x),
  floor: ([x]) => Math.floor(x), ceil: ([x]) => Math.ceil(x), arred: ([x, d = 0]) => roundTo(x, d), round: ([x, d = 0]) => roundTo(x, d), trunc: ([x]) => Math.trunc(x),
  min: (a) => Math.min(...a), max: (a) => Math.max(...a), soma: (a) => a.reduce((s, x) => s + x, 0), sum: (a) => a.reduce((s, x) => s + x, 0),
  media: (a) => a.reduce((s, x) => s + x, 0) / a.length, mean: (a) => a.reduce((s, x) => s + x, 0) / a.length,
  mediana: (a) => median(a), median: (a) => median(a), desvio: (a) => stdev(a, false), desvioa: (a) => stdev(a, true), variancia: (a) => stdev(a, false) ** 2,
  hypot: (a) => Math.hypot(...a), sign: ([x]) => Math.sign(x),
};
const TRIG: Record<string, (x: number) => number> = { sin: Math.sin, sen: Math.sin, cos: Math.cos, tan: Math.tan, tg: Math.tan };
const ATRIG: Record<string, (x: number) => number> = { asin: Math.asin, arcsen: Math.asin, acos: Math.acos, arccos: Math.acos, atan: Math.atan, arctg: Math.atan };
const HYP: Record<string, (x: number) => number> = { sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh };
const INT_FUNCS = ['fat', 'fact', 'fatorial', 'mdc', 'gcd', 'mmc', 'lcm', 'comb', 'ncr', 'perm', 'npr', 'primo', 'mod'];
const CONSTS: Record<string, number> = { pi: Math.PI, π: Math.PI, e: Math.E, phi: (1 + Math.sqrt(5)) / 2, tau: Math.PI * 2 };

function nthRoot(x: number, n: number) { return x < 0 && n % 2 === 1 ? -Math.pow(-x, 1 / n) : Math.pow(x, 1 / n); }
function roundTo(x: number, d: number) { const k = 10 ** d; return Math.round(x * k) / k; }
function median(a: number[]) { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
function stdev(a: number[], sample: boolean) { const m = a.reduce((s, x) => s + x, 0) / a.length; return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - (sample ? 1 : 0))); }
const big = (v: Val) => (typeof v === 'bigint' ? v : BigInt(v));
const isInt = (v: Val) => typeof v === 'bigint' || Number.isInteger(v);
const num = (v: Val) => Number(v);
function fact(n: bigint) { if (n < 0n) throw new Error('fatorial de negativo'); if (n > 5000n) throw new Error('fatorial grande demais (máx. 5000)'); let r = 1n; for (let i = 2n; i <= n; i++) r *= i; return r; }
function gcd(a: bigint, b: bigint): bigint { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) [a, b] = [b, a % b]; return a; }
function isPrime(n: bigint) { if (n < 2n) return false; for (const p of [2n, 3n, 5n, 7n]) { if (n === p) return true; if (n % p === 0n) return false; } if (n > 10n ** 14n) throw new Error('número grande demais para testar primo'); for (let i = 11n; i * i <= n; i += 2n) if (n % i === 0n) return false; return true; }
function pow(a: Val, b: Val): Val {
  if (isInt(a) && isInt(b) && num(b) >= 0 && (typeof a === 'bigint' || typeof b === 'bigint' || Math.abs(num(a)) ** num(b) > Number.MAX_SAFE_INTEGER)) {
    if (num(b) > 100000) throw new Error('expoente grande demais'); return big(a) ** big(b);
  }
  return Math.pow(num(a), num(b));
}
function arith(op: string, a: Val, b: Val): Val {
  if (isInt(a) && isInt(b) && op !== '/' && (typeof a === 'bigint' || typeof b === 'bigint')) {
    const x = big(a), y = big(b);
    if (op === '+') return x + y; if (op === '-') return x - y; if (op === '*') return x * y; if (op === 'mod') return ((x % y) + y) % y;
  }
  const x = num(a), y = num(b);
  let r: number;
  if (op === '+') r = x + y; else if (op === '-') r = x - y; else if (op === '*') r = x * y;
  else if (op === '/') { if (y === 0) throw new Error('divisão por zero'); if (typeof a === 'bigint' && typeof b === 'bigint' && a % b === 0n) return a / b; r = x / y; }
  else r = ((x % y) + y) % y;
  if (Number.isInteger(x) && Number.isInteger(y) && op !== '/' && !Number.isSafeInteger(r)) return arith(op, big(a), big(b));
  return r;
}

function tokenize(src: string): Tok[] {
  const s = src.replace(/×|·/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/√/g, 'sqrt').replace(/\*\*/g, '^').replace(/²/g, '^2').replace(/³/g, '^3');
  const out: Tok[] = [];
  const stack: string[] = []; // dentro de função, a vírgula separa argumentos (não é decimal)
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    // números: 1.234,56 (pt-BR) ou 1234.56; separador de milhar com ponto quando há vírgula decimal
    const inFn = stack[stack.length - 1] === 'f';
    const m = s.slice(i).match(inFn ? /^(\d+(?:\.\d+)?(?:e[+-]?\d+)?|\.\d+)/i : /^(\d{1,3}(?:\.\d{3})+,\d+|\d+,\d+|\d+(?:\.\d+)?(?:e[+-]?\d+)?|\.\d+)/i);
    if (m) { let v = m[1]; if (/,/.test(v)) v = v.replace(/[.\s]/g, '').replace(',', '.'); out.push({ t: 'num', v }); i += m[1].length; continue; }
    const id = s.slice(i).match(/^[a-zA-Zπ_][a-zA-Z0-9_]*/);
    if (id) { out.push({ t: 'id', v: id[0].toLowerCase() }); i += id[0].length; continue; }
    if ('+-*/^'.includes(c)) { out.push({ t: 'op', v: c }); i++; continue; }
    if (c === '(' || c === '[') { stack.push(out[out.length - 1]?.t === 'id' ? 'f' : 'p'); out.push({ t: '(', v: '(' }); i++; continue; }
    if (c === ')' || c === ']') { stack.pop(); out.push({ t: ')', v: ')' }); i++; continue; }
    if (c === ',' || c === ';') { out.push({ t: ',', v: ',' }); i++; continue; }
    if (c === '!') { out.push({ t: '!', v: '!' }); i++; continue; }
    if (c === '%') { out.push({ t: '%', v: '%' }); i++; continue; }
    throw new Error(`não entendi o símbolo "${c}"`);
  }
  return out;
}

/** Avalia uma expressão. vars: valores de variáveis (ex.: x). deg: ângulos em graus. */
export function evaluate(src: string, vars: Record<string, number> = {}, deg = false): Val {
  const tk = tokenize(src);
  let p = 0;
  const peek = () => tk[p], eat = (t?: string, v?: string) => { const k = tk[p]; if (!k || (t && k.t !== t) || (v && k.v !== v)) throw new Error(`esperava ${v || t || 'algo'} ${k ? 'perto de "' + k.v + '"' : 'no fim'}`); p++; return k; };
  const expr = (): Val => {
    let a = term();
    while (peek()?.t === 'op' && (peek().v === '+' || peek().v === '-')) {
      const o = eat().v;
      // "100 - 10%" = 90 (como na calculadora): porcentagem sobre o valor anterior
      const n1 = tk[p], n2 = tk[p + 1], n3 = tk[p + 2];
      if (n1?.t === 'num' && n2?.t === '%' && (!n3 || n3.t === ')' || n3.t === ',' || (n3.t === 'op' && (n3.v === '+' || n3.v === '-')))) {
        p += 2; a = num(a) * (1 + (o === '+' ? 1 : -1) * Number(n1.v) / 100); continue;
      }
      a = arith(o, a, term());
    }
    return a;
  };
  const term = (): Val => {
    let a = unary();
    for (;;) {
      const k = peek();
      if (k?.t === 'op' && (k.v === '*' || k.v === '/')) { eat(); a = arith(k.v, a, unary()); }
      else if (k?.t === 'id' && k.v === 'mod') { eat(); a = arith('mod', a, unary()); }
      else if (k && (k.t === '(' || k.t === 'num' || (k.t === 'id' && k.v !== 'mod' && k.v !== 'de' && k.v !== 'of'))) a = arith('*', a, unary()); // multiplicação implícita: 2x, 3(4+1), 2pi
      else return a;
    }
  };
  const unary = (): Val => { if (peek()?.t === 'op' && peek().v === '-') { eat(); return arith('-', 0, unary()); } if (peek()?.t === 'op' && peek().v === '+') { eat(); return unary(); } return power(); };
  const power = (): Val => { const b = postfix(); if (peek()?.t === 'op' && peek().v === '^') { eat(); return pow(b, unary()); } return b; };
  const postfix = (): Val => {
    let v = atom();
    for (;;) {
      if (peek()?.t === '!') { eat(); if (!isInt(v)) throw new Error('fatorial só de inteiro'); v = fact(big(v)); continue; }
      if (peek()?.t === '%') {
        eat();
        // "15% de 230" / "15% of 230"
        if (peek()?.t === 'id' && (peek().v === 'de' || peek().v === 'of')) { eat(); v = num(v) / 100 * num(power()); }
        else v = num(v) / 100;
        continue;
      }
      return v;
    }
  };
  const args = (): Val[] => { eat('('); const a: Val[] = []; if (peek()?.t !== ')') { a.push(expr()); while (peek()?.t === ',') { eat(); a.push(expr()); } } eat(')'); return a; };
  const atom = (): Val => {
    const k = peek();
    if (!k) throw new Error('expressão incompleta');
    if (k.t === 'num') { eat(); return /^\d+$/.test(k.v) && k.v.length > 15 ? BigInt(k.v) : Number(k.v); }
    if (k.t === '(') { eat(); const v = expr(); eat(')'); return v; }
    if (k.t === 'id') {
      eat();
      const name = k.v;
      if (peek()?.t === '(') {
        const a = args();
        if (TRIG[name]) return TRIG[name](deg ? num(a[0]) * Math.PI / 180 : num(a[0]));
        if (ATRIG[name]) { const r = ATRIG[name](num(a[0])); return deg ? r * 180 / Math.PI : r; }
        if (HYP[name]) return HYP[name](num(a[0]));
        if (INT_FUNCS.includes(name)) {
          if (!a.every(isInt)) throw new Error(`${name} só aceita inteiros`);
          const b = a.map(big);
          if (['fat', 'fact', 'fatorial'].includes(name)) return fact(b[0]);
          if (['mdc', 'gcd'].includes(name)) return b.reduce(gcd);
          if (['mmc', 'lcm'].includes(name)) return b.reduce((x, y) => (x * y < 0n ? -(x * y) : x * y) / gcd(x, y));
          if (['comb', 'ncr'].includes(name)) { const [n, r] = b; if (r < 0n || r > n) return 0; let v = 1n; for (let i = 0n; i < r; i++) v = (v * (n - i)) / (i + 1n); return v; }
          if (['perm', 'npr'].includes(name)) { const [n, r] = b; let v = 1n; for (let i = 0n; i < r; i++) v *= n - i; return v; }
          if (name === 'primo') return isPrime(b[0]) ? 1 : 0;
          if (name === 'mod') return arith('mod', b[0], b[1]);
        }
        const f = FUNCS[name];
        if (!f) throw new Error(`não conheço a função "${name}"`);
        return f(a.map(num));
      }
      if (name in vars) return vars[name];
      if (name in CONSTS) return CONSTS[name];
      throw new Error(`não conheço "${name}"`);
    }
    throw new Error(`não esperava "${k.v}"`);
  };
  const v = expr();
  if (p < tk.length) throw new Error(`sobrou "${tk[p].v}" no fim`);
  return v;
}

/** Mostra o número em pt-BR, sem ruído de ponto flutuante. */
export function fmt(v: Val): string {
  if (typeof v === 'bigint') { const s = v.toString(); return s.length > 15 ? `${s}${s.length > 40 ? ` (${s.length} dígitos)` : ''}` : Number(s).toLocaleString('pt-BR'); }
  if (Object.is(v, -0)) v = 0;
  if (!isFinite(v)) return Number.isNaN(v) ? 'indefinido' : v > 0 ? '∞' : '-∞';
  if (Number.isInteger(v) && Math.abs(v) < 1e21) return v.toLocaleString('pt-BR');
  const r = Number(v.toPrecision(12));
  if (Math.abs(r) >= 1e15 || (Math.abs(r) < 1e-6 && r !== 0)) return r.toExponential(8).replace(/\.?0+e/, 'e').replace('.', ',');
  return r.toLocaleString('pt-BR', { maximumFractionDigits: 10 });
}

/** Resolve f(x) = g(x): exato no 1º e 2º grau, numérico nos outros casos (procura raízes de -1000 a 1000). */
export function solve(eq: string, deg = false): { roots: number[]; exact: string | null } {
  const [l, r = '0'] = eq.split('=');
  if (!/x/i.test(eq)) throw new Error('a equação precisa ter x');
  const f = (x: number) => num(evaluate(l, { x }, deg)) - num(evaluate(r, { x }, deg));
  // polinômio até grau 2? (testa por diferenças finitas)
  const c0 = f(0), f1 = f(1), fm1 = f(-1), f2 = f(2);
  const a = (f1 + fm1 - 2 * c0) / 2, b = (f1 - fm1) / 2;
  const isQuad = [3, -2.5, 7.25, 0.5].every((x) => Math.abs(f(x) - (a * x * x + b * x + c0)) < 1e-9 * Math.max(1, Math.abs(f(x)))) && Math.abs(f2 - (4 * a + 2 * b + c0)) < 1e-9 * Math.max(1, Math.abs(f2));
  if (isQuad) {
    if (Math.abs(a) < 1e-12) {
      if (Math.abs(b) < 1e-12) return { roots: [], exact: Math.abs(c0) < 1e-12 ? 'qualquer x serve' : 'sem solução' };
      return { roots: [-c0 / b], exact: `1º grau: x = ${fmt(-c0 / b)}` };
    }
    const D = b * b - 4 * a * c0;
    if (D < -1e-12) { const re = -b / (2 * a), im = Math.sqrt(-D) / (2 * Math.abs(a)); return { roots: [], exact: `2º grau, Δ = ${fmt(D)} < 0: raízes complexas x = ${fmt(re)} ± ${fmt(im)}i` }; }
    const s = Math.sqrt(Math.max(0, D));
    const roots = [...new Set([(-b - s) / (2 * a), (-b + s) / (2 * a)].map((x) => Number(x.toPrecision(14))))].sort((x, y) => x - y);
    return { roots, exact: `2º grau: Δ = ${fmt(D)}` };
  }
  const roots: number[] = [];
  const add = (x: number) => { if (isFinite(x) && Math.abs(f(x)) < 1e-7 * Math.max(1, Math.abs(x)) && !roots.some((y) => Math.abs(y - x) < 1e-7 * Math.max(1, Math.abs(x)))) roots.push(Number(x.toPrecision(12))); };
  const N = 40000, L = -1000, H = 1000;
  let px = L, py = f(L);
  for (let i = 1; i <= N; i++) {
    const x = L + ((H - L) * i) / N, y = f(x);
    if (isFinite(py) && isFinite(y)) {
      if (y === 0) add(x);
      else if (Math.sign(y) !== Math.sign(py) && Math.abs(y - py) < 1e6) { let lo = px, hi = x, flo = py; for (let k = 0; k < 100; k++) { const m = (lo + hi) / 2, fm = f(m); if (Math.sign(fm) === Math.sign(flo)) { lo = m; flo = fm; } else hi = m; } add((lo + hi) / 2); }
    }
    px = x; py = y;
  }
  return { roots: roots.sort((x, y) => x - y).slice(0, 20), exact: null };
}

/** Entrada única da ferramenta: conta, equação ("resolver ...") ou lista de estatística. */
export function calc(input: string, opts: { graus?: boolean } = {}): string {
  let s = input.trim().replace(/[?]+$/, '');
  const deg = opts.graus ?? /\bgraus?\b|°/i.test(s);
  s = s.replace(/°/g, '').replace(/\b(em )?graus?\b/gi, '').replace(/^(quanto (é|e|da|dá)|calcule|calcular|calcula|resolva|resolver|resolve|qual (é|e) o resultado de|what is|solve)\s*:?\s*/i, '').trim();
  if (!/=/.test(s)) s = s.replace(/(\d)\s*[xX]\s*(?=\d)/g, '$1*');
  if (/=/.test(s) && /x/i.test(s)) {
    const { roots, exact } = solve(s.replace(/X/g, 'x'), deg);
    const list = roots.map((x) => `x = ${fmt(x)}`).join(', ');
    return `${s}\n${exact ? exact + (roots.length ? ' → ' : '') : ''}${list || (exact ? '' : 'nenhuma raiz real entre -1000 e 1000')}`;
  }
  const v = evaluate(s, {}, deg);
  return `${s} = ${fmt(v)}`;
}

/** Parece uma conta? (para o modo sem cérebro) */
export function looksLikeMath(text: string): boolean {
  const t = text.trim();
  if (/^(quanto (é|e|da|dá)|calcul|resolv|qual (é|e) o resultado)/i.test(t)) return true;
  if (/\d\s*%\s*(de|of)\s*\d/i.test(t)) return true;
  return /\d/.test(t) && /^[\d\s.,+\-*/^×÷−()!%²³√=x]+$|^[\w\s.,+\-*/^×÷−()!%²³√=]*\b(sqrt|raiz|sen|sin|cos|tan|log|ln|fat|mdc|mmc|comb|perm|media|mediana|desvio)\s*\(/i.test(t);
}
