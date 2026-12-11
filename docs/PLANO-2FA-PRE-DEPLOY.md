# Plano Pré-Deploy — Login em Duas Etapas (2FA / TOTP)

> **Status**: Implementado na versão `v1.18.0` (pronto para deploy em produção)  
> **Projeto**: MS Soluções em Segurança — WebApp Administrativo (`app/`)  
> **Versão Implementada (SemVer)**: `v1.18.0` (`MINOR` — nova funcionalidade retrocompatível)  
> **Padrão Adotado**: TOTP RFC 6238 (Google Authenticator, Microsoft Authenticator, Authy, Apple Senhas) + 8 Códigos de Recuperação de uso único  
> **Compatibilidade**: 100% Zero-Build (Vanilla ES6+ / PHP 8 PDO MySQL na Hostinger), custo zero, sem dependência de SMTP ou API paga de SMS.

---

## 1. Decisão de Arquitetura

- **Zero custo e zero falhas de entrega**: não depende de SMTP da hospedagem (evita atraso/spam) nem de gateway pago de SMS/WhatsApp.
- **Funciona 100% offline no celular do Dono**: códigos de 6 dígitos gerados a cada 30 segundos diretamente no aplicativo autenticador.
- **Privacidade total**: o QR Code de pareamento será gerado **100% localmente no navegador** (nunca enviando o segredo `otpauth://` para serviços externos de QR Code).
- **Segurança real no backend**: o `app/api.php` só emite o token administrativo final após validar **Etapa 1 (senha)** e **Etapa 2 (código TOTP ou código de recuperação)**.
- **Ativação opcional em Configurações**: mantém compatibilidade imediata com o login atual até o Dono ativar o 2FA.

### Fluxo de Autenticação em Duas Etapas

```mermaid
sequenceDiagram
    actor Admin as Dono / Admin
    participant UI as app/index.html + auth.js
    participant API as app/api.php (PHP 8 + MySQL)

    Admin->>UI: Etapa 1 — Informa Senha
    UI->>API: POST ?action=login { password }
    API->>API: password_verify(password)
    alt 2FA Desativado
        API-->>UI: { success: true, token }
        UI-->>Admin: Libera Painel Admin
    else 2FA Ativado
        API-->>UI: { success: true, requires2fa: true, preAuthToken (5 min) }
        UI-->>Admin: Exibe Etapa 2 (Código 6 dígitos ou Backup Code)
        Admin->>UI: Informa código TOTP (6 dígitos)
        UI->>API: POST ?action=verify_2fa { preAuthToken, code }
        API->>API: Valida preAuthToken + Rate Limit + TOTP (±30s) ou Backup Code
        API-->>UI: { success: true, token }
        UI-->>Admin: Libera Painel Admin
    end
```

---

## 2. Escopo de Implementação

### 2.1. Backend PHP & Banco MySQL (`app/api.php`)
- **Motor TOTP RFC 6238 em PHP puro** (sem Composer):
  - `base32Encode()` / `base32Decode()` e `generateTotpSecret(20)` (160 bits via `random_bytes`).
  - `computeTotpCode($secret, $timeSlice)` usando `hash_hmac('sha1', ...)`.
  - `verifyTotpCode($secret, $code, $window = 1)` com tolerância de ±30s e comparação em tempo constante (`hash_equals`).
  - Controle de `lastTotpSlice` para impedir reutilização do mesmo código na mesma janela de 30s.
- **Códigos de Recuperação & Proteção contra Força Bruta**:
  - `generateBackupCodes(8)`: gera 8 códigos `XXXX-XXXX` de uso único, armazenados apenas como `password_hash()` dentro do registro `ADMIN_AUTH` na tabela `ms_app_settings`.
  - Rate limit (`failed2faAttempts` / `lockedUntil`): bloqueio temporário de 15 minutos após 5 tentativas inválidas consecutivas.
- **Token intermediário da Etapa 1 (`issuePreAuthToken` / `verifyPreAuthToken`)**:
  - Token HMAC-SHA256 com `scope: '2fa_pending'` e validade curta de **5 minutos**, rejeitado por `requireAdminAuth()`.
- **Endpoints REST**:
  - `GET ?action=auth_status`: adiciona `twoFactorEnabled` e `backupCodesRemaining` (nunca expõe o segredo).
  - `POST ?action=login`: quando `twoFactorEnabled === true`, retorna `{ success: true, requires2fa: true, preAuthToken }`.
  - `POST ?action=verify_2fa`: valida `preAuthToken` + código TOTP de 6 dígitos ou backup code e emite o token administrativo definitivo.
  - `POST ?action=2fa_setup_start` *(autenticado)*: gera `pendingTotpSecret` e retorna `secret` formatado + `otpauthUri`.
  - `POST ?action=2fa_setup_confirm` *(autenticado)*: valida o 1º código TOTP antes de ativar; salva `twoFactorEnabled = true` e retorna os 8 códigos de recuperação uma única vez.
  - `POST ?action=2fa_regenerate_codes` *(autenticado)*: exige código TOTP válido e regenera 8 novos códigos de recuperação.
  - `POST ?action=2fa_disable` *(autenticado)*: exige **senha atual + código TOTP (ou backup code)** para desativar.
