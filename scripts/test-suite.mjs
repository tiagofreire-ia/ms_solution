// scripts/test-suite.mjs
// Suíte Oficial de Testes Automatizados — MS Soluções em Segurança (SpecKit / SemVer Verification)
// Execução obrigatória a cada nova funcionalidade: node scripts/test-suite.mjs

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const results = [];
let passed = 0;
let failed = 0;

function test(category, name, fn) {
  try {
    fn();
    passed++;
    results.push({ status: 'PASS', category, name });
  } catch (err) {
    failed++;
    results.push({ status: 'FAIL', category, name, error: err.message });
  }
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Asserção falhou');
  }
}

function readFile(relPath) {
  const full = path.join(ROOT, relPath);
  assert(fs.existsSync(full), `Arquivo obrigatório ausente: ${relPath}`);
  return fs.readFileSync(full, 'utf8');
}

// ============================================================================
// 1. TESTES DE GOVERNANÇA SPECKIT, SEMVER & DIAGRAMAS ARQUITETURAIS
// ============================================================================
test('1. SpecKit & Governança', 'Constituição (.specify/memory/constitution.md) exige Testes Automatizados e SemVer', () => {
  const content = readFile('.specify/memory/constitution.md');
  assert(content.includes('Testes Automatizados Obrigatórios'), 'Cláusula de Testes Automatizados ausente na Constituição');
  assert(content.includes('MAJOR.MINOR.PATCH'), 'Cláusula de Versionamento Semântico ausente na Constituição');
  assert(content.includes('Diagramas Arquiteturais C4 / UML'), 'Cláusula de Diagramas C4/UML ausente na Constituição');
});

test('1. SpecKit & Governança', 'Especificação SpecKit (specs/001-ms-solucoes-agenda/spec.md, plan.md, tasks.md) completa', () => {
  const spec = readFile('specs/001-ms-solucoes-agenda/spec.md');
  const plan = readFile('specs/001-ms-solucoes-agenda/plan.md');
  const tasks = readFile('specs/001-ms-solucoes-agenda/tasks.md');
  assert(spec.includes('FR-007') && spec.includes('FR-008') && spec.includes('FR-009'), 'Requisitos FR-007..FR-009 ausentes em spec.md');
  assert(plan.includes('reports.js'), 'Módulo reports.js ausente em plan.md');
  assert(tasks.includes('Phase 4'), 'Phase 4 ausente em tasks.md');
});

test('1. SpecKit & Governança', 'Apenas os 4 diagramas essenciais em docs/arquitetura/ existem (pasta legada docs/diagrams removida)', () => {
  const arqDocs = [
    { md: 'docs/arquitetura/README.md', token: '01-contexto-c4.md' },
    { md: 'docs/arquitetura/01-contexto-c4.md', token: '```mermaid', svg: 'docs/arquitetura/img/01-contexto-c4.svg' },
    { md: 'docs/arquitetura/02-conteineres-c4.md', token: '```mermaid', svg: 'docs/arquitetura/img/02-conteineres-c4.svg' },
    { md: 'docs/arquitetura/03-sequencia-fluxos.md', token: 'sequenceDiagram', svg: 'docs/arquitetura/img/03-sequencia-fluxos.svg' },
    { md: 'docs/arquitetura/04-modelo-dados-der.md', token: 'erDiagram', svg: 'docs/arquitetura/img/04-modelo-dados-der.svg' }
  ];

  for (const item of arqDocs) {
    const mdContent = readFile(item.md);
    assert(mdContent.includes(item.token), `Token esperado (${item.token}) ausente em ${item.md}`);
    if (item.svg) {
      const svgContent = readFile(item.svg);
      assert(svgContent.includes('<svg') && svgContent.includes('Legend &amp; Notação') && svgContent.includes('Propósito &amp; Resultados Pretendidos'), `SVG inválido ou sem Legend/Propósito: ${item.svg}`);
    }
  }
  assert(!fs.existsSync(path.join(ROOT, 'docs/diagrams')), 'A pasta legada docs/diagrams não deveria existir');
  const imgFiles = fs.readdirSync(path.join(ROOT, 'docs/arquitetura/img'));
  assert(imgFiles.length === 4, `Esperado exatamente 4 imagens em docs/arquitetura/img, encontrado: ${imgFiles.length}`);
});

