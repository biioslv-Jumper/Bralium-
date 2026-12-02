# Agente dos PCs + 3D

O agente é um programa pequeno (`rafa-agent.js`, só Node.js) que fica ligado no PC, pega as tarefas que você **permitiu no painel** e devolve o resultado.

## Conectar um PC (5 minutos)

1. Instale o **Node.js LTS** (nodejs.org). Para gerar vídeo `.mp4`, instale também o **ffmpeg** (opcional).
2. No painel → **PCs e tarefas** → **Gerar código de pareamento**.
3. Baixe o `rafa-agent.js` pelo link do painel e coloque numa pasta (ex.: `C:\RafaAI`).
4. Abra o terminal nessa pasta e cole o comando do painel, por exemplo:
   `node rafa-agent.js --parear ABCD-EFGH --nome ryzen`
5. Para deixar ligado: `node rafa-agent.js`. Se quiser usar o Ollama para entender pedidos complicados, use `node rafa-agent.js --cerebro http://127.0.0.1:11434`.

O código vale 15 minutos e só funciona uma vez. O PC recebe um token próprio, guardado em `~/.rafa-agent/config.json`. No Supabase fica só o hash do token. Para tirar o acesso, use **Desconectar** no painel.

## Segurança

- O agente só executa tipos de uma **lista fechada**: `3d.modelo`, `3d.personagem`, `3d.cenario` e `ping`. **Não existe "rodar comando"**: tarefas `outro` e `arquivos` nunca são executadas.
- Tarefas que precisam de confirmação só são entregues ao PC depois do **Permitir** no painel. Se você cancelar no meio, o PC para e não envia nada.
- A chave de serviço do Supabase fica só dentro da Edge Function `agent`. O PC e o navegador nunca a recebem.
- Os arquivos vão para o bucket **privado** `resultados`. O painel abre esses arquivos com links temporários.

## 3D

- **Personagens animados:** dragão, robô, gato, cachorro, pássaro, peixe e pessoa. Animações: voar, andar, pular, nadar, acenar.
- **Objetos:** casa, árvore, carro, foguete, espada, mesa, cadeira, castelo e troféu (giram).
- **Cenários:** cidade, floresta, montanhas, deserto, praia, espaço e sala. Escreva "à noite" para a versão noturna.
- **Cores:** vermelho, azul, verde, amarelo, roxo, laranja, preto, branco, rosa, dourado, cinza, marrom, prata e ciano.

Pelo chat, "cria um dragão vermelho voando em 3D" gera **na hora, no navegador** (sem PC e sem cérebro). Você pode girar o modelo e baixar o `.glb`.
Já "gera um gato andando em 3D **no PC**" vira uma tarefa: o PC gera o `.glb`, uma prévia `.png` e, se tiver ffmpeg, um vídeo `.mp4`.
O `.glb` abre no Blender, no Windows (Visualizador 3D), em sites e em engines de jogos.

**Limitação honesta:** os modelos são montados por código, com formas simples num estilo "brinquedo". Ainda não é geração 3D por IA a partir de qualquer texto. Para isso, o próximo passo seria um modelo como TRELLIS ou Hunyuan3D numa placa NVIDIA. Na RX 7600 pode funcionar via ROCm, mas sem garantia.

## Chat sem cérebro

Sem nenhum PC com o Ollama ligado, o chat ainda faz:

- vídeo (link do Rafa Studio);
- 3D;
- reunião;
- tarefa no PC;
- **contas exatas**.

Só não conversa livremente.
