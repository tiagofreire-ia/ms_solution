# 02. Diagrama de Contêineres & Implantação (C4 Model — Nível 2 & UML Deployment)

> **Propósito da Arquitetura**: Definir a topologia técnica exata entre o **Domínio Principal (`landing/`)** e o **Subdomínio Administrativo (`app/`)**, detalhando onde cada arquivo, módulo de código, cache local (`LocalStorage` / `Cache Storage`) e tabela MySQL é executado.  
> **Resultados Pretendidos**:
> 1. **Implantação Direta na Hostinger**: Empacotamento independente em `landing-deploy.zip` (`public_html/`) e `app-deploy.zip` (`public_html/app/`) a partir do mesmo repositório Git.
> 2. **Operação Offline-First Resiliente (`0ms`)**: Mesmo em subsolos ou garagens de condomínios sem sinal celular, o WebApp continua lendo e gravando no `LocalStorage` e sincroniza automaticamente com o MySQL assim que a conexão retorna.

---

## 1. Representação Visual (C4 Nível 2 & Nós 3D UML Deployment)

![Diagrama 02 — Contêineres C4 e Implantação UML](./img/02-conteineres-c4.svg)

---

## 2. Diagrama de Contêineres em Mermaid.js (Docs-as-Code)

```mermaid
flowchart TD
    subgraph CamadaNegocioAtor["1. Camada de Atores & Dispositivos"]
        Visitante["👤 Cliente / Síndico (Brasília e DF)"]
        AdminDono["🛡️ Dono MS Soluções (Smartphone / Desktop)"]
    end

    subgraph CamadaApresentacaoPublica["2. Contêiner Público: Domínio Principal (landing/)"]
        LandingApp["🌐 Landing Page Institucional\n[HTML5, Tailwind CSS CDN, Lucide Icons]\nArquivo: landing/index.html\nHospedagem: public_html/ (landingpage.com.br)"]
        LandingThemeStore[("💾 LocalStorage (Tema)\nChave: ms_solucoes_theme")]
    end

    subgraph CamadaAplicacaoPrivada["3. Contêiner Privado: Subdomínio Admin PWA (app/)"]
        WebAppShell["📱 WebApp Administrativo (PWA Standalone)\n[HTML5, CSS3 Dual-Theme, Tailwind CDN]\nArquivo: app/index.html + manifest.json\nHospedagem: public_html/app/ (app.landingpage.com.br)"]
        ServiceWorker["⚙️ Service Worker Offline-First\n[Vanilla JS Network-First + Push Listener]\nArquivo: app/sw.js (Cache: ms-solucoes-agenda-v1.4.0)"]
        ModulosDominio["🧩 Camada de Negócios & Módulos JS (app/assets/js/)\n• app.js (Orquestrador & Polling 4s)\n• constants.js (SemVer, RAs DF, Serviços)\n• audio.js (Web Audio API Synthesizer)\n• modules/auth.js (Login Único Admin)\n• modules/appointments.js (CRUD & WhatsApp)\n• modules/services.js (Catálogo & Equipes)\n• modules/dashboard.js (KPIs & Tira 7 Dias)\n• modules/alarms.js (Alerta Sonoro 15m)\n• modules/push.js (Inscrição VAPID)\n• modules/reports.js (Canvas PNG & jsPDF)\n• modules/ui.js (Renderização Reativa)"]
        LocalStorageApp[("💾 LocalStorage (Estado & Sessão)\n• ms_solucoes_agenda_state_v1\n• ms_solucoes_admin_logged_in\n• ms_solucoes_triggered_alarms_v1")]
    end

    subgraph CamadaServicosBackend["4. Contêiner de Serviços Backend (Hostinger PHP Runtime)"]
        ApiPhp["⚡ Gateway REST & Sync Backend\n[PHP 8.x + PDO + OpenSSL + cURL]\nArquivo: app/api.php\nActions: load, save_state, upsert_appointment,\ndelete_appointment, subscribe_push, test_push, ping"]
    end

    subgraph CamadaDados["5. Contêiner de Dados Relacionais (Hostinger MySQL)"]
        MySQLDb[("🗄️ Banco de Dados MySQL 8.0\n[InnoDB / utf8mb4 • localhost:3306]\n• ms_appointments (Agenda & Tombstones)\n• ms_app_settings (Credencial & Catálogo)\n• ms_push_subscriptions (Endpoints VAPID)")]
    end

    Visitante -->|"HTTPS GET"| LandingApp
    LandingApp <-->|"Lê/Grava dark|light"| LandingThemeStore
    LandingApp -.->|"Botão #admin-app-link\n(HTTPS Redirect para app.<dominio>)"| WebAppShell

    AdminDono -->|"Login Único & Operação"| WebAppShell
    WebAppShell <-->|"Intercepta GET / Cache Offline"| ServiceWorker
    WebAppShell -->|"Invoca handlers window.*"| ModulosDominio
    ModulosDominio <-->|"Leitura/Escrita 0ms (storage.js)"| LocalStorageApp
    ModulosDominio <-->|"HTTPS Fetch JSON (Polling 4s / Debounce 60ms)\nHeaders: Cache-Control: no-store"| ApiPhp
    ApiPhp <-->|"PDO TCP/IP Port 3306\nTransações ACID + Auto-DDL"| MySQLDb
```

