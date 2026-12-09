# Registro de Decisões de Arquitetura (ADR)
> **Projeto**: MS Soluções em Segurança — Landing Page & WebApp Administrativo (PWA)  
> **Padrão**: *Architecture Decision Records (Michael Nygard standard) + GitHub Spec Kit (Specify)*  
> **Versão SemVer**: `v1.2.0`

---

## ADR-001: Arquitetura Estática PWA Zero-Build + Gateway Único PHP (`api.php`)
- **Status**: Aceito e Implementado
- **Contexto**: O sistema precisa rodar na hospedagem compartilhada da Hostinger (domínio principal `landingpage.com.br` e subdomínio `app.landingpage.com.br`) sem servidor Node.js/VPS, porém com persistência em banco de dados MySQL real.
- **Decisão**: Replicar a arquitetura provada do `appbb`: HTML5 + Tailwind CSS CDN + módulos Vanilla JS ES6+ desacoplados no cliente e um único arquivo `api.php` usando PDO para conectar ao MySQL (`localhost`) e criar as tabelas automaticamente (`CREATE TABLE IF NOT EXISTS`).
- **Consequências**: Deploy instantâneo por upload de arquivos/ZIP no hPanel da Hostinger, zero custo de VPS e sincronização em tempo real a cada 4 segundos.

---

## ADR-002: Separação de Fluxo — Captação na Landing Page vs. Agendamento Exclusivo do Dono no Subdomínio
- **Status**: Aceito e Implementado
- **Contexto**: Clientes da MS Soluções (síndicos e gestores patrimoniais no DF) preferem atendimento consultivo imediato via WhatsApp, enquanto o Dono precisa de controle total sobre a agenda operacional sem agendamentos públicos conflitantes.
- **Decisão**:
  1. A Landing Page (`/landing`) atua como vitrine de alta conversão direcionando 100% dos CTAs para o WhatsApp da MS Soluções.
  2. O WebApp (`/app`) no subdomínio `app.` é protegido por **Login Único do Administrador**, onde apenas o Dono lança e gerencia visitas técnicas, instalações e manutenções.

---

## ADR-003: Suporte Nativo Dual-Theme (Modo Escuro & Modo Claro de Alto Contraste)
- **Status**: Aceito e Implementado
- **Contexto**: O Dono e os técnicos utilizam o WebApp tanto em ambientes internos/noturnos (Central NOC) quanto em campo sob sol forte em Brasília/DF.
- **Decisão**: Implementar alternância instantânea entre Modo Escuro (`#060d16`) e Modo Claro (`#f8fafc` / `#ffffff`) tanto na Landing Page quanto no WebApp, compartilhando a preferência na chave `ms_solucoes_theme` do `localStorage`.

---

## ADR-004: Backup Executivo da Agenda em PDF no Cliente
- **Status**: Aceito e Implementado
- **Contexto**: O Dono precisa baixar a qualquer momento uma cópia física/documental de toda a agenda em formato `.PDF` (para impressão, auditoria ou arquivo offline), além do backup técnico em `.JSON`.
- **Decisão**: Utilizar `jsPDF` + `jsPDF-AutoTable` no módulo `reports.js` para gerar no próprio navegador/celular um relatório PDF estruturado com cabeçalho oficial da MS Soluções, resumo de KPIs, tabela completa de agendamentos e rodapé de auditoria.

---

## ADR-005: Comprovante de Agendamento para o Cliente (Card Visual PNG + Ordem de Serviço PDF)
- **Status**: Aceito e Implementado
- **Contexto**: Para transmitir máxima credibilidade e segurança aos síndicos e empresários após agendar pelo WhatsApp, o Dono precisa enviar uma confirmação formal do agendamento.
- **Decisão**: Implementar uma estratégia dupla de confirmação com 1 toque em cada card de agendamento (`modules/reports.js`):
  1. **Card Visual de Confirmação (Imagem PNG de Alta Resolução via HTML5 Canvas)**: Gera um voucher visual oficial com número de protocolo (`#MS-XXXX`), dados do condomínio, serviço, data/hora, técnico designado e selo de segurança. No celular, usa a **Web Share API** para compartilhar a imagem direto na conversa do WhatsApp do cliente; no computador, permite **Copiar a Imagem (Ctrl+V direto no WhatsApp Web)** ou baixar o PNG.
  2. **Nota / Ordem de Visita Técnica em PDF**: Gera um documento formal de 1 página em PDF caso o síndico/empresa precise anexar no livro/sistema do condomínio.

---

## ADR-006: Governança de Testes Automatizados Obrigatórios com Relatório ao Usuário
- **Status**: Aceito e Implementado
- **Contexto**: Garantir que cada nova funcionalidade adicionada não quebre contratos de DOM, módulos JS, cache do Service Worker (`sw.js`), endpoints PHP/MySQL ou pacotes de deploy da Hostinger.
- **Decisão**:
  1. Criar e manter a suíte automatizada `scripts/test-suite.mjs` (Node.js zero-dependency test runner).
  2. Tornar obrigatória a execução da suíte a cada nova funcionalidade implementada, trazendo sempre o relatório de resultados na resposta ao usuário.

---

## ADR-007: Versionamento Semântico Estrito (`MAJOR.MINOR.PATCH` - SemVer 2.0.0)
- **Status**: Aceito e Implementado
- **Contexto**: Necessidade de rastrear com precisão a evolução do produto entre mudanças estruturais (`MAJOR`), novas funcionalidades (`MINOR`) e correções/ajustes (`PATCH`), além de invalidar caches antigos do PWA quando necessário.
- **Decisão**:
  1. Estruturar `APP_CONSTANTS.VERSION`, `APP_CONSTANTS.SEMVER` (`{ MAJOR, MINOR, PATCH }`) e `APP_CONSTANTS.CHANGELOG` em `app/assets/js/constants.js`.
  2. Exibir a versão SemVer ativa no rodapé do WebApp (`#app-version-label`) com modal interativo de Histórico de Versões (Changelog).
