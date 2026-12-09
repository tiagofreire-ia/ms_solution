# Documentação Oficial de Arquitetura de Software — MS Soluções (`ms_solution`)

> **Padrão de Engenharia**: *C4 Model (Níveis 1 e 2)* + *UML 2.5 (Sequência e Implantação 3D)* + *DER Relacional* + *GitHub Spec Kit (Docs-as-Code)*  
> **Versão SemVer**: `v1.4.1` (`MAJOR: 1`, `MINOR: 4`, `PATCH: 1`)

---

## 🎯 Propósito da Arquitetura e Resultados Pretendidos

A arquitetura do projeto **MS Soluções em Segurança Integrada (Brasília e DF)** foi projetada para resolver dois objetivos distintos sem burocracia ou custos de servidores dedicados (Node.js/VPS):
1. **Domínio Principal (`landing/` → `landingpage.com.br`) — Foco 100% em Conversão**: Vitrine institucional rápida, com suporte a Modo Claro e Modo Escuro, que direciona síndicos e empresários diretamente para o WhatsApp da empresa.
2. **Subdomínio Privado (`app/` → `app.landingpage.com.br`) — Foco 100% em Operação do Dono**: WebApp Progressivo (PWA) instalável no celular, protegido por **Login Único do Administrador**, com funcionamento **Offline-First (`LocalStorage` + `Service Worker`)**, sincronização automática a cada 4 segundos com banco **MySQL na Hostinger (`app/api.php`)** e geração client-side de **Backup em PDF**, **Card Visual de Confirmação em Imagem (`.PNG`)** e **Nota de Visita Técnica (`.PDF`)**.

---

## 🗂️ Índice dos 4 Diagramas Essenciais (`docs/arquitetura/`)

Cada documento abaixo possui a **Imagem Vetorial Profissional (`.SVG`)** com ícones de dispositivos, portas UML, cilindros de storage, legendas e anotações, acompanhada do código-fonte **Mermaid.js** validado e da análise técnica:

| # | Documento Docs-as-Code | Imagem Vetorial (`.SVG`) | Escopo Arquitetural Coberto |
|---|---|---|---|
| **01** | **[01-contexto-c4.md](./01-contexto-c4.md)** | [img/01-contexto-c4.svg](./img/01-contexto-c4.svg) | **Diagrama de Contexto (C4 - Nível 1)**: Separação entre Cliente Público e Dono Autenticado, Ecossistema Core `ms_solution` e integrações externas (WhatsApp, Web Push VAPID, Motor PDF/PNG). |
| **02** | **[02-conteineres-c4.md](./02-conteineres-c4.md)** | [img/02-conteineres-c4.svg](./img/02-conteineres-c4.svg) | **Diagrama de Contêineres & Implantação (C4 - Nível 2 & UML 3D)**: Estrutura técnica de `/landing` vs `/app`, 8 módulos JS, `LocalStorage`, `Service Worker`, `app/api.php` e `MySQL Hostinger`. |
| **03** | **[03-sequencia-fluxos.md](./03-sequencia-fluxos.md)** | [img/03-sequencia-fluxos.svg](./img/03-sequencia-fluxos.svg) | **Diagramas de Sequência (UML)**: **(A)** Fluxo de entrada/redirecionamento da Landing Page e Login Único do Dono; **(B)** Fluxo de agendamento, sync MySQL e envio do Card PNG / Nota PDF no WhatsApp. |
| **04** | **[04-modelo-dados-der.md](./04-modelo-dados-der.md)** | [img/04-modelo-dados-der.svg](./img/04-modelo-dados-der.svg) | **Diagrama Entidade-Relacionamento (DER)**: Modelagem das 3 tabelas físicas MySQL (`ms_appointments`, `ms_app_settings`, `ms_push_subscriptions`), sub-estruturas JSON e chaves `LocalStorage`. |

---

## 🏛️ Resumo das Camadas Lógicas e Decisões Arquiteturais

| Camada Lógica | Componentes Reais no Repositório | Decisão Arquitetural Chave |
|---|---|---|
| **1. Camada de Negócios & Conversão** | `landing/index.html`, `app/assets/js/constants.js` | Clientes não criam conta nem gravam no banco; a Landing Page converte leads direto para o WhatsApp e somente o Dono agenda no subdomínio `app.`. |
| **2. Camada de Aplicação & UI (PWA)** | `app/index.html`, `app/assets/css/styles.css`, `app/sw.js`, `app/manifest.json` | Zero-Build Static PWA com Dual-Theme (Modo Escuro NOC 24/7 & Modo Claro Diurno WCAG AA) compartilhado via `localStorage: ms_solucoes_theme`. |
| **3. Camada de Serviços de Domínio (Client)** | `app/assets/js/modules/{auth,services,appointments,dashboard,alarms,push,reports,ui}.js` | 8 módulos Vanilla JS ES6+ desacoplados (IIFE), incluindo geração 100% client-side de Card PNG (`Canvas 2D`) e Backup/Nota em PDF (`jsPDF`). |
| **4. Camada de Integração & API (Server)** | `app/api.php` | Gateway único em PHP 8 PDO + OpenSSL que executa `CREATE TABLE IF NOT EXISTS` automaticamente e envia notificações Web Push VAPID (RFC 8291). |
| **5. Camada de Dados & Storage Híbrido** | `app/assets/js/storage.js` (`LocalStorage`) + `MySQL 8.0` (`localhost:3306`) | Escrita local instantânea (`0ms`) com sincronização transacional a cada 4 segundos, resolução *Last-Write-Wins* (`updated_at_ms`) e *Tombstones* (`is_deleted`). |

---

## 🔗 Referências Complementares do Repositório
- **Constituição do Projeto (SpecKit)**: [../../.specify/memory/constitution.md](../../.specify/memory/constitution.md)
- **Especificação Funcional (`001-ms-solucoes-agenda`)**: [../../specs/001-ms-solucoes-agenda/spec.md](../../specs/001-ms-solucoes-agenda/spec.md)
- **Especificação de Construção e SemVer**: [../SPEC.md](../SPEC.md)
- **Registro de Decisões de Arquitetura (ADRs)**: [../ADR.md](../ADR.md)
