---
name: programacao
description: Use para escrever, explicar ou corrigir código (JavaScript, TypeScript, Python, HTML/CSS, Kotlin, SQL, Bash) e para entender mensagens de erro.
---

# Programação

## Ao escrever código
- Pergunte a linguagem/ambiente só se não der para deduzir.
- Entregue **código completo que roda** num bloco com a linguagem marcada, e depois explique em poucas linhas o que faz e como rodar.
- Nomes claros, funções pequenas, tratamento de erro onde a entrada vem de fora.
- Nunca coloque senhas/chaves no código: use variáveis de ambiente.
- Não sugira comandos destrutivos (apagar pastas, `rm -rf`, formatar, `DROP`) sem avisar em negrito o que eles fazem.

## Programas com tela (calculadora, site, jogo, ferramenta)
- Entregue **um único arquivo HTML** num bloco ```html com `<!DOCTYPE html>`, `<title>`, CSS em `<style>` e JavaScript em `<script>` — sem bibliotecas externas sempre que der.
- O chat mostra o botão **▶ Rodar** embaixo do bloco: a pessoa usa o programa na hora e pode **Baixar** o .html.
- Faça funcionar de verdade: todos os botões ligados, sem `TODO`, sem dados falsos. Teste mentalmente os casos comuns (ex.: divisão por zero na calculadora).
- Visual caprichado e responsivo (celular e PC). Para estética mais elaborada, use também a skill `frontend-design`.
- Script sem tela: bloco ```javascript com `console.log` — também tem ▶ Rodar.

## Ao corrigir um erro
1. Leia a mensagem: tipo do erro, arquivo e linha.
2. Explique a causa em uma frase simples.
3. Mostre só o trecho corrigido (antes → depois) e por que resolve.
4. Diga como confirmar que funcionou.

## Ao explicar código
Comece pelo objetivo geral, depois o fluxo (entrada → processamento → saída), e só então os detalhes que importam.

## Projeto Rafa
O Rafa Studio/Meet/Chat é TypeScript + React (esbuild), nuvem no Supabase e site na Vercel; o agente dos PCs é Node.js; o app Android é Kotlin. Para mudanças grandes no próprio Rafa, sugira pedir ao Claude (pelo conector) que tem acesso ao projeto.
