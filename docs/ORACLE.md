# Reserva grátis na Oracle Cloud

Quando os PCs estiverem desligados, o chat usa um servidor grátis da Oracle como **cérebro reserva**. Quando um PC liga de novo, o chat volta para ele sozinho, conferindo a cada minuto. Se o PC cair no meio de uma resposta, a reserva assume na hora e o chat avisa.

## Como "somar" o PC e a Oracle

Não dá para juntar os dois num cérebro maior. Dividir um modelo entre máquinas pela internet fica mais lento que usar uma só. O que dá é **dividir o trabalho**:

- **Chat:** responde no PC, que tem placa de vídeo e é rápido. A Oracle só entra quando o PC não está disponível.
- **3D:** a Oracle também tem o agente com o papel `3d`. Tarefas 3D sem PC escolhido vão para quem estiver livre primeiro, PC ou Oracle, e o PC fica liberado para o chat.
- **Treino:** só nos PCs, porque a Oracle não tem placa de vídeo.

## Montar (uma vez, cerca de 30 minutos)

1. Crie a conta em **cloud.oracle.com** (plano Always Free). Ela pede cartão só para verificar e não cobra no plano grátis.
2. Crie uma instância: **Ubuntu 24.04**, shape **Ampere (VM.Standard.A1.Flex)**, com **2 OCPUs e 12 GB**, que é o limite grátis desde junho de 2026. Se aparecer "sem capacidade", tente outra hora ou com 1 OCPU.
3. Entre por SSH. No painel do Rafa AI, vá em **PCs e tarefas → Gerar código** e, no servidor, rode:
   ```bash
   curl -fsSL https://rafa-studio-ai.vercel.app/oracle-setup.sh -o oracle-setup.sh
   bash oracle-setup.sh CODIGO
   ```
   O script instala o Ollama com o `qwen2.5:3b`, o agente (como serviço que religa sozinho) e o Tailscale. No passo do Tailscale, abra o link e entre com a **mesma conta** dos PCs e do celular.
4. No fim, ele mostra um endereço `https://rafa-oracle….ts.net`. No chat, vá em **Conectar cérebro → Reserva na nuvem**, cole o endereço, use o modelo `qwen2.5:3b` e toque em **Testar** e depois em **Salvar**.

## O que esperar

- Sem placa de vídeo, a reserva é **lenta**: algumas palavras por segundo. Para respostas mais rápidas, use `MODELO=qwen2.5:1.5b bash oracle-setup.sh CODIGO`, mas ele erra mais.
- O modelo é menor que o dos PCs, então as respostas são mais simples. As ferramentas (vídeo, 3D, contas, reunião) funcionam igual.
- A Oracle pode desligar servidores grátis que ficam muito tempo parados. Se a reserva sumir, entre no painel da Oracle e ligue a instância de novo.
- Nada fica aberto na internet. O cérebro só é acessível pelo Tailscale, por aparelhos da sua conta.
