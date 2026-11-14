-- =====================================================================
-- BRALIUM — Dados iniciais (idempotente). Tudo pode ser alterado no /admin.
-- =====================================================================

insert into public.site_settings (
  id, company_name, tagline, email, city, business_hours,
  about_title, about_text, mission, vision, company_values, footer_text,
  solutions_title, solutions_text,
  seo_title, seo_description, seo_keywords,
  partners_page_enabled, partners_page_title, partners_page_subtitle
) values (
  1, 'BRALIUM', 'Web & Digital', null, null, 'Segunda a sexta, das 9h às 18h',
  'Tecnologia que impulsiona negócios',
  'A BRALIUM é uma empresa de tecnologia e soluções digitais. Criamos sites, sistemas, automações e integrações sob medida para empresas que querem crescer com organização, segurança e qualidade. Unimos design profissional, engenharia moderna e um atendimento próximo para transformar ideias em produtos digitais que geram resultado.',
  'Entregar soluções digitais que simplificam processos e aceleram o crescimento dos nossos clientes.',
  'Ser referência em desenvolvimento digital sob medida para empresas brasileiras.',
  'Transparência, qualidade, segurança, inovação e compromisso com o resultado do cliente.',
  'Sites, sistemas, automações e soluções digitais para empresas.',
  'Soluções digitais completas para cada etapa do seu negócio',
  'Da presença digital à automação com inteligência artificial: combinamos serviços para resolver desafios reais da sua empresa.',
  'BRALIUM — Sites, Sistemas e Soluções Digitais',
  'A BRALIUM desenvolve sites, sistemas web, aplicativos, automações, integrações e soluções com inteligência artificial para empresas.',
  'criação de sites, sistemas web, automação, integrações, desenvolvimento, aplicativos, inteligência artificial',
  true, 'Parcerias', 'Conheça alguns dos projetos que desenvolvemos para empresas parceiras.'
) on conflict (id) do nothing;

insert into public.homepage_sections (key, label, title, subtitle, content, is_active, sort_order) values
('hero', 'Hero (topo da página)',
 'Transformamos ideias em soluções digitais.',
 'A BRALIUM desenvolve sites, sistemas, automações e soluções personalizadas para empresas que querem crescer com tecnologia, segurança e qualidade.',
 '{"badge":"Tecnologia & Soluções Digitais","primary_label":"Solicitar orçamento","primary_href":"/orcamento","secondary_label":"Conhecer nossos serviços","secondary_href":"/servicos","image_url":"","stats":[{"value":"100%","label":"Projetos sob medida"},{"value":"24/7","label":"Sistemas no ar"},{"value":"360°","label":"Do site à automação"}]}'::jsonb,
 true, 10),
('services', 'Serviços', 'O que fazemos', 'Soluções completas para colocar sua empresa no próximo nível digital.', '{"limit":6}'::jsonb, true, 20),
('differentials', 'Diferenciais', 'Por que escolher a BRALIUM', 'Cada projeto é construído com cuidado técnico, foco em resultado e pensando no futuro do seu negócio.',
 '{"items":[
   {"icon":"Wand2","title":"Desenvolvimento personalizado","description":"Nada de modelos prontos: cada solução é feita para o seu negócio."},
   {"icon":"Palette","title":"Design profissional","description":"Interfaces modernas que transmitem confiança e valorizam sua marca."},
   {"icon":"MonitorSmartphone","title":"Responsividade","description":"Experiência impecável em celulares, tablets, notebooks e desktops."},
   {"icon":"ShieldCheck","title":"Segurança","description":"Autenticação, controle de acesso e boas práticas em todas as camadas."},
   {"icon":"TrendingUp","title":"Escalabilidade","description":"Arquitetura preparada para crescer junto com a sua empresa."},
   {"icon":"LifeBuoy","title":"Suporte","description":"Acompanhamento próximo antes, durante e depois da entrega."},
   {"icon":"Plug","title":"Integrações","description":"Conectamos pagamentos, WhatsApp, e-mail, ERPs e muito mais."},
   {"icon":"Workflow","title":"Automação","description":"Processos automatizados para sua equipe focar no que importa."}
 ]}'::jsonb, true, 30),