// ============================================================================
// 2. TESTES DA LANDING PAGE (/landing/index.html)
// ============================================================================
test('2. Landing Page (/landing)', 'Identidade real (logo-ms.jpg, imagens sob medida), 3 segmentos, 6 soluções, marcas, FAQ, contatos oficiais e créditos Óptima', () => {
  const html = readFile('landing/index.html');
  assert(html.includes('./assets/img/logo-ms.jpg'), 'Logo oficial logo-ms.jpg não referenciada em landing/index.html');
  assert(html.includes('./assets/img/hero-noc.jpg') && html.includes('./assets/img/about-condo.jpg') && html.includes('./assets/img/hardware-showcase.jpg'), 'Imagens proprietárias sob medida ausentes em landing/index.html');
  assert(!html.includes('unsplash.com'), 'landing/index.html não deve usar fotos genéricas de banco de imagens (Unsplash)');
  for (const imgRel of ['landing/assets/img/logo-ms.jpg', 'landing/assets/img/hero-noc.jpg', 'landing/assets/img/about-condo.jpg', 'landing/assets/img/hardware-showcase.jpg', 'app/assets/img/logo-ms.jpg']) {
    assert(fs.existsSync(path.join(ROOT, imgRel)), `Asset visual obrigatório ausente: ${imgRel}`);
  }
  assert(html.includes('Sua segurança é o') && html.includes('nosso compromisso'), 'Headline oficial do Hero ausente');
  assert(html.includes('Sua tranquilidade é a nossa missão.'), 'Assinatura oficial ausente');
  assert(html.includes('Mais do que segurança, é tranquilidade!') && html.includes('Tecnologia, monitoramento e pessoas trabalhando por você!'), 'Slogans oficiais ausentes');
  assert(html.includes('Condomínios Verticais e Horizontais') && html.includes('Empresas &amp; Comércios') && html.includes('Residências &amp; Casas'), '3 Segmentos dedicados ausentes');
  assert(html.includes('Sistemas de Câmeras de Segurança (CFTV 24h)') && html.includes('Reconhecimento Facial &amp; Controle de Acesso') && html.includes('Portaria Remota Inteligente') && html.includes('Automatizadores de Portões &amp; Motores') && html.includes('Fechaduras Digitais &amp; Eletromagnéticas') && html.includes('Instalação, Manutenção &amp; Centrais de Alarme'), 'Catálogo completo de 6 soluções incompleto');
  assert(html.includes('Intelbras') && html.includes('PPA') && html.includes('Control iD'), 'Faixa de marcas homologadas ausente');
  assert(html.includes('id="faq"') && html.includes('id="floating-whatsapp-btn"') && html.includes('id="scroll-to-top-btn"') && html.includes('id="whatsapp-bubble"') && html.includes('id="admin-app-link"'), 'FAQ, Scroll-to-Top, balão WhatsApp ou acesso Admin ausente');
  assert(!html.includes('Especialistas em Segurança Eletrônica em Brasília e DF') && !html.includes('Diagnóstico Sem Compromisso'), 'Eyebrow pills decorativos acima de títulos não devem existir na Landing Page');
  assert(html.includes('wa.me/5561985833734') && html.includes('(61) 98583-3734'), 'WhatsApp oficial (61) 98583-3734 ausente');
  assert(html.includes('mssolucoes.oficialdf@gmail.com') && html.includes('@mssolucoes.oficialdf'), 'E-mail ou Instagram oficial ausente');
  assert(html.includes('Óptima Tecnologia') && html.includes('https://www.optimati.com.br'), 'Créditos Óptima Tecnologia ausentes no rodapé');
  assert(!html.includes('(www.optimati.com.br)') && !html.includes('www.optimati.com.br •'), 'URL escrita www.optimati.com.br não deve aparecer no texto visível do rodapé de landing/index.html');
  assert(html.includes('href="./termos.html"') && html.includes('href="./privacidade.html"'), 'Links para termos.html e privacidade.html ausentes no rodapé da Landing Page');
  const privHtml = readFile('landing/privacidade.html');
  const termosHtml = readFile('landing/termos.html');
  assert(privHtml.includes('LGPD') && !privHtml.includes('<style') && !/<script(?![^>]*src=)/i.test(privHtml), 'landing/privacidade.html inválida ou com inline CSS/JS');
  assert(termosHtml.includes('Óptima Tecnologia') && !termosHtml.includes('<style') && !/<script(?![^>]*src=)/i.test(termosHtml), 'landing/termos.html inválida ou com inline CSS/JS');
});

test('2. Direção de Arte & Zero Emojis', 'Zero emojis Unicode em landing/ e app/ (100% ícones vetoriais Lucide / SVG)', () => {
  const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2300}-\u{23FF}]/gu;
  const walk = (dir) => {
    let out = [];
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, ent.name);
      if (ent.isDirectory()) out = out.concat(walk(p));
      else if (/\.(html|js|css|php)$/i.test(ent.name)) out.push(p);
    }
    return out;
  };
  for (const folder of ['landing', 'app']) {
    for (const full of walk(path.join(ROOT, folder))) {
      const content = fs.readFileSync(full, 'utf8');
      const found = content.match(emojiRe);
      assert(!found, `Emoji Unicode encontrado (${found ? found.join(' ') : ''}) em ${path.relative(ROOT, full)}`);
    }
  }
});

test('2. Landing Page (/landing)', 'Suporte Dual-Theme e Separação Estrita HTML/CSS/JS em /landing/assets/', () => {
  const html = readFile('landing/index.html');
  const css = readFile('landing/assets/css/styles.css');
  const constJs = readFile('landing/assets/js/constants.js');
  const themeJs = readFile('landing/assets/js/modules/theme.js');
  const navJs = readFile('landing/assets/js/modules/navigation.js');
  const widgetsJs = readFile('landing/assets/js/modules/widgets.js');
  const appJs = readFile('landing/assets/js/app.js');

  assert(!html.includes('<style'), 'landing/index.html não deve conter blocos <style> inline');
  assert(!/<script(?![^>]*src=)/i.test(html), 'landing/index.html não deve conter blocos <script> inline sem src');
  assert(css.includes('html:not(.dark)') && css.includes('stroke-width: 1.75'), 'Regras CSS de Modo Claro ou Lucide stroke-width: 1.75 ausentes em landing/assets/css/styles.css');
  assert(constJs.includes('LANDING_CONSTANTS'), 'LANDING_CONSTANTS ausente em landing/assets/js/constants.js');
  assert(themeJs.includes('LandingThemeModule'), 'LandingThemeModule ausente em landing/assets/js/modules/theme.js');
  assert(navJs.includes('LandingNavigationModule'), 'LandingNavigationModule ausente em landing/assets/js/modules/navigation.js');
  assert(widgetsJs.includes('LandingWidgetsModule') && widgetsJs.includes('scroll-to-top-btn') && widgetsJs.includes('whatsapp-bubble'), 'LandingWidgetsModule (Scroll-to-Top + Balão WhatsApp) ausente em landing/assets/js/modules/widgets.js');
  assert(appJs.includes('window.toggleLandingTheme'), 'window.toggleLandingTheme ausente em landing/assets/js/app.js');

  // Valida as 15 mensagens aleatórias do balão WhatsApp
  const sandbox = { window: {}, document: { documentElement: { classList: { add: () => {}, remove: () => {} } } }, localStorage: { getItem: () => null } };
  vm.createContext(sandbox);
  vm.runInContext(constJs, sandbox);
  const msgs = sandbox.window.LANDING_CONSTANTS && sandbox.window.LANDING_CONSTANTS.WHATSAPP_BUBBLE_MESSAGES;
  assert(Array.isArray(msgs) && msgs.length === 15, `Esperado exatamente 15 mensagens no balão WhatsApp, encontrado: ${msgs ? msgs.length : 0}`);
});

