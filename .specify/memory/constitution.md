# Constituição do Projeto: MS Soluções em Segurança (Landing Page & WebApp Admin PWA)

## Princípios Fundamentais (Core Principles)

### I. Zero-Build Static PWA & Compatibilidade Hostinger (NON-NEGOTIABLE)
Todo o frontend (Landing Page em `/landing` e WebApp Administrativo em `/app`) DEVE operar 100% em HTML5 semântico, CSS3/Tailwind CDN e módulos Vanilla JavaScript ES6+ desacoplados (`assets/js/modules/*.js`), sem exigir Node.js, bundlers ou servidores VPS em produção.

### II. Persistência Híbrida Offline-First com Gateway Único PHP MySQL (`api.php`)
O sistema DEVE funcionar offline usando `LocalStorage` e Service Worker (`sw.js`), sincronizando automaticamente a cada 4 segundos com o banco de dados MySQL da Hostinger através de um único arquivo `api.php` (PDO) com auto-criação de tabelas (`CREATE TABLE IF NOT EXISTS`) e resolução de conflitos por timestamp (`updated_at_ms`).

### III. Separação Estrita de Domínio Principal e Subdomínio Admin
- **Domínio Principal (`landingpage.com.br` -> `/landing`)**: Vitrine institucional de alta conversão onde todos os CTAs direcionam o cliente para o WhatsApp da MS Soluções.
- **Subdomínio do Dono (`app.landingpage.com.br` -> `/app`)**: WebApp PWA instalável com **Login Único do Administrador**, onde exclusivamente o Dono lança, edita e gerencia os agendamentos.

### IV. Alto Contraste Dual-Theme (Dark & Light Mode WCAG AA)
Tanto a Landing Page quanto o WebApp Administrativo DEVEM suportar alternância instantânea entre **Modo Escuro (Dark)** e **Modo Claro (Light)**, mantendo contraste mínimo WCAG AA (>= 4.5:1) e persistência compartilhada em `localStorage` (`ms_solucoes_theme`).

### V. Comunicação Profissional com o Cliente (Card PNG + Ordem de Serviço PDF + Backup PDF)
Cada agendamento DEVE permitir ao Dono gerar um **Comprovante Visual de Agendamento (Card PNG de Alta Resolução)** e uma **Nota / Ordem de Visita Técnica em PDF**, além de exportar o **Backup Completo da Agenda em PDF**.

### VI. Testes Automatizados Obrigatórios & Relatório de Execução (NON-NEGOTIABLE)
**Toda nova funcionalidade, correção ou refatoração DEVE ser testada automaticamente** antes da entrega final por meio da suíte de verificação automatizada do projeto (`scripts/test-suite.mjs`), validando integridade de DOM, módulos JS, contratos de API (`api.php`), Service Worker (`sw.js`), temas Dark/Light e geração de artefatos. **O resultado detalhado dos testes automatizados DEVE ser sempre apresentado ao usuário na resposta.**

### VII. Versionamento Semântico Estrito (`MAJOR.MINOR.PATCH` - SemVer 2.0.0)
Todo o ciclo de vida do sistema DEVE seguir o padrão **Semantic Versioning (`MAJOR.MINOR.PATCH`)**:
- **`MAJOR` (`X.0.0`)**: Mudanças arquiteturais incompatíveis, reestruturação de banco de dados ou mudança de paradigma de deploy.
- **`MINOR` (`1.X.0`)**: Novas funcionalidades adicionadas de forma retrocompatível (ex: Light Mode, Backup PDF, Card PNG de confirmação).
- **`PATCH` (`1.2.X`)**: Correções de bugs, ajustes visuais finos, melhorias de texto ou otimizações de performance sem alterar contratos existentes.
A versão atual DEVE estar registrada em `APP_CONSTANTS.VERSION` (`constants.js`), no cache do Service Worker (`sw.js`), no rodapé do WebApp e nas especificações (`SPEC.md`).

### VIII. Modelagem Visual e Diagramas Arquiteturais C4 / UML
Toda a arquitetura do projeto DEVE ser documentada e mantida atualizada com diagramas Mermaid padronizados (Contexto/Implantação C4, Componentes Modulares, Sequência de Ponta a Ponta, Sincronização MySQL, Máquina de Estados do Agendamento, Diagrama Entidade-Relacionamento e Pipeline de Qualidade/SemVer).

## Governança

Esta Constituição rege todas as especificações (`specs/`), planos arquiteturais (`docs/ARCHITECTURE.md`, `docs/SPEC.md`), registros de decisão (`docs/ADR.md`) e scripts de validação (`scripts/test-suite.mjs`).

**Versão**: 1.2.0 | **Ratificada**: 2026-11-27 | **Última Atualização**: 2026-11-27
