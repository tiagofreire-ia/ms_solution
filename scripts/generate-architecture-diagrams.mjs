// scripts/generate-architecture-diagrams.mjs
// Gerador dos 4 Diagramas Essenciais (C4 Nível 1, C4 Nível 2 + UML Deployment 3D, UML Sequência, DER MySQL)
// Estilo Visual: Inspirado diretamente nas 3 referências do usuário:
//  - Ref 1: Agrupamentos pastel (Azul/Verde/Âmbar), ícones de Website (Monitor), Mobile App (Smartphone), Storage/DB e portas UML (╟─)
//  - Ref 2: Caixa "Legend" no canto superior esquerdo com badges (🔒 Segurança, ⚡ Performance, ⚠️ Ponto de Atenção), camadas lógicas (Negócios, Aplicação, Componentes de TI, Dados) e setas tracejadas de dependência
//  - Ref 3: Cubos 3D isométricos UML («device», «OS», «execution environment», «artifact», «component», «table») e linhas inferiores de «protocol»

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const ARQ_IMG_DIR = path.join(ROOT, 'docs', 'arquitetura', 'img');

if (!fs.existsSync(ARQ_IMG_DIR)) {
  fs.mkdirSync(ARQ_IMG_DIR, { recursive: true });
}

function esc(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ============================================================================
// COMPONENTES VISUAIS REUTILIZÁVEIS (ÍCONES, PORTAS UML, CUBOS 3D, BADGES)
// ============================================================================

// Ícone de Monitor (Website / Landing Page - Ref 1)
function drawMonitorIcon(x, y, boxColor = '#3b82f6', label = 'Website') {
  return `
    <g transform="translate(${x}, ${y})" filter="url(#softShadow)">
      <rect x="0" y="0" width="128" height="106" rx="8" fill="${boxColor}"/>
      <!-- Tela do Monitor -->
      <rect x="28" y="16" width="72" height="46" rx="6" fill="none" stroke="#ffffff" stroke-width="2.5"/>
      <line x1="28" y1="52" x2="100" y2="52" stroke="#ffffff" stroke-width="2"/>
      <!-- Suporte/Base -->
      <path d="M 56 62 L 50 74 L 78 74 L 72 62" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linejoin="round"/>
      <line x1="44" y1="74" x2="84" y2="74" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"/>
      <text x="64" y="95" text-anchor="middle" fill="#ffffff" font-size="12" font-weight="700">${esc(label)}</text>
    </g>
  `;
}

// Ícone de Smartphone (Mobile App PWA - Ref 1)
function drawPhoneIcon(x, y, boxColor = '#00bfa5', label = 'Mobile App (PWA)') {
  return `
    <g transform="translate(${x}, ${y})" filter="url(#softShadow)">
      <rect x="0" y="0" width="128" height="114" rx="8" fill="${boxColor}"/>
      <!-- Corpo do Celular -->
      <rect x="43" y="13" width="42" height="72" rx="7" fill="none" stroke="#ffffff" stroke-width="2.5"/>
      <line x1="58" y1="20" x2="70" y2="20" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>
      <line x1="43" y1="26" x2="85" y2="26" stroke="#ffffff" stroke-width="1.8"/>
      <line x1="43" y1="73" x2="85" y2="73" stroke="#ffffff" stroke-width="1.8"/>
      <circle cx="64" cy="79" r="2.3" fill="#ffffff"/>
      <text x="64" y="103" text-anchor="middle" fill="#ffffff" font-size="11.5" font-weight="700">${esc(label)}</text>
    </g>
  `;
}

// Ícone de Cilindro de Banco de Dados / Storage
function drawCylinderIcon(x, y, w = 135, h = 92, fill = '#fef3c7', stroke = '#d97706', title = 'MySQL DB', sub = 'localhost:3306') {
  const ry = 13;
  return `
    <g transform="translate(${x}, ${y})" filter="url(#softShadow)">
      <path d="M 0 ${ry} L 0 ${h - ry} A ${w / 2} ${ry} 0 0 0 ${w} ${h - ry} L ${w} ${ry} Z" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
      <ellipse cx="${w / 2}" cy="${ry}" rx="${w / 2}" ry="${ry}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
      <path d="M 0 ${ry + 14} A ${w / 2} ${ry} 0 0 0 ${w} ${ry + 14}" fill="none" stroke="${stroke}" stroke-width="1.4" stroke-opacity="0.6"/>
      <text x="${w / 2}" y="${h / 2 + 6}" text-anchor="middle" fill="#1e293b" font-size="12.5" font-weight="800">${esc(title)}</text>
      <text x="${w / 2}" y="${h / 2 + 23}" text-anchor="middle" fill="#475569" font-size="10.5" font-weight="600">${esc(sub)}</text>
    </g>
  `;
}

// Componente com Portas Laterais Estilo Ref 1 & Ref 3 (Duas abas conectoras à esquerda)
function drawPortComponent(x, y, w, h, title, sub = '', fill = '#a3adb8', textColor = '#1e293b', portFill = '#a3adb8') {
  const p1Y = Math.max(10, Math.floor(h * 0.22));
  const p2Y = Math.min(h - 24, Math.floor(h * 0.58));
  return `
    <g transform="translate(${x}, ${y})" filter="url(#softShadow)">
      <rect x="0" y="0" width="${w}" height="${h}" rx="5" fill="${fill}" stroke="#ffffff" stroke-width="1.5"/>
      <!-- Duas portas conectoras à esquerda (Estilo Ref 1 e UML Ref 3) -->
      <rect x="-16" y="${p1Y}" width="26" height="14" rx="3" fill="${portFill}" stroke="#ffffff" stroke-width="1.5"/>
      <rect x="-16" y="${p2Y}" width="26" height="14" rx="3" fill="${portFill}" stroke="#ffffff" stroke-width="1.5"/>
      <text x="${w / 2 + 4}" y="${sub ? h / 2 - 3 : h / 2 + 4}" text-anchor="middle" fill="${textColor}" font-size="12" font-weight="700">${esc(title)}</text>
      ${sub ? `<text x="${w / 2 + 4}" y="${h / 2 + 14}" text-anchor="middle" fill="${textColor}" fill-opacity="0.82" font-size="10.5" font-weight="500">${esc(sub)}</text>` : ''}
    </g>
  `;
}

// Card de Camada Lógica Estilo Ref 2 (Com borda azul/roxa, Name/Description e Badge de Segurança/Status no canto)
function drawCapabilityCard({ x, y, w, h, fill = '#badbff', stroke = '#1d70b8', stereotype = '', name = '', desc = '', badgeType = '' }) {
  let badgeSvg = '';
  if (badgeType === 'lock') {
    badgeSvg = `
      <g transform="translate(${x + w - 12}, ${y + 6})">
        <circle cx="0" cy="0" r="13" fill="#059669" stroke="#ffffff" stroke-width="2"/>
        <text x="0" y="4" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="900">🔒</text>
      </g>
    `;
  } else if (badgeType === 'warn') {
    badgeSvg = `
      <g transform="translate(${x + w - 12}, ${y + 6})">
        <polygon points="0,-13 13,11 -13,11" fill="#facc15" stroke="#ca8a04" stroke-width="1.5"/>
        <text x="0" y="8" text-anchor="middle" fill="#1e293b" font-size="11" font-weight="900">!</text>
      </g>
    `;
  } else if (badgeType === 'sync') {
    badgeSvg = `
      <g transform="translate(${x + w - 12}, ${y + 6})">
        <circle cx="0" cy="0" r="13" fill="#0284c7" stroke="#ffffff" stroke-width="2"/>
        <text x="0" y="4" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="900">⚡</text>
      </g>
    `;
  }

  return `
    <g filter="url(#softShadow)">
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7" fill="${fill}" stroke="${stroke}" stroke-width="2.2"/>
      ${stereotype ? `<text x="${x + 14}" y="${y + 22}" fill="#0f172a" font-size="13" font-weight="800">${esc(stereotype)}</text>` : ''}
      ${name ? `<text x="${x + 14}" y="${y + (stereotype ? 44 : 24)}" fill="#1e293b" font-size="11.5"><tspan font-weight="800">Name:</tspan> ${esc(name)}</text>` : ''}
      ${desc ? `<text x="${x + 14}" y="${y + (stereotype ? 62 : 42)}" fill="#334155" font-size="11"><tspan font-weight="800">Description:</tspan> ${esc(desc)}</text>` : ''}
      ${badgeSvg}
    </g>
  `;
}

// Cubo 3D Isométrico UML Deployment Node (Estilo Ref 3)
function draw3DNode({ x, y, w, h, depth = 18, stereotype = '«device»', title = 'Node', fill = '#ffffff', sideFill = '#d1d5db', topFill = '#e5e7eb', stroke = '#374151' }) {
  return `
    <g>
      <!-- Topo 3D -->
      <polygon points="${x},${y} ${x + depth},${y - depth} ${x + w + depth},${y - depth} ${x + w},${y}" fill="${topFill}" stroke="${stroke}" stroke-width="1.5"/>
      <!-- Lateral Direita 3D -->
      <polygon points="${x + w},${y} ${x + w + depth},${y - depth} ${x + w + depth},${y + h - depth} ${x + w},${y + h}" fill="${sideFill}" stroke="${stroke}" stroke-width="1.5"/>
      <!-- Face Frontal -->
      <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>
      <text x="${x + w / 2}" y="${y + 20}" text-anchor="middle" fill="#374151" font-size="11" font-weight="600">${esc(stereotype)}</text>
      <text x="${x + w / 2}" y="${y + 37}" text-anchor="middle" fill="#111827" font-size="13.5" font-weight="800">${esc(title)}</text>
    </g>
  `;
}

// Componente UML Clássico P&B / Clean (Estilo Ref 3)
function drawUmlComponent({ x, y, w, h, stereotype = '«component»', title = 'Component', fill = '#ffffff', stroke = '#374151' }) {
  return `
    <g>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>
      <rect x="${x - 10}" y="${y + 10}" width="20" height="10" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/>
      <rect x="${x - 10}" y="${y + 26}" width="20" height="10" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/>
      <text x="${x + w / 2 + 5}" y="${y + 21}" text-anchor="middle" fill="#4b5563" font-size="10.5">${esc(stereotype)}</text>
      <text x="${x + w / 2 + 5}" y="${y + 38}" text-anchor="middle" fill="#111827" font-size="12" font-weight="800">${esc(title)}</text>
    </g>
  `;
}

// Nota Explicativa (Callout Note com canto dobrado)
function drawAnnotationNote({ x, y, w, h, title, lines = [], fill = '#fefce8', stroke = '#eab308' }) {
  const fold = 14;
  return `
    <g filter="url(#softShadow)">
      <polygon points="${x},${y} ${x + w - fold},${y} ${x + w},${y + fold} ${x + w},${y + h} ${x},${y + h}" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>
      <polygon points="${x + w - fold},${y} ${x + w - fold},${y + fold} ${x + w},${y + fold}" fill="#fde047" stroke="${stroke}" stroke-width="1.2"/>
      <text x="${x + 12}" y="${y + 20}" fill="#854d0e" font-size="11" font-weight="800">${esc(title)}</text>
      ${lines.map((l, i) => `<text x="${x + 12}" y="${y + 37 + i * 15}" fill="#713f12" font-size="10.5" font-weight="500">${esc(l)}</text>`).join('')}
    </g>
  `;
}

// Wrapper SVG de Fundo Claro Limpo (Estilo Referências 1, 2 e 3)
function wrapCleanArchitectureSVG({ width = 1320, height = 840, badge, title, subtitle, purpose, outcomes, body }) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" style="background:#ffffff;font-family:'Plus Jakarta Sans','Segoe UI',system-ui,-apple-system,sans-serif;">
  <defs>
    <filter id="softShadow" x="-8%" y="-8%" width="116%" height="120%">
      <feDropShadow dx="0" dy="4" stdDeviation="5" flood-color="#0f172a" flood-opacity="0.08"/>
    </filter>
    <marker id="arrowDark" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#1e293b"/>
    </marker>
    <marker id="arrowBlue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#1d70b8"/>
    </marker>
    <marker id="arrowTeal" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#0d9488"/>
    </marker>
  </defs>

  <!-- Fundo Branco Limpo com Borda Sutil -->
  <rect width="${width}" height="${height}" fill="#ffffff"/>
  <rect x="12" y="12" width="${width - 24}" height="${height - 24}" rx="14" fill="none" stroke="#e2e8f0" stroke-width="1.5"/>

  <!-- Cabeçalho Superior + Caixa Legend (Estilo Ref 2) -->
  <g>
    <!-- Caixa Legend no Canto Superior Esquerdo -->
    <rect x="28" y="24" width="245" height="106" rx="8" fill="#ffffff" stroke="#64748b" stroke-width="1.4" filter="url(#softShadow)"/>
    <text x="150" y="43" text-anchor="middle" fill="#0f172a" font-size="12.5" font-weight="800">Legend &amp; Notação</text>
    <line x1="40" y1="50" x2="260" y2="50" stroke="#e2e8f0" stroke-width="1"/>

    <circle cx="48" cy="66" r="8" fill="#059669"/>
    <text x="48" y="70" text-anchor="middle" fill="#ffffff" font-size="9">🔒</text>
    <text x="64" y="70" fill="#334155" font-size="11" font-weight="600">Segurança / Login Único / VAPID</text>

    <circle cx="48" cy="88" r="8" fill="#0284c7"/>
    <text x="48" y="92" text-anchor="middle" fill="#ffffff" font-size="9">⚡</text>
    <text x="64" y="92" fill="#334155" font-size="11" font-weight="600">Offline-First (0ms) + Sync MySQL 4s</text>

    <polygon points="48,103 56,117 40,117" fill="#facc15" stroke="#ca8a04" stroke-width="1"/>
    <text x="48" y="115" text-anchor="middle" fill="#0f172a" font-size="9" font-weight="900">!</text>
    <text x="64" y="115" fill="#334155" font-size="11" font-weight="600">Isolamento Domínio vs Subdomínio</text>

    <!-- Título Central do Diagrama -->
    <text x="670" y="42" text-anchor="middle" fill="#64748b" font-size="11.5" font-weight="800" letter-spacing="1.4">${esc(badge)}</text>
    <text x="670" y="66" text-anchor="middle" fill="#0f172a" font-size="22" font-weight="900">${esc(title)}</text>
    <line x1="430" y1="75" x2="910" y2="75" stroke="#cbd5e1" stroke-width="1.5"/>
    <text x="670" y="92" text-anchor="middle" fill="#64748b" font-size="11.5" font-weight="600">${esc(subtitle)}</text>

    <!-- Caixa de Propósito da Arquitetura & Resultados Pretendidos (Canto Superior Direito) -->
    <rect x="955" y="24" width="335" height="106" rx="8" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.4" filter="url(#softShadow)"/>
    <text x="970" y="43" fill="#0f172a" font-size="11.5" font-weight="800">🎯 Propósito &amp; Resultados Pretendidos</text>
    <line x1="968" y1="50" x2="1276" y2="50" stroke="#e2e8f0" stroke-width="1"/>
    <text x="970" y="68" fill="#334155" font-size="10.5"><tspan font-weight="800">Propósito:</tspan> ${esc(purpose)}</text>
    <text x="970" y="88" fill="#0f766e" font-size="10.5"><tspan font-weight="800">Resultado 1:</tspan> ${esc(outcomes[0] || '')}</text>
    <text x="970" y="106" fill="#0f766e" font-size="10.5"><tspan font-weight="800">Resultado 2:</tspan> ${esc(outcomes[1] || '')}</text>
    <text x="970" y="122" fill="#64748b" font-size="9.5" font-weight="700">MS Soluções • SemVer v1.4.0 • SpecKit Docs-as-Code</text>
  </g>

  <!-- Corpo do Diagrama -->
  <g>
    ${body}
  </g>
</svg>`;
}

// ============================================================================
// 1. DIAGRAMA DE CONTEXTO (C4 - NÍVEL 1) — ESTILO REF 1 & REF 2
// ============================================================================
const svg01Context = wrapCleanArchitectureSVG({
  badge: 'DIAGRAMA 01 • C4 MODEL (NÍVEL 1 — CONTEXTO DO ECOSSISTEMA)',
  title: 'Arquitetura de Contexto: Área Pública (Conversão) vs. Área do Dono (Operação)',
  subtitle: 'MS Soluções em Segurança Integrada (Brasília e DF) • Separação por Atores, Canais, Núcleo e Serviços Externos',
  purpose: 'Separar captação pública de clientes da gestão privada do dono.',
  outcomes: [
    'Conversão imediata no WhatsApp sem login para clientes',
    'Controle operacional 100% centralizado no celular do dono'
  ],
  body: `
    <!-- COLUNA ESQUERDA SUPERIOR: Visitante / Cliente Público (Estilo "Free user" Ref 1) -->
    <rect x="32" y="150" width="380" height="295" rx="8" fill="#cfe4ff" stroke="#93c5fd" stroke-width="1.5"/>
    <text x="48" y="175" fill="#1e293b" font-size="15" font-weight="800">Cliente / Síndico (Área Pública)</text>
    <text x="48" y="192" fill="#475569" font-size="11" font-weight="600">Domínio Principal: landingpage.com.br (/landing)</text>

    ${drawMonitorIcon(50, 206, '#4791ff', 'Landing Page Web')}
    ${drawPortComponent(196, 214, 195, 42, 'Portfólio CFTV & Portaria', 'Vitrine SEO + Dual-Theme')}
    ${drawPortComponent(196, 266, 195, 42, 'Mapa de Cobertura RAs DF', 'Asa Sul, Águas Claras, Lagos')}

    ${drawPhoneIcon(50, 322, '#4791ff', 'Mobile Browser')}
    ${drawPortComponent(196, 342, 195, 68, 'Solicitação via WhatsApp', 'Apenas consulta e orçamento')}

    <!-- COLUNA ESQUERDA INFERIOR: Dono / Administrador (Estilo "Paid user" Ref 1) -->
    <rect x="32" y="468" width="380" height="335" rx="8" fill="#d5fbf6" stroke="#5eead4" stroke-width="1.5"/>
    <text x="48" y="493" fill="#0f172a" font-size="15" font-weight="800">Dono / Administrador (Área Autenticada)</text>
    <text x="48" y="510" fill="#0f766e" font-size="11" font-weight="600">Subdomínio Privado: app.landingpage.com.br (/app)</text>

    ${drawMonitorIcon(50, 526, '#00bfa5', 'Dashboard Web')}
    ${drawPortComponent(196, 526, 195, 48, 'Gestão de Agenda & KPIs', 'Login Único Admin (ms2026)')}
    ${drawPortComponent(196, 584, 195, 48, 'Emissor de Backup PDF', 'Relatório executivo completo')}

    ${drawPhoneIcon(50, 660, '#00bfa5', 'WebApp Instalado')}
    ${drawPortComponent(196, 672, 195, 84, 'Card PNG & Nota OS PDF', 'Alarme 15m + Push + Offline')}

    <!-- Chave / Conector Central Estilo Ref 1 -->
    <path d="M 412 295 L 485 295 Q 505 295 505 315 L 505 450 Q 505 470 525 470 L 585 470" fill="none" stroke="#334155" stroke-width="2" marker-end="url(#arrowDark)"/>
    <path d="M 412 635 L 485 635 Q 505 635 505 615 L 505 490 Q 505 470 525 470" fill="none" stroke="#334155" stroke-width="2"/>

    <!-- BLOCO CENTRAL AMARELO/ÂMBAR: Ecossistema Core MS Soluções (Estilo "Multimedia elements" Ref 1) -->
    <g filter="url(#softShadow)">
      <rect x="592" y="235" width="235" height="475" rx="8" fill="#ffcb74" stroke="#f59e0b" stroke-width="2"/>
      <text x="709" y="395" text-anchor="middle" fill="#1e293b" font-size="16" font-weight="900">Ecossistema Core</text>
      <text x="709" y="418" text-anchor="middle" fill="#1e293b" font-size="15" font-weight="800">MS Soluções</text>
      <text x="709" y="444" text-anchor="middle" fill="#78350f" font-size="11.5" font-weight="700">(Hospedagem Hostinger)</text>
      <text x="709" y="472" text-anchor="middle" fill="#451a03" font-size="11" font-weight="600">• Zero-Build Static PWA</text>
      <text x="709" y="492" text-anchor="middle" fill="#451a03" font-size="11" font-weight="600">• Gateway PHP PDO (api.php)</text>
      <text x="709" y="512" text-anchor="middle" fill="#451a03" font-size="11" font-weight="600">• Cache Offline LocalStorage</text>
      <text x="709" y="532" text-anchor="middle" fill="#451a03" font-size="11" font-weight="600">• Banco MySQL (Auto-DDL)</text>
    </g>

    <!-- COLUNA DIREITA: Sistemas Externos, Storage e Integrações (Com portas conectoras à esquerda Estilo Ref 1) -->
    ${drawPortComponent(845, 240, 235, 62, 'WhatsApp API (wa.me)', 'Captação + Avisos 1-Toque', '#a3adb8', '#0f172a')}
    ${drawPortComponent(845, 320, 235, 62, 'Web Push VAPID (FCM/APNs)', 'Alertas na tela bloqueada', '#a3adb8', '#0f172a')}
    ${drawPortComponent(845, 400, 235, 62, 'Motor Client-Side PDF/PNG', 'HTML5 Canvas 2D + jsPDF', '#a3adb8', '#0f172a')}
    ${drawPortComponent(845, 480, 235, 62, 'Banco MySQL Hostinger', '3 Tabelas InnoDB utf8mb4', '#a3adb8', '#0f172a')}
    ${drawPortComponent(845, 560, 235, 62, 'Web Audio Synthesizer', 'Alarmes sonoros nativos', '#a3adb8', '#0f172a')}
    ${drawPortComponent(845, 640, 235, 62, 'E-mail / Pagamentos [Planejado]', 'Evolução futura opcional', '#cbd5e1', '#475569')}

    <!-- ANOTAÇÕES ARQUITETURAIS À DIREITA -->
    ${drawAnnotationNote({
      x: 1102, y: 240, w: 190, h: 215,
      title: '📌 Anotação de Segurança',
      lines: [
        '• Clientes públicos NÃO',
        '  possuem acesso de escrita',
        '  no banco de dados.',
        '• Apenas o Dono autenticado',
        '  em app.dominio.com.br',
        '  lança agendamentos.',
        '• Senha única admin',
        '  configurável no painel.'
      ]
    })}

    ${drawAnnotationNote({
      x: 1102, y: 480, w: 190, h: 222,
      title: '🗂️ Organização & Stack',
      lines: [
        '• /landing: HTML5 + Tailwind',
        '  (Vitrine Institucional)',
        '• /app: PWA Instalável +',
        '  8 Módulos JS + api.php',
        '• Sem Node.js em produção:',
        '  roda 100% em hospedagem',
        '  compartilhada Hostinger.'
      ],
      fill: '#f0fdf4',
      stroke: '#16a34a'
    })}
  `
});

// ============================================================================
// 2. DIAGRAMA DE CONTÊINERES & IMPLANTAÇÃO (C4 NÍVEL 2 + CUBOS UML 3D REF 3)
// ============================================================================
const svg02Containers = wrapCleanArchitectureSVG({
  badge: 'DIAGRAMA 02 • C4 MODEL (NÍVEL 2 — CONTÊINERES) & UML DEPLOYMENT 3D',
  title: 'Arquitetura de Contêineres, Storage & Implantação (Domínio Principal vs. Subdomínio)',
  subtitle: 'Representação física e lógica em nós 3D («device», «execution environment», «component», «storage» e «protocol»)',
  purpose: 'Mapear onde cada arquivo, storage e banco roda na Hostinger.',
  outcomes: [
    'Deploy por upload direto de ZIP sem servidor VPS/Node',
    'Resiliência Offline-First com LocalStorage + Service Worker'
  ],
  body: `
    <!-- NÓ 3D 1: DISPOSITIVO DO CLIENTE / VISITANTE -->
    ${draw3DNode({ x: 34, y: 170, w: 345, h: 495, depth: 18, stereotype: '«device»', title: 'Dispositivo do Cliente / Síndico', fill: '#f8fafc' })}
    ${draw3DNode({ x: 52, y: 235, w: 308, h: 410, depth: 12, stereotype: '«execution environment»', title: 'Browser Web / Mobile (HTTPS)', fill: '#eff6ff', topFill: '#dbeafe', sideFill: '#bfdbfe', stroke: '#1d70b8' })}

    <!-- Artifact Landing Page -->
    <rect x="72" y="295" width="268" height="72" rx="5" fill="#ffffff" stroke="#1d70b8" stroke-width="1.8"/>
    <text x="206" y="316" text-anchor="middle" fill="#1d70b8" font-size="10.5" font-weight="700">«artifact» Domínio Principal</text>
    <text x="206" y="335" text-anchor="middle" fill="#0f172a" font-size="13" font-weight="800">landingpage.com.br (/landing)</text>
    <text x="206" y="353" text-anchor="middle" fill="#475569" font-size="10.5">landing/index.html + favicon.svg</text>

    <line x1="206" y1="367" x2="206" y2="402" stroke="#1d70b8" stroke-width="1.5" stroke-dasharray="4 3" marker-end="url(#arrowBlue)"/>
    <text x="246" y="388" fill="#1d70b8" font-size="10" font-weight="700">«manifests»</text>

    ${drawUmlComponent({ x: 82, y: 408, w: 252, h: 52, stereotype: '«component» Conversão', title: 'Vitrine CFTV/Portaria & CTAs', fill: '#ffffff', stroke: '#1d70b8' })}
    ${drawUmlComponent({ x: 82, y: 472, w: 252, h: 52, stereotype: '«component» Redirecionamento', title: 'Botão Admin -> app.dominio', fill: '#ffffff', stroke: '#1d70b8' })}
    ${drawCylinderIcon(138, 538, 138, 86, '#dbeafe', '#1d70b8', 'LocalStorage', 'ms_solucoes_theme')}

    <!-- NÓ 3D 2: DISPOSITIVO DO DONO (WEBAPP PWA INSTALADO) -->
    ${draw3DNode({ x: 422, y: 170, w: 465, h: 495, depth: 18, stereotype: '«device»', title: 'Smartphone / PC do Dono (Admin)', fill: '#f8fafc' })}
    ${draw3DNode({ x: 440, y: 235, w: 428, h: 410, depth: 12, stereotype: '«execution environment»', title: 'PWA Standalone + Service Worker (sw.js)', fill: '#f0fdf4', topFill: '#dcfce7', sideFill: '#bbf7d0', stroke: '#0d9488' })}

    <rect x="460" y="290" width="388" height="58" rx="5" fill="#ffffff" stroke="#0d9488" stroke-width="1.8"/>
    <text x="654" y="309" text-anchor="middle" fill="#0d9488" font-size="10.5" font-weight="700">«artifact» Subdomínio Privado do Dono</text>
    <text x="654" y="328" text-anchor="middle" fill="#0f172a" font-size="13" font-weight="800">app.landingpage.com.br (/app/index.html)</text>

    ${drawUmlComponent({ x: 468, y: 362, w: 182, h: 48, stereotype: '«component» Auth', title: 'auth.js (Login Único)', fill: '#ffffff', stroke: '#0d9488' })}
    ${drawUmlComponent({ x: 666, y: 362, w: 182, h: 48, stereotype: '«component» Agenda', title: 'appointments.js', fill: '#ffffff', stroke: '#0d9488' })}
    ${drawUmlComponent({ x: 468, y: 420, w: 182, h: 48, stereotype: '«component» KPIs/RAs', title: 'dashboard.js & ui.js', fill: '#ffffff', stroke: '#0d9488' })}
    ${drawUmlComponent({ x: 666, y: 420, w: 182, h: 48, stereotype: '«component» PDF/PNG', title: 'reports.js (Canvas/PDF)', fill: '#ffffff', stroke: '#0d9488' })}
    ${drawUmlComponent({ x: 468, y: 478, w: 182, h: 48, stereotype: '«component» Alertas', title: 'alarms.js & audio.js', fill: '#ffffff', stroke: '#0d9488' })}
    ${drawUmlComponent({ x: 666, y: 478, w: 182, h: 48, stereotype: '«component» WebPush', title: 'push.js & services.js', fill: '#ffffff', stroke: '#0d9488' })}

    <!-- 2 Cilindros de Storage Local no Aparelho do Dono -->
    ${drawCylinderIcon(475, 540, 165, 88, '#ccfbf1', '#0d9488', 'LocalStorage (0ms)', 'ms_solucoes_agenda_v1')}
    ${drawCylinderIcon(668, 540, 165, 88, '#ccfbf1', '#0d9488', 'Cache Storage PWA', 'ms-solucoes-v1.4.0')}

    <!-- NÓ 3D 3: SERVIDOR HOSPEDAGEM HOSTINGER (PHP + MYSQL) -->
    ${draw3DNode({ x: 930, y: 170, w: 355, h: 495, depth: 18, stereotype: '«device» Shared Hosting Server', title: 'Hostinger Cloud (Linux / LiteSpeed)', fill: '#f8fafc' })}
    ${draw3DNode({ x: 948, y: 235, w: 318, h: 175, depth: 12, stereotype: '«execution environment»', title: 'PHP 8.x Runtime + OpenSSL + PDO', fill: '#eef2ff', topFill: '#e0e7ff', sideFill: '#c7d2fe', stroke: '#4f46e5' })}

    ${drawUmlComponent({ x: 970, y: 292, w: 278, h: 50, stereotype: '«component» REST & Sync Gateway', title: 'app/api.php (Auto-DDL & Merge)', fill: '#ffffff', stroke: '#4f46e5' })}
    ${drawUmlComponent({ x: 970, y: 350, w: 278, h: 48, stereotype: '«component» Push Dispatcher', title: 'RFC 8291 aes128gcm + VAPID', fill: '#ffffff', stroke: '#4f46e5' })}

    ${draw3DNode({ x: 948, y: 432, w: 318, h: 213, depth: 12, stereotype: '«execution environment»', title: 'MySQL Server 8.0 (localhost:3306)', fill: '#fffbeb', topFill: '#fef3c7', sideFill: '#fde68a', stroke: '#d97706' })}

    ${drawUmlComponent({ x: 970, y: 486, w: 278, h: 44, stereotype: '«table» InnoDB utf8mb4', title: 'ms_appointments (Agenda DF)', fill: '#ffffff', stroke: '#d97706' })}
    ${drawUmlComponent({ x: 970, y: 538, w: 278, h: 44, stereotype: '«table» InnoDB utf8mb4', title: 'ms_app_settings (Admin/Catálogo)', fill: '#ffffff', stroke: '#d97706' })}
    ${drawUmlComponent({ x: 970, y: 590, w: 278, h: 44, stereotype: '«table» InnoDB utf8mb4', title: 'ms_push_subscriptions (VAPID)', fill: '#ffffff', stroke: '#d97706' })}

    <!-- BARRAS DE PROTOCOLO INFERIORES (Estilo Ref 3) -->
    <path d="M 206 665 L 206 725 L 640 725 L 640 665" fill="none" stroke="#1e293b" stroke-width="1.8"/>
    <rect x="315" y="704" width="215" height="38" rx="6" fill="#ffffff" stroke="#cbd5e1"/>
    <text x="422" y="720" text-anchor="middle" fill="#475569" font-size="11" font-weight="700">«protocol»</text>
    <text x="422" y="736" text-anchor="middle" fill="#0f172a" font-size="12" font-weight="800">HTTPS Redirect (app.dominio)</text>

    <path d="M 670 665 L 670 725 L 1105 725 L 1105 665" fill="none" stroke="#1e293b" stroke-width="1.8"/>
    <rect x="755" y="704" width="270" height="38" rx="6" fill="#ffffff" stroke="#cbd5e1"/>
    <text x="890" y="720" text-anchor="middle" fill="#475569" font-size="11" font-weight="700">«protocol»</text>
    <text x="890" y="736" text-anchor="middle" fill="#0f172a" font-size="12" font-weight="800">HTTPS REST JSON (4s) + PDO TCP 3306</text>

    <!-- Anotação Inferior -->
    ${drawAnnotationNote({
      x: 34, y: 752, w: 1250, h: 66,
      title: '📋 Decisão Arquitetural de Implantação (Domínio Único + Subdomínio no Mesmo Repositório)',
      lines: [
        '• A pasta /landing é hospedada em public_html/ (landingpage.com.br) e a pasta /app é hospedada em public_html/app/ (app.landingpage.com.br).',
        '• Ambas compartilham o mesmo tema visual (Dark/Light), porém o banco MySQL só é manipulado pelo painel autenticado do Dono via app/api.php.'
      ],
      fill: '#eff6ff',
      stroke: '#3b82f6'
    })}
  `
});

// ============================================================================
// 3. DIAGRAMA DE SEQUÊNCIA UML (2 FLUXOS CRÍTICOS: LOGIN & AGENDAMENTO/CARD)
// ============================================================================
const svg03Sequence = wrapCleanArchitectureSVG({
  badge: 'DIAGRAMA 03 • UML SEQUENCE DIAGRAM (FLUXOS CRÍTICOS DE PONTA A PONTA)',
  title: 'Diagrama de Sequência: (A) Entrada/Autenticação do Dono e (B) Agendamento + Comprovante',
  subtitle: 'Mapeamento temporal das interações entre Atores, Landing Page, WebApp Admin, LocalStorage, api.php (MySQL) e WhatsApp',
  purpose: 'Documentar os 2 fluxos mais sensíveis: Login Único e Operação.',
  outcomes: [
    'Transição segura da Landing Page pública para o Dashboard Admin',
    'Persistência dupla (Local + MySQL) e envio do Card PNG / Nota PDF'
  ],
  body: `
    <!-- Participantes no Topo -->
    ${drawCapabilityCard({ x: 35, y: 145, w: 175, h: 68, fill: '#cfe4ff', stroke: '#1d70b8', stereotype: 'Actor / Admin', name: 'Dono MS Soluções', desc: 'Gestor Operacional', badgeType: 'lock' })}
    ${drawCapabilityCard({ x: 235, y: 145, w: 190, h: 68, fill: '#cfe4ff', stroke: '#1d70b8', stereotype: 'Frontend Público', name: 'Landing Page', desc: 'landing/index.html' })}
    ${drawCapabilityCard({ x: 450, y: 145, w: 205, h: 68, fill: '#d5fbf6', stroke: '#0d9488', stereotype: 'Frontend Privado PWA', name: 'WebApp Admin', desc: 'app.js + auth + reports', badgeType: 'lock' })}
    ${drawCapabilityCard({ x: 680, y: 145, w: 190, h: 68, fill: '#fef3c7', stroke: '#d97706', stereotype: 'Client Storage', name: 'StorageManager', desc: 'LocalStorage (0ms)', badgeType: 'sync' })}
    ${drawCapabilityCard({ x: 895, y: 145, w: 195, h: 68, fill: '#e0e7ff', stroke: '#4f46e5', stereotype: 'Backend & DB', name: 'api.php + MySQL', desc: 'Hostinger PDO SQL', badgeType: 'sync' })}
    ${drawCapabilityCard({ x: 1115, y: 145, w: 175, h: 68, fill: '#dcfce7', stroke: '#16a34a', stereotype: 'Canal Externo', name: 'WhatsApp Cliente', desc: 'Síndico / Portaria' })}

    <!-- Linhas de Vida (Lifelines) -->
    <line x1="122" y1="213" x2="122" y2="795" stroke="#64748b" stroke-width="1.8" stroke-dasharray="6 4"/>
    <line x1="330" y1="213" x2="330" y2="795" stroke="#64748b" stroke-width="1.8" stroke-dasharray="6 4"/>
    <line x1="552" y1="213" x2="552" y2="795" stroke="#64748b" stroke-width="1.8" stroke-dasharray="6 4"/>
    <line x1="775" y1="213" x2="775" y2="795" stroke="#64748b" stroke-width="1.8" stroke-dasharray="6 4"/>
    <line x1="992" y1="213" x2="992" y2="795" stroke="#64748b" stroke-width="1.8" stroke-dasharray="6 4"/>
    <line x1="1202" y1="213" x2="1202" y2="795" stroke="#64748b" stroke-width="1.8" stroke-dasharray="6 4"/>

    <!-- ================================================================== -->
    <!-- BLOCO A: FLUXO DE ENTRADA (ONBOARDING / LOGIN ÚNICO DO DONO)       -->
    <!-- ================================================================== -->
    <rect x="30" y="232" width="1260" height="225" rx="8" fill="#eff6ff" fill-opacity="0.65" stroke="#1d70b8" stroke-width="1.6"/>
    <rect x="30" y="232" width="380" height="24" rx="4" fill="#1d70b8"/>
    <text x="42" y="248" fill="#ffffff" font-size="11" font-weight="800">FLUXO A • ENTRADA &amp; AUTENTICAÇÃO (LANDING PAGE → LOGIN ÚNICO ADMIN)</text>

    <!-- msg A1 -->
    <line x1="122" y1="282" x2="322" y2="282" stroke="#1e293b" stroke-width="2" marker-end="url(#arrowDark)"/>
    <text x="222" y="274" text-anchor="middle" fill="#0f172a" font-size="11" font-weight="700">A1. Clica no botão Admin (#admin-app-link)</text>

    <!-- msg A2 -->
    <line x1="330" y1="316" x2="544" y2="316" stroke="#1d70b8" stroke-width="2" marker-end="url(#arrowBlue)"/>
    <text x="437" y="308" text-anchor="middle" fill="#1d70b8" font-size="11" font-weight="700">A2. Redireciona para https://app.dominio.com.br</text>

    <!-- msg A3 -->
    <line x1="122" y1="352" x2="544" y2="352" stroke="#1e293b" stroke-width="2" marker-end="url(#arrowDark)"/>
    <text x="333" y="344" text-anchor="middle" fill="#0f172a" font-size="11" font-weight="700">A3. Insere Senha Única Admin (ms2026) em AuthModule.handleLogin()</text>

    <!-- msg A4 -->
    <line x1="552" y1="388" x2="767" y2="388" stroke="#0d9488" stroke-width="2" marker-end="url(#arrowTeal)"/>
    <text x="659" y="380" text-anchor="middle" fill="#0f766e" font-size="11" font-weight="700">A4. Grava sessão (ms_solucoes_admin_logged_in = true)</text>

    <!-- msg A5 -->
    <line x1="775" y1="428" x2="984" y2="428" stroke="#1e293b" stroke-width="2" stroke-dasharray="5 3" marker-end="url(#arrowDark)"/>
    <text x="879" y="420" text-anchor="middle" fill="#334155" font-size="11" font-weight="700">A5. GET api.php?action=load (Sincroniza Agenda &amp; Settings)</text>

    <!-- ================================================================== -->
    <!-- BLOCO B: FLUXO PRINCIPAL DE NEGÓCIO (AGENDAMENTO + CARD PNG/PDF)   -->
    <!-- ================================================================== -->
    <rect x="30" y="475" width="1260" height="315" rx="8" fill="#f0fdf4" fill-opacity="0.65" stroke="#0d9488" stroke-width="1.6"/>
    <rect x="30" y="475" width="465" height="24" rx="4" fill="#0d9488"/>
    <text x="42" y="491" fill="#ffffff" font-size="11" font-weight="800">FLUXO B • OPERAÇÃO PRINCIPAL (AGENDAMENTO + PERSISTÊNCIA + CARD PNG / NOTA PDF)</text>

    <!-- msg B1 -->
    <line x1="122" y1="528" x2="544" y2="528" stroke="#1e293b" stroke-width="2" marker-end="url(#arrowDark)"/>
    <text x="333" y="520" text-anchor="middle" fill="#0f172a" font-size="11" font-weight="700">B1. Preenche "+ Novo Agendamento" (Condomínio, RA DF, Serviço, Data/Hora)</text>

    <!-- msg B2 -->
    <line x1="552" y1="566" x2="767" y2="566" stroke="#0d9488" stroke-width="2" marker-end="url(#arrowTeal)"/>
    <text x="659" y="558" text-anchor="middle" fill="#0f766e" font-size="11" font-weight="700">B2. saveState() -> Persiste em LocalStorage (0ms)</text>

    <!-- msg B3 -->
    <line x1="775" y1="604" x2="984" y2="604" stroke="#1d70b8" stroke-width="2" marker-end="url(#arrowBlue)"/>
    <text x="879" y="596" text-anchor="middle" fill="#1d70b8" font-size="11" font-weight="700">B3. POST api.php?action=save_state (UPSERT em ms_appointments)</text>

    <!-- msg B4 -->
    <line x1="992" y1="640" x2="560" y2="640" stroke="#1e293b" stroke-width="1.8" stroke-dasharray="5 3" marker-end="url(#arrowDark)"/>
    <text x="776" y="632" text-anchor="middle" fill="#475569" font-size="11" font-weight="700">B4. JSON Response { success: true } -> Badge "MySQL Sincronizado"</text>

    <!-- msg B5 -->
    <line x1="122" y1="684" x2="544" y2="684" stroke="#1e293b" stroke-width="2" marker-end="url(#arrowDark)"/>
    <text x="333" y="676" text-anchor="middle" fill="#0f172a" font-size="11" font-weight="700">B5. Clica em "[Card / Nota]" -> ReportsModule gera Card PNG (1080x1280) e PDF</text>

    <!-- msg B6 -->
    <line x1="552" y1="732" x2="1194" y2="732" stroke="#0d9488" stroke-width="2.4" marker-end="url(#arrowTeal)"/>
    <text x="873" y="724" text-anchor="middle" fill="#0f766e" font-size="11.5" font-weight="800">B6. Envia Card Visual PNG + Protocolo #MS-2026-XXXX no WhatsApp do Cliente (1-Toque)</text>

    <!-- Nota Lateral -->
    <rect x="65" y="752" width="1170" height="28" rx="6" fill="#fefce8" stroke="#eab308"/>
    <text x="650" y="770" text-anchor="middle" fill="#713f12" font-size="11" font-weight="700">💡 Diferencial Operacional: O Card em Imagem PNG permite que o Síndico encaminhe o voucher direto ao grupo da Portaria para liberar a equipe técnica.</text>
  `
});

// ============================================================================
// 4. DIAGRAMA DE ENTIDADE-RELACIONAMENTO (DER) & CAMADAS DE DADOS (ESTILO REF 2)
// ============================================================================
const svg04DER = wrapCleanArchitectureSVG({
  badge: 'DIAGRAMA 04 • ENTITY-RELATIONSHIP DIAGRAM (DER) & ARQUITETURA DE DADOS',
  title: 'Modelo de Dados Relacional MySQL (app/api.php) & Estruturas JSON Embutidas',
  subtitle: 'Modelagem das 3 tabelas físicas MySQL Hostinger (Auto-DDL) e seus relacionamentos com o Catálogo e Storage Local',
  purpose: 'Documentar o schema MySQL antes/durante o provisionamento.',
  outcomes: [
    'Zero migrations manuais: api.php executa CREATE TABLE IF NOT EXISTS',
    'Suporte a sincronia offline via updated_at_ms e Tombstone is_deleted'
  ],
  body: `
    <!-- COLUNA 1: TABELA FÍSICA ms_app_settings (Dono / Admin & Catálogo) -->
    <g filter="url(#softShadow)">
      <rect x="36" y="155" width="380" height="295" rx="8" fill="#badbff" stroke="#1d70b8" stroke-width="2.2"/>
      <rect x="36" y="155" width="380" height="38" rx="8" fill="#1d70b8"/>
      <text x="52" y="179" fill="#ffffff" font-size="13.5" font-weight="800">🗄️ TABELA: ms_app_settings (Admin &amp; Catálogo)</text>

      <!-- Sub-cards de Colunas (Estilo IT Components Ref 2) -->
      <rect x="52" y="208" width="348" height="48" rx="6" fill="#ffffff" stroke="#1d70b8" stroke-width="1.6"/>
      <text x="64" y="227" fill="#0f172a" font-size="11.5" font-weight="800">🔑 PK | setting_key : VARCHAR(64) NOT NULL</text>
      <text x="64" y="244" fill="#475569" font-size="10.5">Chave primária fixa: 'ADMIN_SETTINGS'</text>

      <rect x="52" y="266" width="348" height="112" rx="6" fill="#ffffff" stroke="#1d70b8" stroke-width="1.6"/>
      <text x="64" y="285" fill="#0f172a" font-size="11.5" font-weight="800">📦 JSON | setting_json : LONGTEXT NOT NULL</text>
      <text x="64" y="304" fill="#334155" font-size="10.5">• ownerName: Nome do Dono / Gestor MS</text>
      <text x="64" y="321" fill="#334155" font-size="10.5">• adminPassword: Senha única de login (ms2026)</text>
      <text x="64" y="338" fill="#334155" font-size="10.5">• alarmLeadMinutes: Antecedência do alarme (15m)</text>
      <text x="64" y="355" fill="#0d9488" font-size="10.5" font-weight="700">• services[]: Catálogo de Serviços &amp; Preços Base</text>
      <text x="64" y="371" fill="#0d9488" font-size="10.5" font-weight="700">• technicians[]: Equipes Técnicas &amp; Plantão NOC</text>

      <rect x="52" y="388" width="348" height="46" rx="6" fill="#ffffff" stroke="#1d70b8" stroke-width="1.6"/>
      <text x="64" y="407" fill="#0f172a" font-size="11.5" font-weight="800">🔄 SYNC | updated_at_ms : BIGINT NOT NULL</text>
      <text x="64" y="424" fill="#475569" font-size="10.5">Timestamp epoch (ms) + updated_at TIMESTAMP</text>
    </g>

    <!-- COLUNA 1 INFERIOR: TABELA FÍSICA ms_push_subscriptions -->
    <g filter="url(#softShadow)">
      <rect x="36" y="478" width="380" height="240" rx="8" fill="#c7d2fe" stroke="#4f46e5" stroke-width="2.2"/>
      <rect x="36" y="478" width="380" height="38" rx="8" fill="#4f46e5"/>
      <text x="52" y="502" fill="#ffffff" font-size="13.5" font-weight="800">🔔 TABELA: ms_push_subscriptions (WebPush)</text>

      <rect x="52" y="530" width="348" height="44" rx="6" fill="#ffffff" stroke="#4f46e5" stroke-width="1.6"/>
      <text x="64" y="549" fill="#0f172a" font-size="11.5" font-weight="800">🔑 PK | id : INT AUTO_INCREMENT</text>
      <text x="64" y="565" fill="#475569" font-size="10.5">⚡ IDX | user_key : VARCHAR(30) DEFAULT 'admin'</text>

      <rect x="52" y="582" width="348" height="68" rx="6" fill="#ffffff" stroke="#4f46e5" stroke-width="1.6"/>
      <text x="64" y="601" fill="#0f172a" font-size="11.5" font-weight="800">🔒 CRYPTO | endpoint, p256dh, auth</text>
      <text x="64" y="618" fill="#334155" font-size="10.5">• endpoint: TEXT (URL FCM / Apple Push Service)</text>
      <text x="64" y="635" fill="#334155" font-size="10.5">• p256dh &amp; auth: VARCHAR(255) (Chaves RFC 8291)</text>

      <rect x="52" y="658" width="348" height="44" rx="6" fill="#ffffff" stroke="#4f46e5" stroke-width="1.6"/>
      <text x="64" y="677" fill="#0f172a" font-size="11.5" font-weight="800">🕒 AUDIT | created_at : TIMESTAMP</text>
      <text x="64" y="693" fill="#475569" font-size="10.5">Auto-remove inscrições expiradas (HTTP 404/410)</text>
    </g>

    <!-- COLUNA CENTRAL: TABELA PRINCIPAL ms_appointments -->
    <g filter="url(#softShadow)">
      <rect x="478" y="155" width="445" height="563" rx="8" fill="#d5fbf6" stroke="#0d9488" stroke-width="2.2"/>
      <rect x="478" y="155" width="445" height="38" rx="8" fill="#0d9488"/>
      <text x="496" y="179" fill="#ffffff" font-size="13.5" font-weight="800">📅 TABELA CENTRAL: ms_appointments (Agenda DF)</text>

      <rect x="496" y="208" width="410" height="48" rx="6" fill="#ffffff" stroke="#0d9488" stroke-width="1.6"/>
      <text x="508" y="227" fill="#0f172a" font-size="11.5" font-weight="800">🔑 PK | id : VARCHAR(64) NOT NULL</text>
      <text x="508" y="244" fill="#475569" font-size="10.5">Ex: 'apt_1732710000_ab12' (Gerador do Protocolo #MS-2026-XXXX)</text>

      <rect x="496" y="266" width="410" height="96" rx="6" fill="#ffffff" stroke="#0d9488" stroke-width="1.6"/>
      <text x="508" y="285" fill="#0f172a" font-size="11.5" font-weight="800">🏢 DADOS DO CLIENTE &amp; LOCALIZAÇÃO (DF)</text>
      <text x="508" y="303" fill="#334155" font-size="10.5">• client_name : VARCHAR(180) NOT NULL (Condomínio / Empresa)</text>
      <text x="508" y="320" fill="#334155" font-size="10.5">• contact_name : VARCHAR(150) (Síndico / Gestor Responsável)</text>
      <text x="508" y="337" fill="#334155" font-size="10.5">• phone : VARCHAR(40) (WhatsApp para envio do Card PNG)</text>
      <text x="508" y="353" fill="#0f766e" font-size="10.5" font-weight="700">⚡ IDX | region_df : VARCHAR(120) + address : VARCHAR(255)</text>

      <rect x="496" y="372" width="410" height="114" rx="6" fill="#ffffff" stroke="#0d9488" stroke-width="1.6"/>
      <text x="508" y="391" fill="#0f172a" font-size="11.5" font-weight="800">🔧 ESCOPO TÉCNICO, AGENDAMENTO &amp; STATUS</text>
      <text x="508" y="409" fill="#334155" font-size="10.5">• service_type : VARCHAR(120) NOT NULL (Portaria, CFTV, Acesso...)</text>
      <text x="508" y="426" fill="#0f766e" font-size="10.5" font-weight="700">⚡ IDX | date_key : VARCHAR(10) (YYYY-MM-DD) + time_slot (HH:mm)</text>
      <text x="508" y="443" fill="#334155" font-size="10.5">• duration_min : INT DEFAULT 60 | technician : VARCHAR(120)</text>
      <text x="508" y="460" fill="#334155" font-size="10.5">• price : DECIMAL(10,2) | priority : VARCHAR(20) (normal|alta|urgente)</text>
      <text x="508" y="476" fill="#0f766e" font-size="10.5" font-weight="700">⚡ IDX | status : VARCHAR(30) (scheduled|in_progress|completed|cancelled)</text>

      <rect x="496" y="496" width="410" height="102" rx="6" fill="#ffffff" stroke="#0d9488" stroke-width="1.6"/>
      <text x="508" y="515" fill="#0f172a" font-size="11.5" font-weight="800">🔄 CONTROLE DE SINCRONIA HÍBRIDA &amp; TOMBSTONE</text>
      <text x="508" y="533" fill="#334155" font-size="10.5">• notes : TEXT (Observações técnicas e equipamentos)</text>
      <text x="508" y="550" fill="#334155" font-size="10.5">• payload_json : LONGTEXT NOT NULL (Espelho completo do objeto JS)</text>
      <text x="508" y="567" fill="#1d70b8" font-size="10.5" font-weight="700">⚡ IDX | updated_at_ms : BIGINT NOT NULL (Resolução Last-Write-Wins)</text>
      <text x="508" y="584" fill="#be123c" font-size="10.5" font-weight="700">🗑️ IDX | is_deleted : TINYINT(1) DEFAULT 0 (Soft Delete Tombstone)</text>

      <rect x="496" y="608" width="410" height="94" rx="6" fill="#f0fdf4" stroke="#16a34a" stroke-width="1.4"/>
      <text x="508" y="627" fill="#166534" font-size="11" font-weight="800">ÍNDICES COMPOSTOS DE ALTA PERFORMANCE:</text>
      <text x="508" y="645" fill="#14532d" font-size="10.5">• INDEX idx_date_status (date_key, status, is_deleted)</text>
      <text x="508" y="662" fill="#14532d" font-size="10.5">• INDEX idx_region (region_df)</text>
      <text x="508" y="679" fill="#14532d" font-size="10.5">• INDEX idx_updated_ms (updated_at_ms)</text>
    </g>

    <!-- Setas de Relacionamento Lógico (Estilo Ref 2) -->
    <line x1="416" y1="335" x2="472" y2="410" stroke="#1d70b8" stroke-width="2" stroke-dasharray="5 3" marker-end="url(#arrowBlue)"/>
    <line x1="416" y1="590" x2="472" y2="540" stroke="#4f46e5" stroke-width="2" stroke-dasharray="5 3" marker-end="url(#arrowDark)"/>

    <!-- COLUNA DIREITA: ESPELHAMENTO LOCALSTORAGE & ARTEFATOS DE SAÍDA -->
    ${drawCapabilityCard({
      x: 965, y: 155, w: 320, h: 120,
      fill: '#fef3c7', stroke: '#d97706',
      stereotype: 'Client-Side Cache Mirror',
      name: 'LocalStorage (storage.js)',
      desc: 'ms_solucoes_agenda_state_v1',
      badgeType: 'sync'
    })}

    ${drawCapabilityCard({
      x: 965, y: 300, w: 320, h: 120,
      fill: '#badbff', stroke: '#1d70b8',
      stereotype: 'Output Artifact 1 (Canvas 2D)',
      name: 'Card Visual do Cliente (.PNG)',
      desc: 'Voucher 1080x1280 p/ WhatsApp',
      badgeType: 'lock'
    })}

    ${drawCapabilityCard({
      x: 965, y: 445, w: 320, h: 120,
      fill: '#d5fbf6', stroke: '#0d9488',
      stereotype: 'Output Artifact 2 (jsPDF)',
      name: 'Nota Visita & Backup (.PDF)',
      desc: 'OS Individual A4 + Backup Geral'
    })}

    ${drawAnnotationNote({
      x: 965, y: 588, w: 320, h: 130,
      title: '⚙️ Variáveis de Ambiente (api.php)',
      lines: [
        '• MS_DB_HOST (default: localhost)',
        '• MS_DB_NAME (u485654756_mssolucoes)',
        '• MS_DB_USER (u485654756_mssolucoes)',
        '• MS_DB_PASS (Credencial hPanel)',
        '• Fallback automático p/ 127.0.0.1:3306'
      ]
    })}

    <line x1="923" y1="360" x2="958" y2="220" stroke="#d97706" stroke-width="2" stroke-dasharray="5 3" marker-end="url(#arrowDark)"/>
    <line x1="923" y1="360" x2="958" y2="360" stroke="#1d70b8" stroke-width="2" stroke-dasharray="5 3" marker-end="url(#arrowBlue)"/>
    <line x1="923" y1="360" x2="958" y2="500" stroke="#0d9488" stroke-width="2" stroke-dasharray="5 3" marker-end="url(#arrowTeal)"/>

    <!-- Rodapé de Resumo de Governança de Dados -->
    <rect x="36" y="742" width="1250" height="68" rx="8" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.5"/>
    <text x="54" y="766" fill="#0f172a" font-size="12" font-weight="800">📌 Resumo da Estratégia de Persistência Híbrida (Sem Servidor Node / Zero Migrations Manuais):</text>
    <text x="54" y="786" fill="#334155" font-size="11">1. Na primeira chamada HTTP ao <tspan font-weight="700">app/api.php</tspan>, o PHP PDO executa <tspan font-weight="700">CREATE TABLE IF NOT EXISTS</tspan> criando as 3 tabelas automaticamente no MySQL da Hostinger.</text>
    <text x="54" y="802" fill="#334155" font-size="11">2. O campo <tspan font-weight="700">payload_json</tspan> preserva 100% dos atributos do objeto JS enquanto as colunas indexadas (<tspan font-weight="700">date_key, status, region_df, updated_at_ms</tspan>) garantem consultas rápidas.</text>
  `
});

// Salva exclusivamente na pasta docs/arquitetura/img/ (os 4 diagramas essenciais solicitados)
const filesToWrite = [
  { name: '01-contexto-c4.svg', content: svg01Context, title: '1. Diagrama de Contexto (C4 - Nível 1)' },
  { name: '02-conteineres-c4.svg', content: svg02Containers, title: '2. Diagrama de Contêineres & Implantação (C4 - Nível 2 & UML 3D)' },
  { name: '03-sequencia-fluxos.svg', content: svg03Sequence, title: '3. Diagrama de Sequência UML (Login Único & Agendamento/Card)' },
  { name: '04-modelo-dados-der.svg', content: svg04DER, title: '4. Diagrama Entidade-Relacionamento (DER MySQL & Storage)' }
];

for (const f of filesToWrite) {
  fs.writeFileSync(path.join(ARQ_IMG_DIR, f.name), f.content, 'utf8');
}

console.log('4 diagramas essenciais SVG (estilo claro C4/UML com ícones, portas e cubos 3D) gerados em docs/arquitetura/img/!');