// ============================================================================
// 3. TESTES DO BACKEND MYSQL HOSTINGER (/app/api.php)
// ============================================================================
test('3. Backend MySQL (/app/api.php)', 'Auto-criação das 6 tabelas MySQL via PDO (CREATE TABLE IF NOT EXISTS)', () => {
  const php = readFile('app/api.php');
  assert(php.includes('CREATE TABLE IF NOT EXISTS ms_appointments'), 'DDL ms_appointments ausente');
  assert(php.includes('CREATE TABLE IF NOT EXISTS ms_app_settings'), 'DDL ms_app_settings ausente');
  assert(php.includes('CREATE TABLE IF NOT EXISTS ms_push_subscriptions'), 'DDL ms_push_subscriptions ausente');
  assert(php.includes('CREATE TABLE IF NOT EXISTS ms_quotes'), 'DDL ms_quotes (Orçamentos) ausente');
  assert(php.includes('CREATE TABLE IF NOT EXISTS ms_transactions'), 'DDL ms_transactions (Faturamento) ausente');
  assert(php.includes('CREATE TABLE IF NOT EXISTS ms_clients'), 'DDL ms_clients (Cliente/CRM) ausente');
});

test('3. Backend MySQL (/app/api.php)', 'Endpoints REST, 2FA TOTP RFC 6238, Backup Snapshot e criptografia WebPush VAPID implementados', () => {
  const php = readFile('app/api.php');
  const requiredActions = [
    'auth_status', 'setup_admin', 'login', 'verify_2fa', '2fa_setup_start', '2fa_setup_confirm',
    '2fa_regenerate_codes', '2fa_disable', 'change_password',
    'ping', 'get_vapid_key', 'subscribe_push', 'test_push',
    'load', 'export_backup', 'save_state', 'upsert_appointment', 'delete_appointment', 'reset_all_data'
  ];
  for (const act of requiredActions) {
    assert(php.includes(`$action === '${act}'`), `Endpoint ?action=${act} ausente em api.php`);
  }
  assert(php.includes('password_hash(') && php.includes('password_verify('), 'Autenticação segura com password_hash/password_verify ausente em api.php');
  assert(php.includes('requireAdminAuth(') && php.includes('verifyPreAuthToken(') && php.includes('verifyTotpCode('), 'Proteção requireAdminAuth / 2FA TOTP ausente em api.php');
  assert(php.includes("unset(\n        \$settings['adminPassword']") || php.includes("totpSecret"), 'Sanitização de segredos 2FA ausente em sanitizeSettingsPayload');
  assert(php.includes('aes-128-gcm') && php.includes('prime256v1'), 'Criptografia WebPush VAPID ausente em api.php');
  assert(fs.existsSync(path.join(ROOT, 'app/config.example.php')), 'Template app/config.example.php ausente');
});

test('3. Segurança & Higiene do Repositório', 'Zero credenciais hardcoded, senhas padrão ou nomes reais de banco expostos no código/docs', () => {
  const forbiddenPatterns = [
    { label: 'prefixo real de banco Hostinger (u<digits>_...)', regex: /\bu\d{6,}_[a-z0-9_]+/i },
    { label: 'constante DEFAULT_ADMIN_PASS', regex: /\bDEFAULT_ADMIN_PASS\b/ },
    { label: 'constante FALLBACK_ADMIN_PASS', regex: /\bFALLBACK_ADMIN_PASS\b/ },
    { label: 'dica de senha padrão no README/HTML', regex: /Senha Padr[aã]o de Administrador|Padr[aã]o inicial:/i }
  ];

  const filesToAudit = [
    'README.md',
    'app/api.php',
    'app/config.example.php',
    'app/index.html',
    'app/assets/js/constants.js',
    'app/assets/js/storage.js',
    'app/assets/js/app.js',
    'app/assets/js/modules/auth.js',
    'docs/ARCHITECTURE.md',
    'docs/SPEC.md',
    'docs/arquitetura/01-contexto-c4.md',
    'docs/arquitetura/03-sequencia-fluxos.md',
    'docs/arquitetura/04-modelo-dados-der.md',
    'docs/arquitetura/img/01-contexto-c4.svg',
    'docs/arquitetura/img/03-sequencia-fluxos.svg',
    'docs/arquitetura/img/04-modelo-dados-der.svg',
    'scripts/generate-architecture-diagrams.mjs',
    'specs/001-ms-solucoes-agenda/spec.md'
  ];

  for (const rel of filesToAudit) {
    const content = readFile(rel);
    for (const rule of forbiddenPatterns) {
      assert(!rule.regex.test(content), `Vazamento detectado (${rule.label}) em ${rel}`);
    }
  }

  // Garante que api.php não contém valores literais hardcoded para DB ou chave privada VAPID
  const apiPhp = readFile('app/api.php');
  assert(!/\$db_pass\s*=\s*getenv\([^)]+\)\s*\?:\s*'[^']+'/i.test(apiPhp), 'Senha MySQL hardcoded detectada em app/api.php');
  assert(!/\$vapidPrivateKey\s*=\s*'[A-Za-z0-9_-]{20,}'/i.test(apiPhp), 'Chave privada VAPID hardcoded detectada em app/api.php');
  assert(!fs.existsSync(path.join(ROOT, 'app-deploy.zip')), 'Pacote app-deploy.zip não deve ser versionado no repositório');
});

