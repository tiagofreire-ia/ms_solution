# 01. Diagrama de Contexto (C4 Model — Nível 1)

> **Propósito da Arquitetura**: Isolar completamente a **jornada pública de captação e conversão comercial** (`landing/`) da **operação administrativa privada do dono** (`app/`), eliminando superfícies de ataque públicas sobre o banco de dados e mantendo custo zero de servidor dedicado.  
> **Resultados Pretendidos**:
> 1. **Conversão Sem Atrito para o Cliente**: Síndicos e gestores patrimoniais em Brasília/DF consultam o portfólio e solicitam orçamento ou vistoria com 1 clique direto para o WhatsApp da MS Soluções, sem necessidade de cadastro ou login.
> 2. **Operação Centralizada pelo Dono**: Apenas o Dono autenticado no subdomínio (`app.dominio.com.br`) agenda, altera status e emite comprovantes oficiais (Card PNG e Nota OS em PDF).

---

## 1. Representação Visual (C4 Nível 1 — Ícones de Dispositivos, Portas & Agrupamentos)

![Diagrama 01 — Contexto C4](./img/01-contexto-c4.svg)

---

## 2. Diagrama de Contexto em Mermaid.js (Docs-as-Code)

```mermaid
flowchart LR
    subgraph AreaPublica["Área Pública (Conversão Comercial)"]
        Cliente["👤 Cliente / Síndico / Empresa (DF)\n(Website Desktop & Mobile Browser)"]
    end

    subgraph AreaAutenticada["Área Autenticada (Operação Exclusiva)"]
        Dono["🛡️ Dono / Administrador MS Soluções\n(Dashboard Web & WebApp PWA Instalado)"]
    end

    subgraph EcossistemaMS["Ecossistema Core: MS Soluções (ms_solution)"]
        SistemaMS["🏢 Plataforma MS Soluções em Segurança\n• Frontend Público (/landing)\n• WebApp Admin PWA (/app)\n• Gateway PHP PDO (app/api.php)\n• Banco MySQL Hostinger"]
    end

    subgraph SistemasExternos["Sistemas Externos & Engines Integradas"]
        WhatsApp["💬 WhatsApp API (wa.me/5561999999999)\n& Web Share API Nativa"]
        WebPush["🔔 Serviço Web Push (RFC 8291 VAPID)\n(Google FCM / Apple APNs)"]
        PdfCanvas["📄 Motor Client-Side PDF & Imagem\n(HTML5 Canvas 2D + jsPDF / AutoTable)"]
        EmailPay["💳 Gateway de Pagamento & E-mail\n[Planejado - Evolução Futura]"]
    end

    Cliente -->|"1. Consulta serviços e RAs do DF (HTTPS)"| SistemaMS
    SistemaMS -->|"2. Redireciona lead com mensagem contextual"| WhatsApp
    WhatsApp -->|"3. Solicita vistoria / orçamento"| Dono

    Dono -->|"4. Login Único Admin (Hash + Token) & Gestão da Agenda"| SistemaMS
    SistemaMS -->|"5. Gera Card PNG (1080x1280) e Nota OS (.PDF)"| PdfCanvas
    Dono -->|"6. Envia Card PNG / Confirmação 1-Toque"| WhatsApp
    WhatsApp -->|"7. Recebe Comprovante #MS-2026-XXXX"| Cliente
    SistemaMS -->|"8. Dispara alerta de visita na tela bloqueada"| WebPush
    WebPush -->|"9. Notificação Push com som/vibração"| Dono
    SistemaMS -.->|"Integração opcional futura"| EmailPay
```

---

## 3. Agrupamentos Lógicos, Dependências e Anotações de Segurança

| Categoria Lógica | Elementos Incluídos | Tipo de Aplicação / Protocolo | Anotações de Estrutura e Segurança |
|---|---|---|---|
| **Atores & Canais de Entrada** | **Cliente / Síndico (DF)** e **Dono / Administrador** | Navegador Web Desktop, Mobile Browser e **PWA Standalone** (`manifest.json`) | 🔒 **Isolamento de Escrita**: Visitantes da Landing Page nunca interagem com o `api.php`; toda solicitação pública passa por triagem humana do Dono no WhatsApp. |
| **Núcleo do Sistema (`ms_solution`)** | Pastas `landing/` e `app/` hospedadas na Hostinger | **Zero-Build Static WebApp** + Gateway único `PHP 8 PDO` + `MySQL 8` | ⚡ **Arquitetura Sem Servidor Node/VPS**: Reduz a complexidade operacional e permite hospedagem compartilhada de alta disponibilidade na Hostinger. |
| **Comunicação & Mensageria** | **WhatsApp API (`wa.me`)** e **Web Share API (`navigator.share`)** | Deep-linking HTTPS e compartilhamento nativo de arquivo `image/png` no SO móvel | O módulo `reports.js` gera o Card PNG de confirmação localmente e o compartilha diretamente na conversa do WhatsApp do síndico. |
| **Notificações & Alertas** | **Web Push VAPID** (`app/api.php` + `app/sw.js`) e **Web Audio API** (`audio.js`) | Criptografia `aes128gcm` (RFC 8291) + `JWT ES256` (`prime256v1`) | 🔒 **Chaves Criptográficas VAPID**: O `api.php` assina o token JWT com OpenSSL puro e envia o payload cifrado ao FCM/APNs sem bibliotecas externas Composer. |
| **Expansões Futuras** | **Gateway de Pagamento / E-mail Transacional** | `[Planejado]` | Sinalizado como evolução opcional caso o Dono deseje cobrança online de contratos de manutenção preventiva. |