- **Sanitização**: garantir em `sanitizeSettingsPayload()` que `totpSecret`, `pendingTotpSecret` e `backupCodeHashes` nunca vazem em `load`.

### 2.2. Frontend Modular (`app/assets/js/`)
- **Novo módulo `app/assets/js/modules/totp.js` (`TotpModule`)**:
  - Implementação RFC 6238 em Web Crypto API (`crypto.subtle` HMAC-SHA1 + Base32) para fallback offline/estático e testes automatizados em Node.
  - Renderização de QR Code **100% local** no navegador (`<canvas>` / SVG), sem chamadas externas.
- **`app/assets/js/storage.js`**:
  - Helpers de estado local 2FA apenas para fallback offline (mantendo o servidor autoritativo quando `api.php` estiver disponível).
- **`app/assets/js/modules/auth.js`**:
  - Controle das 2 etapas (`password` -> `totp`) mantendo `preAuthToken` apenas em memória.
  - Métodos `handleVerify2FA()`, `cancel2FAStep()`, `refresh2FAStatusUI()`, `start2FASetup()`, `confirm2FASetup()`, `regenerate2FABackupCodes()`, `disable2FA()`.
- **`app/assets/js/app.js`**:
  - Handlers globais da Etapa 2 e do painel 2FA dentro de Configurações.

### 2.3. Interface Apple Liquid Glass (`app/index.html` e `app/assets/css/styles.css`)
- **Tela de Login (`#login-screen`)**:
  - Mantém Etapa 1 (`#login-step-password`) intacta com todos os IDs atuais.
  - Adiciona Etapa 2 (`#login-step-2fa`, `hidden` por padrão): input OTP de 6 dígitos (`inputmode="numeric"`, `autocomplete="one-time-code"`), alternador **Usar código de recuperação (`XXXX-XXXX`)**, botão **Confirmar Código & Entrar** e botão **Voltar para senha**.
- **Modal Configurações (`#settings-modal`)**:
  - Nova seção **Segurança & Verificação em Duas Etapas (2FA)** com badge `2FA Ativo` / `Desativado` e contador de códigos de recuperação restantes.
  - Fluxo guiado de ativação em 3 passos: (1) QR Code local + chave copiável, (2) confirmação com código de 6 dígitos, (3) exibição + cópia + download `.txt` dos 8 códigos de recuperação.
  - Ações de gerenciamento quando ativo: **Regenerar Códigos** e **Desativar 2FA**.
- **Estilos (`app/assets/css/styles.css`)**:
  - Input OTP espaçado em estilo Liquid Glass (Dark & Light Mode) e moldura branca de alto contraste para leitura confiável do QR Code em ambos os temas.
- **Zero Emojis Unicode**: 100% ícones vetoriais Lucide Icons.

### 2.4. SemVer, Service Worker, Documentação e Testes
- Bump para **`v1.13.0`** em `app/assets/js/constants.js`, `app/sw.js`, `app/index.html`, `landing/index.html`, `docs/SPEC.md` e `docs/arquitetura/04-modelo-dados-der.md`.
- Adicionar `./assets/js/modules/totp.js` (e lib QR local/CDN) ao `ASSETS_TO_CACHE` em `app/sw.js`.
- Expandir `scripts/test-suite.mjs` com testes para:
  - Endpoints 2FA em `app/api.php` e bloqueio de vazamento de segredos.
  - Validação matemática RFC 6238 do `TotpModule` (Base32 + vetor oficial RFC 6238).
  - Presença da Etapa 2 no login e do painel 2FA em Configurações mantendo Zero Emojis Unicode e zero inline CSS/JS.

---

## 3. Checklist Pré-Deploy

- [x] Implementar motor TOTP + Backup Codes + Rate Limit + Endpoints em `app/api.php`
- [x] Validar estrutura e testes automatizados em `app/api.php`
- [x] Criar `app/assets/js/modules/totp.js` e atualizar `storage.js`, `auth.js`, `app.js`
- [x] Adicionar Etapa 2 em `#login-screen` e seção 2FA em `#settings-modal` (`app/index.html` + `app/assets/css/styles.css`)
- [x] Sincronizar SemVer `v1.18.0` (`constants.js`, `sw.js`, `index.html`, `landing/index.html`, `docs/`)
- [x] Atualizar e executar `node scripts/test-suite.mjs` com 100% de aprovação
- [ ] Testar manualmente: ativação com QR Code no autenticador, login com código válido/inválido, uso de 1 código de recuperação e desativação (Modo Escuro e Modo Claro)
- [ ] Commit, tag `v1.13.0` e deploy na Hostinger