// ============================================================================
// 4. TESTES DE VERSIONAMENTO SEMVER & MÓDULOS JS DO WEBAPP (/app/assets/js/)
// ============================================================================
test('4. SemVer & Módulos JS', 'Versionamento Semântico MAJOR.MINOR.PATCH válido em constants.js', () => {
  const code = readFile('app/assets/js/constants.js');
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);

  const C = sandbox.window.APP_CONSTANTS;
  assert(C && typeof C === 'object', 'APP_CONSTANTS não exportado em window');
  assert(/^\d+\.\d+\.\d+$/.test(C.VERSION), `Formato SemVer inválido: ${C.VERSION}`);
  assert(C.SEMVER && typeof C.SEMVER.MAJOR === 'number' && typeof C.SEMVER.MINOR === 'number' && typeof C.SEMVER.PATCH === 'number', 'Objeto SEMVER {MAJOR, MINOR, PATCH} ausente');
  assert(`${C.SEMVER.MAJOR}.${C.SEMVER.MINOR}.${C.SEMVER.PATCH}` === C.VERSION, 'Inconsistência entre SEMVER e VERSION');
  assert(Array.isArray(C.CHANGELOG) && C.CHANGELOG.length >= 3, 'CHANGELOG SemVer incompleto');
  assert(Array.isArray(C.DF_REGIONS) && C.DF_REGIONS.length >= 10, 'Lista DF_REGIONS incompleta');
  assert(Array.isArray(C.DEFAULT_SERVICES) && C.DEFAULT_SERVICES.length >= 6, 'Catálogo DEFAULT_SERVICES incompleto');
});

test('4. SemVer & Módulos JS', 'Validação sintática e estrutural de todos os 17 arquivos JavaScript do WebApp', () => {
  const jsFiles = [
    'app/assets/js/constants.js',
    'app/assets/js/storage.js',
    'app/assets/js/audio.js',
    'app/assets/js/modules/totp.js',
    'app/assets/js/modules/auth.js',
    'app/assets/js/modules/services.js',
    'app/assets/js/modules/appointments.js',
    'app/assets/js/modules/dashboard.js',
    'app/assets/js/modules/intelligence.js',
    'app/assets/js/modules/quotes.js',
    'app/assets/js/modules/finance.js',
    'app/assets/js/modules/clients.js',
    'app/assets/js/modules/alarms.js',
    'app/assets/js/modules/push.js',
    'app/assets/js/modules/reports.js',
    'app/assets/js/modules/ui.js',
    'app/assets/js/app.js'
  ];

  for (const rel of jsFiles) {
    const src = readFile(rel);
    // Verifica compilação sintática limpa na V8 engine
    new vm.Script(src, { filename: rel });
  }
});

test('4. SemVer & Módulos JS', 'Módulo TotpModule (2FA RFC 6238 vetor oficial + Base32 + QR Code local + Backup Codes) funcional', () => {
  const totpCode = readFile('app/assets/js/modules/totp.js');
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(totpCode, sandbox);

  const T = sandbox.window.TotpModule;
  assert(T && typeof T === 'object', 'TotpModule não exposto no window');

  // Vetor oficial RFC 6238 SHA-1: segredo ASCII "12345678901234567890" -> Base32 "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"
  const rfcSecret = T.base32Encode(Buffer.from('12345678901234567890', 'ascii'));
  assert(rfcSecret === 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', `Base32 RFC 6238 incorreto: ${rfcSecret}`);
  assert(T.computeTotpCode(rfcSecret, 1, 8) === '94287082', 'Vetor oficial RFC 6238 (T=59s, 8 dígitos) falhou');
  assert(T.computeTotpCode(rfcSecret, 1, 6) === '287082', 'Vetor oficial RFC 6238 (T=59s, 6 dígitos) falhou');
  assert(T.verifyTotpCode(rfcSecret, '287082', 0, 59).valid === true, 'verifyTotpCode falhou para código válido');
  assert(T.verifyTotpCode(rfcSecret, '000000', 0, 59).valid === false, 'verifyTotpCode aceitou código inválido');

  const codes = T.generateBackupCodes(8);
  assert(codes.length === 8 && /^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(codes[0]), 'Geração de 8 códigos de recuperação falhou');

  const uri = T.buildOtpAuthUri(rfcSecret, 'Admin', 'MS Solucoes');
  const qrMatrix = T.buildQrMatrix(uri);
  assert(Array.isArray(qrMatrix) && qrMatrix.length >= 29 && qrMatrix.length === qrMatrix[0].length, 'Gerador local de matriz QR Code falhou');
});

test('4. SemVer & Módulos JS', 'Módulo ClientsModule (CRM WhatsApp, Follow-up, Manutenção 90d, Looker Studio) + Backup 360º funcionais', () => {
  const constCode = readFile('app/assets/js/constants.js');
  const storageCode = readFile('app/assets/js/storage.js');
  const clientsCode = readFile('app/assets/js/modules/clients.js');
  const store = {};
  const sandbox = {
    window: {},
    document: { getElementById: () => null, querySelectorAll: () => [], documentElement: { classList: { add: () => {}, remove: () => {} } } },
    localStorage: { getItem: (k) => store[k] || null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } },
    AudioService: { playClickSound: () => {}, playSuccessSound: () => {} },
    fetch: () => Promise.resolve({ ok: true, json: () => Promise.resolve({ success: true }) }),
    URL
  };
  vm.createContext(sandbox);
  vm.runInContext(constCode, sandbox);
  sandbox.APP_CONSTANTS = sandbox.window.APP_CONSTANTS;
  vm.runInContext(storageCode, sandbox);
  sandbox.StorageManager = sandbox.window.StorageManager;
  vm.runInContext(clientsCode, sandbox);

  const C = sandbox.window.ClientsModule;
  assert(C && typeof C === 'object', 'ClientsModule não exposto no window');
  const state = sandbox.StorageManager.loadState();
  assert(Array.isArray(state.clients) && state.clients.length >= 5, 'Seed inicial de clientes/leads ausente no StorageManager');

  const metrics = C.calculateMetrics(state.clients, sandbox.StorageManager.getTodayKey());
  assert(metrics.totalCount >= 5 && metrics.followUpDueCount >= 1 && metrics.maintenanceDueCount >= 1, 'Cálculo de métricas de follow-up e manutenção falhou');

  const sug = C.getSuggestedContactAction(state.clients[1], sandbox.StorageManager.getTodayKey());
  assert(sug && sug.type === 'maintenance' && sug.whatsappMessage.includes('manutenção preventiva'), 'Motor de sugestão inteligente de manutenção/limpeza falhou');

  const validLooker = C.sanitizeLookerUrl('https://lookerstudio.google.com/reporting/abc-123/page/p1');
  assert(validLooker.includes('lookerstudio.google.com'), 'sanitizeLookerUrl rejeitou URL oficial do Looker Studio');
  assert(C.toLookerEmbedUrl(validLooker).includes('/embed/reporting/'), 'Conversão para URL embed do Looker Studio falhou');
  assert(C.sanitizeLookerUrl('javascript:alert(1)') === '', 'sanitizeLookerUrl não bloqueou URL insegura');

  // Testa Backup 360º (exportação + prévia + restauração completa incluindo transactions e clients)
  const rawBackup = sandbox.StorageManager.exportBackupJson(state);
  const preview = sandbox.StorageManager.previewBackupJson(rawBackup);
  assert(preview.valid && preview.counts.transactions >= 6 && preview.counts.clients >= 5, 'Backup 360º não incluiu Faturamento ou Clientes');
  const emptyState = { appointments: [], quotes: [], transactions: [], clients: [], deletedIds: [], settings: {} };
  const imported = sandbox.StorageManager.importBackupJson(rawBackup, emptyState);
  assert(imported.success && emptyState.transactions.length >= 6 && emptyState.clients.length >= 5, 'Restauração de Backup 360º falhou');
});