('partners', 'Parcerias (clientes)', 'Empresas que confiam na BRALIUM', 'Projetos desenvolvidos lado a lado com nossos parceiros.', '{"limit":6}'::jsonb, true, 40),
('featured_projects', 'Projetos em destaque', 'Projetos em destaque', 'Alguns trabalhos que nos enchem de orgulho.', '{"limit":3}'::jsonb, true, 50),
('testimonials', 'Depoimentos', 'O que dizem nossos clientes', 'A opinião de quem já trabalha com a gente.', '{}'::jsonb, true, 60),
('cta', 'Chamada para ação (CTA)', 'Tem uma ideia? Vamos transformar em realidade.', 'Conte sobre o seu projeto e receba uma proposta personalizada.', '{"button_label":"Solicitar orçamento","button_href":"/orcamento"}'::jsonb, true, 70),
('contact', 'Contato', 'Fale com a gente', 'Envie uma mensagem e retornaremos o quanto antes.', '{}'::jsonb, true, 80)
on conflict (key) do nothing;

insert into public.social_links (platform, label, url, sort_order, is_active) values
('instagram', 'Instagram', 'https://instagram.com/', 10, false),
('linkedin', 'LinkedIn', 'https://linkedin.com/', 20, false)
on conflict do nothing;

-- Projeto de exemplo (pode ser editado ou removido no painel)
insert into public.projects (title, slug, client_name, category, short_description, description, result, technologies, is_featured, is_active, sort_order)
values (
  'Site institucional e sistema administrativo',
  'supermercado-japao',
  'Supermercado Japão',
  'Sites e Sistemas',
  'Site institucional e sistema administrativo desenvolvido para apresentação de ofertas, produtos e informações da empresa.',
  'Desenvolvemos o site institucional do Supermercado Japão com um painel administrativo completo para que a equipe publique ofertas, produtos e informações da empresa sem depender de um programador.',
  'Atualização de ofertas em minutos, presença digital profissional e autonomia total para a equipe do supermercado.',
  array['Next.js','React','TypeScript','Supabase','Tailwind CSS'],
  true, true, 10
) on conflict (slug) do nothing;

