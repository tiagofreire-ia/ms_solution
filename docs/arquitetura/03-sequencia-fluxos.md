# 03. Diagramas de Sequência (UML — Fluxos Críticos de Ponta a Ponta)

> **Propósito da Arquitetura**: Mapear com precisão cronológica os dois fluxos mais sensíveis do sistema: **(A) o fluxo de transição e autenticação única do Dono** saindo da Landing Page pública para o WebApp privado, e **(B) o fluxo principal de negócio** (agendamento técnico, persistência híbrida `LocalStorage` + `MySQL` e emissão do Card PNG / Nota OS em PDF para o cliente no WhatsApp).  
> **Resultados Pretendidos**:
> 1. **Autenticação Rápida e Resiliente**: Validar a credencial única do Dono via hash criptográfico (`password_hash`/`password_verify` em `ms_app_settings` + token assinado `HMAC-SHA256`) com fallback offline SHA-256 sem nenhuma senha hardcoded no código.
> 2. **Confirmação Formal com 1 Toque**: Garantir que cada agendamento salvo no banco gere instantaneamente o comprovante visual para o cliente e portaria do condomínio.

---

## 1. Representação Visual Integrada (Fluxos A e B com Anotações de Segurança)

![Diagrama 03 — Sequência dos Fluxos Críticos](./img/03-sequencia-fluxos.svg)

---

## 2. Fluxo A: Entrada, Redirecionamento de Subdomínio e Login Único do Dono

```mermaid
sequenceDiagram
    autonumber
    actor Dono as 🛡️ Dono MS Soluções
    participant LP as 🌐 Landing Page (landing/index.html)
    participant App as 📱 WebApp Admin (app/index.html)
    participant Auth as 🔒 AuthModule (modules/auth.js)
    participant Store as 💾 StorageManager (storage.js)
    participant API as ⚡ Backend (app/api.php + MySQL)

    Dono->>LP: Acessa domínio principal (landingpage.com.br)
    LP->>LP: resolveAdminSubdomainUrl() configura href para https://app.dominio.com.br
    Dono->>LP: Clica no botão de Acesso Admin (#admin-app-link) no topo direito
    LP->>App: Redireciona para o subdomínio privado (app.landingpage.com.br)

    App->>Store: StorageManager.loadState() lê cache local e ms_solucoes_admin_logged_in
    App->>Auth: AuthModule.checkSession(state)
    Auth-->>Dono: Exibe tela de bloqueio (#login-screen) solicitando Senha Única

    Dono->>Auth: Digita senha pessoal de administrador e envia formulário
    Auth->>API: POST api.php?action=login (ou setup_admin no 1º acesso) -> password_verify + Token HMAC

    alt Credencial Válida
        Auth->>Store: StorageManager.setAuthenticated(true) (localStorage)
        Auth->>App: Oculta #login-screen, aplica saudação (#owner-greeting-name) e toca som
        App->>Store: triggerCloudSync() -> fetchServerState()
        Store->>API: GET api.php?action=load&_t={timestamp} (Anti-Cache)
        API-->>Store: Retorna { success: true, appointments, deletedIds, settings }
        Store->>Store: mergeServerData() reconcilia estado local com MySQL
        Store-->>App: UIModule.renderAll(state) atualiza KPIs, Calendário 7 Dias e Agenda
    else Credencial Inválida
        Auth-->>Dono: Exibe alerta #login-error ("Senha incorreta") e mantém bloqueio
    end
```

---

## 3. Fluxo B: Operação Principal — Agendamento, Sincronização MySQL e Comprovante (Card PNG / Nota PDF)

```mermaid
sequenceDiagram
    autonumber
    actor Dono as 🛡️ Dono MS Soluções
    participant UI as 🧩 AppointmentsModule & UIModule
    participant Store as 💾 StorageManager (LocalStorage)
    participant API as ⚡ app/api.php (PDO MySQL)
    participant Rep as 📄 ReportsModule (Canvas 2D & jsPDF)
    actor Cliente as 👤 Síndico / Cliente (WhatsApp)

    Dono->>UI: Clica em "+ Novo Agendamento" (ou atalho 1-toque no Catálogo de Serviços)
    UI-->>Dono: Abre #appointment-modal preenchido com RAs do DF, Serviços e Equipes
    Dono->>UI: Informa Condomínio, Síndico, WhatsApp, RA DF, Serviço, Data, Hora e Valor
    UI->>UI: saveAppointmentFromForm() cria registro com id único e updatedAt = Date.now()

    UI->>Store: StorageManager.saveState(state)
    Store->>Store: 1. Persiste imediatamente em localStorage (ms_solucoes_agenda_state_v1) [0ms]
    UI-->>Dono: Fecha modal, atualiza lista/KPIs e exibe Toast "Novo serviço agendado!"

    Store->>API: 2. pushToServer() (Debounce 60ms) -> POST api.php?action=save_state
    API->>API: BEGIN TRANSACTION -> Valida updated_at_ms -> UPSERT em ms_appointments -> COMMIT
    API-->>Store: Retorna estado consolidado { success: true, lastUpdated }
    Store-->>UI: Atualiza badge de topo para "🟢 MySQL Sincronizado"

    Note over Dono,Rep: Emissão do Comprovante de Agendamento para o Cliente
    Dono->>Rep: Clica no botão "[Card / Nota]" do card do agendamento
    Rep->>Rep: openClientVoucherModal() -> renderVoucherCanvas(apt)
    Rep-->>Dono: Exibe preview do Card Visual 1080x1280 com Protocolo #MS-2026-XXXX

    alt Envio de Card Visual em Imagem (.PNG) pelo WhatsApp
        Dono->>Rep: Clica em "Enviar Card + Confirmação no WhatsApp"
        Rep->>Rep: Converte Canvas para Blob PNG (image/png)
        Rep->>Cliente: Compartilha PNG via Web Share API (Mobile) ou Clipboard Ctrl+V + wa.me (Desktop)
    else Emissão de Nota / Ordem de Visita Formal (.PDF)
        Dono->>Rep: Clica em "Baixar Nota / Ordem de Visita (.PDF)"
        Rep->>Rep: downloadClientOrderPdf() gera PDF A4 com escopo, orientação de portaria e assinaturas
        Rep-->>Dono: Faz download de ordem-visita-ms-solucoes-{cliente}.pdf
    end
```

---

## 4. Anotações Técnicas sobre Concorrência, Offline-First e Segurança

- **Resolução de Conflitos (*Last-Write-Wins* por Registro)**: No `Fluxo B (Passo 7)`, a função `persistAppointmentRow($pdo, $apt, $nowMs)` em [app/api.php](file:///c:/Users/tiago.rodrigues/.gemini/antigravity-ide/scratch/ms_solution/app/api.php) verifica `SELECT updated_at_ms FROM ms_appointments WHERE id = ?`. Um registro no MySQL só é sobrescrito se o `updatedAt` vindo do cliente for maior ou igual ao `updated_at_ms` armazenado no banco.
- **Exclusão Lógica com *Tombstones* (`deletedIds`)**: Quando o Dono exclui um agendamento, o ID é adicionado ao array `state.deletedIds` e marcado com `is_deleted = 1` no MySQL, impedindo que outro dispositivo sincronizado restaure acidentalmente um agendamento apagado.
- **Alteração Dinâmica da Senha Única**: Quando o Dono altera sua senha no modal de Configurações (`#settings-modal`), a nova credencial é enviada via `POST api.php?action=change_password`, armazenada com `password_hash()` na chave `ADMIN_AUTH` de `ms_app_settings` (nunca exposta em `action=load`) e um novo token HMAC é emitido.