test('4. SemVer & Módulos JS', 'Módulo QuotesModule (Orçamentos 360º, Kits Rápidos, Cálculo Implantação + Mensalidade NOC, PDF e PNG) funcional', () => {
  const constCode = readFile('app/assets/js/constants.js');
  const storageCode = readFile('app/assets/js/storage.js');
  const quotesCode = readFile('app/assets/js/modules/quotes.js');
  const sandbox = {
    window: {},
    document: { getElementById: () => null, querySelectorAll: () => [], documentElement: { classList: { add: () => {}, remove: () => {} } } },
    localStorage: { getItem: () => null, setItem: () => {} },
    AudioService: { playClickSound: () => {}, playSuccessSound: () => {} },
    fetch: () => Promise.resolve({ ok: true, json: () => Promise.resolve({ success: true }) })
  };
  vm.createContext(sandbox);
  vm.runInContext(constCode, sandbox);
  sandbox.APP_CONSTANTS = sandbox.window.APP_CONSTANTS;
  vm.runInContext(storageCode, sandbox);
  sandbox.StorageManager = sandbox.window.StorageManager;
  vm.runInContext(quotesCode, sandbox);

  const Q = sandbox.window.QuotesModule;
  assert(Q && typeof Q === 'object', 'QuotesModule não exposto no window');
  assert(Array.isArray(sandbox.APP_CONSTANTS.DEFAULT_QUOTE_ITEMS) && sandbox.APP_CONSTANTS.DEFAULT_QUOTE_ITEMS.length >= 6, 'Kits pré-cadastrados DEFAULT_QUOTE_ITEMS ausentes em constants.js');

  assert(typeof Q.updateDraftItemCost === 'function', 'updateDraftItemCost ausente no QuotesModule');

  const totals = Q.calculateTotals([
    { name: 'Kit Portaria', qty: 1, unitPrice: 4800, unitCost: 2600, billingType: 'one_time' },
    { name: 'Leitor Facial', qty: 2, unitPrice: 1490, unitCost: 820, billingType: 'one_time' },
    { name: 'Mensalidade NOC', qty: 1, unitPrice: 690, unitCost: 140, billingType: 'monthly' }
  ], 280);

  assert(totals.subtotal === 7780, `Subtotal esperado 7780, obtido ${totals.subtotal}`);
  assert(totals.discount === 280, `Desconto esperado 280, obtido ${totals.discount}`);
  assert(totals.totalValue === 7500, `Total esperado 7500, obtido ${totals.totalValue}`);
  assert(totals.monthlyFee === 690, `Mensalidade esperada 690, obtida ${totals.monthlyFee}`);
  assert(totals.costTotal === 4240, `Custo interno esperado 4240, obtido ${totals.costTotal}`);
  assert(totals.estimatedProfit === 3260, `Lucro estimado esperado 3260, obtido ${totals.estimatedProfit}`);
  assert(Math.abs(totals.profitMarginPct - 43.5) < 0.2, `Margem esperada ~43.5%, obtida ${totals.profitMarginPct}`);

  const state = sandbox.StorageManager.loadState();
  assert(Array.isArray(state.quotes) && state.quotes.length >= 3, 'Seed de orçamentos iniciais ausente no StorageManager');
  const filtered = Q.getFilteredQuotes(state);
  assert(filtered.length === state.quotes.length, 'getFilteredQuotes falhou ao listar todos os orçamentos');
});