-- Categorias e serviços iniciais (gerado). Tudo editável pelo painel.
insert into public.service_categories (name, slug, description, icon, sort_order) values ('Sites e Presença Digital', 'sites-e-presenca-digital', 'Sites rápidos, bonitos e otimizados para colocar sua empresa no mapa digital.', 'Globe', 0) on conflict (slug) do nothing;
insert into public.service_categories (name, slug, description, icon, sort_order) values ('E-commerce', 'e-commerce', 'Lojas virtuais completas, prontas para vender com segurança.', 'ShoppingCart', 10) on conflict (slug) do nothing;
insert into public.service_categories (name, slug, description, icon, sort_order) values ('Sistemas Web', 'sistemas-web', 'Sistemas sob medida para organizar, controlar e escalar sua operação.', 'MonitorCog', 20) on conflict (slug) do nothing;
insert into public.service_categories (name, slug, description, icon, sort_order) values ('Aplicativos', 'aplicativos', 'Aplicativos e aplicações web modernas para qualquer dispositivo.', 'Smartphone', 30) on conflict (slug) do nothing;
insert into public.service_categories (name, slug, description, icon, sort_order) values ('APIs e Integrações', 'apis-e-integracoes', 'Conectamos seus sistemas para que tudo funcione em conjunto.', 'Plug', 40) on conflict (slug) do nothing;
insert into public.service_categories (name, slug, description, icon, sort_order) values ('Automações', 'automacoes', 'Elimine tarefas repetitivas e ganhe tempo para o que importa.', 'Workflow', 50) on conflict (slug) do nothing;
insert into public.service_categories (name, slug, description, icon, sort_order) values ('Inteligência Artificial', 'inteligencia-artificial', 'IA aplicada ao seu negócio de forma prática e segura.', 'BrainCircuit', 60) on conflict (slug) do nothing;
insert into public.service_categories (name, slug, description, icon, sort_order) values ('Segurança', 'seguranca', 'Proteção, controle de acesso e boas práticas em cada projeto.', 'ShieldCheck', 70) on conflict (slug) do nothing;
insert into public.service_categories (name, slug, description, icon, sort_order) values ('Manutenção', 'manutencao', 'Seu site e sistema sempre atualizados, rápidos e funcionando.', 'Wrench', 80) on conflict (slug) do nothing;
insert into public.service_categories (name, slug, description, icon, sort_order) values ('Infraestrutura e Publicação', 'infraestrutura-e-publicacao', 'Publicação, hospedagem e configuração profissional.', 'Server', 90) on conflict (slug) do nothing;
insert into public.services (category_id, name, slug, short_description, icon, is_featured, sort_order)
select c.id, v.name, v.slug, v.short_description, v.icon, v.is_featured, v.sort_order
from (values
  ('Sites institucionais', 'sites-institucionais', 'Apresente sua empresa com credibilidade, clareza e um design profissional.', 'Building2', true, 0),
  ('Landing pages', 'landing-pages', 'Páginas focadas em conversão para campanhas, lançamentos e captação de clientes.', 'MousePointerClick', false, 10),
  ('Sites empresariais', 'sites-empresariais', 'Sites completos com múltiplas páginas, painel de gestão e conteúdo administrável.', 'Briefcase', false, 20),
  ('Sites para supermercados', 'sites-para-supermercados', 'Ofertas, encartes, produtos e informações das lojas sempre atualizados.', 'ShoppingBasket', false, 30),
  ('Sites para restaurantes', 'sites-para-restaurantes', 'Cardápio digital, reservas, delivery e localização em um só lugar.', 'UtensilsCrossed', false, 40),
  ('Sites para clínicas', 'sites-para-clinicas', 'Especialidades, equipe, agendamento e contato com foco em confiança.', 'Stethoscope', false, 50),
  ('Sites para imobiliárias', 'sites-para-imobiliarias', 'Catálogo de imóveis com filtros, galerias e captação de interessados.', 'Home', false, 60),
  ('Sites para lojas', 'sites-para-lojas', 'Vitrine digital para apresentar produtos, marcas e diferenciais da loja.', 'Store', false, 70),
  ('Portfólios', 'portfolios', 'Mostre seus trabalhos com uma apresentação visual elegante e organizada.', 'Images', false, 80),
  ('Páginas de vendas', 'paginas-de-vendas', 'Páginas persuasivas e estruturadas para vender produtos e serviços.', 'BadgeDollarSign', false, 90),
  ('Sites personalizados', 'sites-personalizados', 'Projetos sob medida, do layout às funcionalidades específicas do seu negócio.', 'Wand2', false, 100)
) as v(name, slug, short_description, icon, is_featured, sort_order)
cross join public.service_categories c where c.slug = 'sites-e-presenca-digital'
on conflict (slug) do nothing;

insert into public.services (category_id, name, slug, short_description, icon, is_featured, sort_order)
select c.id, v.name, v.slug, v.short_description, v.icon, v.is_featured, v.sort_order
from (values
  ('Lojas virtuais', 'lojas-virtuais', 'Loja online completa, responsiva e preparada para escalar suas vendas.', 'ShoppingCart', true, 0),
  ('Catálogo de produtos', 'catalogo-de-produtos', 'Catálogo organizado com categorias, filtros, busca e fotos de qualidade.', 'LayoutGrid', false, 10),
  ('Carrinho', 'carrinho', 'Carrinho de compras rápido e intuitivo, pensado para reduzir abandono.', 'ShoppingBag', false, 20),
  ('Checkout', 'checkout', 'Fluxo de finalização simples, seguro e otimizado para conversão.', 'CreditCard', false, 30),
  ('Integração com pagamentos', 'integracao-com-pagamentos', 'Pix, cartão e boleto integrados aos principais gateways do mercado.', 'Wallet', false, 40),
  ('Integração com frete', 'integracao-com-frete', 'Cálculo de frete automático integrado a transportadoras e Correios.', 'Truck', false, 50),
  ('Gestão de produtos', 'gestao-de-produtos', 'Painel para cadastrar, editar e organizar produtos, estoque e preços.', 'PackageSearch', false, 60),
  ('Gestão de pedidos', 'gestao-de-pedidos', 'Acompanhe pedidos, status, clientes e entregas em um só painel.', 'ClipboardList', false, 70)
) as v(name, slug, short_description, icon, is_featured, sort_order)
cross join public.service_categories c where c.slug = 'e-commerce'
on conflict (slug) do nothing;

