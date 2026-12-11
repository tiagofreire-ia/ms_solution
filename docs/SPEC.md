# Especificação de Construção do Projeto Arquitetônico (SPEC)
> **Projeto**: MS Soluções em Segurança — Landing Page & WebApp Administrativo de Agendamentos  
> **Padrão**: *GitHub Spec Kit (Specify)* combinado com *C4 Model* e *KISS (Keep It Simple, Stupid)*  
> **Paradigma**: Zero-Build Static PWA, Offline-First, Pure Vanilla ES6+, Tailwind CSS & PHP 8 PDO MySQL  
> **Versão Atual (SemVer)**: `v1.18.0` (`MAJOR: 1`, `MINOR: 18`, `PATCH: 0`)  
> **Documentação Modular Docs-as-Code (4 Diagramas Essenciais)**: [docs/arquitetura/README.md](file:///c:/Users/tiago.rodrigues/.gemini/antigravity-ide/scratch/ms_solution/docs/arquitetura/README.md)

---

## 1. Alinhamento aos Requisitos de Negócio & Governança SpecKit

| Requisito de Negócio / Governança | Solução Arquitetural Implementada | Impacto & Benefício |
|---|---|---|
| **Mesma Estrutura do `appbb`** | Arquitetura 100% compatível: HTML5 + Tailwind CDN + módulos Vanilla JS IIFE em `assets/js/modules/` + `storage.js` + `audio.js` + `sw.js` + `manifest.json` + `api.php`. | Custo zero de servidor Node/VPS; roda direto na hospedagem compartilhada da Hostinger. |
| **Domínio Principal vs. Subdomínio** | Pasta `/landing` (`landingpage.com.br`) e pasta `/app` (`app.landingpage.com.br`) isoladas e interligadas automaticamente. | Separação limpa entre vitrine pública e painel operacional do Dono. |
| **Apenas o Dono Agenda (Login Único)** | Clientes na Landing Page vão direto para o WhatsApp; apenas o Dono acessa `app.` com sua senha pessoal (armazenada com hash seguro e token HMAC) e lança os agendamentos. | Controle total da agenda sem conflitos externos ou cadastros falsos. |
| **Dual-Theme (Dark & Light Mode)** | Alternância instantânea Sol/Lua (`☀️ / 🌙`) na Landing Page e no WebApp com alto contraste WCAG AA. | Legibilidade perfeita tanto na Central NOC (noturno) quanto em vistorias sob sol em Brasília/DF. |
| **Backup em PDF & Comprovante do Cliente** | Módulo `reports.js` gerando Backup da Agenda em PDF (`jsPDF`), Card Visual de Confirmação em PNG (`Canvas 2D`) e Nota de Visita em PDF. | Confirmação profissional imediata no WhatsApp do síndico/empresário e auditoria documental. |
| **Testes Automatizados Obrigatórios** | Suíte automatizada em `scripts/test-suite.mjs` executada a cada nova funcionalidade, com relatório completo trazido ao usuário. | Zero regressão e garantia comprovada de funcionamento antes do deploy. |
| **Versionamento Semântico (`MAJOR.MINOR.PATCH`)** | Controle estrito SemVer 2.0.0 (`APP_CONSTANTS.VERSION`, `APP_CONSTANTS.SEMVER` e `CHANGELOG`) sincronizado com especificações e UI. | Rastreabilidade total de evoluções arquiteturais, novas features e hotfixes. |

---

## 2. Política de Versionamento Semântico (`MAJOR.MINOR.PATCH`)

O projeto adota **SemVer 2.0.0** em todos os artefatos (`app/assets/js/constants.js`, `app/index.html`, `docs/SPEC.md` e `specs/001-ms-solucoes-agenda/spec.md`):

```mermaid
flowchart LR
    Commit(["Nova Alteração no Projeto"]) --> Evaluate{"Qual a natureza da mudança?"}
    Evaluate -->|Quebra de contrato / Mudança estrutural de Banco ou Deploy| Major["MAJOR (X.0.0)\nEx: 1.0.0 -> 2.0.0"]
    Evaluate -->|Nova funcionalidade retrocompatível| Minor["MINOR (1.X.0)\nEx: 1.2.0 -> 1.3.0"]
    Evaluate -->|Correção de bug / Ajuste visual / Texto| Patch["PATCH (1.3.X)\nEx: 1.3.0 -> 1.3.1"]

    Major --> RunTests["Executa Suíte de Testes Automatizados\n(node scripts/test-suite.mjs)"]
    Minor --> RunTests
    Patch --> RunTests

    RunTests --> Pass{"100% dos Testes Passaram?"}
    Pass -->|Sim| Package["Atualiza CHANGELOG + Gera ZIPs Hostinger\n+ Reporta Resultado ao Usuário"]
    Pass -->|Não| Fix["Corrige Regressão Antes de Entregar"]
    Fix --> RunTests
```

### Histórico de Versões (Changelog Oficial — Resumo)
- **`v1.18.0` (Atual — `MINOR`)**: **Módulo `Cliente` (CRM WhatsApp + Qualificação + Follow-up + Manutenção/Limpeza 90d), Looker Studio Embutido, Backup 360º Restaurável & Login 2FA TOTP RFC 6238** (6ª tabela MySQL `ms_clients`, `clients.js`, `totp.js`, QR Code 100% local, 8 códigos de recuperação, rate limit, dock mobile com 6 itens sem remover nada e restauração JSON completa + `?action=export_backup`).
- **`v1.17.0` (`MINOR`)**: **Custo Interno & Lucro Estimado por Orçamento (100% Invisível ao Cliente) + Duplo Lançamento Automático no Faturamento** (custo unitário editável por item/kit em `DEFAULT_QUOTE_ITEMS` e `#quote-modal`, bloco interno de Custo Interno / Seu Lucro Estimado R$ / Margem Real % nos cards e no modal — oculto no PDF/PNG/WhatsApp do cliente — e criação automática de Receita + Custo Previsto em `FinanceModule.syncFromQuote` ao aprovar).
- **`v1.16.0` (`MINOR`)**: **Módulo de Faturamento & Fluxo de Caixa 360º (`finance.js` + `ms_transactions`)** (4 KPIs com sparklines animados, Curvas Duplas de Fluxo de Caixa 6 meses, Gauge Semicircular 180° de Margem + Barra Proporcional de Pagamentos, integração automática Agenda/Orçamentos, Recibo PDF, Fechamento Financeiro PDF e Cobrança WhatsApp).
- **`v1.15.0` (`MINOR`)**: **Sidebar Retrátil, Assistente de Rota DF, Gradientes + Animações em Todos os Gráficos, Light Glass Translúcido & Cards/Dock Mobile iOS 26** (botão de colapso da sidebar desktop, translucidez real nos cards do Modo Claro, gradientes + animações em todas as barras/donut/sparklines, mapa interativo Assistente de Rota DF com link Google Maps e Bottom Dock + cards estilo iOS 26).
- **`v1.14.1` (`PATCH`)**: **Sparklines SVG em Todos os KPI Cards, Correção da Gaveta Mobile e Refinamento Visual Fiel às Prévias** (`#mobile-drawer-menu` fora da pílula `rounded-full`, sparklines SVG com área em degradê nos 12 cards de KPIs/Previsão, cards de agenda com faixa lateral de status, tira semanal ciano vibrante e Demanda por RA limpa).
- **`v1.14.0` (`MINOR`)**: **Layout Desktop Sidebar Esquerda Fixa + Camada Mobile PWA Nativa** (Sidebar esquerda fixa no desktop com Top Bar limpa, Floating Bottom Dock + header pílula no mobile, safe areas iOS/Android, `100dvh`, `16px` anti-zoom touch, `theme-color` dinâmico e proteção contra hover preso).
- **`v1.13.1` (`PATCH`)**: **Páginas Legais (`privacidade.html` e `termos.html`) & Login Split-Screen 50/50 Refinado** (Política de Privacidade/LGPD, Termos de Serviço Óptima Tecnologia, logo no card de login, assinatura arquitetônica + marca d'água no lado esquerdo, cor ambiente no Modo Claro e link Termos e Serviços • Óptima no card).
- **`v1.13.0` (`MINOR`)**: **Acabamento Editorial Apple/Linear, Scroll-to-Top, Balão WhatsApp (15 Mensagens) & Login 2 Colunas** (remoção de balões/eyebrow pills acima de títulos em `landing/` e `app/`, botão flutuante Voltar ao Topo após 300px, balão WhatsApp interativo com 15 mensagens aleatórias, ícones Lucide `stroke-width: 1.75` e tela de login minimalista em 2 colunas).
- **`v1.12.1` (`PATCH`)**: **Refinamento UI/UX do Header, Configurações, Rodapé Unificado e Cards Modo Claro** (hover das abas na paleta ciano/azul-royal, exibição sem cortes das 5 abas, migração de Modo Local/Instalar App/Ativar Push para Configurações, rodapé padronizado sem URL impressa/sublinhado em todas as telas e cards/modais em vidro fosco branco limpo no Modo Claro).
- **`v1.12.0` (`MINOR`)**: **Identidade Real (`img-ms`) & Landing Page Oficial Completa** (logo oficial em `landing/` e `app/`, fotografias sob medida sem banco de imagens, 3 Segmentos, 6 Soluções, Quem Somos + 4 Pilares, Marcas Homologadas, Cobertura DF, FAQ, Vistoria Gratuita, WhatsApp FAB e **Zero Emojis Unicode**).
- **`v1.11.0` (`MINOR`)**: **Landing Page Apple Liquid Glass & Identidade Oficial MS Soluções** (`@mssolucoes.oficialdf`, WhatsApp `(61) 98583-3734`, e-mail `mssolucoes.oficialdf@gmail.com`).
- **`v1.10.0` (`MINOR`)**: **UI/UX Apple Liquid Glass Minimalista no WebApp Admin** (Floating Pill Header, Floating Bottom Dock mobile, Login com halo luminoso, KPIs minimalistas, Timeline na Agenda, Logística DF ciano→azul-royal e 6 modais refinados).
- **`v1.9.0` (`MINOR`)**: **Design System Apple visionOS / iOS 26 Liquid Glass** (`#040A12` + aurora ciano/azul-royal, `blur(24px) saturate(160%)`, botões pílula e Modo Claro WCAG AA).
- **`v1.8.3` (`PATCH`)**: **Blindagem de Segurança** (remoção de credenciais hardcoded, `app/config.example.php`, autenticação server-side `password_hash`/`HMAC-SHA256`).
- **`v1.8.0` (`MINOR`)**: **Módulo de Orçamentos & Propostas Comerciais 360º** (`quotes.js` + `ms_quotes`).
- **`v1.0.0` (`MAJOR`)**: Lançamento inicial da Landing Page MS Soluções e do WebApp Administrativo PWA no subdomínio `app.` com backend `api.php` (MySQL PDO Hostinger).

---

## 3. Política de Testes Automatizados e Qualidade Contínua

> [!IMPORTANT]
> **REGRA OBRIGATÓRIA DE ENGENHARIA**: Toda nova funcionalidade, ajuste ou correção criada neste projeto DEVE ser submetida automaticamente à suíte `node scripts/test-suite.mjs`, e a tabela com o resultado da execução DEVE ser apresentada ao usuário.

### Escopo Verificado Automaticamente pela Suíte (`scripts/test-suite.mjs`)
1. **Integridade da Estrutura de Deploy Hostinger**: Existência e validade de `/landing`, `/app`, `/docs`, `/.specify` e `/specs/001-ms-solucoes-agenda`.
2. **Validação da Landing Page (`/landing/index.html`)**: Presença das seções obrigatórias (Portaria Remota, CFTV 24h, Controle de Acesso, RAs do DF, Depoimentos, CTAs WhatsApp), botão de Acesso Admin (`#admin-app-link`) e suporte a Light/Dark Mode (`toggleLandingTheme`).
3. **Validação do Backend MySQL Hostinger (`/app/api.php`)**: Verificação das 3 tabelas auto-criadas (`ms_appointments`, `ms_app_settings`, `ms_push_subscriptions`), suporte a WebPush VAPID (`sendWebPush`) e todos os 9 endpoints (`ping`, `load`, `save_state`, `upsert_appointment`, `delete_appointment`, `subscribe_push`, `test_push`, `get_vapid_key`, `reset_all_data`).
4. **Validação dos Módulos JS & SemVer (`/app/assets/js/`)**: Verificação sintática e estrutural de `constants.js` (com `VERSION`, `SEMVER.MAJOR/MINOR/PATCH`, `CHANGELOG`), `storage.js`, `audio.js`, `app.js` e todos os 7 submódulos em `modules/` (`auth.js`, `services.js`, `appointments.js`, `dashboard.js`, `alarms.js`, `push.js`, `reports.js`, `ui.js`).
5. **Validação de PWA & Offline-First (`manifest.json` & `sw.js`)**: Consistência da lista de pré-cache do Service Worker com todos os arquivos JS/CSS/Ícones do aplicativo.

---

## 4. Especificação dos Módulos de Domínio (`app/assets/js/modules/`)

### 4.1. `AuthModule` (`assets/js/modules/auth.js`)
- **Propósito**: Garantir acesso exclusivo ao Dono mediante Login Único Administrativo (verificação via `password_verify` no servidor com token HMAC-SHA256 e fallback offline SHA-256).
- **API Exposta**: `checkSession(state, onAuthenticated)`, `handleLogin(event, state, onLoginSuccess)`, `applyOwnerHeader(state)`, `logout(state)`.

### 4.2. `ServicesModule` (`assets/js/modules/services.js`)
- **Propósito**: Gerenciar o catálogo de soluções de segurança da MS Soluções (Portaria Remota, CFTV 24h, Controle de Acesso Facial, Visita Técnica, Manutenções), durações, preços base, equipes técnicas e Regiões Administrativas (RAs) do DF.
- **API Exposta**: `getServicesList(state)`, `getTechniciansList(state)`, `renderServicesCatalog(state)`, `populateSelectOptions(state)`, `addCustomService(state, serviceObj)`.

### 4.3. `AppointmentsModule` (`assets/js/modules/appointments.js`)
- **Propósito**: CRUD completo de agendamentos, transições rápidas de status (`scheduled`, `in_progress`, `completed`, `cancelled`), filtros combinados (data, status, RA do DF, busca textual) e disparo de mensagens de WhatsApp 1-toque.
- **API Exposta**: `openCreateModal`, `openEditModal`, `closeModal`, `saveAppointmentFromForm`, `changeStatus`, `deleteAppointment`, `sendWhatsAppToClient`, `getFilteredAppointments`.

### 4.4. `DashboardModule` (`assets/js/modules/dashboard.js`)
- **Propósito**: Cálculo de KPIs em tempo real (Agenda do Dia, Pendentes Hoje, Concluídos no Mês, Orçamentos/Receita do Mês), tira interativa de calendário de 7 dias e ranking de demanda por Região Administrativa do DF.
- **API Exposta**: `updateKPIs(state)`, `renderWeekStrip(state)`, `renderRegionSummary(state)`.

### 4.5. `AlarmsModule` (`assets/js/modules/alarms.js`)
- **Propósito**: Monitorar o relógio do dispositivo e disparar alerta sonoro polifônico + modal visual + notificação nativa quando um atendimento agendado para hoje estiver próximo do horário configurado.
- **API Exposta**: `checkUpcomingAppointments(state)`, `triggerAppointmentAlert(apt, minutesLeft)`, `confirmStartFromAlert(state, onUpdated)`, `closeAlertModal()`.

### 4.6. `PushModule` (`assets/js/modules/push.js`)
- **Propósito**: Inscrição do smartphone do Dono via Service Worker PushManager (VAPID RFC 8291) e disparo de teste direto com o `api.php`.
- **API Exposta**: `updatePushButtonUI()`, `subscribeDevice()`, `testPushNotification()`.

### 4.7. `ReportsModule` (`assets/js/modules/reports.js`)
- **Propósito**: Geração 100% client-side do **Backup Executivo da Agenda em PDF**, do **Card Visual de Confirmação do Cliente em PNG (1080×1280 via HTML5 Canvas)** e da **Nota / Ordem de Visita Técnica Individual em PDF**, além de compartilhamento direto no WhatsApp via Web Share API / Clipboard.
- **API Exposta**: `exportScheduleBackupPdf(state)`, `openClientVoucherModal(state, aptId)`, `closeClientVoucherModal()`, `downloadVoucherPng()`, `copyVoucherImageAndOpenWhatsApp()`, `shareVoucherViaWhatsApp(state)`, `downloadClientOrderPdf()`.

### 4.8. `UIModule` (`assets/js/modules/ui.js`)
- **Propósito**: Renderização reativa da lista de agendamentos, cabeçalho de data, pílulas de status e atualização vetorial do Lucide Icons.
- **API Exposta**: `refreshIcons()`, `renderSelectedDateHeader(state)`, `renderStatusFilterPills(state)`, `renderAppointmentsList(state)`, `renderAll(state)`.

---

## 5. Modelo de Dados Relacional MySQL (`app/api.php`)

![Diagrama 04 — Modelo Entidade-Relacionamento MySQL Hostinger](./arquitetura/img/04-modelo-dados-der.svg)

> **Legenda da Figura — Diagrama Entidade-Relacionamento (`04-modelo-dados-der.svg`)**: Exibe as 3 tabelas MySQL (`ms_appointments`, `ms_app_settings`, `ms_push_subscriptions`) com distinção visual para Chaves Primárias (`🔑 [PK]`), Índices Secundários (`⚡ [IDX]`), Colunas JSON (`📦 LONGTEXT`) e Controle de Sincronia (`🔄 BIGINT` / `🗑️ TINYINT`).

```mermaid
erDiagram
    MS_APPOINTMENTS {
        varchar(64) id PK "Identificador unico (ex: apt_1732710000_ab12)"
        varchar(180) client_name "Condominio / Empresa / Cliente"
        varchar(150) contact_name "Sindico / Gestor Responsavel"
        varchar(40) phone "WhatsApp com DDD (ex: 61999998888)"
        varchar(120) region_df "Regiao Administrativa do DF (Asa Sul, Aguas Claras...)"
        varchar(255) address "Quadra, Bloco, Lote ou Endereco Completo"
        varchar(120) service_type "Modalidade do Servico MS Solucoes"
        varchar(10) date_key "Data YYYY-MM-DD"
        varchar(10) time_slot "Horario HH:mm"
        int duration_min "Duracao estimada em minutos"
        varchar(120) technician "Equipe ou Tecnico designado"
        decimal(10_2) price "Valor do servico ou orcamento (R$)"
        varchar(20) priority "normal | alta | urgente"
        varchar(30) status "scheduled | in_progress | completed | cancelled"
        text notes "Observacoes tecnicas e equipamentos"
        longtext payload_json "Snapshot JSON completo do agendamento"
        bigint updated_at_ms "Timestamp epoch em ms para resolucao de conflitos"
        tinyint(1) is_deleted "0 = Ativo, 1 = Excluido (Soft Delete Tombstone)"
    }

    MS_APP_SETTINGS {
        varchar(64) setting_key PK "Chave unica (ADMIN_SETTINGS)"
        longtext setting_json "JSON com senha admin, nome do dono, servicos e tecnicos"
        bigint updated_at_ms "Timestamp epoch em ms da ultima alteracao"
    }

    MS_PUSH_SUBSCRIPTIONS {
        int id PK "Auto Increment"
        varchar(30) user_key "Papel inscrito (admin)"
        text endpoint "URL do servidor WebPush (FCM / Apple Push)"
        varchar(255) p256dh "Chave publica ECDH do dispositivo"
        varchar(255) auth "Segredo de autenticacao HKDF"
    }
```

---

## 6. Critérios de Qualidade e Aceite (Definition of Done)

- [x] **Zero Build**: Nenhuma dependência de compilação Node.js para rodar na Hostinger.
- [x] **Domínio + Subdomínio Prontos**: `/landing` e `/app` empacotados em `landing-deploy.zip` e `app-deploy.zip`.
- [x] **Dual-Theme (Dark & Light Mode)**: Alternância fluida Sol/Lua na Landing Page e no WebApp.
- [x] **Backup em PDF & JSON**: Exportação completa da agenda em PDF executivo e JSON técnico.
- [x] **Comprovante do Cliente (Card PNG + Nota OS PDF)**: Geração instantânea em cada card de agendamento para envio no WhatsApp.
- [x] **SemVer (`MAJOR.MINOR.PATCH`)**: Versionamento `v1.18.0` ativo no código, interface e documentação.
- [x] **Testes Automatizados Verificados**: Suíte `scripts/test-suite.mjs` com 100% de aprovação reportada ao usuário.