test('4. SemVer & Módulos JS', 'Módulo FinanceModule (Faturamento, Lucro Líquido, Margem, Atrasados, Curvas Duplas, Gauge e Recibo PDF) funcional', () => {
  const constCode = readFile('app/assets/js/constants.js');
  const storageCode = readFile('app/assets/js/storage.js');
  const financeCode = readFile('app/assets/js/modules/finance.js');
  const sandbox = {
    window: {},
    document: { getElementById: () => null, querySelectorAll: () => [], documentElement: { classList: { add: () => {}, remove: () => {} } } },
    localStorage: { getItem: () => null, setItem: () => {} },
    AudioService: { playClickSound: () => {}, playSuccessSound: () => {} },
    fetch: () => Promise.resolve({ ok: true, json: () => Promise.resolve({ success: true }) })
  };
  vm.createContext(sandbox);
  vm.runInContext(constCode, sandbox);
  sandbox.APP_CONSTANTS = sandbox.window.APP_CONSTANTS;
  vm.runInContext(storageCode, sandbox);
  sandbox.StorageManager = sandbox.window.StorageManager;
  vm.runInContext(financeCode, sandbox);

  const F = sandbox.window.FinanceModule;
  assert(F && typeof F === 'object', 'FinanceModule não exposto no window');
  const summary = F.calculateSummary([
    { id: 't1', kind: 'income', amount: 5000, status: 'paid', dueDate: '2026-12-05', paidDate: '2026-12-05' },
    { id: 't2', kind: 'income', amount: 1500, status: 'pending', dueDate: '2026-12-01', paidDate: '' },
    { id: 't3', kind: 'expense', amount: 1200, status: 'paid', dueDate: '2026-12-04', paidDate: '2026-12-04' }
  ], 'month', '2026-12-09');

  assert(summary.receivedTotal === 5000, `Recebido esperado 5000, obtido ${summary.receivedTotal}`);
  assert(summary.pendingTotal === 1500 && summary.overdueCount === 1, 'Cálculo de A Receber / Atrasados falhou');
  assert(summary.expenseTotal === 1200, `Despesas esperadas 1200, obtido ${summary.expenseTotal}`);
  assert(summary.netProfit === 3800, `Lucro líquido esperado 3800, obtido ${summary.netProfit}`);
  assert(summary.marginPct === 76, `Margem esperada 76%, obtido ${summary.marginPct}`);

  const state = sandbox.StorageManager.loadState();
  assert(Array.isArray(state.transactions) && state.transactions.length >= 6, 'Seed financeiro inicial ausente em StorageManager');

  // Testa lançamento automático duplo (Receita + Custo Previsto) sem duplicidade ao aprovar orçamento
  const testQuote = {
    id: 'quo_test_profit_01',
    code: 'PROP-2026-9999',
    clientName: 'Condomínio Teste DF',
    serviceType: 'Portaria Remota',
    regionDf: 'Asa Sul',
    totalValue: 6000,
    costTotal: 3200,
    items: [{ name: 'Kit Teste', qty: 1, unitPrice: 6000, unitCost: 3200, billingType: 'one_time' }]
  };
  const beforeLen = state.transactions.length;
  F.syncFromQuote(state, testQuote);
  assert(state.transactions.length === beforeLen + 2, `Esperado +2 lançamentos (Receita + Custo), obtido ${state.transactions.length - beforeLen}`);
  const revTx = state.transactions.find(t => t.id === 'tx_quo_quo_test_profit_01');
  const costTx = state.transactions.find(t => t.id === 'tx_quo_cost_quo_test_profit_01');
  assert(revTx && revTx.kind === 'income' && revTx.amount === 6000, 'Receita automática do orçamento inválida');
  assert(costTx && costTx.kind === 'expense' && costTx.amount === 3200 && costTx.category === 'Compra de Equipamentos', 'Custo previsto automático do orçamento inválido');
  F.syncFromQuote(state, testQuote);
  assert(state.transactions.length === beforeLen + 2, 'syncFromQuote duplicou lançamentos ao ser chamado novamente');
});

test('4. SemVer & Módulos JS', 'Módulo ReportsModule (Backup PDF + Card Visual PNG + Nota OS PDF) funcional', () => {
  const reportsCode = readFile('app/assets/js/modules/reports.js');
  const sandbox = { window: {}, document: {}, navigator: {} };
  vm.createContext(sandbox);
  vm.runInContext(reportsCode, sandbox);

  const R = sandbox.window.ReportsModule;
  assert(R && typeof R === 'object', 'ReportsModule não exposto no window');
  const expectedFns = [
    'exportScheduleBackupPdf',
    'openClientVoucherModal',
    'closeClientVoucherModal',
    'downloadVoucherPng',
    'copyVoucherImageAndOpenWhatsApp',
    'shareVoucherViaWhatsApp',
    'downloadClientOrderPdf'
  ];
  for (const fnName of expectedFns) {
    assert(typeof R[fnName] === 'function', `Método ReportsModule.${fnName} ausente`);
  }
});

// ============================================================================
// 5. TESTES DE INTERFACE PWA, SERVICE WORKER & PACOTES DE DEPLOY HOSTINGER
// ============================================================================
test('4. SemVer & Módulos JS', 'Módulo DashboardModule (4 KPIs + 3 Gráficos Analíticos + Tira 7 Dias + RAs DF) funcional', () => {
  const dashCode = readFile('app/assets/js/modules/dashboard.js');
  const sandbox = { window: {}, document: {} };
  vm.createContext(sandbox);
  vm.runInContext(dashCode, sandbox);

  const D = sandbox.window.DashboardModule;
  assert(D && typeof D === 'object', 'DashboardModule não exposto no window');
  assert(typeof D.updateKPIs === 'function', 'updateKPIs ausente');
  assert(typeof D.renderWeekStrip === 'function', 'renderWeekStrip ausente');
  assert(typeof D.renderRegionSummary === 'function', 'renderRegionSummary ausente');
  assert(typeof D.buildSparklineSvg === 'function', 'buildSparklineSvg ausente no DashboardModule');
  assert(typeof D.renderRouteAssistant === 'function', 'renderRouteAssistant (Assistente de Rota) ausente no DashboardModule');
  const svgOut = D.buildSparklineSvg([1, 3, 2, 5], '#00B4D8', '#3A86FF', 'test-spark', false);
  assert(svgOut.includes('<svg') && svgOut.includes('spark-line-anim'), 'buildSparklineSvg não retornou SVG animado válido');
  assert(typeof D.renderAnalyticsCharts === 'function', 'renderAnalyticsCharts (Gráficos do Dashboard) ausente');
});