insert into public.services (category_id, name, slug, short_description, icon, is_featured, sort_order)
select c.id, v.name, v.slug, v.short_description, v.icon, v.is_featured, v.sort_order
from (values
  ('Sistemas empresariais', 'sistemas-empresariais', 'Plataformas completas para centralizar a gestão do seu negócio.', 'Building', true, 0),
  ('Sistemas personalizados', 'sistemas-personalizados', 'Soluções desenvolvidas exatamente para os processos da sua empresa.', 'Puzzle', false, 10),
  ('Sistemas de estoque', 'sistemas-de-estoque', 'Controle de entradas, saídas, inventário e alertas de reposição.', 'Boxes', false, 20),
  ('Sistemas de vendas', 'sistemas-de-vendas', 'Gestão de vendas, vendedores, metas e relatórios em tempo real.', 'TrendingUp', false, 30),
  ('Sistemas financeiros', 'sistemas-financeiros', 'Contas a pagar e receber, fluxo de caixa e relatórios financeiros.', 'Landmark', false, 40),
  ('Sistemas de orçamento', 'sistemas-de-orcamento', 'Criação, envio e acompanhamento de orçamentos de forma profissional.', 'Calculator', false, 50),
  ('Sistemas de agendamento', 'sistemas-de-agendamento', 'Agenda online com confirmações, lembretes e gestão de horários.', 'CalendarCheck', false, 60),
  ('Dashboards', 'dashboards', 'Indicadores e gráficos que transformam dados em decisões.', 'BarChart3', false, 70),
  ('Painéis administrativos', 'paineis-administrativos', 'Painéis intuitivos para sua equipe gerenciar conteúdos e operações.', 'LayoutDashboard', false, 80),
  ('CRM', 'crm', 'Gestão de clientes, funil de vendas e histórico de relacionamento.', 'Users', false, 90),
  ('Sistemas internos para empresas', 'sistemas-internos-para-empresas', 'Ferramentas internas que automatizam rotinas e conectam equipes.', 'Network', false, 100)
) as v(name, slug, short_description, icon, is_featured, sort_order)
cross join public.service_categories c where c.slug = 'sistemas-web'
on conflict (slug) do nothing;

insert into public.services (category_id, name, slug, short_description, icon, is_featured, sort_order)
select c.id, v.name, v.slug, v.short_description, v.icon, v.is_featured, v.sort_order
from (values
  ('Aplicativos mobile', 'aplicativos-mobile', 'Apps para Android e iOS com experiência fluida e moderna.', 'Smartphone', true, 0),
  ('Aplicações web', 'aplicacoes-web', 'Aplicações que rodam no navegador com desempenho de software nativo.', 'AppWindow', false, 10),
  ('MVPs', 'mvps', 'Valide sua ideia rapidamente com um produto mínimo viável bem construído.', 'Rocket', false, 20),
  ('Sistemas responsivos', 'sistemas-responsivos', 'Interfaces que funcionam perfeitamente no celular, tablet e desktop.', 'MonitorSmartphone', false, 30),
  ('Aplicativos personalizados', 'aplicativos-personalizados', 'Apps criados sob medida para o seu modelo de negócio.', 'Wand2', false, 40)
) as v(name, slug, short_description, icon, is_featured, sort_order)
cross join public.service_categories c where c.slug = 'aplicativos'
on conflict (slug) do nothing;

