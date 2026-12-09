# MS Soluções em Segurança 🛡️ • Landing Page + WebApp Administrativo (PWA)

Sistema completo para a **MS Soluções em Segurança Integrada (Brasília e DF)** construído em arquitetura **Zero-Build (Estático + PHP MySQL PDO na Hostinger, sem servidor Node/VPS)**.

---

## 📂 Estrutura de Pastas do Projeto (Pronta para Hostinger)

```text
ms_solution/
├── .specify/                         # 🧭 GitHub Spec Kit (Specify CLI: constitution.md, templates, workflows)
├── specs/001-ms-solucoes-agenda/     # 📋 Especificação Spec-Driven (spec.md, plan.md, tasks.md)
├── docs/                             # 📐 Documentação C4 & ADRs (ARCHITECTURE.md, SPEC.md, ADR.md)
│
├── landing/                          # 🌐 Domínio Principal (ex: mssolucoes.com.br -> public_html/)
│   ├── index.html                    # Landing Page institucional fiel ao PDF (Dark/Light Mode + CTAs WhatsApp)
│   └── favicon.svg                   # Ícone vetorial da MS Soluções
│
├── app/                              # 📱 Subdomínio do Dono (ex: app.mssolucoes.com.br -> public_html/app/)
│   ├── index.html                    # WebApp PWA Instalável (Login Único Admin + Dark/Light Mode)
│   ├── api.php                       # Backend MySQL PDO (Auto-criação de tabelas + Auth HMAC + WebPush VAPID)
│   ├── config.example.php            # Modelo de configuração de credenciais (copiar para config.php no servidor)
│   ├── manifest.json                 # Manifesto PWA para instalar na tela inicial (Android / iOS)
│   ├── sw.js                         # Service Worker Network-First (Funciona Offline + Push Notifications)
│   ├── favicon.svg                   # Ícone do WebApp
│   └── assets/
│       ├── css/styles.css            # Estilos Glassmorphism Dark & Light Mode (WCAG AA)
│       ├── icons/                    # Ícones PWA (icon.svg, icon-192.png, icon-512.png, apple-touch-icon.png)
│       └── js/
│           ├── constants.js          # Serviços padrão, Regiões do DF (RAs), Credencial e Templates WhatsApp
│           ├── storage.js            # Persistência Híbrida (LocalStorage + Sincronização MySQL a cada 4s)
│           ├── audio.js              # Sintetizador sonoro via Web Audio API (zero arquivos MP3 externos)
│           ├── app.js                # Orquestrador principal da aplicação
│           └── modules/
│               ├── auth.js           # Login Único do Dono / Administrador
│               ├── services.js       # Catálogo de Serviços configurável e agendamento com 1 toque
│               ├── appointments.js   # CRUD de agendamentos, status e disparo WhatsApp 1-toque para clientes
│               ├── dashboard.js      # KPIs operacionais/financeiros, Calendário de 7 dias e Demanda por RA
│               ├── alarms.js         # Alerta sonoro automático de próximos atendimentos do dia
│               ├── push.js           # Inscrição e teste de Web Push Notifications nativas no celular
│               ├── reports.js        # Backup da Agenda em PDF + Card Visual (PNG) e Nota de Visita (PDF)
│               └── ui.js             # Renderização reativa de cards, filtros e busca instantânea
│
└── scripts/
    └── build-deploy-zips.ps1         # Script gerador dos pacotes landing-deploy.zip e app-deploy.zip
```

---

## 🔑 Acesso ao WebApp do Dono (`app.dominio.com.br`)

- **Autenticação Segura (Sem Senha Padrão Hardcoded)**: Nenhuma senha padrão é embutida no código-fonte.
  - No **primeiro acesso** em produção, o próprio painel solicita a criação de uma senha forte de administrador (mínimo de 8 caracteres), que é armazenada no MySQL com hash criptográfico (`password_hash` / bcrypt) e validada via token assinado (`HMAC-SHA256`).
  - Opcionalmente, você pode pré-configurar `admin_password_hash` em `app/config.php` (ou na variável de ambiente `MS_ADMIN_PASSWORD_HASH`).
- Você pode alterar a senha e o nome do administrador a qualquer momento clicando no ícone de **Configurações (`⚙️`)** no topo direito do WebApp.

---

## 🚀 Como Hospedar na Hostinger (Passo a Passo)

### 1. Criar o Banco de Dados MySQL no hPanel e Configurar Credenciais
1. No painel da **Hostinger (hPanel)**, acesse **Bancos de Dados** → **Gerenciamento de MySQL**.
2. Crie um novo banco de dados (ex: `seu_usuario_banco`), usuário e senha forte.
3. Copie `app/config.example.php` para `app/config.php` **apenas no servidor** (arquivo ignorado pelo Git) ou configure variáveis de ambiente (`MS_DB_HOST`, `MS_DB_NAME`, `MS_DB_USER`, `MS_DB_PASS`, `MS_VAPID_PUBLIC_KEY`, `MS_VAPID_PRIVATE_KEY`):
   ```php
   return [
       'db_host' => 'localhost',
       'db_name' => 'SEU_BANCO_MYSQL',
       'db_user' => 'SEU_USUARIO_MYSQL',
       'db_pass' => 'SUA_SENHA_MYSQL_FORTE',
   ];
   ```
   *(Não é necessário importar nenhum arquivo `.sql`: o `api.php` cria automaticamente as tabelas `ms_appointments`, `ms_app_settings`, `ms_push_subscriptions` e `ms_quotes` na primeira requisição!)*

### 2. Subir a Landing Page no Domínio Principal (`dominio.com.br`)
1. No **Gerenciador de Arquivos** da Hostinger, abra a pasta `public_html/`.
2. Envie o conteúdo da pasta `landing/` (ou extraia `landing-deploy.zip` dentro de `public_html/`).

### 3. Criar o Subdomínio `app.dominio.com.br` e Subir o WebApp
1. No hPanel da Hostinger, acesse **Domínios** → **Subdomínios** e crie o subdomínio `app` (apontando para `public_html/app`).
2. Abra a pasta `public_html/app/` no Gerenciador de Arquivos e envie todo o conteúdo da pasta `app/` (ou extraia `app-deploy.zip`).
3. Acesse `https://app.seudominio.com.br` pelo celular (Safari no iPhone ou Chrome no Android) e toque em **"Instalar App"** / **"Adicionar à Tela de Início"**.
