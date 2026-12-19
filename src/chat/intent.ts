// Reconhece quando a pessoa quer um PROGRAMA (e não uma conta): "faça uma calculadora", "cria um site de receitas"…
const VERBO = /\b(fa[çc]a|faz(?:er)?|cri[ae]r?|crie|programe?|programar|desenvolv\w*|mont[ae]r?|ger[ae]r?|construa|construir|codifi\w*|escrev[ae]r?|me d[eê]|quero)\b/i;
const COISA = /\b(calculadora|app|aplicativo|site|p[aá]gina|landing|jogo|game|programa|sistema|ferramenta|script|c[oó]digo|bot|formul[aá]rio|to-?do|lista de tarefas|cron[oô]metro|rel[oó]gio|timer|conversor|quiz|dashboard|painel|html|javascript|python)\b/i;

export function wantsCode(text: string): boolean {
  const t = text.slice(0, 600);
  if (/\b(quanto [eé]|calcule|calcular|resolva|resultado de)\b/i.test(t) && !/\b(calculadora|app|site|programa|c[oó]digo|jogo)\b/i.test(t)) return false;
  if (/\b(post|posts|artigo|artigos|postagem)\b/i.test(t) && !/\b(html|c[oó]digo|p[aá]gina inicial)\b/i.test(t)) return false; // escrever post de blog não é programa
  return VERBO.test(t) && COISA.test(t);
}
