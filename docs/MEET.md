# Rafa Meet — reuniões de vídeo, áudio, tela e chat

Endereço: **https://rafa-studio-ai.vercel.app/meet** · salas em `/room/ABCD-1234-EFGH`.

## Arquitetura

```
 Navegador A ──── WebRTC (áudio, vídeo, tela; criptografado DTLS-SRTP) ──── Navegador B
     │                                                                         │
     └──── Sinalização (ofertas, candidatos ICE, chat, presença) ──────────────┘
            Supabase Realtime (produção)  ou  meet-server/server.js (local)
     Auth + salas: Supabase Auth + tabela meet_rooms (RLS) · STUN/TURN: Edge Function "ice-servers"
```

| Peça | Arquivo | O que faz |
|---|---|---|
| Sinalização | `src/meet/realtime.ts` | Cliente do Supabase Realtime (protocolo Phoenix): broadcast + presença, reconexão com espera progressiva, batimento |
| Mídia | `src/meet/rtc.ts` | Malha P2P com *perfect negotiation*, anti-colisão, vigia que reinicia o ICE, banda por nº de pessoas, detecção de conexão lenta |
| Dispositivos | `src/meet/media.ts` | Câmera/microfone/tela/saída, qualidade, mensagens de erro amigáveis, medidor de nível |
| Salas/Auth | `src/meet/api.ts`, `src/cloud/cloud.ts` | Criar/obter/alterar sala, login com senha, cadastro, recuperação, perfil |
| Interface | `src/meet/ui/*` | Início, pré-entrada, chamada, chat, participantes, organizador, configurações |
| Servidor local | `meet-server/server.js` | Mesma API do Supabase (auth, REST, RPC, função, Realtime) para rodar sem nuvem e nos testes |
| Banco | `supabase/migrations/003_meet.sql` | Tabela `meet_rooms` com RLS + função `meet_get_room` |
| TURN | `supabase/functions/ice-servers` | Devolve STUN/TURN; credenciais ficam nos secrets |

**Por que Supabase Realtime e não WebSocket próprio:** a Vercel não mantém conexões WebSocket abertas;
o Supabase já tem um servidor de tempo real gerenciado, com o mesmo login. Para rodar sem nuvem, o
`meet-server` fala exatamente o mesmo protocolo — o app é o mesmo nos dois casos.

### P2P × SFU
- **P2P (atual):** cada pessoa envia o vídeo para cada outra. Excelente até **6–8 pessoas** (latência mínima, sem servidor de mídia).
  Acima disso o upload de cada um cresce (n−1 envios). O app já reduz a resolução/banda automaticamente conforme o número de pessoas.
- **SFU (próximo passo para salas grandes):** cada um envia 1 vez para um servidor (ex.: LiveKit, mediasoup) que repassa.
  A interface já separa sinalização (`realtime.ts`) e mídia (`rtc.ts`); trocar `Mesh` por um cliente SFU não muda a UI.

## Rodar localmente
```bash
npm install
npm run build:web          # gera dist-web/ (app, painel e Meet)
npm run meet:local         # http://localhost:5180/meet
```
Teste com duas janelas (uma normal e uma anônima). Câmera e microfone só funcionam em **HTTPS ou localhost**.

### Duas máquinas na mesma rede
```bash
npm run meet:lan           # HTTPS com certificado próprio em https://SEU-IP:5180/meet
```
No outro aparelho, abra o endereço e aceite o aviso do certificado. Para internet aberta, use a produção (Vercel + Supabase).

## Produção (Vercel + Supabase)
1. Rode as migrações `001`, `002` e `003` no Supabase (SQL Editor).
2. Supabase → **Authentication → URL Configuration**: Site URL `https://rafa-studio-ai.vercel.app`, Redirect `https://rafa-studio-ai.vercel.app/**`.
3. Na Vercel, `RAFA_SUPABASE_URL` e `RAFA_SUPABASE_KEY` (chave pública).
4. Edge Function `ice-servers` publicada (já está). Opcional: configure um TURN nos secrets (abaixo).
5. HTTPS: a Vercel já entrega HTTPS automaticamente (obrigatório para câmera/microfone).

### STUN/TURN
- **STUN** (já configurado: Google e Cloudflare) descobre o endereço público — resolve a maioria das conexões.
- **TURN** retransmite a mídia quando a conexão direta é impossível (4G com CGNAT de algumas operadoras, redes corporativas, firewalls).
  Sem TURN, **uma parte das chamadas entre redes difíceis não conecta**. Opções:
  - Cloudflare Calls TURN (camada gratuita generosa) → secrets `CLOUDFLARE_TURN_KEY_ID` e `CLOUDFLARE_TURN_API_TOKEN`;
  - Metered.ca (gratuito com limite) → `METERED_DOMAIN` e `METERED_API_KEY`;
  - servidor próprio **coturn** → `TURN_URLS`, `TURN_USERNAME`, `TURN_CREDENTIAL`.