insert into public.services (category_id, name, slug, short_description, icon, is_featured, sort_order)
select c.id, v.name, v.slug, v.short_description, v.icon, v.is_featured, v.sort_order
from (values
  ('Criação de APIs', 'criacao-de-apis', 'APIs seguras, documentadas e escaláveis para seus produtos digitais.', 'Code2', true, 0),
  ('Integração com APIs externas', 'integracao-com-apis-externas', 'Conecte seu sistema a serviços e plataformas de terceiros.', 'Plug', false, 10),
  ('Integração com sistemas de terceiros', 'integracao-com-sistemas-de-terceiros', 'Troca de dados automática entre as ferramentas que você já usa.', 'Link2', false, 20),
  ('Integração com pagamentos', 'apis-e-integracoes-integracao-com-pagamentos', 'Gateways de pagamento integrados com segurança e conciliação.', 'Wallet', false, 30),
  ('Integração com WhatsApp', 'integracao-com-whatsapp', 'Mensagens automáticas, notificações e atendimento via WhatsApp.', 'MessageCircle', false, 40),
  ('Integração com e-mail', 'integracao-com-e-mail', 'Envio transacional, notificações e campanhas integradas ao seu sistema.', 'Mail', false, 50),
  ('Integração com sistemas empresariais', 'integracao-com-sistemas-empresariais', 'Conexão entre sistemas de gestão, vendas e atendimento.', 'Building2', false, 60),
  ('Integração com ERPs', 'integracao-com-erps', 'Sincronização de produtos, pedidos, estoque e financeiro com seu ERP.', 'Database', false, 70)
) as v(name, slug, short_description, icon, is_featured, sort_order)
cross join public.service_categories c where c.slug = 'apis-e-integracoes'
on conflict (slug) do nothing;

insert into public.services (category_id, name, slug, short_description, icon, is_featured, sort_order)
select c.id, v.name, v.slug, v.short_description, v.icon, v.is_featured, v.sort_order
from (values
  ('Automação de processos', 'automacao-de-processos', 'Mapeamos e automatizamos fluxos para reduzir erros e custos.', 'Workflow', true, 0),
  ('Automação empresarial', 'automacao-empresarial', 'Rotinas administrativas executadas automaticamente, 24 horas por dia.', 'Cog', false, 10),
  ('Automação de atendimento', 'automacao-de-atendimento', 'Respostas rápidas e triagem automática para seus clientes.', 'Headphones', false, 20),
  ('Automação de vendas', 'automacao-de-vendas', 'Follow-ups, propostas e notificações de vendas automatizados.', 'TrendingUp', false, 30),
  ('Automação de tarefas repetitivas', 'automacao-de-tarefas-repetitivas', 'Planilhas, relatórios e cadastros feitos sem esforço manual.', 'Repeat', false, 40),
  ('Integração entre sistemas', 'integracao-entre-sistemas', 'Dados fluindo entre plataformas sem retrabalho.', 'Share2', false, 50)
) as v(name, slug, short_description, icon, is_featured, sort_order)
cross join public.service_categories c where c.slug = 'automacoes'
on conflict (slug) do nothing;

insert into public.services (category_id, name, slug, short_description, icon, is_featured, sort_order)
select c.id, v.name, v.slug, v.short_description, v.icon, v.is_featured, v.sort_order
from (values
  ('Chatbots', 'chatbots', 'Atendimento inteligente e disponível a qualquer hora.', 'Bot', true, 0),
  ('Assistentes virtuais', 'assistentes-virtuais', 'Assistentes que respondem dúvidas e executam tarefas para sua equipe.', 'Sparkles', false, 10),
  ('Integração com IA', 'integracao-com-ia', 'Recursos de inteligência artificial integrados aos seus sistemas.', 'BrainCircuit', false, 20),
  ('Automação utilizando IA', 'automacao-utilizando-ia', 'Fluxos automatizados que interpretam textos, documentos e dados.', 'Workflow', false, 30),
  ('Sistemas inteligentes', 'sistemas-inteligentes', 'Soluções que aprendem com os dados e apoiam decisões.', 'Cpu', false, 40),
  ('Geração e processamento de conteúdo com IA', 'geracao-e-processamento-de-conteudo-com-ia', 'Criação, resumo e análise de conteúdo em escala.', 'FileText', false, 50)
) as v(name, slug, short_description, icon, is_featured, sort_order)
cross join public.service_categories c where c.slug = 'inteligencia-artificial'
on conflict (slug) do nothing;

