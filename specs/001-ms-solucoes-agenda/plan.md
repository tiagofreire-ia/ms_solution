# Implementation Plan: MS Soluções — Landing Page & WebApp Admin (PWA)

**Branch**: `001-ms-solucoes-agenda` | **Date**: 2026-11-27 | **Spec**: [spec.md](file:///c:/Users/tiago.rodrigues/.gemini/antigravity-ide/scratch/ms_solution/specs/001-ms-solucoes-agenda/spec.md)

## Technical Context

- **Language/Version**: HTML5, CSS3, Vanilla JavaScript (ES6+ IIFE Modules), PHP 8.x (PDO MySQL)
- **Primary Dependencies**: Tailwind CSS CDN, Lucide Icons, Canvas Confetti, jsPDF + jsPDF-AutoTable (CDN para geração nativa de PDF no cliente), HTML5 Canvas 2D API (para renderização vetorial nítida do Card PNG de Confirmação do Cliente)
- **Storage**: Híbrido `LocalStorage` (Offline-First) + MySQL Hostinger (`ms_appointments`, `ms_app_settings`, `ms_push_subscriptions`)
- **Target Platform**: Hospedagem Compartilhada Hostinger (`public_html/` para `/landing` e `public_html/app/` para `/app`) + PWA Mobile (Android / iOS)

## Constitution Check

- [x] **I. Zero-Build Static PWA**: Nenhum build Node.js necessário para rodar na Hostinger.
- [x] **II. Persistência Híbrida Offline-First (`api.php`)**: Auto-criação de tabelas PDO MySQL + sync a cada 4s.
- [x] **III. Separação Domínio e Subdomínio**: `/landing` e `/app` isolados e interligados.
- [x] **IV. Dual-Theme (Dark & Light Mode)**: Implementado em ambas as aplicações.
- [x] **V. Backup em PDF + Card PNG / Nota OS em PDF para o Cliente**: Módulo `reports.js` dedicado.

## Project Structure

```text
ms_solution/
├── .specify/                         # GitHub Spec Kit (Constitution, Scripts, Templates, Workflows)
├── specs/001-ms-solucoes-agenda/     # Especificação SpecKit (spec.md, plan.md, tasks.md)
├── docs/                             # Documentação Arquitetural C4 & ADRs (ARCHITECTURE.md, SPEC.md, ADR.md)
├── landing/                          # Domínio Principal (landingpage.com.br)
│   ├── index.html
│   └── favicon.svg
├── app/                              # Subdomínio do Dono (app.landingpage.com.br)
│   ├── index.html
│   ├── api.php
│   ├── manifest.json
│   ├── sw.js
│   └── assets/
│       ├── css/styles.css
│       ├── icons/
│       └── js/
│           ├── constants.js
│           ├── storage.js
│           ├── audio.js
│           ├── app.js
│           └── modules/
│               ├── auth.js
│               ├── services.js
│               ├── appointments.js
│               ├── dashboard.js
│               ├── alarms.js
│               ├── push.js
│               ├── reports.js        # Gerador de Backup PDF, Nota OS PDF e Card PNG do Cliente
│               └── ui.js
└── scripts/
    └── build-deploy-zips.ps1
```
