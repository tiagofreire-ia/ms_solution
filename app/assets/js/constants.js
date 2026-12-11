// assets/js/constants.js
// Constantes Globais do WebApp Administrativo — MS Soluções em Segurança (Brasília e DF)
const APP_CONSTANTS = {
  APP_NAME: 'MS Soluções • Painel de Agendamentos',
  SEMVER: {
    MAJOR: 1,
    MINOR: 18,
    PATCH: 0
  },
  VERSION: '1.18.0',
  BUILD: '20261211.01',
  RELEASE_DATE: '11 de Dezembro de 2026',

  CHANGELOG: [
    {
      version: 'v1.18.0',
      type: 'MINOR',
      date: '11/12/2026',
      title: 'Módulo Cliente (CRM WhatsApp + Follow-up + Manutenção/Limpeza), Looker Studio Embutido, Backup 360º Restaurável & Login 2FA TOTP',
      items: [
        'Nova aba Cliente (Sidebar Desktop + Dock Mobile sem remover nenhum ícone) com tabela MySQL ms_clients, qualificação por temperatura e funil, métricas de follow-up/conversão, ciclo padrão de 90 dias para manutenção/limpeza preventiva e sugestões prontas de WhatsApp.',
        'Sub-aba Campanha (Looker Studio) embutida dentro da área Cliente com link configurável na nuvem, iframe lazy-load, botão Tela Cheia e exportação CSV da base.',
        'Backup 360º completo (Agenda + Orçamentos + Faturamento + Clientes + Configurações), Restauração de arquivo .JSON na interface com prévia, snapshot direto do MySQL (?action=export_backup) e indicador de saúde/lembrete de 7 dias.',
        'Login em Duas Etapas (2FA / TOTP RFC 6238) no backend (api.php) e frontend (totp.js + auth.js), QR Code gerado 100% localmente no navegador, 8 códigos de recuperação de uso único, proteção contra força bruta e gerenciamento completo em Configurações.'
      ]
    },
    {
      version: 'v1.17.0',
      type: 'MINOR',
      date: '10/12/2026',
      title: 'Custo Interno & Lucro Estimado por Orçamento (Invisível ao Cliente) + Lançamento Automático de Receita e Custo no Faturamento',
      items: [
        'Novo campo Custo Unitário Interno (R$) em cada kit pré-cadastrado e item personalizado do Orçamento — 100% restrito ao painel do gestor (nunca exibido no PDF ou no Card PNG do cliente).',
        'Totalizador em tempo real no modal e nos cards de Orçamento exibindo Custo Interno, Lucro Estimado (R$) e Margem Real (%) antes mesmo de enviar a proposta.',
        'Ao aprovar um orçamento (Aprovar & Agendar), o módulo FinanceModule lança automaticamente no Faturamento tanto a Receita total quanto o Custo Previsto de equipamentos/implantação.'
      ]
    },
    {
      version: 'v1.16.0',
      type: 'MINOR',
      date: '09/12/2026',
      title: 'Módulo Completo de Faturamento & Fluxo de Caixa 360º (Gráficos Exclusivos, Recibo/Fechamento PDF e MySQL ms_transactions)',
      items: [
        'Novo módulo modules/finance.js com 4 KPIs financeiros + sparklines SVG animados (Recebido, A Receber/Atrasados, Despesas & Custos e Lucro Líquido com % de Margem).',
        'Dois gráficos exclusivos para finanças (sem repetir os das demais telas): Fluxo de Caixa em Curvas Duplas (Receitas × Despesas 6 meses) e Gauge Semicircular 180° de Margem de Lucro + Barra Proporcional Segmentada de Formas de Pagamento.',
        'Integração 360º automática ao concluir atendimentos na Agenda e aprovar Orçamentos, além de 1-toque para Marcar Pago, Cobrar no WhatsApp, emitir Recibo (.PDF) e exportar Fechamento Financeiro (.PDF).',
        'Persistência offline-first e nova 5ª tabela MySQL auto-criada (ms_transactions) em app/api.php.'
      ]
    },
    {
      version: 'v1.15.0',
      type: 'MINOR',
      date: '09/12/2026',
      title: 'Sidebar Retrátil, Assistente de Rota DF, Gradientes + Animações em Todos os Gráficos, Light Glass Translúcido e Dock/Cards Mobile iOS 26',
      items: [
        'Botão para encolher/expandir a barra lateral desktop (#sidebar-collapse-btn) com persistência em LocalStorage e transição suave.',
        'Modo Claro com transparência Liquid Glass real nos cards (blur 26px saturate 185% + aurora ambiente reforçada), mantendo modais brancos nítidos.',
        'Gradientes em todas as barras e fatias dos gráficos (Semana, Funil de Status, Donut de Serviços, Demanda por RA e todos os 12 Sparklines) com animações suaves de carregamento respeitando prefers-reduced-motion.',
        'Novo módulo visual Assistente de Rota • DF (#route-assistant-card) com mapa vetorial de Brasília/DF, rota animada NOC → RA do próximo atendimento, tempo estimado e botão 1-toque para abrir rota no Google Maps.',
        'Bottom Dock Mobile estilo iOS 26 translúcido com lente de vidro na aba ativa, botão flutuante + Novo Agendamento e cards de atendimento em vidro acetinado com grid 2×2.'
      ]
    },
    {
      version: 'v1.14.1',
      type: 'PATCH',
      date: '09/12/2026',
      title: 'Gráficos Sparkline SVG em Todos os KPI Cards, Correção da Gaveta Mobile e Refinamento Visual Fiel às Prévias',
      items: [
        'Correção do bug visual do menu mobile: #mobile-drawer-menu movido para fora da barra rounded-full, eliminando o fundo circular ao abrir a gaveta.',
        'Inclusão de gráficos sparkline SVG suaves com área em degradê e ponto luminoso em TODOS os 12 cards de métricas/previsão (4 KPIs da Agenda, 4 KPIs de Orçamentos e 4 cards de Previsão).',
        'Refinamento dos cards de atendimento (faixa lateral colorida de status, largura total no mobile sem espremer, ações limpas), tira semanal com destaque ciano vibrante, Demanda por RA sem caixas aninhadas e Atalhos & Backups limpo.'
      ]
    },
    {
      version: 'v1.14.0',
      type: 'MINOR',
      date: '09/12/2026',
      title: 'Novo Layout Desktop (Sidebar Esquerda Fixa + Top Bar Limpa) e Camada Mobile PWA Nativa (iOS/Android)',
      items: [
        'Reestruturação visual do WebApp Admin no desktop para Sidebar Esquerda fixa (#app-sidebar) com logo oficial, 5 módulos + Configurações, barra lateral ativa em ciano e perfil/sair na base.',
        'Top Bar desktop minimalista exibindo apenas título dinâmico da aba ativa, data por extenso, + Novo Agendamento, Som e Tema — mantendo Modo Local, Instalar App e Ativar Push dentro de Configurações.',
        'Camada Mobile PWA Nativa: barra superior em pílula compacta, Floating Bottom Dock (#app-mobile-bottom-nav) com alvos >= 44px e safe-area-inset, viewport-fit=cover, 100dvh, inputs 16px anti-zoom iOS, overscroll-behavior: contain, theme-color dinâmico e proteção contra hover preso.'
      ]
    },
    {
      version: 'v1.13.1',
      type: 'PATCH',
      date: '09/12/2026',
      title: 'Páginas Legais (Privacidade/LGPD & Termos Óptima) e Refinamento Final da Tela de Login Split-Screen',
      items: [
        'Criação das páginas dedicadas landing/privacidade.html (Política de Privacidade & Compliance LGPD) e landing/termos.html (Termos de Serviço Óptima Tecnologia & MS Soluções) no Design System Apple Liquid Glass.',
        'Tela de Login split-screen 50/50 refinada: logo oficial centralizada no card, assinatura tipográfica com escudo e marca d\'água arquitetônica no painel esquerdo, cor ambiente no Modo Claro, remoção de app.mssolucoes.com.br e inclusão do link Termos e Serviços • Óptima no card.'
      ]
    },
    {
      version: 'v1.13.0',
      type: 'MINOR',
      date: '09/12/2026',
      title: 'Acabamento Editorial Apple/Linear (Zero Balões Acima de Títulos), Scroll-to-Top, Balão WhatsApp (15 Mensagens) e Login 2 Colunas',
      items: [
        'Remoção completa de balões/eyebrow pills decorativos acima de todos os títulos <h1> e <h2> na Landing Page e no WebApp, adotando hierarquia tipográfica limpa estilo Apple/Linear.',
        'Novo botão flutuante Liquid Glass Voltar ao Topo (#scroll-to-top-btn) exibido após 300px de rolagem com scroll suave.',
        'Novo balão flutuante interativo do WhatsApp (landing/assets/js/modules/widgets.js) com rotação suave e aleatória entre 15 mensagens persuasivas, botão fechar (×) e link direto contextualizado para (61) 98583-3734.',
        'Tela de Login do WebApp reestruturada em layout minimalista de 2 colunas com identidade oficial MS Soluções e ícones vetoriais Lucide padronizados em stroke-width: 1.75.'
      ]
    },
    {
      version: 'v1.12.1',
      type: 'PATCH',
      date: '09/12/2026',
      title: 'Refinamento UI/UX do Header, Configurações, Rodapé Unificado e Cards no Modo Claro',
      items: [
        'Correção da cor de seleção/hover das abas de navegação na pílula flutuante para tons translúcidos da paleta (ciano/azul-royal) no Modo Claro e Escuro.',
        'Remoção do badge Modo Local (Cache) e migração dos botões Instalar App e Ativar Push para dentro do modal Configurações, liberando espaço para exibir todas as 5 abas sem cortes.',
        'Padronização do rodapé em todas as telas (Landing Page, Login e WebApp Admin): link neutro "Óptima Tecnologia" sem cor destacada/sublinhado, remoção do texto "www.optimati.com.br •" e exibição limpa apenas do versionamento.',
        'Ajuste de luminosidade e contraste dos cards (.ms-card) e modais no Modo Claro para vidro fosco branco limpo, eliminando o aspecto acinzentado.'
      ]
    },
    {
      version: 'v1.12.0',
      type: 'MINOR',
      date: '09/12/2026',
      title: 'Identidade Real (img-ms), Landing Page Corporativa Completa (6 Soluções, 3 Segmentos, FAQ) e Zero Emojis Unicode',
      items: [
        'Integração da logo oficial MS Soluções (logo-ms.jpg) e favicons vetoriais fieis ao escudo oficial na Landing Page e no WebApp Admin.',
        'Substituição total de fotos genéricas por imagens sob medida geradas na identidade da marca (hero-noc.jpg, about-condo.jpg, hardware-showcase.jpg).',
        'Landing Page completa com Quem Somos Nós + 4 Pilares + Valores, 3 Segmentos (Condomínios, Empresas, Residências), 6 Soluções & Equipamentos, Marcas Homologadas (Intelbras, PPA, Control iD), Cobertura DF, Depoimentos, FAQ, Vistoria Gratuita e botão flutuante WhatsApp.',
        'Remoção de 100% dos emojis Unicode em landing/ e app/, substituídos por ícones vetoriais Lucide Icons.'
      ]
    },
    {
      version: 'v1.11.0',
      type: 'MINOR',
      date: '09/12/2026',
      title: 'Landing Page Apple Liquid Glass & Identidade Oficial MS Soluções (@mssolucoes.oficialdf)',
      items: [
        'Navbar flutuante em pílula Liquid Glass com logo circular, links limpos e botão pílula esmeralda para WhatsApp oficial (61) 98583-3734.',
        'Hero minimalista de alto impacto (#040A12 + feixes ciano/azul-royal), headline "Sua segurança é o nosso compromisso", assinatura "Sua tranquilidade é a nossa missão." e card Central NOC 24/7 (< 3 min no DF).',
        'Portfólio com 4 cards Liquid Glass (Portaria Remota, Câmeras CFTV 24h, Reconhecimento Facial & Acesso, Automatizadores de Portões & Fechaduras Digitais), faixa de marcas homologadas (Intelbras, PPA, Control iD) e contatos oficiais (@mssolucoes.oficialdf / mssolucoes.oficialdf@gmail.com).'
      ]
    },
    {
      version: 'v1.10.0',
      type: 'MINOR',
      date: '09/12/2026',
      title: 'UI/UX Apple Liquid Glass Minimalista no WebApp Admin (Floating Pill Header, Dock Mobile, Timeline & Modais)',
      items: [
        'Cabeçalho flutuante em pílula Liquid Glass no desktop com logo circular, cápsula central de 5 abas e ações rápidas + Floating Bottom Dock em Liquid Glass (backdrop-blur-2xl) no mobile.',
        'Tela de Login centralizada com vidro espesso, halo luminoso ciano/azul-royal, slogan oficial e botão pílula em degradê ciano-esmeralda.',
        'KPIs minimalistas com barra de tendência fina, Timeline arejada na Agenda com ações agrupadas, barras Logística DF em degradê ciano→azul-royal e acabamento Liquid Glass nos módulos Orçamentos, Gráficos, Previsão, Serviços e nos 6 modais.'
      ]
    },
    {
      version: 'v1.9.0',
      type: 'MINOR',
      date: '09/12/2026',
      title: 'Design System Apple visionOS / iOS 26 Liquid Glass (Dark & Light Mode WCAG AA)',
      items: [
        'Novo fundo profundo #040A12 com aurora radial difusa em Ciano (#00B4D8 12%) e Azul Royal (#3A86FF 10%) na Landing Page e no WebApp PWA.',
        'Superfícies Liquid Glass (.ms-card, .glass-header, .glass-nav) com blur(24px) saturate(160%), borda especular translúcida, brilho superior interno, cantos de 24px–28px e sombras suaves.',
        'Novos botões e pílulas Liquid Glass (.btn-glass-primary esmeralda acetinado, .btn-glass-secondary vidro fosco ciano e .btn-glass-neutral), além de Modo Claro em vidro fosco branco leitoso (rgba(255,255,255,0.72)) com suporte a prefers-reduced-motion e prefers-reduced-transparency.'
      ]
    },
    {
      version: 'v1.8.3',
      type: 'PATCH',
      date: '09/12/2026',
      title: 'Blindagem de Segurança: Remoção de Credenciais Hardcoded, Config Externa e Autenticação com Hash/Token',
      items: [
        'Remoção completa de senhas padrão (hardcoded) e credenciais de banco MySQL/VAPID do código-fonte e da documentação pública.',
        'Externalização de configurações sensíveis em app/config.php (ignorado no Git) + app/config.example.php e variáveis de ambiente MS_DB_* / MS_VAPID_*.',
        'Autenticação server-side em api.php com password_hash/password_verify, tokens assinados HMAC-SHA256 e fluxo seguro de primeiro acesso.'
      ]
    },
    {
      version: 'v1.8.2',
      type: 'PATCH',
      date: '30/11/2026',
      title: 'Menu Mobile no Topo (Gaveta + Barra Deslizante) e Botão "← Voltar" nos Módulos e Modais',
      items: [
        'Novo botão "Menu" e gaveta de navegação mobile (#mobile-drawer-menu) no topo do celular, além de barra de abas deslizante sempre visível.',
        'Inclusão do botão explícito "← Voltar para Agenda" no topo dos módulos Orçamentos, Gráficos, Previsão e Serviços.',
        'Inclusão do botão fixo "← Voltar" no cabeçalho e rodapé dos modais de Novo Orçamento, Novo Agendamento, Proposta PDF/Card, Comprovante e Configurações.'
      ]
    },
    {
      version: 'v1.8.1',
      type: 'PATCH',
      date: '30/11/2026',
      title: 'Correção de Rolagem Vertical (Scroll) e Cabeçalho/Rodapé Fixos no Modal de Orçamento',
      items: [
        'Reestruturação do modal #quote-modal com altura máxima controlada (max-h-[92vh]), cabeçalho e rodapé fixos (shrink-0) e corpo rolável unificado (#quote-modal-body).',
        'Remoção da trava de rolagem aninhada na lista de itens e ajuste de alinhamento vertical (items-start sm:items-center) em todos os modais.'
      ]
    },
    {
      version: 'v1.8.0',
      type: 'MINOR',
      date: '30/11/2026',
      title: 'Módulo Completo de Orçamentos & Propostas Comerciais (Ciclo 360º Agenda ↔ Orçamento)',
      items: [
        'Novo módulo modules/quotes.js com montagem de propostas comerciais, kits pré-cadastrados de segurança (1 clique), itens personalizados, desconto, condições de pagamento e mensalidade recorrente NOC 24h.',
        'Geração 100% client-side de Proposta Comercial Executiva em PDF (jsPDF + AutoTable) e Card Visual de Orçamento em PNG (Canvas 1080x1350) para envio direto no WhatsApp do síndico/cliente.',
        'Integração 360º com a Agenda: botão "Orçamento" em cada card da agenda para converter vistorias em propostas e botão "Aprovar & Agendar Instalação" para transformar orçamentos aprovados em ordens agendadas.',
        'Sincronização offline-first e persistência em nuvem na nova tabela MySQL ms_quotes via api.php.'
      ]
    },
    {
      version: 'v1.7.0',
      type: 'MINOR',
      date: '27/11/2026',
      title: 'Navegação Híbrida por Módulos (Navbar Desktop + Bottom Bar Mobile PWA)',
      items: [
        'Separação do WebApp em 4 módulos navegáveis sem recarregar a página: Agenda & Operação, Dashboard & Gráficos, Inteligência & Previsão e Serviços & Backups.',
        'Navbar de abas no topo para Desktop/Tablet e Bottom Navigation Bar fixa no rodapé para uso ergonômico com o polegar no Celular (PWA).'
      ]
    },
    {
      version: 'v1.6.0',
      type: 'MINOR',
      date: '27/11/2026',
      title: 'Central de Inteligência & Previsão Operacional (Como Agir & Prever)',
      items: [
        'Novo módulo modules/intelligence.js com 4 pilares preditivos e acionáveis com 1 toque:',
        '1. Previsão Financeira (30d) e potencial de conversão de vistorias gratuitas.',
        '2. Inteligência Logística de Rotas por RA do DF, detecção de conflitos e sugestão da melhor janela livre.',
        '3. Previsão de Ciclo de Manutenção Preventiva Trimestral (+R$ 480 recorrente).',
        '4. Ação Tática de Prioridade e SLA NOC 24/7.'
      ]
    },
    {
      version: 'v1.5.0',
      type: 'MINOR',
      date: '27/11/2026',
      title: 'Dashboard Analítico com 3 Gráficos, Responsividade Mobile Total & Créditos Óptima Tecnologia',
      items: [
        'Novo Dashboard Analítico com 3 gráficos interativos: Volume Diário na Semana (Barras), Mix de Portfólio (Donut SVG) e Funil de Eficiência & Status.',
        'Reformulação completa de responsividade mobile (min-w-0, break-words, grid 2 colunas para ações no celular e cabeçalhos adaptativos).',
        'Rodapé oficial atualizado: MS Soluções em Segurança • Desenvolvido por Óptima Tecnologia (www.optimati.com.br).'
      ]
    },
    {
      version: 'v1.4.2',
      type: 'PATCH',
      date: '27/11/2026',
      title: 'Modularização Estrita de CSS e JS na Landing Page e no WebApp (Zero Scripts/Styles Inline)',
      items: [
        'Separação completa do CSS e JS da Landing Page em landing/assets/css/styles.css e landing/assets/js/{constants,app,modules/*}.js.',
        'Remoção de todos os blocos <style> e <script> inline de landing/index.html e app/index.html.'
      ]
    },
    {
      version: 'v1.4.1',
      type: 'PATCH',
      date: '27/11/2026',
      title: 'Limpeza de Artefatos: Exclusão dos Diagramas Não Solicitados',
      items: [
        'Remoção da pasta legada docs/diagrams/ para manter estritamente os 4 diagramas essenciais em docs/arquitetura/.'
      ]
    },
    {
      version: 'v1.4.0',
      type: 'MINOR',
      date: '27/11/2026',
      title: 'Docs-as-Code (docs/arquitetura/) & Os 4 Diagramas Essenciais C4/UML com Ícones e Nós 3D',
      items: [
        'Estruturação da pasta docs/arquitetura/ com README.md, 01-contexto-c4.md, 02-conteineres-c4.md, 03-sequencia-fluxos.md e 04-modelo-dados-der.md.',
        'Novas imagens SVG em estilo C4/UML claro com ícones de Monitor/Smartphone/Storage, portas de componentes UML e cubos 3D de implantação.',
        'Anotações de propósito, resultados pretendidos, segurança e dependências em cada diagrama.'
      ]
    },
    {
      version: 'v1.3.0',
      type: 'MINOR',
      date: '27/11/2026',
      title: 'Suíte de Diagramas Arquiteturais em Imagens Vetoriais (.SVG) com Estilo Próprio e Legendas',
      items: [
        'Geração de 8 diagramas arquiteturais C4/UML em imagens SVG de alta resolução (1280x780) com identidade visual MS Soluções Blueprint.',
        'Barra de Legenda & Convenções padronizada embutida em todas as imagens e tabelas explicativas em ARCHITECTURE.md e SPEC.md.',
        'Galeria visual interativa em tela cheia (docs/diagrams/galeria-arquitetura.html).'
      ]
    },
    {
      version: 'v1.2.0',
      type: 'MINOR',
      date: '27/11/2026',
      title: 'Backup em PDF, Comprovante Visual do Cliente (Card PNG + OS PDF), SpecKit & Testes Automatizados',
      items: [
        'Exportação completa do Backup Executivo da Agenda em PDF (jsPDF + AutoTable).',
        'Gerador de Card Visual de Confirmação em Imagem PNG (1080x1280 via HTML5 Canvas) e Nota de Visita em PDF.',
        'Compartilhamento 1-Toque do Card no WhatsApp (Web Share API no celular e Cópia Clipboard no PC).',
        'Estruturação oficial com GitHub Spec Kit (Specify), 7 Diagramas C4/UML, Versionamento SemVer e Suíte de Testes Automatizados.'
      ]
    },
    {
      version: 'v1.1.0',
      type: 'MINOR',
      date: '27/11/2026',
      title: 'Modo Claro (Light Mode) de Alto Contraste WCAG AA',
      items: [
        'Alternância instantânea entre Modo Escuro (Dark) e Modo Claro (Light) na Landing Page e no WebApp.',
        'Persistência unificada da preferência de tema no dispositivo (ms_solucoes_theme).'
      ]
    },
    {
      version: 'v1.0.0',
      type: 'MAJOR',
      date: '27/11/2026',
      title: 'Lançamento Inicial — Arquitetura Zero-Build PWA + MySQL Hostinger',
      items: [
        'Landing Page institucional fiel ao PDF oficial da MS Soluções (/landing).',
        'WebApp Administrativo PWA (/app) com Login Único do Dono, Catálogo de Serviços, RAs do DF, Alarmes Sonoros e WebPush VAPID via api.php.'
      ]
    }
  ],

  // Identificação do Dono / Administrador (credenciais protegidas via hash/token, nunca hardcoded)
  OWNER_NAME: 'Administrador MS',
  COMPANY_WHATSAPP: '5561985833734',

  // Regiões Administrativas (RAs) de Brasília e DF
  DF_REGIONS: [
    'Asa Sul',
    'Asa Norte',
    'Setor Comercial Sul (SCS)',
    'Lago Sul',
    'Lago Norte',
    'Sudoeste / Octogonal',
    'Noroeste',
    'Águas Claras',
    'Guará I e II',
    'Taguatinga',
    'Ceilândia',
    'Samambaia',
    'Vicente Pires',
    'Park Way',
    'SIA / SOF Sul',
    'Sobradinho / Grande Colorado',
    'Outra RA / Entorno DF'
  ],

  // Catálogo de Serviços Padrão da MS Soluções
  DEFAULT_SERVICES: [
    {
      id: 'srv_portaria_remota',
      name: 'Portaria Remota — Vistoria & Projeto',
      category: 'Portaria Remota',
      durationMin: 90,
      defaultPrice: 0,
      icon: 'monitor-speaker',
      badge: 'Diagnóstico / Proposta',
      description: 'Levantamento técnico de interfonia IP, eclusas, nobreaks e redução de custos condominiais.'
    },
    {
      id: 'srv_cftv_24h',
      name: 'Monitoramento CFTV 24h & IA',
      category: 'CFTV & Câmeras',
      durationMin: 120,
      defaultPrice: 1850,
      icon: 'cctv',
      badge: 'Instalação / Upgrade',
      description: 'Instalação e configuração de câmeras Speed Dome, leitura LPR e linha perimetral conectada à Central NOC.'
    },
    {
      id: 'srv_controle_acesso',
      name: 'Controle de Acesso Facial & Biométrico',
      category: 'Controle de Acesso',
      durationMin: 120,
      defaultPrice: 2400,
      icon: 'scan-face',
      badge: 'Tecnologia Anti-Clonagem',
      description: 'Implantação de leitores faciais com vivacidade, tags veiculares criptografadas e QR Code de visitantes.'
    },
    {
      id: 'srv_visita_diagnostico',
      name: 'Visita Técnica & Auditoria Gratuita',
      category: 'Consultoria / Vistoria',
      durationMin: 60,
      defaultPrice: 0,
      icon: 'shield-check',
      badge: 'Sem Compromisso',
      description: 'Inspeção presencial de vulnerabilidades em condomínio ou empresa no DF com laudo consultivo.'
    },
    {
      id: 'srv_manutencao_prev',
      name: 'Manutenção Preventiva Trimestral',
      category: 'Manutenção',
      durationMin: 90,
      defaultPrice: 480,
      icon: 'wrench',
      badge: 'Contrato / Preventiva',
      description: 'Revisão de nobreaks, baterias, alinhamento de câmeras, fechaduras eletromagnéticas e link redundante.'
    },
    {
      id: 'srv_chamado_emergencial',
      name: 'Chamado Técnico Corretivo / Pronta Resposta',
      category: 'Suporte 24h',
      durationMin: 60,
      defaultPrice: 350,
      icon: 'zap',
      badge: 'Prioridade Alta',
      description: 'Atendimento técnico emergencial in loco para restabelecimento de portaria, CFTV ou controle de acesso.'
    }
  ],

  // Técnicos / Equipes Operacionais
  DEFAULT_TECHNICIANS: [
    'Gestor / Dono MS Soluções',
    'Equipe Tática 01 (Plano Piloto & Lagos)',
    'Equipe Técnica 02 (Águas Claras & Taguatinga)',
    'Plantão NOC 24h / Pronta Resposta'
  ],

  // Status de Agendamento
  STATUS_META: {
    scheduled: {
      key: 'scheduled',
      label: 'Agendado',
      badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
      dotClass: 'bg-cyan-400',
      icon: 'calendar-clock'
    },
    in_progress: {
      key: 'in_progress',
      label: 'Em Atendimento',
      badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
      dotClass: 'bg-amber-400',
      icon: 'play-circle'
    },
    completed: {
      key: 'completed',
      label: 'Concluído',
      badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
      dotClass: 'bg-emerald-400',
      icon: 'check-circle-2'
    },
    cancelled: {
      key: 'cancelled',
      label: 'Cancelado',
      badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
      dotClass: 'bg-rose-400',
      icon: 'x-circle'
    }
  },

  // Prioridades
  PRIORITY_META: {
    normal: { label: 'Normal', class: 'text-slate-300 bg-slate-800/80 border-slate-700' },
    alta: { label: 'Alta', class: 'text-amber-300 bg-amber-950/70 border-amber-500/30' },
    urgente: { label: 'Urgente 24h', class: 'text-rose-300 bg-rose-950/80 border-rose-500/40' }
  },

  // Status de Orçamentos / Propostas Comerciais
  QUOTE_STATUS_META: {
    draft: {
      key: 'draft',
      label: 'Em Análise',
      badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
      dotClass: 'bg-amber-400',
      icon: 'file-clock'
    },
    sent: {
      key: 'sent',
      label: 'Enviado',
      badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
      dotClass: 'bg-cyan-400',
      icon: 'send'
    },
    approved: {
      key: 'approved',
      label: 'Aprovado',
      badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
      dotClass: 'bg-emerald-400',
      icon: 'check-circle-2'
    },
    rejected: {
      key: 'rejected',
      label: 'Recusado',
      badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
      dotClass: 'bg-rose-400',
      icon: 'x-circle'
    }
  },

  // Condições de Pagamento Padrão para Propostas
  PAYMENT_OPTIONS: [
    '50% na Aprovação + 50% na Entrega / Homologação (PIX ou Boleto)',
    'À Vista no PIX com 7% de Desconto Especial',
    'Parcelado em até 6x Sem Juros (Boleto Condominial / Cartão)',
    'Faturamento Mensal Corporativo / Condominial (Boleto 15 DDL)'
  ],

  // Kits e Itens Pré-Cadastrados de Segurança para Adição com 1 Clique no Orçamento (unitCost = custo interno invisível ao cliente)
  DEFAULT_QUOTE_ITEMS: [
    {
      id: 'qitem_portaria_kit',
      name: 'Kit Portaria Remota IP Completa (Central SIP + Interfonia + Eclusa)',
      category: 'Kit Portaria',
      unitPrice: 4800,
      unitCost: 2750,
      billingType: 'one_time',
      icon: 'monitor-speaker'
    },
    {
      id: 'qitem_cftv_kit8',
      name: 'Kit CFTV 8 Câmeras IP Full HD/IA + NVR + HD Purple 2TB',
      category: 'Kit CFTV',
      unitPrice: 3450,
      unitCost: 1980,
      billingType: 'one_time',
      icon: 'cctv'
    },
    {
      id: 'qitem_leitor_facial',
      name: 'Terminal de Reconhecimento Facial Anti-Clonagem Dupla Lente',
      category: 'Controle de Acesso',
      unitPrice: 1490,
      unitCost: 890,
      billingType: 'one_time',
      icon: 'scan-face'
    },
    {
      id: 'qitem_speed_lpr',
      name: 'Câmera Speed Dome / Leitura de Placas LPR Perimetral',
      category: 'CFTV & IA',
      unitPrice: 1650,
      unitCost: 980,
      billingType: 'one_time',
      icon: 'video'
    },
    {
      id: 'qitem_fechadura_eclusa',
      name: 'Fechadura Eletromagnética 300kgf + Sensor + Fonte Carregadora',
      category: 'Automação',
      unitPrice: 680,
      unitCost: 360,
      billingType: 'one_time',
      icon: 'lock'
    },
    {
      id: 'qitem_nobreak_6h',
      name: 'Nobreak Senoidal Tático + Banco de Baterias Autonomia 6h',
      category: 'Energia & Backup',
      unitPrice: 1250,
      unitCost: 740,
      billingType: 'one_time',
      icon: 'battery-charging'
    },
    {
      id: 'qitem_mao_de_obra',
      name: 'Mão de Obra Técnica (Infraestrutura, Instalação & Homologação)',
      category: 'Mão de Obra',
      unitPrice: 950,
      unitCost: 220,
      billingType: 'one_time',
      icon: 'wrench'
    },
    {
      id: 'qitem_noc_mensal',
      name: 'Monitoramento Central NOC 24/7 + Pronta Resposta (Mensalidade)',
      category: 'Mensalidade NOC',
      unitPrice: 690,
      unitCost: 180,
      billingType: 'monthly',
      icon: 'shield-alert'
    }
  ],

  // Categorias e Metadados do Módulo de Faturamento & Fluxo de Caixa
  FINANCE_CATEGORIES: {
    income: [
      'Portaria Remota',
      'Instalação CFTV 24h',
      'Controle de Acesso Facial',
      'Automatizador & Fechadura',
      'Mensalidade NOC 24h',
      'Manutenção Preventiva',
      'Alarme & Perímetro',
      'Outros Recebimentos'
    ],
    expense: [
      'Compra de Equipamentos',
      'Cabos, Conectores & Insumos',
      'Combustível & Rota DF',
      'Equipe Técnica / Terceiros',
      'Infraestrutura NOC & Links',
      'Impostos & Taxas',
      'Outras Despesas'
    ]
  },

  PAYMENT_METHODS: {
    pix: { label: 'Pix', color: '#00B4D8' },
    transfer: { label: 'Transferência', color: '#3A86FF' },
    card: { label: 'Cartão', color: '#10B981' },
    boleto: { label: 'Boleto', color: '#F59E0B' },
    cash: { label: 'Dinheiro', color: '#818CF8' }
  },

  FINANCE_STATUS_META: {
    paid: {
      label: 'Pago',
      badgeClass: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
      dotClass: 'bg-emerald-400'
    },
    pending: {
      label: 'A Receber',
      badgeClass: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
      dotClass: 'bg-amber-400'
    },
    overdue: {
      label: 'Atrasado',
      badgeClass: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
      dotClass: 'bg-rose-400'
    }
  },

  CLIENT_PROFILES: [
    { id: 'condominio', label: 'Condomínio' },
    { id: 'empresa', label: 'Empresa / Comércio' },
    { id: 'residencia', label: 'Residência' }
  ],

  CLIENT_SOURCES: [
    { id: 'google_ads', label: 'Google Ads' },
    { id: 'meta_ads', label: 'Instagram / Meta Ads' },
    { id: 'whatsapp', label: 'WhatsApp Direto' },
    { id: 'site', label: 'Site Oficial' },
    { id: 'indicacao', label: 'Indicação' }
  ],

  CLIENT_TEMPERATURES: {
    hot: {
      label: 'Quente',
      badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
      dotClass: 'bg-rose-400'
    },
    warm: {
      label: 'Morno',
      badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
      dotClass: 'bg-amber-400'
    },
    cold: {
      label: 'Frio',
      badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
      dotClass: 'bg-sky-400'
    }
  },

  CLIENT_STAGES: {
    new: {
      label: 'Novo Contato',
      badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35'
    },
    qualifying: {
      label: 'Qualificando',
      badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/35'
    },
    proposal: {
      label: 'Proposta Enviada',
      badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/35'
    },
    negotiation: {
      label: 'Negociação',
      badgeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/35'
    },
    active: {
      label: 'Cliente Ativo',
      badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
    },
    maintenance: {
      label: 'Manutenção / Limpeza',
      badgeClass: 'bg-teal-500/15 text-teal-300 border-teal-500/35'
    },
    lost: {
      label: 'Perdido / Inativo',
      badgeClass: 'bg-slate-500/15 text-slate-400 border-slate-500/30'
    }
  },

  MAINTENANCE_CYCLES: [
    { days: 90, label: 'Trimestral (90 dias — Recomendado)' },
    { days: 180, label: 'Semestral (180 dias)' },
    { days: 365, label: 'Anual (365 dias)' }
  ],

  // Templates de Mensagens Rápidas para WhatsApp do Cliente / Síndico
  buildWhatsAppMessage(type, apt) {
    const client = apt.clientName || 'Cliente';
    const contact = apt.contactName ? ` (${apt.contactName})` : '';
    const dateParts = (apt.dateKey || '').split('-');
    const dateBr = dateParts.length === 3 ? `${dateParts[2]}/${dateParts[1]}/${dateParts[0]}` : apt.dateKey;
    const time = apt.timeSlot || '09:00';
    const service = apt.serviceType || 'Visita Técnica';
    const region = apt.regionDf || 'Brasília - DF';
    const tech = apt.technician || 'Equipe Técnica MS Soluções';

    if (type === 'confirm') {
      return `Olá${contact}! Tudo bem?\n\nAqui é da *MS Soluções em Segurança*.\nConfirmamos o seu agendamento:\n\n• *Local:* ${client} (${region})\n• *Serviço:* ${service}\n• *Data:* ${dateBr} às *${time}*\n• *Responsável:* ${tech}\n\nQualquer dúvida, estamos à disposição 24h!`;
    }
    if (type === 'on_way') {
      return `Olá${contact}!\n\nInformamos que nossa equipe técnica (*${tech}*) já está em deslocamento para *${client}* (${region}) referente ao atendimento de *${service}* agendado para hoje às *${time}*.`;
    }
    if (type === 'completed') {
      return `Olá${contact}!\n\nO atendimento de *${service}* em *${client}* foi *concluído com sucesso* pela equipe da *MS Soluções em Segurança*.\n\nAgradecemos a confiança! Nosso plantão NOC 24/7 permanece ativo para qualquer suporte.`;
    }
    return `Olá${contact}! Aqui é da *MS Soluções em Segurança* sobre o atendimento de *${service}* em *${client}* no dia ${dateBr} às ${time}.`;
  }
};

window.APP_CONSTANTS = APP_CONSTANTS;

// Inicialização imediata do tema salvo (Claro / Escuro)
(function initSavedTheme() {
  try {
    if (typeof localStorage !== 'undefined' && typeof document !== 'undefined') {
      const savedTheme = localStorage.getItem('ms_solucoes_theme');
      if (savedTheme === 'light') {
        document.documentElement.classList.remove('dark');
      } else {
        document.documentElement.classList.add('dark');
      }
    }
  } catch (e) {}
})();
