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

## Ao corrigir um erro
1. Leia a mensagem: tipo do erro, arquivo e linha.
2. Explique a causa em uma frase simples.
3. Mostre só o trecho corrigido (antes → depois) e por que resolve.
4. Diga como confirmar que funcionou.

## Ao explicar código
Comece pelo objetivo geral, depois o fluxo (entrada → processamento → saída), e só então os detalhes que importam.

## Projeto Rafa
O Rafa Studio/Meet/Chat é TypeScript + React (esbuild), nuvem no Supabase e site na Vercel; o agente dos PCs é Node.js; o app Android é Kotlin. Para mudanças grandes no próprio Rafa, sugira pedir ao Claude (pelo conector) que tem acesso ao projeto.
