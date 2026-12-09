# Feature Specification: MS Soluções — Landing Page & WebApp Admin de Agendamentos (PWA)

**Feature Branch**: `001-ms-solucoes-agenda`  
**Created**: 2026-11-27  
**Status**: Implemented & Active  
**Input**: Sistema de agendamento de serviços administrado exclusivamente pelo dono, com Landing Page no domínio principal e WebApp PWA instalado no subdomínio (`app.`), hospedado na Hostinger sem servidor Node.js e utilizando banco MySQL via `api.php`, com Modo Claro/Escuro, Backup da Agenda em PDF e Comprovante Visual (Card PNG + Nota OS em PDF) para envio ao cliente no WhatsApp.

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Vitrine Institucional e Captação via WhatsApp (Priority: P1)

Como síndico ou gestor empresarial em Brasília/DF, quero acessar `landingpage.com.br` (em Modo Escuro ou Claro) para conhecer as soluções de Portaria Remota, Monitoramento CFTV 24h e Controle de Acesso da MS Soluções e solicitar visita técnica diretamente pelo WhatsApp.

**Acceptance Scenarios**:
1. **Given** que o visitante acessa a Landing Page, **When** clica em qualquer botão de orçamento ou proposta, **Then** é direcionado para o WhatsApp da MS Soluções com mensagem contextualizada.
2. **Given** que o visitante ou dono clica no botão de Sol/Lua no cabeçalho, **When** alterna o tema, **Then** toda a Landing Page alterna instantaneamente entre Modo Escuro e Modo Claro.
3. **Given** que o dono clica no botão de Acesso Admin no topo direito, **When** está em produção ou local, **Then** é direcionado para o subdomínio `app.dominio.com.br` (`../app/index.html`).

---

### User Story 2 - Gestão Completa da Agenda pelo Dono com Login Único e Sync MySQL (Priority: P1)

Como dono da MS Soluções, quero instalar o WebApp (`app.landingpage.com.br`) no meu celular, entrar com minha senha única de administrador (protegida por hash seguro e token HMAC) e gerenciar todos os agendamentos por Região Administrativa (RA) do DF com sincronização automática no banco MySQL da Hostinger.

**Acceptance Scenarios**:
1. **Given** que o dono abre o WebApp, **When** insere a senha única de administrador, **Then** o painel é desbloqueado e sincroniza os agendamentos com `api.php`.
2. **Given** que o dono cria ou altera um agendamento, **When** salva o formulário, **Then** o registro é persistido imediatamente no `LocalStorage` e enviado ao banco MySQL da Hostinger.

---

### User Story 3 - Comprovante Visual para o Cliente (Card PNG + Nota OS em PDF) e Backup da Agenda em PDF (Priority: P1)

Como dono da MS Soluções, quero gerar um **Card Visual de Confirmação (Imagem PNG)** ou uma **Nota / Ordem de Serviço (PDF)** para enviar ao cliente no WhatsApp confirmando o agendamento, além de poder baixar o **Backup / Relatório Completo da Agenda em PDF**.

**Acceptance Scenarios**:
1. **Given** que o dono clica em **"Comprovante / Card"** em um agendamento, **When** o modal abre, **Then** exibe o Card Oficial de Agendamento com protocolo, dados do condomínio/empresa, serviço, data, horário, técnico e selo de segurança MS Soluções.
2. **Given** que o dono está no modal do Comprovante, **When** clica em **"Compartilhar / WhatsApp"**, **"Copiar Imagem"**, **"Baixar PNG"** ou **"Baixar Nota PDF"**, **Then** o arquivo correspondente é gerado em alta definição no cliente (zero servidor externo) e disponibilizado para envio imediato ao cliente.
3. **Given** que o dono clica em **"Baixar Backup da Agenda (.PDF)"**, **When** confirma a ação, **Then** um documento PDF executivo contendo todos os agendamentos, KPIs e totais da agenda é baixado automaticamente.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema DEVE ser dividido em `/landing` (domínio principal) e `/app` (subdomínio `app.`), prontos para upload direto no `public_html` da Hostinger.
- **FR-002**: O backend `/app/api.php` DEVE conectar ao MySQL via PDO e criar automaticamente as tabelas `ms_appointments`, `ms_app_settings` e `ms_push_subscriptions`.
- **FR-003**: O WebApp DEVE exigir Login Único do Administrador com senha configurável pelo próprio painel.
- **FR-004**: O WebApp e a Landing Page DEVEM possuir Modo Claro (Light Mode) e Modo Escuro (Dark Mode) com alto contraste.
- **FR-005**: O WebApp DEVE exportar o **Backup / Relatório da Agenda em PDF** (`ms-solucoes-agenda-backup-YYYY-MM-DD.pdf`) mantendo também a opção de backup técnico em `.JSON`.
- **FR-006**: Cada agendamento DEVE possuir um gerador de **Comprovante para o Cliente** em dois formatos:
  1. **Card Visual em Imagem (PNG 1080x1280 estilo post/voucher oficial)** com suporte a `navigator.share` (envio direto da imagem no WhatsApp pelo celular), cópia para a área de transferência (`Ctrl+V` no WhatsApp Web) e download PNG.
  2. **Nota / Ordem de Visita Técnica em PDF** oficial com protocolo, checklist técnico e assinatura.
- **FR-007 (Testes Automatizados Obrigatórios)**: Toda nova funcionalidade implementada no projeto DEVE ser verificada automaticamente pela suíte `scripts/test-suite.mjs` e o relatório com os resultados dos testes DEVE ser apresentado ao usuário.
- **FR-008 (Versionamento Semântico SemVer 2.0.0)**: O projeto DEVE manter versionamento explícito `MAJOR.MINOR.PATCH` em `constants.js`, interface do WebApp, Service Worker e documentação, acompanhado de `CHANGELOG` estruturado.
- **FR-009 (Arquitetura de Diagramas C4/UML)**: A documentação técnica (`docs/ARCHITECTURE.md` e `docs/SPEC.md`) DEVE manter 7 diagramas Mermaid atualizados (Contexto/Implantação Hostinger, Componentes Modulares, Sequência Ponta a Ponta, Sincronização MySQL, Máquina de Estados, Diagrama ER e Pipeline de Qualidade/SemVer).