insert into public.services (category_id, name, slug, short_description, icon, is_featured, sort_order)
select c.id, v.name, v.slug, v.short_description, v.icon, v.is_featured, v.sort_order
from (values
  ('Implementação de autenticação', 'implementacao-de-autenticacao', 'Login seguro com recuperação de senha e gestão de sessões.', 'KeyRound', true, 0),
  ('Controle de acesso', 'controle-de-acesso', 'Perfis e permissões para que cada usuário veja apenas o necessário.', 'Lock', false, 10),
  ('Proteção de sistemas', 'protecao-de-sistemas', 'Camadas de proteção contra acessos indevidos e ataques comuns.', 'ShieldCheck', false, 20),
  ('Configuração de permissões', 'configuracao-de-permissoes', 'Regras de acesso aplicadas no banco de dados e na aplicação.', 'UserCog', false, 30),
  ('Melhorias de segurança', 'melhorias-de-seguranca', 'Revisão e correção de vulnerabilidades em sistemas existentes.', 'ShieldPlus', false, 40),
  ('Boas práticas de segurança web', 'boas-praticas-de-seguranca-web', 'HTTPS, validações, cabeçalhos seguros e proteção de dados.', 'BadgeCheck', false, 50)
) as v(name, slug, short_description, icon, is_featured, sort_order)
cross join public.service_categories c where c.slug = 'seguranca'
on conflict (slug) do nothing;

insert into public.services (category_id, name, slug, short_description, icon, is_featured, sort_order)
select c.id, v.name, v.slug, v.short_description, v.icon, v.is_featured, v.sort_order
from (values
  ('Atualização de sites', 'atualizacao-de-sites', 'Atualizações técnicas e visuais para manter seu site moderno.', 'RefreshCw', true, 0),
  ('Alteração de conteúdos', 'alteracao-de-conteudos', 'Textos, imagens e páginas atualizados sempre que você precisar.', 'PenLine', false, 10),
  ('Atualização de produtos', 'atualizacao-de-produtos', 'Cadastro e atualização de produtos, preços e ofertas.', 'Package', false, 20),
  ('Correção de problemas', 'correcao-de-problemas', 'Diagnóstico e correção rápida de erros e falhas.', 'Bug', false, 30),
  ('Melhorias de desempenho', 'melhorias-de-desempenho', 'Otimização de velocidade, imagens e carregamento.', 'Gauge', false, 40),
  ('Manutenção de sistemas', 'manutencao-de-sistemas', 'Manutenção preventiva e evolutiva dos seus sistemas.', 'Wrench', false, 50),
  ('Suporte técnico', 'suporte-tecnico', 'Atendimento técnico próximo e ágil para sua equipe.', 'LifeBuoy', false, 60)
) as v(name, slug, short_description, icon, is_featured, sort_order)
cross join public.service_categories c where c.slug = 'manutencao'
on conflict (slug) do nothing;

insert into public.services (category_id, name, slug, short_description, icon, is_featured, sort_order)
select c.id, v.name, v.slug, v.short_description, v.icon, v.is_featured, v.sort_order
from (values
  ('Hospedagem', 'hospedagem', 'Hospedagem estável, rápida e monitorada para seus projetos.', 'Server', true, 0),
  ('Configuração de domínio', 'configuracao-de-dominio', 'Registro e apontamento de domínios e e-mails profissionais.', 'Globe', false, 10),
  ('Deploy', 'deploy', 'Publicação automatizada com segurança e sem tempo fora do ar.', 'CloudUpload', false, 20),
  ('Configuração de ambientes', 'configuracao-de-ambientes', 'Ambientes de desenvolvimento, homologação e produção separados.', 'Layers', false, 30),
  ('SSL', 'ssl', 'Certificado SSL e HTTPS para navegação segura.', 'Lock', false, 40),
  ('Configuração de serviços web', 'configuracao-de-servicos-web', 'Banco de dados, armazenamento, e-mail e serviços em nuvem.', 'Settings', false, 50)
) as v(name, slug, short_description, icon, is_featured, sort_order)
cross join public.service_categories c where c.slug = 'infraestrutura-e-publicacao'
on conflict (slug) do nothing;

