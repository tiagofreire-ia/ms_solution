# Tasks: MS Soluções — Landing Page & WebApp Admin (PWA)

**Input**: Documentos de design em `/specs/001-ms-solucoes-agenda/` e `/docs/`

## Phase 1: Estrutura Base & Landing Page (`/landing`)
- [x] T001 Criar `landing/index.html` fiel ao PDF da MS Soluções com todos os CTAs apontando para o WhatsApp
- [x] T002 Adicionar botão de acesso rápido ao subdomínio `app.` no topo direito da Landing Page
- [x] T003 Implementar Modo Claro (Light Mode) e Modo Escuro (Dark Mode) na Landing Page

## Phase 2: Backend MySQL Hostinger & Infraestrutura PWA (`/app`)
- [x] T004 Criar `app/api.php` com conexão PDO MySQL Hostinger e auto-criação das tabelas (`ms_appointments`, `ms_app_settings`, `ms_push_subscriptions`)
- [x] T005 Implementar criptografia Web Push nativa (RFC 8291 aes128gcm + VAPID ES256) em `app/api.php`
- [x] T006 Configurar `app/manifest.json`, `app/sw.js` e ícones PWA para instalação standalone no Android e iOS

## Phase 3: Módulos de Domínio do WebApp do Dono (`/app/assets/js/`)
- [x] T007 Implementar `constants.js`, `storage.js` (sync 4s) e `audio.js` (Web Audio API)
- [x] T008 Implementar `modules/auth.js` (Login Único do Administrador)
- [x] T009 Implementar `modules/services.js`, `modules/appointments.js`, `modules/dashboard.js`, `modules/alarms.js`, `modules/push.js` e `modules/ui.js`
- [x] T010 Implementar Modo Claro (Light Mode) e Modo Escuro (Dark Mode) no WebApp Admin

## Phase 4: Backup em PDF & Comprovante Visual do Cliente (Card PNG + Nota OS PDF)
- [x] T011 Criar `app/assets/js/modules/reports.js` com exportação do Backup Completo da Agenda em PDF (`jsPDF` + `AutoTable`)
- [x] T012 Criar gerador de **Card Visual de Confirmação (PNG via Canvas 2D)** e **Ordem de Visita Técnica (PDF)** para envio ao cliente no WhatsApp
- [x] T013 Integrar modal de Comprovante do Cliente e botão "Baixar Backup da Agenda (.PDF)" em `app/index.html` e `ui.js`
- [x] T014 Atualizar pacotes `landing-deploy.zip` e `app-deploy.zip`