## Testes
`npm run test:meet` abre 3 navegadores reais (computador e celular), com câmera/microfone simulados, e verifica:
cadastro, criação de sala, link, pré-visualização, conexão WebRTC, vídeo ao vivo nos dois sentidos, áudio, liga/desliga,
compartilhamento de tela (destaque + câmera ativa), chat (nome, horário, sistema), entrada só com áudio, silenciar,
comando falso ignorado, trancar, remover (e não voltar), bloquear tela, reconexão após queda do servidor,
erro amigável sem permissão de câmera, limite de participantes e encerrar para todos.

## Segurança
- HTTPS obrigatório; mídia WebRTC sempre criptografada (DTLS-SRTP).
- IDs de sala com 60 bits aleatórios (`crypto.getRandomValues`), impossíveis de adivinhar por tentativa.
- Salas: RLS — só o dono cria/altera; convidados só **leem uma sala pelo ID** (`meet_get_room`), não listam.
- Nenhum segredo no app: só a chave pública do Supabase; TURN nos secrets da função.
- Validação no banco (formato do ID, tamanho do nome, limites) e no servidor local.

**Limitações próprias de WebRTC P2P (explicadas com honestidade):**
- **Os participantes veem o IP uns dos outros** (necessário para a conexão direta). Com TURN forçado (`iceTransportPolicy: relay`) isso some, ao custo de mais latência.
- **Moderação é cooperativa:** "silenciar" e "parar tela" são pedidos que o app de cada um obedece; um cliente modificado poderia ignorar.
  Já **remover** e **encerrar** são gravados no banco (verificados no servidor) — quem foi removido não entra de novo.
- O canal de sinalização usa canais públicos do Realtime: quem tiver o ID da sala pode ouvir a sinalização (não a mídia).
  Para salas sensíveis: ativar canais privados do Realtime com políticas RLS (melhoria planejada).
- Sem gravação no servidor (P2P não passa por servidor). Gravação exige SFU.

## Recursos funcionando
Criar/entrar por código ou link · copiar/compartilhar convite · contador de pessoas · nome da sala, limite, exigir nome,
permitir tela/mic/câmera · pré-entrada com prévia, medidor e dispositivos · vídeo, áudio, só áudio · trocar câmera ·
escolher microfone e saída (quando o navegador permite) · grade automática e destaque · tela cheia · quem está falando ·
status de mic/câmera · tela inteira/janela/aba (o navegador oferece) com aviso, destaque e parar · chat com sistema ·
participantes com volume individual · organizador: silenciar, remover, trancar, controlar tela, encerrar ·
conta: cadastro, login, sair, recuperar senha, perfil com nome e foto · reconexão automática, aviso de conexão lenta,
troca de rede, dispositivo desconectado, permissões negadas · tema claro/escuro · atalhos (M V S C P F Esc) ·
layout próprio para celular (vertical e horizontal).

## Depende de infraestrutura externa
- **TURN** para redes restritivas (ver acima).
- **E-mails de cadastro/recuperação**: o Supabase envia com limite baixo no plano gratuito; para uso real, configure SMTP próprio.
- **Salas grandes (>8)** e **gravação**: precisam de um SFU.
- **Compartilhar tela no celular**: nenhum navegador de celular permite (nem Android, nem iPhone) — só um app instalado. No computador funciona no Chrome, Edge, Firefox e Safari. Se a tela chegar preta, compartilhe uma "Janela" ou "Guia" em vez da tela inteira ou desative a aceleração de hardware do Chrome.

## App Android (compartilhar a tela do celular)

O navegador do celular não deixa compartilhar a tela. O app **Rafa Meet para Android** abre a mesma chamada e usa a gravação de tela do Android (MediaProjection), igual ao app do Google Meet.

- **Baixar:** https://github.com/biioslv-Jumper/Bralium-/releases/download/android-latest/rafa-meet.apk (o link também aparece na tela inicial do Meet quando ela é aberta num Android).
- **Instalar:** abra o arquivo no celular. O Android vai pedir para permitir "instalar apps desconhecidos" para o navegador ou para o app de arquivos.
- **Usar:** entre na reunião pelo app (os links de convite abrem nele) e toque no botão de tela. O Android pergunta se pode gravar a tela; toque em "Começar". Para parar, use o botão da chamada ou o "Parar" da notificação.
- Para a tela continuar indo depois que você trocar de app, o app fica em primeiro plano, com uma notificação.

Como o app é montado: a pasta `android/` (Kotlin, sem bibliotecas extras) é compilada pelo GitHub Actions (`.github/workflows/android.yml`) a cada mudança, e o APK sai no release `android-latest`. Para assinar com uma chave sua, crie os segredos `RAFA_KEYSTORE_B64`, `RAFA_KEYSTORE_PASSWORD`, `RAFA_KEY_ALIAS` e `RAFA_KEY_PASSWORD`; sem eles, o Actions usa uma chave de depuração fixa guardada no cache. Também dá para abrir a pasta `android/` no Android Studio.

A tela vai em até 1280 px a 10 quadros por segundo, em JPEG. Isso basta para mostrar apps, fotos e documentos; jogos e vídeos rápidos ficam travados. O som do celular não vai junto.
