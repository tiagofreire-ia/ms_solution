# 04. Diagrama de Entidade-Relacionamento (DER — Modelo de Dados MySQL & Storage)

> **Propósito da Arquitetura**: Modelar o esquema relacional do banco de dados MySQL na Hostinger e seu espelhamento com o `LocalStorage` do navegador antes e durante a operação, garantindo provisionamento automático (*Zero Manual Migrations*) pelo próprio `app/api.php`.  
> **Resultados Pretendidos**:
> 1. **Auto-Provisionamento Instantâneo (`Auto-DDL`)**: Ao configurar um banco MySQL virgem no hPanel da Hostinger, a primeira requisição ao `app/api.php` cria automaticamente as 3 tabelas (`ms_appointments`, `ms_app_settings`, `ms_push_subscriptions`) com seus índices.
> 2. **Indexação Híbrida (Relacional + JSON)**: Combinar colunas relacionais fortemente tipadas e indexadas (`date_key`, `status`, `region_df`, `updated_at_ms`) com colunas `LONGTEXT` JSON (`payload_json`, `setting_json`) para permitir evolução contínua de atributos sem exigir `ALTER TABLE` em produção.

---

## 1. Representação Visual (DER MySQL, Sub-estruturas JSON e Artefatos de Saída)

![Diagrama 04 — Modelo de Dados DER MySQL](./img/04-modelo-dados-der.svg)

---

## 2. Diagrama Entidade-Relacionamento em Mermaid.js (Docs-as-Code)

```mermaid
erDiagram
    MS_APP_SETTINGS ||--o{ SERVICES_CATALOG_JSON : "embute em setting_json"
    MS_APP_SETTINGS ||--o{ TECHNICIANS_TEAM_JSON : "embute em setting_json"
    MS_APP_SETTINGS ||--o{ MS_APPOINTMENTS : "governa agenda do dono"
    MS_APP_SETTINGS ||--o{ MS_PUSH_SUBSCRIPTIONS : "notifica dispositivos admin"
    SERVICES_CATALOG_JSON ||--o{ MS_APPOINTMENTS : "define service_type e preco base"

    MS_APPOINTMENTS {
        varchar(64) id PK "ID unico do agendamento (gera protocolo #MS-2026-XXXX)"
        varchar(180) client_name "Nome do Condominio, Empresa ou Cliente"
        varchar(150) contact_name "Sindico ou Gestor Responsavel"
        varchar(40) phone "WhatsApp com DDD para envio do Card PNG"
        varchar(120) region_df "IDX - Regiao Administrativa do DF (Asa Sul, Aguas Claras...)"
        varchar(255) address "Quadra, Bloco, Conjunto ou Endereco"
        varchar(120) service_type "Servico contratado ou vistoria"
        varchar(10) date_key "IDX - Data do agendamento (YYYY-MM-DD)"
        varchar(10) time_slot "Horario agendado (HH:mm)"
        int duration_min "Duracao estimada em minutos (padrao: 60)"
        varchar(120) technician "Equipe tatica ou tecnico designado"
        decimal(10_2) price "Valor do orcamento ou servico em R$"
        varchar(20) priority "Prioridade: normal | alta | urgente"
        varchar(30) status "IDX - Status: scheduled | in_progress | completed | cancelled"
        text notes "Observacoes tecnicas e equipamentos"
        longtext payload_json "Objeto JSON completo sincronizado com o frontend"
        bigint updated_at_ms "IDX - Timestamp epoch em ms (Last-Write-Wins)"
        tinyint(1) is_deleted "IDX - Tombstone de exclusao logica (0 = ativo, 1 = excluido)"
        timestamp created_at "Data/hora de criacao no MySQL"
        timestamp updated_at "Data/hora da ultima atualizacao no MySQL"
    }

    MS_APP_SETTINGS {
        varchar(64) setting_key PK "Chave primaria ('ADMIN_SETTINGS')"
        longtext setting_json "JSON com ownerName, alarmLeadMinutes, services[], technicians[] (credenciais isoladas em ADMIN_AUTH com hash)"
        bigint updated_at_ms "Timestamp epoch em ms da ultima alteracao"
        timestamp updated_at "Timestamp automatico do MySQL"
    }

    MS_PUSH_SUBSCRIPTIONS {
        int id PK "Auto Increment"
        varchar(30) user_key "IDX - Papel do usuario inscrito ('admin')"
        text endpoint "URL do servidor Web Push (FCM / Apple APNs)"
        varchar(255) p256dh "Chave publica ECDH P-256 do dispositivo do Dono"
        varchar(255) auth "Segredo de autenticacao HKDF de 16 bytes"
        timestamp created_at "Data/hora da inscricao do aparelho"
    }

    SERVICES_CATALOG_JSON {
        string id "Ex: srv_portaria_remota, srv_cftv_24h"
        string name "Nome oficial do servico MS Solucoes"
        string category "Categoria operacional"
        int durationMin "Duracao padrao em minutos (60, 90, 120)"
        number defaultPrice "Valor base sugerido em R$"
        string icon "Nome do icone Lucide"
    }

    TECHNICIANS_TEAM_JSON {
        string name "Nome da Equipe Tatica ou Plantao NOC 24h"
    }
```

