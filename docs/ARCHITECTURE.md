# Arquitetura de Software: Os 4 Diagramas Essenciais (C4 Model & UML)
> **Documentação Modular Docs-as-Code**: Consulte a pasta dedicada **[docs/arquitetura/README.md](./arquitetura/README.md)** para acessar os 4 documentos individuais detalhados.  
> **Versão SemVer**: `v1.4.1` (`MAJOR: 1`, `MINOR: 4`, `PATCH: 1`)

---

## 1. Diagrama de Contexto (C4 — Nível 1)
📄 **Documento Detalhado**: [docs/arquitetura/01-contexto-c4.md](./arquitetura/01-contexto-c4.md)

![Diagrama 01 — Contexto C4](./arquitetura/img/01-contexto-c4.svg)

```mermaid
flowchart LR
    Cliente["👤 Cliente / Síndico (DF)"] -->|"1. Consulta serviços (HTTPS)"| SistemaMS["🏢 Ecossistema MS Soluções\n(/landing + /app + api.php + MySQL)"]
    SistemaMS -->|"2. Redireciona orçamento"| WhatsApp["💬 WhatsApp API (wa.me)"]
    Dono["🛡️ Dono MS Soluções (PWA)"] -->|"3. Login Único Admin & Agenda"| SistemaMS
    SistemaMS -->|"4. Gera Card PNG & Nota PDF"| PdfCanvas["📄 Motor Canvas 2D + jsPDF"]
    Dono -->|"5. Envia Card PNG 1-Toque"| WhatsApp
    SistemaMS -->|"6. Alerta na tela bloqueada"| WebPush["🔔 Web Push VAPID (RFC 8291)"]
```

---

## 2. Diagrama de Contêineres & Implantação (C4 — Nível 2 & UML Deployment 3D)
📄 **Documento Detalhado**: [docs/arquitetura/02-conteineres-c4.md](./arquitetura/02-conteineres-c4.md)

![Diagrama 02 — Contêineres C4 e Implantação](./arquitetura/img/02-conteineres-c4.svg)

```mermaid
flowchart TD
    Landing["🌐 Domínio Principal: landingpage.com.br\n(landing/index.html • Frontend Público)"] -.->|"Botão Admin (#admin-app-link)"| WebApp["📱 Subdomínio Privado: app.landingpage.com.br\n(app/index.html + sw.js + 8 Módulos JS)"]
    WebApp <-->|"Leitura e Escrita 0ms"| LocalStore[("💾 LocalStorage Offline-First\nms_solucoes_agenda_state_v1")]
    WebApp <-->|"HTTPS Fetch JSON (Polling 4s)"| ApiPhp["⚡ Backend Gateway: app/api.php\n(PHP 8 PDO + OpenSSL VAPID)"]
    ApiPhp <-->|"PDO TCP 3306 (Auto-DDL)"| MySQL[("🗄️ MySQL Hostinger\nms_appointments | ms_app_settings | ms_push_subscriptions")]
```

---

## 3. Diagrama de Sequência (UML — Login Único & Fluxo Principal de Agendamento)
📄 **Documento Detalhado**: [docs/arquitetura/03-sequencia-fluxos.md](./arquitetura/03-sequencia-fluxos.md)

![Diagrama 03 — Sequência dos Fluxos Críticos](./arquitetura/img/03-sequencia-fluxos.svg)

```mermaid
sequenceDiagram
    autonumber
    actor Dono as 🛡️ Dono MS Soluções
    participant LP as 🌐 Landing Page
    participant App as 📱 WebApp Admin (Auth & Reports)
    participant Store as 💾 LocalStorage (storage.js)
    participant API as ⚡ api.php (MySQL Hostinger)
    actor Cliente as 👤 Cliente (WhatsApp)

    Dono->>LP: Clica no botão Admin (#admin-app-link)
    LP->>App: Redireciona para https://app.dominio.com.br
    Dono->>App: Autentica com Senha Pessoal Admin (Hash + Token HMAC)
    App->>Store: Grava sessão e carrega agenda (GET api.php?action=load)
    Dono->>App: Lança "+ Novo Agendamento" (Condomínio, RA DF, Data/Hora)
    App->>Store: Persiste em LocalStorage (0ms)
    Store->>API: POST api.php?action=save_state (UPSERT em ms_appointments)
    Dono->>App: Clica em "[Card / Nota]" -> Gera Card PNG (1080x1280) e PDF
    App->>Cliente: Envia Card Visual PNG + Protocolo #MS-2026-XXXX no WhatsApp
```

---

## 4. Diagrama de Entidade-Relacionamento (DER — Modelo de Dados MySQL)
📄 **Documento Detalhado**: [docs/arquitetura/04-modelo-dados-der.md](./arquitetura/04-modelo-dados-der.md)

![Diagrama 04 — Modelo de Dados DER MySQL](./arquitetura/img/04-modelo-dados-der.svg)

```mermaid
erDiagram
    MS_APP_SETTINGS ||--o{ MS_APPOINTMENTS : "configura catalogo e credencial"
    MS_APP_SETTINGS ||--o{ MS_PUSH_SUBSCRIPTIONS : "notifica dispositivos do dono"

    MS_APPOINTMENTS {
        varchar(64) id PK
        varchar(180) client_name
        varchar(150) contact_name
        varchar(40) phone
        varchar(120) region_df
        varchar(255) address
        varchar(120) service_type
        varchar(10) date_key
        varchar(10) time_slot
        int duration_min
        varchar(120) technician
        decimal(10_2) price
        varchar(20) priority
        varchar(30) status
        text notes
        longtext payload_json
        bigint updated_at_ms
        tinyint(1) is_deleted
    }

    MS_APP_SETTINGS {
        varchar(64) setting_key PK
        longtext setting_json
        bigint updated_at_ms
    }

    MS_PUSH_SUBSCRIPTIONS {
        int id PK
        varchar(30) user_key
        text endpoint
        varchar(255) p256dh
        varchar(255) auth
    }
```
