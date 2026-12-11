# Meet Flare — reuniões de vídeo

*Conecte. Colabore. Compartilhe.* Endereço: `/meet` (salas em `/room/ABCD-EFGH-JKLM`).
Identidade: modo escuro, laranja `#FF4D2E` / `#FF8A3D`, fundo `#0D1424`, Montserrat nos títulos e Inter na interface.

## Arquitetura

```
 Navegador (React)                          Supabase                         LiveKit Cloud (SFU)
 ───────────────────                        ────────────────────────         ─────────────────────
 Painel / Minhas reuniões ── REST (RLS) ──► meet_rooms
 "Pronto para entrar?"   ── RPC ─────────► meet_get_room
 Chamada ── POST livekit-token ──────────► Edge Function livekit-token ──► Twirp RoomService
          ◄── token JWT (6 h) ───────────  (chave secreta só aqui)         (CreateRoom, Mute, Remove, Delete)
          ══ áudio/vídeo/tela/dados (WebRTC + TURN do LiveKit) ════════════════► sala
```

- **Mídia pelo LiveKit (SFU):** cada pessoa envia o vídeo uma vez; o servidor repassa. Funciona entre redes diferentes
  (o LiveKit tem TURN), com simulcast, dynacast, adaptive stream, VP8, DTX e RED no áudio.
  O antigo modo ponto-a-ponto (sem TURN) foi removido — era a causa da tela preta e do som que não saía.
- **Token:** gerado só na função `livekit-token`, assinado com `LIVEKIT_API_SECRET` (nunca vai ao navegador).
  O token diz o que cada um pode publicar (câmera, microfone, tela) conforme as regras da sala; o organizador ganha `roomAdmin`.
- **Moderação no servidor:** silenciar, silenciar todos, remover (e bloquear a volta), trancar/destrancar e encerrar
  passam pela função, que confere se quem pediu é o dono da sala. Um participante comum recebe 403.
- **Chat, mão levantada e reações:** pelo canal de dados da própria sala LiveKit (mensagens privadas usam `destinationIdentities`).
- **SDK:** `livekit-client` 2.26.3, servido do próprio site (`/vendor`, copiado no build); se faltar, a mesma versão do jsDelivr.

## Configuração (uma vez)

1. Crie uma conta grátis em <https://cloud.livekit.io> e um projeto.
2. Em **Settings → Keys**, copie a **URL** (`wss://...livekit.cloud`), a **API Key** e o **API Secret**.
3. No Supabase, em **Edge Functions → Secrets**, cadastre `LIVEKIT_URL`, `LIVEKIT_API_KEY` e `LIVEKIT_API_SECRET`.
   Enquanto não estiverem cadastradas, a chamada mostra: “O servidor de vídeo (LiveKit) ainda não foi configurado…”.

O plano grátis do LiveKit Cloud cobre testes e uso leve (minutos de participante e banda mensais limitados).

## Rodar local e testar

- `npm run meet:local` → `http://localhost:5180/meet` (servidor local com a mesma API do Supabase e a **mesma lógica**
  da função `livekit-token`). Com as três variáveis `LIVEKIT_*` no `.env`, usa o LiveKit de verdade.
- `npm run test:meet` → teste ponta a ponta com 3–4 navegadores (computador e celular). Sem LiveKit na máquina de teste,
  ele usa um SDK falso (`tests/fake-livekit.js`) e uma sala falsa no servidor local: testa toda a interface, permissões,
  moderação e o fluxo de faixas; a mídia remota nesse teste é sintetizada. A mídia real é do LiveKit.
- `tests/unit/livekit.test.ts` → token (assinatura, permissões, dono x convidado), recusas e moderação.

## Funcionalidades (etapas 1 e 2)

Painel com barra lateral (Início, Minhas reuniões, Configurações) e abas no celular · criar sala com limite (2–100),
nome obrigatório, regras de câmera/microfone/tela · entrar por código ou link, sem conta · prévia com escolha de câmera,
microfone, saída e qualidade · grade e modo destaque, fixar quadro, tela em destaque · indicador de quem fala e da
qualidade da conexão · mão levantada, reações, chat geral e privado com links · atalhos (M, V, S, H, C, P) ·
organizador: silenciar, silenciar todos, remover, trancar, encerrar para todos · histórico (encerrar/apagar) ·
perfil e troca de senha · diagnóstico copiável · app Android para compartilhar a tela do celular · PWA instalável.

## Próximas etapas (combinadas)

3 reuniões agendadas, senha e sala de espera · 4 layouts extras · 5 chat salvo · 6 permissões finas · 7 gravação ·
8 legendas/tradução · 9 quadro branco, enquetes, notas, timer, salas paralelas, desfoque · 10 agenda e convites por e-mail ·
11 login com Google · 12 administração, planos e segurança · 13 app Android com a nova marca.