test('4. SemVer & Módulos JS', 'Módulo IntelligenceModule (Central de Inteligência: Como Agir & Prever) funcional', () => {
  const constCode = readFile('app/assets/js/constants.js');
  const storageCode = readFile('app/assets/js/storage.js');
  const intelCode = readFile('app/assets/js/modules/intelligence.js');
  const sandbox = {
    window: {},
    document: { getElementById: () => null, documentElement: { classList: { add: () => {}, remove: () => {} } } },
    localStorage: { getItem: () => null, setItem: () => {} },
    fetch: () => Promise.resolve({ ok: true, json: () => Promise.resolve({ success: true }) })
  };
  vm.createContext(sandbox);
  vm.runInContext(constCode, sandbox);
  vm.runInContext(storageCode, sandbox);
  sandbox.StorageManager = sandbox.window.StorageManager;
  vm.runInContext(intelCode, sandbox);

  const I = sandbox.window.IntelligenceModule;
  assert(I && typeof I === 'object', 'IntelligenceModule não exposto no window');
  assert(typeof I.analyzeOperationalIntelligence === 'function', 'analyzeOperationalIntelligence ausente');
  assert(typeof I.renderIntelligenceCenter === 'function', 'renderIntelligenceCenter ausente');

  const sampleState = sandbox.StorageManager.loadState();
  const report = I.analyzeOperationalIntelligence(sampleState);
  assert(typeof report.score === 'number' && report.score >= 60, 'Score operacional preditivo inválido');
  assert(typeof report.projectedRevenue === 'number', 'Projeção de receita ausente');
  assert(typeof report.bestFreeSlot === 'string', 'Janela livre recomendada ausente');
});

test('5. PWA & Deploy Hostinger', 'Interface app/index.html contém Gráficos, Central de Inteligência, Responsividade Mobile, Créditos Óptima e zero inline CSS/JS', () => {
  const html = readFile('app/index.html');
  const css = readFile('app/assets/css/styles.css');
  const uiJs = readFile('app/assets/js/modules/ui.js');
  assert(!html.includes('<style'), 'app/index.html não deve conter blocos <style> inline');
  assert(!/<script(?![^>]*src=)/i.test(html), 'app/index.html não deve conter blocos <script> inline sem src');
  assert(html.includes('id="login-screen"'), 'Tela de Login Único Admin ausente');
  assert(html.includes('id="analytics-dashboard-section"'), 'Seção de Gráficos do Dashboard ausente');
  assert(html.includes('id="intelligence-center-section"') && html.includes('id="intelligence-cards-grid"'), 'Seção Central de Inteligência (Como Agir & Prever) ausente em app/index.html');
  assert(html.includes('id="chart-weekly-bars"') && html.includes('id="chart-services-donut"') && html.includes('id="chart-status-funnel"'), 'Containers dos 3 gráficos ausentes em app/index.html');
  assert(html.includes('Óptima Tecnologia') && html.includes('https://www.optimati.com.br'), 'Créditos e link Óptima Tecnologia ausentes no rodapé do WebApp');
  assert(!html.includes('www.optimati.com.br •'), 'URL escrita www.optimati.com.br não deve aparecer no texto visível do rodapé de app/index.html');
  assert(uiJs.includes('min-w-0') && uiJs.includes('break-words') && uiJs.includes('grid-cols-2'), 'Classes de contenção responsiva mobile ausentes em ui.js');
  assert(html.includes('id="app-top-navbar"') && html.includes('id="app-mobile-bottom-nav"'), 'Navbar Desktop e Bottom Bar Mobile de módulos ausentes em app/index.html');
  assert(html.includes('window.switchAppTab(\'agenda\')') && html.includes('window.switchAppTab(\'quotes\')') && html.includes('window.switchAppTab(\'dashboard\')') && html.includes('window.switchAppTab(\'intelligence\')') && html.includes('window.switchAppTab(\'catalog\')'), 'Abas de navegação dos 5 módulos (incluindo Orçamentos) ausentes em app/index.html');
  assert(html.includes('id="quotes-module-section"') && html.includes('id="quote-modal"') && html.includes('id="quote-modal-body"') && html.includes('id="quote-preview-modal"') && html.includes('id="custom-qitem-cost"') && html.includes('id="quote-summary-cost"') && html.includes('id="quote-summary-profit"') && html.includes('id="quote-summary-margin"'), 'Seção, modais ou painel interno de Custo/Lucro do Módulo de Orçamentos ausentes em app/index.html');
  assert(html.includes('id="finance-module-section"') && html.includes('id="transaction-modal"') && html.includes('id="finance-cashflow-chart"') && html.includes('id="finance-margin-payment-chart"') && html.includes("window.switchAppTab('finance')"), 'Módulo de Faturamento, gráficos exclusivos ou modal financeiro ausentes em app/index.html');
  assert(html.includes('id="clients-module-section"') && html.includes('id="client-modal"') && html.includes('id="looker-studio-iframe"') && html.includes("window.switchAppTab('clients')") && html.includes('grid-cols-6'), 'Módulo Cliente, Looker Studio embutido ou Dock Mobile com 6 itens ausente em app/index.html');
  assert(html.includes('id="login-step-2fa"') && html.includes('id="login-2fa-code"') && html.includes('id="settings-2fa-section"') && html.includes('id="twofa-qr-canvas"') && html.includes('id="settings-backup-section"') && html.includes('id="backup-restore-file-input"'), 'Interface 2FA TOTP ou Backup 360º/Restauração ausente em app/index.html');
  assert(html.includes('id="mobile-menu-btn"') && html.includes('id="mobile-drawer-menu"') && html.includes('← Voltar para Agenda'), 'Menu Mobile no topo e botões Voltar ausentes em app/index.html');
  assert(uiJs.includes('switchTab') && uiJs.includes('initTabs'), 'Funções de roteamento de abas switchTab/initTabs ausentes em ui.js');
  assert(html.includes('id="client-voucher-modal"'), 'Modal de Comprovante do Cliente ausente');
  assert(html.includes('window.exportAgendaBackupPdf()'), 'Botão de Backup da Agenda em PDF ausente');
  assert(css.includes('html:not(.dark)'), 'Estilos de Modo Claro ausentes em styles.css');
});

