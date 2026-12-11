// assets/js/storage.js
// Gerenciador de Armazenamento Local (Offline-First) + Sincronização em Nuvem MySQL Hostinger
const StorageManager = (function() {
  const STORAGE_KEY = 'ms_solucoes_agenda_state_v1';
  const SESSION_KEY = 'ms_solucoes_admin_logged_in';
  const TOKEN_KEY = 'ms_solucoes_admin_token';
  const LOCAL_HASH_KEY = 'ms_solucoes_local_pass_hash';
  const LOCAL_2FA_KEY = 'ms_solucoes_local_2fa_v1';

  function sanitizeSettings(settings) {
    if (!settings || typeof settings !== 'object') return {};
    const copy = { ...settings };
    delete copy.adminPassword;
    delete copy.adminPasswordHash;
    delete copy.authSecret;
    delete copy.totpSecret;
    delete copy.pendingTotpSecret;
    delete copy.backupCodeHashes;
    delete copy.failed2faAttempts;
    delete copy.lockedUntil;
    return copy;
  }

  function getLocal2FAConfig() {
    try {
      const raw = localStorage.getItem(LOCAL_2FA_KEY);
      if (!raw) return { enabled: false, secret: '', backupHashes: [] };
      const parsed = JSON.parse(raw);
      return {
        enabled: Boolean(parsed && parsed.enabled && parsed.secret),
        secret: String((parsed && parsed.secret) || ''),
        backupHashes: Array.isArray(parsed && parsed.backupHashes) ? parsed.backupHashes : []
      };
    } catch (e) {
      return { enabled: false, secret: '', backupHashes: [] };
    }
  }

  function setLocal2FAConfig(cfg) {
    try {
      if (!cfg || !cfg.enabled) {
        localStorage.removeItem(LOCAL_2FA_KEY);
      } else {
        localStorage.setItem(LOCAL_2FA_KEY, JSON.stringify({
          enabled: true,
          secret: String(cfg.secret || ''),
          backupHashes: Array.isArray(cfg.backupHashes) ? cfg.backupHashes : []
        }));
      }
    } catch (e) {}
  }

  function getAuthToken() {
    try {
      return localStorage.getItem(TOKEN_KEY) || '';
    } catch (e) {
      return '';
    }
  }

  function setAuthToken(token) {
    try {
      if (token) {
        localStorage.setItem(TOKEN_KEY, token);
      } else {
        localStorage.removeItem(TOKEN_KEY);
      }
    } catch (e) {}
  }

  function getAuthHeaders() {
    const token = getAuthToken();
    if (!token) return {};
    return {
      'Authorization': `Bearer ${token}`,
      'X-Admin-Token': token
    };
  }

  function getLocalPassHash() {
    try {
      return localStorage.getItem(LOCAL_HASH_KEY) || '';
    } catch (e) {
      return '';
    }
  }

  function setLocalPassHash(hash) {
    try {
      if (hash) {
        localStorage.setItem(LOCAL_HASH_KEY, hash);
      } else {
        localStorage.removeItem(LOCAL_HASH_KEY);
      }
    } catch (e) {}
  }

  let currentSyncStatus = 'offline'; // 'synced' | 'syncing' | 'offline' | 'error'
  const syncListeners = [];

  function onSyncStatusChange(fn) {
    if (typeof fn === 'function') {
      syncListeners.push(fn);
      fn(currentSyncStatus);
    }
  }

  function notifySyncStatus(status, details) {
    currentSyncStatus = status;
    syncListeners.forEach(fn => {
      try { fn(status, details); } catch (e) {}
    });
  }

  function getTodayKey() {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function getOffsetDateKey(offsetDays) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function getDefaultSeedAppointments() {
    const today = getTodayKey();
    const tomorrow = getOffsetDateKey(1);
    const now = Date.now();
    return [
      {
        id: 'apt_seed_1',
        clientName: 'Condomínio Residencial Alvorada',
        contactName: 'Dr. Carlos Eduardo (Síndico)',
        phone: '61999991111',
        regionDf: 'Asa Sul',
        address: 'SQS 308 Bloco D - Asa Sul',
        serviceType: 'Portaria Remota — Vistoria & Projeto',
        dateKey: today,
        timeSlot: '09:30',
        durationMin: 90,
        technician: 'Gestor / Dono MS Soluções',
        price: 0,
        priority: 'alta',
        status: 'scheduled',
        notes: 'Vistoria completa das eclusas de pedestres, garagem e central de interfone IP.',
        updatedAt: now - 3600000
      },
      {
        id: 'apt_seed_2',
        clientName: 'Distribuidora Planalto Logística',
        contactName: 'Mariana Silveira (Diretora)',
        phone: '61999992222',
        regionDf: 'Taguatinga',
        address: 'QI 12 Lote 45 - Setor Industrial Taguatinga',
        serviceType: 'Controle de Acesso Facial & Biométrico',
        dateKey: today,
        timeSlot: '14:00',
        durationMin: 120,
        technician: 'Equipe Técnica 02 (Águas Claras & Taguatinga)',
        price: 2400,
        priority: 'normal',
        status: 'in_progress',
        notes: 'Homologação de 2 terminais faciais com anti-clonagem e integração LPR na doca.',
        updatedAt: now - 1800000
      },
      {
        id: 'apt_seed_3',
        clientName: 'Edifício Premiere Residence',
        contactName: 'Roberto Mendes (Conselho)',
        phone: '61999993333',
        regionDf: 'Águas Claras',
        address: 'Av. das Castanheiras Rua 24 Norte - Águas Claras',
        serviceType: 'Manutenção Preventiva Trimestral',
        dateKey: today,
        timeSlot: '16:30',
        durationMin: 90,
        technician: 'Equipe Tática 01 (Plano Piloto & Lagos)',
        price: 480,
        priority: 'normal',
        status: 'completed',
        notes: 'Teste de autonomia do banco de baterias do nobreak e limpeza das Speed Domes.',
        updatedAt: now - 900000
      },
      {
        id: 'apt_seed_4',
        clientName: 'Mansão Lago Sul QL 10',
        contactName: 'Sr. Henrique Vasconcelos',
        phone: '61999994444',
        regionDf: 'Lago Sul',
        address: 'SHIS QL 10 Conjunto 4 - Lago Sul',
        serviceType: 'Monitoramento CFTV 24h & IA',
        dateKey: tomorrow,
        timeSlot: '10:00',
        durationMin: 120,
        technician: 'Gestor / Dono MS Soluções',
        price: 1850,
        priority: 'alta',
        status: 'scheduled',
        notes: 'Configuração de cerca virtual perimetral com alerta direto na Central NOC 24/7.',
        updatedAt: now - 600000
      }
    ];
  }

  function getDefaultSeedQuotes() {
    const today = getTodayKey();
    const valid15 = getOffsetDateKey(15);
    const now = Date.now();
    return [
      {
        id: 'quo_seed_1',
        code: 'PROP-2026-0101',
        appointmentId: 'apt_seed_1',
        clientName: 'Condomínio Residencial Alvorada',
        contactName: 'Dr. Carlos Eduardo (Síndico)',
        phone: '61999991111',
        regionDf: 'Asa Sul',
        address: 'SQS 308 Bloco D - Asa Sul',
        serviceType: 'Portaria Remota — Vistoria & Projeto',
        status: 'sent',
        createdAtKey: today,
        validUntilKey: valid15,
        paymentTerms: '50% na Aprovação + 50% na Entrega / Homologação (PIX ou Boleto)',
        warrantyMonths: 12,
        items: [
          {
            id: 'qi_1',
            name: 'Kit Portaria Remota IP Completa (Central SIP + Interfonia + Eclusa)',
            qty: 1,
            unitPrice: 4800,
            unitCost: 2750,
            billingType: 'one_time'
          },
          {
            id: 'qi_2',
            name: 'Terminal de Reconhecimento Facial Anti-Clonagem Dupla Lente',
            qty: 2,
            unitPrice: 1490,
            unitCost: 890,
            billingType: 'one_time'
          },
          {
            id: 'qi_3',
            name: 'Nobreak Senoidal Tático + Banco de Baterias Autonomia 6h',
            qty: 1,
            unitPrice: 1250,
            unitCost: 740,
            billingType: 'one_time'
          },
          {
            id: 'qi_4',
            name: 'Mão de Obra Técnica (Infraestrutura, Instalação & Homologação)',
            qty: 1,
            unitPrice: 950,
            unitCost: 220,
            billingType: 'one_time'
          },
          {
            id: 'qi_5',
            name: 'Monitoramento Central NOC 24/7 + Pronta Resposta (Mensalidade)',
            qty: 1,
            unitPrice: 690,
            unitCost: 180,
            billingType: 'monthly'
          }
        ],
        subtotal: 9980,
        discount: 480,
        totalValue: 9500,
        monthlyFee: 690,
        costTotal: 5490,
        monthlyCost: 180,
        estimatedProfit: 4010,
        profitMarginPct: 42.2,
        notes: 'Projeto completo para 2 acessos de pedestres e 1 eclusa veicular com link redundante NOC 24/7.',
        updatedAt: now - 2400000
      },
      {
        id: 'quo_seed_2',
        code: 'PROP-2026-0102',
        appointmentId: 'apt_seed_2',
        clientName: 'Distribuidora Planalto Logística',
        contactName: 'Mariana Silveira (Diretora)',
        phone: '61999992222',
        regionDf: 'Taguatinga',
        address: 'QI 12 Lote 45 - Setor Industrial Taguatinga',
        serviceType: 'Controle de Acesso Facial & Biométrico',
        status: 'approved',
        createdAtKey: today,
        validUntilKey: valid15,
        paymentTerms: 'À Vista no PIX com 7% de Desconto Especial',
        warrantyMonths: 12,
        items: [
          {
            id: 'qi_21',
            name: 'Terminal de Reconhecimento Facial Anti-Clonagem Dupla Lente',
            qty: 1,
            unitPrice: 1490,
            unitCost: 890,
            billingType: 'one_time'
          },
          {
            id: 'qi_22',
            name: 'Mão de Obra Técnica (Infraestrutura, Instalação & Homologação)',
            qty: 1,
            unitPrice: 950,
            unitCost: 220,
            billingType: 'one_time'
          }
        ],
        subtotal: 2440,
        discount: 40,
        totalValue: 2400,
        monthlyFee: 0,
        costTotal: 1110,
        monthlyCost: 0,
        estimatedProfit: 1290,
        profitMarginPct: 53.8,
        notes: 'Proposta aprovada pela diretoria. Instalação e homologação na doca principal.',
        updatedAt: now - 1500000
      },
      {
        id: 'quo_seed_3',
        code: 'PROP-2026-0103',
        appointmentId: '',
        clientName: 'Condomínio Villa Lobos Residence',
        contactName: ' Dra. Patrícia Nogueira (Síndica)',
        phone: '61999995555',
        regionDf: 'Sudoeste / Octogonal',
        address: 'SQSW 304 Bloco G - Sudoeste',
        serviceType: 'Monitoramento CFTV 24h & IA',
        status: 'draft',
        createdAtKey: today,
        validUntilKey: valid15,
        paymentTerms: 'Parcelado em até 6x Sem Juros (Boleto Condominial / Cartão)',
        warrantyMonths: 12,
        items: [
          {
            id: 'qi_31',
            name: 'Kit CFTV 8 Câmeras IP Full HD/IA + NVR + HD Purple 2TB',
            qty: 1,
            unitPrice: 3450,
            unitCost: 1980,
            billingType: 'one_time'
          },
          {
            id: 'qi_32',
            name: 'Câmera Speed Dome / Leitura de Placas LPR Perimetral',
            qty: 1,
            unitPrice: 1650,
            unitCost: 980,
            billingType: 'one_time'
          },
          {
            id: 'qi_33',
            name: 'Monitoramento Central NOC 24/7 + Pronta Resposta (Mensalidade)',
            qty: 1,
            unitPrice: 690,
            unitCost: 180,
            billingType: 'monthly'
          }
        ],
        subtotal: 5100,
        discount: 250,
        totalValue: 4850,
        monthlyFee: 690,
        costTotal: 2960,
        monthlyCost: 180,
        estimatedProfit: 1890,
        profitMarginPct: 39.0,
        notes: 'Modernização do CFTV perimetral com leitura LPR na portaria de veículos.',
        updatedAt: now - 500000
      }
    ];
  }

  function getDefaultSeedTransactions() {
    const today = getTodayKey();
    const daysAgo = (n) => getOffsetDateKey(-n);
    const daysAhead = (n) => getOffsetDateKey(n);
    const now = Date.now();
    return [
      {
        id: 'tx_seed_1',
        kind: 'income',
        category: 'Portaria Remota',
        title: 'Implantação Portaria Remota IP — Entrada 50%',
        clientName: 'Condomínio Residencial Alvorada',
        phone: '61999991111',
        regionDf: 'Asa Sul',
        appointmentId: 'apt_seed_1',
        quoteId: 'quo_seed_1',
        amount: 4750,
        paymentMethod: 'pix',
        status: 'paid',
        dueDate: daysAgo(4),
        paidDate: daysAgo(4),
        notes: 'Primeira parcela confirmada via Pix bancário.',
        updatedAt: now - 3600000
      },
      {
        id: 'tx_seed_2',
        kind: 'income',
        category: 'Controle de Acesso Facial',
        title: 'Instalação Terminal Facial Control iD — Doca',
        clientName: 'Distribuidora Planalto Logística',
        phone: '61999992222',
        regionDf: 'Taguatinga',
        appointmentId: 'apt_seed_2',
        quoteId: 'quo_seed_2',
        amount: 2400,
        paymentMethod: 'transfer',
        status: 'pending',
        dueDate: daysAhead(3),
        paidDate: '',
        notes: 'Aguardando conclusão da instalação e homologação.',
        updatedAt: now - 2400000
      },
      {
        id: 'tx_seed_3',
        kind: 'income',
        category: 'Manutenção Preventiva',
        title: 'Revisão Trimestral Nobreaks & CFTV',
        clientName: 'Edifício Premiere Residence',
        phone: '61999993333',
        regionDf: 'Águas Claras',
        appointmentId: 'apt_seed_3',
        quoteId: '',
        amount: 480,
        paymentMethod: 'pix',
        status: 'paid',
        dueDate: today,
        paidDate: today,
        notes: 'Recebido na entrega da ordem de serviço.',
        updatedAt: now - 1800000
      },
      {
        id: 'tx_seed_4',
        kind: 'income',
        category: 'Mensalidade NOC 24h',
        title: 'Mensalidade Monitoramento NOC 24/7 — Contrato Condominial',
        clientName: 'Residencial Jardins do Lago',
        phone: '61999994444',
        regionDf: 'Lago Sul',
        appointmentId: '',
        quoteId: '',
        amount: 1380,
        paymentMethod: 'boleto',
        status: 'pending',
        dueDate: daysAgo(2),
        paidDate: '',
        notes: 'Boleto mensal de monitoramento NOC vencido há 2 dias.',
        updatedAt: now - 1500000
      },
      {
        id: 'tx_seed_5',
        kind: 'income',
        category: 'Instalação CFTV 24h',
        title: 'Kit 8 Câmeras Intelbras Full HD + NVR',
        clientName: 'Clínica Vida Brasília',
        phone: '61999996666',
        regionDf: 'Asa Norte',
        appointmentId: '',
        quoteId: '',
        amount: 3450,
        paymentMethod: 'card',
        status: 'paid',
        dueDate: daysAgo(35),
        paidDate: daysAgo(35),
        notes: 'Parcelado no cartão corporativo.',
        updatedAt: now - 9000000
      },
      {
        id: 'tx_seed_6',
        kind: 'expense',
        category: 'Compra de Equipamentos',
        title: 'Lote Câmeras Intelbras + Leitores Control iD',
        clientName: 'Distribuidor Oficial DF',
        phone: '',
        regionDf: 'Taguatinga',
        appointmentId: '',
        quoteId: '',
        amount: 2150,
        paymentMethod: 'pix',
        status: 'paid',
        dueDate: daysAgo(5),
        paidDate: daysAgo(5),
        notes: 'NF-e de reposição de estoque técnico.',
        updatedAt: now - 3200000
      },
      {
        id: 'tx_seed_7',
        kind: 'expense',
        category: 'Combustível & Rota DF',
        title: 'Abastecimento Viaturas Táticas (Semana)',
        clientName: 'Posto Eixo Monumental',
        phone: '',
        regionDf: 'Plano Piloto',
        appointmentId: '',
        quoteId: '',
        amount: 420,
        paymentMethod: 'card',
        status: 'paid',
        dueDate: daysAgo(2),
        paidDate: daysAgo(2),
        notes: 'Deslocamentos Asa Sul, Taguatinga, Águas Claras e Lago Sul.',
        updatedAt: now - 2000000
      },
      {
        id: 'tx_seed_8',
        kind: 'expense',
        category: 'Cabos, Conectores & Insumos',
        title: 'Cabo UTP Cat6, Fontes 12V e Canaletas',
        clientName: 'Elétrica Brasília Atacado',
        phone: '',
        regionDf: 'SIA / Guará',
        appointmentId: '',
        quoteId: '',
        amount: 680,
        paymentMethod: 'pix',
        status: 'paid',
        dueDate: daysAgo(38),
        paidDate: daysAgo(38),
        notes: 'Insumos de infraestrutura limpa.',
        updatedAt: now - 8500000
      }
    ];
  }

  function getDefaultSeedClients() {
    const today = getTodayKey();
    const now = Date.now();
    return [
      {
        id: 'cli_seed_1',
        name: 'Condomínio Residencial Alvorada',
        contactName: 'Dr. Carlos Eduardo (Síndico)',
        phone: '61999991111',
        profileType: 'condominio',
        regionDf: 'Asa Sul',
        address: 'SQS 308 Bloco D - Asa Sul',
        source: 'google_ads',
        serviceInterest: 'Portaria Remota — Vistoria & Projeto',
        stage: 'proposal',
        temperature: 'hot',
        estimatedValue: 9500,
        lastContactDate: getOffsetDateKey(-2),
        nextFollowUpDate: today,
        maintenanceCycleDays: 90,
        nextMaintenanceDate: '',
        installedEquipment: 'Proposta: Kit Portaria Remota + 2 Faciais Control iD',
        notes: 'Veio pela campanha de Google Ads. Síndico gostou da economia de até 50% e pediu retorno hoje.',
        updatedAt: now - 3600000
      },
      {
        id: 'cli_seed_2',
        name: 'Edifício Premiere Residence',
        contactName: 'Roberto Mendes (Conselho)',
        phone: '61999993333',
        profileType: 'condominio',
        regionDf: 'Águas Claras',
        address: 'Av. das Castanheiras Rua 24 Norte - Águas Claras',
        source: 'indicacao',
        serviceInterest: 'Manutenção Preventiva Trimestral',
        stage: 'maintenance',
        temperature: 'hot',
        estimatedValue: 680,
        lastContactDate: getOffsetDateKey(-85),
        nextFollowUpDate: today,
        maintenanceCycleDays: 90,
        nextMaintenanceDate: getOffsetDateKey(5),
        installedEquipment: '12 Câmeras Intelbras IP + Nobreak 1500VA + 2 Motores PPA',
        notes: 'Ciclo de 90 dias vencendo: oferecer limpeza de lentes, revisão de baterias e lubrificação do portão.',
        updatedAt: now - 2800000
      },
      {
        id: 'cli_seed_3',
        name: 'Distribuidora Planalto Logística',
        contactName: 'Mariana Silveira (Diretora)',
        phone: '61999992222',
        profileType: 'empresa',
        regionDf: 'Taguatinga',
        address: 'QI 12 Lote 45 - Setor Industrial Taguatinga',
        source: 'meta_ads',
        serviceInterest: 'Controle de Acesso Facial & Biométrico',
        stage: 'active',
        temperature: 'warm',
        estimatedValue: 2400,
        lastContactDate: getOffsetDateKey(-10),
        nextFollowUpDate: getOffsetDateKey(20),
        maintenanceCycleDays: 90,
        nextMaintenanceDate: getOffsetDateKey(80),
        installedEquipment: '2 Terminais Faciais Control iD + NVR 16 canais',
        notes: 'Cliente ativo satisfeito. Bom potencial para expandir CFTV no galpão anexo.',
        updatedAt: now - 2100000
      },
      {
        id: 'cli_seed_4',
        name: 'Residência Lago Sul QL 12',
        contactName: 'Fernanda Albuquerque',
        phone: '61999996666',
        profileType: 'residencia',
        regionDf: 'Lago Sul',
        address: 'SHIS QL 12 Conjunto 6 - Lago Sul',
        source: 'whatsapp',
        serviceInterest: 'Automatizador de Portão & Fechadura Digital',
        stage: 'new',
        temperature: 'hot',
        estimatedValue: 2950,
        lastContactDate: getOffsetDateKey(-1),
        nextFollowUpDate: today,
        maintenanceCycleDays: 180,
        nextMaintenanceDate: '',
        installedEquipment: 'Interesse em Motor PPA Jet Flex + Fechadura Intelbras Biometria',
        notes: 'Chamou no WhatsApp ontem à noite pedindo orçamento rápido para casa nova.',
        updatedAt: now - 1400000
      },
      {
        id: 'cli_seed_5',
        name: 'Clínica Vida & Saúde Sudoeste',
        contactName: 'Dr. Gustavo Freitas',
        phone: '61999997777',
        profileType: 'empresa',
        regionDf: 'Sudoeste / Octogonal',
        address: 'CLSW 103 Bloco B - Sudoeste',
        source: 'site',
        serviceInterest: 'Monitoramento CFTV 24h & IA',
        stage: 'qualifying',
        temperature: 'cold',
        estimatedValue: 3450,
        lastContactDate: getOffsetDateKey(-12),
        nextFollowUpDate: getOffsetDateKey(-3),
        maintenanceCycleDays: 90,
        nextMaintenanceDate: '',
        installedEquipment: 'Interesse em 8 câmeras internas + gravação em nuvem',
        notes: 'Ficou de aprovar reforma da recepção antes de fechar. Reaquecer no WhatsApp.',
        updatedAt: now - 900000
      }
    ];
  }

  function getInitialState() {
    return {
      isAuthenticated: localStorage.getItem(SESSION_KEY) === 'true',
      selectedDateKey: getTodayKey(),
      statusFilter: 'all',
      regionFilter: 'all',
      searchQuery: '',
      quoteStatusFilter: 'all',
      quoteSearchQuery: '',
      financePeriod: 'month',
      financeTypeFilter: 'all',
      financeStatusFilter: 'all',
      financeSearchQuery: '',
      clientSubTab: 'base',
      clientTempFilter: 'all',
      clientFocusFilter: 'all',
      clientSearchQuery: '',
      appointments: getDefaultSeedAppointments(),
      quotes: getDefaultSeedQuotes(),
      transactions: getDefaultSeedTransactions(),
      clients: getDefaultSeedClients(),
      deletedIds: [],
      settings: {
        ownerName: APP_CONSTANTS.OWNER_NAME,
        companyPhone: APP_CONSTANTS.COMPANY_WHATSAPP,
        alarmLeadMinutes: 15,
        lookerStudioUrl: '',
        lastBackupAt: '',
        services: [...APP_CONSTANTS.DEFAULT_SERVICES],
        technicians: [...APP_CONSTANTS.DEFAULT_TECHNICIANS]
      },
      lastUpdated: Date.now()
    };
  }

  function loadState() {
    const state = getInitialState();
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.appointments)) {
          state.appointments = parsed.appointments;
        }
        if (Array.isArray(parsed.quotes)) {
          state.quotes = parsed.quotes;
        }
        if (Array.isArray(parsed.transactions)) {
          state.transactions = parsed.transactions;
        }
        if (Array.isArray(parsed.clients)) {
          state.clients = parsed.clients;
        }
        if (Array.isArray(parsed.deletedIds)) {
          state.deletedIds = parsed.deletedIds;
        }
        if (parsed.settings && typeof parsed.settings === 'object') {
          const cleanParsedSettings = sanitizeSettings(parsed.settings);
          state.settings = {
            ...state.settings,
            ...cleanParsedSettings,
            services: Array.isArray(cleanParsedSettings.services) && cleanParsedSettings.services.length > 0
              ? cleanParsedSettings.services
              : state.settings.services,
            technicians: Array.isArray(cleanParsedSettings.technicians) && cleanParsedSettings.technicians.length > 0
              ? cleanParsedSettings.technicians
              : state.settings.technicians
          };
        }
        if (parsed.lastUpdated) {
          state.lastUpdated = parsed.lastUpdated;
        }
      } catch (e) {
        console.warn('Falha ao ler estado local:', e);
      }
    }
    state.isAuthenticated = localStorage.getItem(SESSION_KEY) === 'true';
    return state;
  }

  let pushTimer = null;
  function saveState(state, options = {}) {
    if (!state) return;
    try {
      state.lastUpdated = Date.now();
      const payload = {
        appointments: state.appointments || [],
        quotes: state.quotes || [],
        transactions: state.transactions || [],
        clients: state.clients || [],
        deletedIds: state.deletedIds || [],
        settings: sanitizeSettings(state.settings || {}),
        lastUpdated: state.lastUpdated
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      if (!options.skipRemote) {
        pushToServer(payload);
      }
    } catch (e) {
      console.error('Erro ao salvar estado:', e);
    }
  }

  function pushToServer(payload) {
    if (!isAuthenticated()) return;
    notifySyncStatus('syncing');
    if (pushTimer) clearTimeout(pushTimer);
    pushTimer = setTimeout(() => {
      fetch('api.php?action=save_state', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-cache, no-store',
          ...getAuthHeaders()
        },
        body: JSON.stringify(payload)
      })
        .then(res => {
          if (res.status === 401) {
            setAuthenticated(false);
            throw new Error('HTTP 401');
          }
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json();
        })
        .then(data => {
          if (data && data.success) {
            notifySyncStatus('synced');
          } else {
            notifySyncStatus('error', data ? data.error : 'Erro desconhecido');
          }
        })
        .catch(() => {
          notifySyncStatus('offline');
        });
    }, 60);
  }

  function mergeServerData(localState, serverData) {
    if (!serverData) return { merged: localState, changed: false };

    let changed = false;
    const deletedSet = new Set([
      ...(localState.deletedIds || []),
      ...(serverData.deletedIds || [])
    ]);

    if (deletedSet.size !== (localState.deletedIds || []).length) {
      localState.deletedIds = Array.from(deletedSet);
      changed = true;
    }

    const aptMap = new Map();
    (localState.appointments || []).forEach(item => {
      if (item && item.id && !deletedSet.has(item.id)) {
        aptMap.set(String(item.id), item);
      }
    });

    let serverHasItems = false;
    (serverData.appointments || []).forEach(remoteApt => {
      if (!remoteApt || !remoteApt.id) return;
      serverHasItems = true;
      const id = String(remoteApt.id);
      if (deletedSet.has(id)) return;

      const localApt = aptMap.get(id);
      const remoteTs = Number(remoteApt.updatedAt) || 0;
      const localTs = localApt ? (Number(localApt.updatedAt) || 0) : -1;

      if (!localApt || remoteTs > localTs) {
        aptMap.set(id, remoteApt);
        changed = true;
      }
    });

    const mergedAppointments = Array.from(aptMap.values()).sort((a, b) => {
      const cmpDate = String(a.dateKey || '').localeCompare(String(b.dateKey || ''));
      if (cmpDate !== 0) return cmpDate;
      return String(a.timeSlot || '').localeCompare(String(b.timeSlot || ''));
    });

    if (JSON.stringify(mergedAppointments) !== JSON.stringify(localState.appointments || [])) {
      localState.appointments = mergedAppointments;
      changed = true;
    }

    // Mescla Orçamentos / Propostas Comerciais (quotes)
    const quoteMap = new Map();
    (localState.quotes || []).forEach(q => {
      if (q && q.id && !deletedSet.has(q.id)) {
        quoteMap.set(String(q.id), q);
      }
    });

    (serverData.quotes || []).forEach(remoteQuote => {
      if (!remoteQuote || !remoteQuote.id) return;
      serverHasItems = true;
      const id = String(remoteQuote.id);
      if (deletedSet.has(id)) return;

      const localQuote = quoteMap.get(id);
      const remoteTs = Number(remoteQuote.updatedAt) || 0;
      const localTs = localQuote ? (Number(localQuote.updatedAt) || 0) : -1;

      if (!localQuote || remoteTs > localTs) {
        quoteMap.set(id, remoteQuote);
        changed = true;
      }
    });

    const mergedQuotes = Array.from(quoteMap.values()).sort((a, b) => {
      return (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0);
    });

    if (JSON.stringify(mergedQuotes) !== JSON.stringify(localState.quotes || [])) {
      localState.quotes = mergedQuotes;
      changed = true;
    }

    // Mescla Lançamentos Financeiros / Faturamento (transactions)
    const txMap = new Map();
    (localState.transactions || []).forEach(t => {
      if (t && t.id && !deletedSet.has(t.id)) {
        txMap.set(String(t.id), t);
      }
    });

    (serverData.transactions || []).forEach(remoteTx => {
      if (!remoteTx || !remoteTx.id) return;
      serverHasItems = true;
      const id = String(remoteTx.id);
      if (deletedSet.has(id)) return;

      const localTx = txMap.get(id);
      const remoteTs = Number(remoteTx.updatedAt) || 0;
      const localTs = localTx ? (Number(localTx.updatedAt) || 0) : -1;

      if (!localTx || remoteTs > localTs) {
        txMap.set(id, remoteTx);
        changed = true;
      }
    });

    const mergedTransactions = Array.from(txMap.values()).sort((a, b) => {
      const cmpDue = String(b.dueDate || '').localeCompare(String(a.dueDate || ''));
      if (cmpDue !== 0) return cmpDue;
      return (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0);
    });

    if (JSON.stringify(mergedTransactions) !== JSON.stringify(localState.transactions || [])) {
      localState.transactions = mergedTransactions;
      changed = true;
    }

    // Mescla Base de Clientes / Leads / Follow-up & Manutenção (clients)
    const clientMap = new Map();
    (localState.clients || []).forEach(c => {
      if (c && c.id && !deletedSet.has(c.id)) {
        clientMap.set(String(c.id), c);
      }
    });

    (serverData.clients || []).forEach(remoteClient => {
      if (!remoteClient || !remoteClient.id) return;
      serverHasItems = true;
      const id = String(remoteClient.id);
      if (deletedSet.has(id)) return;

      const localClient = clientMap.get(id);
      const remoteTs = Number(remoteClient.updatedAt) || 0;
      const localTs = localClient ? (Number(localClient.updatedAt) || 0) : -1;

      if (!localClient || remoteTs > localTs) {
        clientMap.set(id, remoteClient);
        changed = true;
      }
    });

    const mergedClients = Array.from(clientMap.values()).sort((a, b) => {
      return (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0);
    });

    if (JSON.stringify(mergedClients) !== JSON.stringify(localState.clients || [])) {
      localState.clients = mergedClients;
      changed = true;
    }

    if (serverData.settings && typeof serverData.settings === 'object') {
      const cleanRemoteSettings = sanitizeSettings(serverData.settings);
      const remoteCfgStr = JSON.stringify(cleanRemoteSettings);
      const localCfgStr = JSON.stringify(sanitizeSettings(localState.settings));
      if (remoteCfgStr !== localCfgStr) {
        localState.settings = {
          ...sanitizeSettings(localState.settings),
          ...cleanRemoteSettings
        };
        changed = true;
      }
    }

    // Se o banco no servidor estava vazio mas temos dados locais iniciais, envia para o banco
    if (!serverHasItems && (mergedAppointments.length > 0 || mergedQuotes.length > 0 || mergedTransactions.length > 0 || mergedClients.length > 0)) {
      pushToServer({
        appointments: localState.appointments,
        quotes: localState.quotes,
        transactions: localState.transactions,
        clients: localState.clients,
        deletedIds: localState.deletedIds,
        settings: localState.settings,
        lastUpdated: Date.now()
      });
    }

    if (changed) {
      saveState(localState, { skipRemote: true });
    }

    return { merged: localState, changed };
  }

  function fetchServerState(callback) {
    if (!isAuthenticated()) return;
    fetch(`api.php?action=load&_t=${Date.now()}`, {
      cache: 'no-store',
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        ...getAuthHeaders()
      }
    })
      .then(res => {
        if (res.status === 401) {
          setAuthenticated(false);
          throw new Error('HTTP 401');
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(data => {
        if (data && data.success) {
          notifySyncStatus('synced');
          const current = loadState();
          const { merged, changed } = mergeServerData(current, data);
          if (typeof callback === 'function') {
            callback(merged, changed);
          }
        } else {
          notifySyncStatus('error', data?.error);
        }
      })
      .catch(() => {
        notifySyncStatus('offline');
      });
  }

  function setAuthenticated(isAuth, token) {
    if (isAuth) {
      localStorage.setItem(SESSION_KEY, 'true');
      if (typeof token === 'string' && token) {
        setAuthToken(token);
      }
    } else {
      localStorage.removeItem(SESSION_KEY);
      setAuthToken('');
    }
  }

  function isAuthenticated() {
    return localStorage.getItem(SESSION_KEY) === 'true';
  }

  function exportBackupJson(state) {
    const exportedAt = new Date().toISOString();
    if (state && state.settings) {
      state.settings.lastBackupAt = exportedAt;
      saveState(state);
    }
    const appointments = (state && Array.isArray(state.appointments)) ? state.appointments : [];
    const quotes = (state && Array.isArray(state.quotes)) ? state.quotes : [];
    const transactions = (state && Array.isArray(state.transactions)) ? state.transactions : [];
    const clients = (state && Array.isArray(state.clients)) ? state.clients : [];
    const deletedIds = (state && Array.isArray(state.deletedIds)) ? state.deletedIds : [];

    return JSON.stringify({
      app: APP_CONSTANTS.APP_NAME,
      version: APP_CONSTANTS.VERSION,
      schema: 'ms-backup-360-v1',
      exportedAt,
      counts: {
        appointments: appointments.length,
        quotes: quotes.length,
        transactions: transactions.length,
        clients: clients.length
      },
      appointments,
      quotes,
      transactions,
      clients,
      deletedIds,
      settings: sanitizeSettings((state && state.settings) || {})
    }, null, 2);
  }

  function previewBackupJson(rawJson) {
    try {
      const parsed = JSON.parse(rawJson);
      if (!parsed || !Array.isArray(parsed.appointments)) {
        return { valid: false, error: 'Arquivo JSON inválido ou fora do padrão MS Soluções.' };
      }
      return {
        valid: true,
        version: parsed.version || '1.x',
        exportedAt: parsed.exportedAt || '',
        counts: {
          appointments: parsed.appointments.length,
          quotes: Array.isArray(parsed.quotes) ? parsed.quotes.length : 0,
          transactions: Array.isArray(parsed.transactions) ? parsed.transactions.length : 0,
          clients: Array.isArray(parsed.clients) ? parsed.clients.length : 0
        }
      };
    } catch (e) {
      return { valid: false, error: 'Não foi possível ler o arquivo JSON: ' + e.message };
    }
  }

  function importBackupJson(rawJson, state) {
    try {
      const parsed = JSON.parse(rawJson);
      if (!parsed || !Array.isArray(parsed.appointments)) {
        return { success: false, error: 'Arquivo JSON inválido.' };
      }
      const now = Date.now();
      const touchTs = (list) => list.map(item => ({ ...item, updatedAt: Math.max(Number(item.updatedAt) || 0, now) }));

      state.appointments = touchTs(parsed.appointments);
      if (Array.isArray(parsed.quotes)) {
        state.quotes = touchTs(parsed.quotes);
      }
      if (Array.isArray(parsed.transactions)) {
        state.transactions = touchTs(parsed.transactions);
      }
      if (Array.isArray(parsed.clients)) {
        state.clients = touchTs(parsed.clients);
      }
      if (Array.isArray(parsed.deletedIds)) {
        state.deletedIds = parsed.deletedIds;
      }
      if (parsed.settings && typeof parsed.settings === 'object') {
        state.settings = { ...sanitizeSettings(state.settings), ...sanitizeSettings(parsed.settings) };
      }
      saveState(state);
      return {
        success: true,
        counts: {
          appointments: state.appointments.length,
          quotes: (state.quotes || []).length,
          transactions: (state.transactions || []).length,
          clients: (state.clients || []).length
        }
      };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }

  return {
    getTodayKey,
    getOffsetDateKey,
    loadState,
    saveState,
    fetchServerState,
    onSyncStatusChange,
    setAuthenticated,
    isAuthenticated,
    getAuthToken,
    setAuthToken,
    getAuthHeaders,
    getLocalPassHash,
    setLocalPassHash,
    getLocal2FAConfig,
    setLocal2FAConfig,
    exportBackupJson,
    previewBackupJson,
    importBackupJson
  };
})();

window.StorageManager = StorageManager;
