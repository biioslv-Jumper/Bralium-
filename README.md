# BRALIUM — Plataforma Web

Site institucional + catálogo de serviços + portfólio/parcerias + sistema de orçamentos + painel administrativo, com **Next.js 15 (App Router) + React 19 + TypeScript + Tailwind CSS** e **Supabase** (Postgres, Auth, Storage e RLS) como backend.

Tudo o que aparece no site (textos, serviços, projetos, imagens, contatos, SEO, seções da Home, página de Parcerias) é editável pelo painel `/admin`, sem mexer no código.

---

## Sumário

1. [Instalação](#1-instalação)
2. [Configurar o `.env`](#2-configurar-o-env)
3. [Criar o projeto no Supabase](#3-criar-o-projeto-no-supabase)
4. [Configurar o banco](#4-configurar-o-banco)
5. [Executar as migrations](#5-executar-as-migrations)
6. [Configurar o Supabase Auth](#6-configurar-o-supabase-auth)
7. [Configurar o Storage](#7-configurar-o-storage)
8. [Políticas RLS](#8-políticas-rls)
9. [Criar o primeiro administrador](#9-criar-o-primeiro-administrador)
10. [Executar localmente](#10-executar-localmente)
11. [Deploy](#11-deploy)
12. [Alterar as informações do site](#12-alterar-as-informações-do-site)
13. [Adicionar projetos](#13-adicionar-projetos)
14. [Adicionar serviços](#14-adicionar-serviços)
15. [Estrutura do código](#estrutura-do-código) · [Segurança](#segurança) · [Expansão futura](#expansão-futura)

---

## 1. Instalação

Requisitos: **Node.js 20.6+** e npm.

```bash
npm install
```

## 2. Configurar o `.env`

```bash
cp .env.example .env.local
```

| Variável | Onde encontrar | Exposta ao navegador? |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API → Project URL | Sim (segura) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API Keys → `anon`/publishable | Sim (segura por causa da RLS) |
| `NEXT_PUBLIC_SITE_URL` | URL do site (`http://localhost:3000` em dev) | Sim |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → API Keys → `service_role` (secret) | **Não — somente servidor** |
| `ADMIN_EMAIL`, `ADMIN_USERNAME`, `ADMIN_PASSWORD` | Você define (usadas só pelo script de criação do admin) | Não |

> ⚠️ **Nunca** coloque a `SUPABASE_SERVICE_ROLE_KEY` com prefixo `NEXT_PUBLIC_` e **nunca** versione o `.env.local` (já está no `.gitignore`). No código, a service role só é usada em `src/lib/supabase/admin.ts`, que importa `server-only` — o build falha se alguém tentar usá-la no navegador.

A service role é usada **apenas** para: (a) permitir login pelo nome de usuário (ex.: `Biojumper`) em vez do e-mail; (b) o script `npm run create-admin`. Sem ela, o login funciona normalmente com e-mail.

## 3. Criar o projeto no Supabase

1. Acesse <https://supabase.com/dashboard> → **New project**.
2. Nome: `bralium`. Região sugerida: **South America (São Paulo)**.
3. Defina uma senha forte para o banco e guarde-a.
4. Ao terminar, copie a URL e as chaves para o `.env.local` (passo 2).

## 4. Configurar o banco

O schema completo está em `supabase/migrations/`:

| Arquivo | Conteúdo |
| --- | --- |
| `20261113000001_schema.sql` | Tabelas, relacionamentos, índices, triggers, funções (`is_admin`, `partners_enabled`...) |
| `20261113000002_rls.sql` | Row Level Security de todas as tabelas |
| `20261113000003_storage.sql` | Bucket `media`, limites de upload e políticas do Storage |
| `20261113000004_seed.sql` | Dados iniciais: configurações, seções da Home, 10 categorias e 74 serviços, projeto de exemplo |

**Tabelas:** `profiles` (base de administradores e futuros níveis de acesso), `site_settings` (linha única), `social_links`, `homepage_sections`, `service_categories`, `services`, `projects`, `project_images`, `testimonials`, `quotes`, `contact_messages`.

## 5. Executar as migrations

**Opção A — SQL Editor (mais simples):** no painel do Supabase, abra **SQL Editor** e execute o conteúdo de cada arquivo de `supabase/migrations/` **na ordem numérica**.

**Opção B — Supabase CLI:**

```bash
npx supabase login
npx supabase link --project-ref SEU_PROJECT_REF
npx supabase db push
```

Para recriar o banco do zero em outro projeto, basta repetir o processo — as migrations são reproduzíveis.

## 6. Configurar o Supabase Auth

Em **Authentication**:

1. **URL Configuration**
   - *Site URL*: `http://localhost:3000` (em produção, o domínio final, ex.: `https://www.bralium.com.br`).
   - *Redirect URLs*: adicione `http://localhost:3000/auth/callback` e `https://SEU-DOMINIO/auth/callback`.
2. **Sign In / Providers → Email**: mantenha *Email* habilitado e **desative "Allow new users to sign up"** (apenas administradores criam contas).
3. **Emails → SMTP** (recomendado em produção): configure um SMTP próprio (Resend, Brevo, SES...) para que os e-mails de recuperação de senha não caiam no limite do SMTP padrão.
4. A recuperação de senha usa o template padrão *Reset Password*; o link volta para `/auth/callback`, que leva o usuário a **Minha conta** para definir a nova senha.

## 7. Configurar o Storage

A migration `..._storage.sql` já cria tudo:

- Bucket **`media`** (público para leitura via URL).
- Limite de **5 MB** por arquivo e tipos permitidos: JPG, PNG, WEBP, GIF, AVIF e ICO (validados pelo próprio Supabase, além da validação no painel). SVG é bloqueado por segurança (pode conter scripts).
- Pastas: `branding/`, `home/`, `services/`, `projects/`, `gallery/`, `testimonials/`, `seo/`.
- Apenas administradores podem enviar, substituir ou excluir arquivos.

As imagens nunca são salvas no banco como base64 — o banco guarda só a URL. Ao trocar ou remover uma imagem pelo painel, o arquivo antigo é apagado do Storage automaticamente.

## 8. Políticas RLS

Todas as tabelas têm RLS ativa (arquivo `..._rls.sql`). Resumo:

| Quem | Pode |
| --- | --- |
| Visitante (anon) | Ler apenas registros **ativos** de serviços, categorias, depoimentos, seções da Home, redes sociais e configurações |
| Visitante (anon) | Ler projetos **somente se** o projeto estiver ativo **e** a página de Parcerias estiver ativada (regra aplicada no banco via `partners_enabled()`) |
| Visitante (anon) | **Inserir** orçamentos e mensagens (não pode ler, editar nem apagar) |
| Admin (`profiles.role = 'admin'`) | Criar, editar, excluir, ativar/desativar tudo e alterar configurações |
| Qualquer usuário | Nunca pode promover a si mesmo a admin (bloqueado por trigger) |

O front-end também verifica permissões (middleware + `requireAdmin()` + checagem em cada Server Action), mas **a segurança real está no banco**.

Depois de aplicar as migrations, rode **Advisors → Security** no painel do Supabase para confirmar que não há alertas.

## 9. Criar o primeiro administrador

O Supabase Auth exige e-mail. Por isso o admin tem **e-mail + nome de usuário**: é possível entrar digitando `Biojumper` ou o e-mail.

**Opção A — script (recomendado):**

1. No `.env.local`, preencha `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_EMAIL` (um e-mail real seu, usado na recuperação de senha), `ADMIN_USERNAME=Biojumper` e `ADMIN_PASSWORD` (a senha inicial).
2. Rode:

   ```bash
   npm run create-admin
   ```

3. **Apague `ADMIN_PASSWORD` do `.env.local`** em seguida.

O script cria o usuário no Supabase Auth (que guarda só o hash da senha), atribui o papel `admin`, define o nome de usuário e marca a senha como **temporária** — no primeiro login o painel pede a troca.

**Opção B — pelo painel do Supabase:**

1. **Authentication → Users → Add user → Create new user**, informe e-mail e senha e marque *Auto Confirm User*.
2. No **SQL Editor**:

   ```sql
   update public.profiles
      set role = 'admin', username = 'Biojumper', must_change_password = true
    where email = 'seu-email@dominio.com';
   ```

**Mais administradores:** crie o usuário (opção B, passo 1) e rode o `update` com outro `username`.
**Redefinir a senha via script:** `npm run create-admin -- --reset-password`.

## 10. Executar localmente

```bash
npm run dev
```

- Site: <http://localhost:3000>
- Painel: <http://localhost:3000/admin>

Outros comandos: `npm run build`, `npm start`, `npm run lint`, `npm run typecheck`.

## 11. Deploy

**Vercel (recomendado):**

1. Suba o código para um repositório no GitHub (**sem** `.env.local`).
2. Em <https://vercel.com/new>, importe o repositório (framework detectado: Next.js).
3. Em *Environment Variables*, cadastre `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL` (domínio final) e `SUPABASE_SERVICE_ROLE_KEY`. Não cadastre `ADMIN_PASSWORD`.
4. Deploy. Depois, em *Settings → Domains*, conecte o domínio (o SSL é automático).
5. No Supabase, atualize **Site URL** e **Redirect URLs** (passo 6) com o domínio de produção.
6. No painel, em **Configurações → SEO**, preencha a "URL do site" (usada no sitemap e no Open Graph).

**Analytics (visitantes):** ative o *Vercel Analytics* no projeto (aba Analytics) e adicione o pacote `@vercel/analytics` com `<Analytics />` no `src/app/layout.tsx`, ou use Google Analytics/Plausible.

Outras hospedagens Node (Render, Railway, VPS com `npm run build && npm start`) também funcionam com as mesmas variáveis.

## 12. Alterar as informações do site

Tudo em `/admin`:

| Menu | O que muda |
| --- | --- |
| **Configurações** | Nome da empresa, slogan, logo, símbolo, favicon, WhatsApp (ativa o botão flutuante), telefone, e-mail, endereço, horário, textos de Sobre/Missão/Visão/Valores, rodapé, página Soluções, SEO (título, descrição, palavras-chave, imagem de compartilhamento), título da página de Parcerias e redes sociais |
| **Página inicial** | Ativar/ocultar cada seção (Hero, Serviços, Diferenciais, Parcerias, Projetos em destaque, Depoimentos, CTA, Contato), ordem, títulos, textos, botões, números do Hero, imagem do topo e itens de Diferenciais |
| **Depoimentos** | Adicionar/editar/excluir/ativar (use apenas depoimentos reais e autorizados) |
| **Orçamentos** | Ver solicitações, filtrar por status, buscar, mudar status (Novo → Em análise → Contatado → Em negociação → Aprovado/Recusado → Finalizado), anotações internas, responder por e-mail/WhatsApp |
| **Mensagens** | Ver, marcar como lida/não lida, excluir |
| **Minha conta** | Trocar senha, nome e nome de usuário |

As alterações aparecem no site imediatamente (cache revalidado a cada salvamento).

## 13. Adicionar projetos

**Projetos / Parcerias → Adicionar projeto.** Campos: nome, cliente, categoria, resumo, descrição, resultado, tecnologias (separadas por vírgula), data, link, imagem de capa, logo do cliente, galeria (várias imagens com legenda e ordem), ativo, destaque e ordem.

- **Ativo/Inativo:** projetos inativos não aparecem no site (continuam salvos).
- **Destaque:** projetos em destaque aparecem primeiro e na seção "Projetos em destaque" da Home.
- **Excluir:** pede confirmação e apaga também as imagens.
- **Exibir página de Parcerias 🟢/🔴:** o interruptor no topo da tela (também no Dashboard e em Configurações). Desativado ⇒ some do menu, some da Home, a página `/parcerias` retorna 404 e o banco deixa de entregar projetos ao público. Os projetos ficam guardados e voltam a aparecer ao reativar.

## 14. Adicionar serviços

**Serviços → Adicionar serviço.** Campos: nome, categoria, ícone (seletor visual), descrição curta, descrição completa, imagem opcional, preço opcional + texto do preço ("A partir de", "Sob consulta"), ativo, destaque na Home e ordem de exibição (também ajustável pelas setas ↑↓ na lista).

Categorias ficam em **Serviços → Categorias** (criar, editar, ativar/desativar, ordenar). Cada serviço ganha uma página própria em `/servicos/<slug>` e aparece automaticamente no formulário de orçamento.

---

## Estrutura do código

```
src/
├── app/
│   ├── (site)/            # Páginas públicas: /, /servicos, /solucoes, /parcerias, /sobre, /contato, /orcamento
│   ├── admin/
│   │   ├── (painel)/      # Rotas protegidas: dashboard, projetos, serviços, orçamentos, mensagens...
│   │   ├── actions/       # Server Actions do painel (validação + checagem de admin)
│   │   ├── login/  recuperar-senha/
│   ├── actions/public.ts  # Envio de orçamento e contato (validação, honeypot, rate limit)
│   ├── auth/              # callback (links de e-mail) e signout
│   ├── sitemap.ts  robots.ts  layout.tsx  globals.css
├── components/
│   ├── ui/                # Reutilizáveis: Button, Field, ActionForm, Toast, Modal, ConfirmButton, ImageUpload, GalleryUpload, IconPicker
│   ├── site/              # Header, Footer, cards, formulários públicos, seções da Home
│   └── admin/             # Shell do painel, tabelas, filtros, toggles e formulários
├── lib/
│   ├── supabase/          # client (navegador), server (sessão e público), admin (service role, só servidor), middleware
│   ├── data/public.ts     # Consultas do site público
│   ├── auth.ts  admin.ts  # Sessão, requireAdmin, wrapper das ações administrativas
│   ├── validations.ts     # Schemas Zod (todos os formulários)
│   ├── storage.ts  icons.tsx  constants.ts  utils.ts  env.ts
├── types/                 # Tipos das tabelas
└── middleware.ts          # Renova sessão e protege /admin
supabase/migrations/       # Schema, RLS, Storage e seed
scripts/create-admin.mjs   # Criação do primeiro administrador
```

## Segurança

- Autenticação 100% Supabase Auth (senhas com hash; nenhuma senha no código ou no banco em texto puro).
- RLS em todas as tabelas e no Storage; o papel de admin é verificado no banco (`is_admin()`).
- `/admin` protegido no middleware, no layout (`requireAdmin`) e em cada Server Action.
- Validação de todos os dados com Zod no servidor + restrições `CHECK` no banco.
- Uploads: tipo e tamanho validados no navegador e pelo bucket; SVG bloqueado.
- Formulários públicos: honeypot anti-spam e limite de envios por IP (em memória; para várias instâncias use Upstash/Redis).
- Login sem enumeração de usuários; troca obrigatória da senha inicial.
- Cabeçalhos de segurança (HSTS, X-Frame-Options, nosniff, Referrer-Policy) em `next.config.mjs`.

## Expansão futura

A arquitetura já prevê crescimento:

- `profiles.role` aceita `admin`, `editor` e `client` → múltiplos administradores, níveis de permissão e **área do cliente** (`is_staff()` já existe para editores).
- `quotes` e `contact_messages` são a base de um **CRM** (adicione `clients`, `deals`, `contracts`, `invoices`, `tickets` com FK para `profiles`).
- `site_settings.extra` (JSONB) guarda configurações novas sem migration.
- Server Actions centralizadas em `withAdmin()` facilitam logs/auditoria, notificações e integrações (WhatsApp, e-mail, pagamentos) — ex.: disparar uma Edge Function do Supabase ao receber um orçamento.
- Ícones, seções e categorias são dados — novos serviços e conteúdos não exigem código.