test('5. PWA & Deploy Hostinger', 'Design System Apple Liquid Glass (Etapas 1 e 2: Floating Pill Header, Dock Mobile, Login Halo, Timeline & Modais) ativo', () => {
  const landingCss = readFile('landing/assets/css/styles.css');
  const appCss = readFile('app/assets/css/styles.css');
  const appHtml = readFile('app/index.html');
  const uiJs = readFile('app/assets/js/modules/ui.js');
  const dashJs = readFile('app/assets/js/modules/dashboard.js');

  for (const [label, css] of [['landing/assets/css/styles.css', landingCss], ['app/assets/css/styles.css', appCss]]) {
    assert(css.includes('#040A12'), `Fundo principal #040A12 ausente em ${label}`);
    assert(css.includes('blur(24px) saturate(160%)'), `Backdrop Liquid Glass blur(24px) saturate(160%) ausente em ${label}`);
    assert(css.includes('rgba(255, 255, 255, 0.72)'), `Vidro fosco branco leitoso do Modo Claro ausente em ${label}`);
    assert(css.includes('.btn-glass-primary') && css.includes('.btn-glass-secondary'), `Classes de botões Liquid Glass ausentes em ${label}`);
    assert(css.includes('prefers-reduced-motion') && css.includes('prefers-reduced-transparency'), `Media queries de acessibilidade Apple ausentes em ${label}`);
  }

  assert(appHtml.includes('id="kpi-spark-day"') && appHtml.includes('id="kpi-spark-revenue"') && appHtml.includes('id="quote-spark-pipeline"') && appHtml.includes('id="quote-spark-mrr"'), 'Containers de gráficos sparkline nos KPIs ausentes em app/index.html');
  assert(appHtml.includes('id="app-sidebar"') && appHtml.includes('id="sidebar-collapse-btn"') && appHtml.includes('id="route-assistant-card"') && appHtml.includes('mobile-glass-dock'), 'Sidebar retrátil, Assistente de Rota ou Mobile Glass Dock ausente em app/index.html');
  assert(appHtml.includes('viewport-fit=cover') && !appHtml.includes('user-scalable=no') && appHtml.includes('100dvh'), 'Configuração Mobile PWA Nativa (viewport-fit=cover, 100dvh, sem user-scalable=no) ausente em app/index.html');
  assert(appCss.includes('safe-area-inset-bottom') && appCss.includes('pointer: coarse') && appCss.includes('overscroll-behavior: contain'), 'Regras CSS Mobile Nativo (safe areas, 16px touch input, overscroll) ausentes em app/assets/css/styles.css');
  assert(appHtml.includes('backdrop-blur-2xl') && appHtml.includes('Sua tranquilidade é a nossa missão.'), 'Login Liquid Glass / Floating Dock ausente em app/index.html');
  assert(!appHtml.includes('Acesso Restrito • Painel do Dono') && !appHtml.includes('app.mssolucoes.com.br') && appHtml.includes('lg:grid-cols-2') && appHtml.includes('Acesso Administrativo') && appHtml.includes('login-pass-toggle') && appHtml.includes('id="login-terms-link"'), 'Login split-screen 50/50 minimalista com link de Termos e sem app.mssolucoes.com.br ausente em app/index.html');
  assert(appCss.includes('stroke-width: 1.75'), 'Lucide stroke-width: 1.75 ausente em app/assets/css/styles.css');
  assert(uiJs.includes('timeline-stem') && dashJs.includes('ra-bar-fill'), 'Timeline da Agenda ou barras Logística DF ausentes em ui.js/dashboard.js');
});

test('5. PWA & Deploy Hostinger', 'Service Worker (app/sw.js) faz cache de todos os módulos locais existentes', () => {
  const sw = readFile('app/sw.js');
  assert(sw.includes('ms-solucoes-agenda-v1.18.0') && sw.includes('./assets/js/modules/finance.js') && sw.includes('./assets/js/modules/clients.js') && sw.includes('./assets/js/modules/totp.js'), 'CACHE_NAME ou módulos (finance/clients/totp) do Service Worker não estão sincronizados com SemVer v1.18.0');
  const localMatches = [...sw.matchAll(/'\.\/([^']+)'/g)].map(m => m[1]);
  assert(localMatches.length >= 18, 'Lista ASSETS_TO_CACHE incompleta no sw.js');
  for (const rel of localMatches) {
    const full = path.join(ROOT, 'app', rel);
    assert(fs.existsSync(full), `Asset listado no sw.js não existe em /app: ${rel}`);
  }
});

// ============================================================================
// RELATÓRIO FINAL
// ============================================================================
console.log('======================================================================');
console.log('🛡️  MS SOLUÇÕES EM SEGURANÇA — RELATÓRIO DE TESTES AUTOMATIZADOS');
console.log('======================================================================');
for (const r of results) {
  const icon = r.status === 'PASS' ? '✅ [PASS]' : '❌ [FAIL]';
  console.log(`${icon} (${r.category}) ${r.name}`);
  if (r.error) {
    console.log(`   ↳ Erro: ${r.error}`);
  }
}
console.log('----------------------------------------------------------------------');
console.log(`Total de Testes: ${results.length}  |  Aprovados: ${passed}  |  Falhas: ${failed}`);
console.log('======================================================================');

if (failed > 0) {
  process.exit(1);
}