---

## 3. Categorização das Camadas da Aplicação e Dependências

### 3.1. Agrupamento Lógico por Categoria
1. **Camada de Apresentação & Conversão Pública (`landing/`)**:
   - **Arquivos**: [landing/index.html](file:///c:/Users/tiago.rodrigues/.gemini/antigravity-ide/scratch/ms_solution/landing/index.html) e [landing/favicon.svg](file:///c:/Users/tiago.rodrigues/.gemini/antigravity-ide/scratch/ms_solution/landing/favicon.svg).
   - **Responsabilidade**: Apresentar as soluções de Portaria Remota, Monitoramento CFTV 24h e Controle de Acesso Facial, exibir o mapa operacional das Regiões Administrativas do DF e converter visitantes em conversas no WhatsApp.
   - **Integração com o Subdomínio**: O script inline `resolveAdminSubdomainUrl()` detecta automaticamente o hostname em produção e aponta o botão `#admin-app-link` para `https://app.<seudominio.com.br>` (mantendo `../app/index.html` em ambiente de desenvolvimento local).
2. **Camada de Negócios e Aplicação Privada (`app/assets/js/`)**:
   - **Organização Modular Zero-Build**: Utiliza o padrão *IIFE Module Pattern* exposto no objeto global `window`, eliminando etapas de compilação Webpack/Vite e permitindo manutenção direta em qualquer servidor web estático.
   - **Geração de Documentos no Cliente (`modules/reports.js`)**: Renderiza o **Card Visual de Confirmação (`1080×1280px` PNG)** via `HTML5 Canvas 2D` e os relatórios **Ordem de Visita Técnica / Backup da Agenda (`.PDF`)** via `jsPDF 2.5.1` + `jspdf-autotable 3.8.2`.
3. **Camada de Serviços e Sincronização (`app/api.php`)**:
   - **Gateway Único Sem Framework Pesado**: Um único script PHP enxuto que gerencia CORS, cabeçalhos anti-cache (`no-store, no-cache, must-revalidate`, `CDN-Cache-Control: no-store`), auto-provisionamento de schema SQL (`CREATE TABLE IF NOT EXISTS`), merge transacional e disparo WebPush criptografado.
4. **Camada de Dados e Armazenamento (`LocalStorage` + `MySQL Hostinger`)**:
   - **Dual-Storage**: O `LocalStorage` atua como *Primary Read/Write Store* de latência zero na interface do Dono, enquanto o `MySQL` atua como *Cloud Source of Truth* multi-dispositivo sincronizado a cada 4 segundos.