---

## 3. Dicionário de Dados, Variáveis de Ambiente e Chaves LocalStorage

### 3.1. Variáveis de Conexão MySQL (`app/api.php` + `app/config.php`)
O backend [app/api.php](file:///c:/Users/tiago.rodrigues/.gemini/antigravity-ide/scratch/ms_solution/app/api.php) lê variáveis de ambiente ou o arquivo local `app/config.php` (criado a partir de `app/config.example.php` e ignorado pelo Git):

| Variável / Configuração | Origem | Descrição Técnica |
|---|---|---|
| `MS_DB_HOST` (`db_host`) | Env / `app/config.php` (padrão `'localhost'`) | Host do servidor MySQL interno da Hostinger (com fallback automático para `127.0.0.1:3306`). |
| `MS_DB_NAME` (`db_name`) | Env / `app/config.php` | Nome do banco de dados MySQL criado no hPanel. |
| `MS_DB_USER` (`db_user`) | Env / `app/config.php` | Usuário com privilégios DDL/DML sobre o banco. |
| `MS_DB_PASS` (`db_pass`) | Env / `app/config.php` | Senha forte do usuário MySQL (nunca versionada no Git). |
| `MS_ADMIN_PASSWORD_HASH` | Env / `app/config.php` (opcional) | Hash `password_hash()` opcional para senha inicial do administrador. |
| `MS_VAPID_PUBLIC_KEY` / `MS_VAPID_PRIVATE_KEY` | Env / `app/config.php` (opcional) | Par de chaves VAPID (EC P-256) exclusivo de produção para Web Push. |

### 3.2. Chaves de Armazenamento Client-Side (`LocalStorage` & `Cache Storage`)

| Chave Local | Módulo Responsável | Conteúdo e Finalidade |
|---|---|---|
| `ms_solucoes_agenda_state_v1` | `storage.js` | Objeto JSON completo contendo `appointments[]`, `deletedIds[]`, `settings{}` e `lastUpdated`. |
| `ms_solucoes_admin_logged_in` | `storage.js` / `auth.js` | Flag booleana (`'true'`) que mantém a sessão autenticada do Dono no dispositivo. |
| `ms_solucoes_theme` | `landing/index.html` & `app/index.html` | Preferência unificada de tema visual (`'dark'` para Modo Escuro NOC ou `'light'` para Modo Claro Diurno). |
| `ms_solucoes_sound_enabled` | `audio.js` | Preferência de efeitos sonoros e alarmes via Web Audio API (`'true'` / `'false'`). |
| `ms_solucoes_triggered_alarms_v1` | `modules/alarms.js` | Mapa de controle (`{ "YYYY-MM-DD_aptId": timestamp }`) que evita disparo duplicado do mesmo alarme no dia. |
| `ms-solucoes-agenda-v1.11.0` | `app/sw.js` | Nome do bucket no `Cache Storage` do Service Worker sincronizado com a versão SemVer. |
