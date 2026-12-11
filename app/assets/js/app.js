// assets/js/app.js
// Orquestrador Principal do WebApp Administrativo — MS Soluções em Segurança
(function() {
  let state = StorageManager.loadState();
  let deferredInstallPrompt = null;

  function triggerCloudSync() {
    StorageManager.fetchServerState((mergedState, changed) => {
      if (mergedState) {
        state = mergedState;
        if (changed) {
          AuthModule.applyOwnerHeader(state);
          ServicesModule.populateSelectOptions(state);
          UIModule.renderAll(state);
        }
      }
    });
  }

  document.addEventListener('DOMContentLoaded', initApp);

  function initApp() {
    resolveMainDomainLinks();
    AudioService.loadSoundPreference();
    updateSoundButtonUI();
    updateThemeButtonUI();
    initSidebarCollapse();
    setupPWAInstall();
    registerServiceWorker();

    ServicesModule.populateSelectOptions(state);
    UIModule.initTabs();
    AuthModule.checkSession(state, () => {
      UIModule.renderAll(state);
      PushModule.updatePushButtonUI();
    });

    UIModule.renderAll(state);
    PushModule.updatePushButtonUI();

    // Monitoramento do status de sincronização MySQL Hostinger
    StorageManager.onSyncStatusChange((status, details) => {
      updateSyncBadgeUI(status, details);
    });

    // Sincronização inicial e polling a cada 4 segundos
    triggerCloudSync();
    setInterval(triggerCloudSync, 4000);

    window.addEventListener('focus', triggerCloudSync);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        triggerCloudSync();
      }
    });

    // Verificador de alarmes de próximos agendamentos a cada 30 segundos
    setInterval(() => {
      AlarmsModule.checkUpcomingAppointments(state);
    }, 30000);
    setTimeout(() => AlarmsModule.checkUpcomingAppointments(state), 2000);
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  function resolveMainDomainLinks() {
    const host = window.location.hostname;
    if (host && host.startsWith('app.')) {
      const rootDomain = host.replace(/^app\./i, '');
      const target = `${window.location.protocol}//${rootDomain}`;
      const l1 = document.getElementById('back-to-landing-login');
      const l2 = document.getElementById('sidebar-landing-link');
      const lTerms = document.getElementById('login-terms-link');
      if (l1) l1.href = target;
      if (l2) l2.href = target;
      if (lTerms) lTerms.href = `${target}/termos.html`;
    }
  }

  function setupPWAInstall() {
    const installBtn = document.getElementById('pwa-install-btn');
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      if (installBtn) installBtn.classList.remove('hidden');
    });

    if (installBtn) {
      installBtn.addEventListener('click', async () => {
        if (deferredInstallPrompt) {
          deferredInstallPrompt.prompt();
          await deferredInstallPrompt.userChoice;
          deferredInstallPrompt = null;
          installBtn.classList.add('hidden');
        } else {
          window.showToast('No iPhone: Toque em Compartilhar e "Adicionar à Tela de Início". No Android: Menu > "Instalar aplicativo".');
        }
      });
    }
  }

  function updateSyncBadgeUI(status) {
    const dot = document.getElementById('cloud-sync-dot');
    const text = document.getElementById('cloud-sync-text');
    if (!dot || !text) return;

    if (status === 'synced') {
      dot.className = 'w-2 h-2 rounded-full bg-emerald-400';
      text.innerText = 'MySQL Sincronizado';
    } else if (status === 'syncing') {
      dot.className = 'w-2 h-2 rounded-full bg-cyan-400';
      text.innerText = 'Sincronizando...';
    } else if (status === 'error') {
      dot.className = 'w-2 h-2 rounded-full bg-rose-400';
      text.innerText = 'Offline / Local';
    } else {
      dot.className = 'w-2 h-2 rounded-full bg-amber-400';
      text.innerText = 'Modo Local (Cache)';
    }
  }

  function updateSoundButtonUI() {
    const iconEl = document.getElementById('sound-toggle-icon');
    if (!iconEl) return;
    iconEl.setAttribute('data-lucide', AudioService.isSoundEnabled() ? 'volume-2' : 'volume-x');
    UIModule.refreshIcons();
  }

  function updateThemeButtonUI() {
    const isDark = document.documentElement.classList.contains('dark');
    const iconName = isDark ? 'sun' : 'moon';
    const navIcon = document.getElementById('theme-toggle-icon');
    const lightBtn = document.getElementById('login-theme-light-btn');
    const darkBtn = document.getElementById('login-theme-dark-btn');
    const themeColorMeta = document.getElementById('app-theme-color-meta');

    if (navIcon) navIcon.setAttribute('data-lucide', iconName);
    if (themeColorMeta) themeColorMeta.setAttribute('content', isDark ? '#040A12' : '#EDF4FC');
    if (lightBtn && darkBtn) {
      lightBtn.classList.toggle('login-theme-btn-active', !isDark);
      lightBtn.classList.toggle('login-theme-btn-inactive', isDark);
      darkBtn.classList.toggle('login-theme-btn-active', isDark);
      darkBtn.classList.toggle('login-theme-btn-inactive', !isDark);
    }
    UIModule.refreshIcons();
  }

  window.setAppTheme = function(mode) {
    const shouldBeDark = mode === 'dark';
    const isCurrentlyDark = document.documentElement.classList.contains('dark');
    if (shouldBeDark === isCurrentlyDark) return;
    document.documentElement.classList.toggle('dark', shouldBeDark);
    localStorage.setItem('ms_solucoes_theme', shouldBeDark ? 'dark' : 'light');
    AudioService.playClickSound();
    updateThemeButtonUI();
    window.showToast(shouldBeDark ? 'Modo Escuro ativado.' : 'Modo Claro ativado.');
  };

  function applySidebarCollapseUI(collapsed) {
    const shell = document.getElementById('app-shell');
    const icon = document.getElementById('sidebar-collapse-icon');
    if (shell) shell.classList.toggle('sidebar-collapsed', Boolean(collapsed));
    if (icon) icon.setAttribute('data-lucide', collapsed ? 'panel-left-open' : 'panel-left-close');
    UIModule.refreshIcons();
  }

  function initSidebarCollapse() {
    let collapsed = false;
    try {
      collapsed = localStorage.getItem('ms_solucoes_sidebar_collapsed') === 'true';
    } catch (e) {}
    applySidebarCollapseUI(collapsed);
  }

  window.toggleSidebarCollapse = function() {
    const shell = document.getElementById('app-shell');
    if (!shell) return;
    const next = !shell.classList.contains('sidebar-collapsed');
    try {
      localStorage.setItem('ms_solucoes_sidebar_collapsed', next ? 'true' : 'false');
    } catch (e) {}
    AudioService.playClickSound();
    applySidebarCollapseUI(next);
  };

  window.toggleAppTheme = function() {
    const isDark = document.documentElement.classList.toggle('dark');
    localStorage.setItem('ms_solucoes_theme', isDark ? 'dark' : 'light');
    AudioService.playClickSound();
    updateThemeButtonUI();
    window.showToast(isDark ? 'Modo Escuro ativado.' : 'Modo Claro ativado.');
  };

  window.toggleLoginPasswordVisibility = function() {
    const input = document.getElementById('login-pass');
    const eyeIcon = document.getElementById('login-pass-eye-icon');
    if (!input) return;
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    if (eyeIcon) {
      eyeIcon.setAttribute('data-lucide', show ? 'eye-off' : 'eye');
      UIModule.refreshIcons();
    }
  };

  // Toast Global
  let toastTimeout = null;
  window.showToast = function(message) {
    const toast = document.getElementById('app-toast');
    const text = document.getElementById('app-toast-text');
    if (!toast || !text) return;

    text.innerText = message;
    toast.classList.remove('hidden', 'opacity-0', 'translate-y-4');
    if (toastTimeout) clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      toast.classList.add('hidden');
    }, 3600);
  };

  // Handlers Globais Expostos para a Interface HTML
  window.handleAdminLogin = function(e) {
    AuthModule.handleLogin(e, state, () => {
      UIModule.renderAll(state);
      triggerCloudSync();
    });
  };

  window.handleAdminLogout = function() {
    AuthModule.logout(state);
  };

  window.selectAgendaDate = function(dateKey) {
    if (!dateKey) return;
    state.selectedDateKey = dateKey;
    AudioService.playClickSound();
    UIModule.renderAll(state);
  };

  window.switchAppTab = function(tabKey) {
    AudioService.playClickSound();
    UIModule.switchTab(tabKey);
    if (typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  window.toggleMobileMenu = function() {
    const drawer = document.getElementById('mobile-drawer-menu');
    if (!drawer) return;
    AudioService.playClickSound();
    drawer.classList.toggle('hidden');
    UIModule.refreshIcons();
  };

  window.closeMobileMenu = function() {
    const drawer = document.getElementById('mobile-drawer-menu');
    if (drawer) drawer.classList.add('hidden');
  };

  window.goToTodayAgenda = function() {
    state.selectedDateKey = StorageManager.getTodayKey();
    state.searchQuery = '';
    const searchInput = document.getElementById('search-appointments-input');
    if (searchInput) searchInput.value = '';
    AudioService.playClickSound();
    UIModule.renderAll(state);
  };

  window.setStatusFilter = function(statusKey) {
    state.statusFilter = statusKey || 'all';
    AudioService.playClickSound();
    UIModule.renderAll(state);
  };

  window.setRegionFilter = function(regionVal) {
    state.regionFilter = regionVal || 'all';
    UIModule.renderAll(state);
  };

  window.handleSearchAppointments = function(query) {
    state.searchQuery = query || '';
    UIModule.renderAppointmentsList(state);
  };

  window.openNewAppointmentModal = function() {
    AppointmentsModule.openCreateModal(state);
  };

  window.quickScheduleService = function(serviceId) {
    const srv = ServicesModule.getServicesList(state).find(s => s.id === serviceId);
    AppointmentsModule.openCreateModal(state, srv ? {
      serviceType: srv.name,
      durationMin: srv.durationMin,
      price: srv.defaultPrice
    } : {});
  };

  window.scheduleSmartSlot = function(timeSlot, regionDf) {
    AudioService.playClickSound();
    AppointmentsModule.openCreateModal(state, {
      timeSlot: timeSlot || '10:30',
      regionDf: regionDf || 'Asa Sul',
      dateKey: state.selectedDateKey || StorageManager.getTodayKey()
    });
  };

  window.scheduleSmartPreventive = function(candidateId) {
    AudioService.playClickSound();
    const baseApt = (state.appointments || []).find(a => a.id === candidateId);
    AppointmentsModule.openCreateModal(state, {
      clientName: baseApt ? baseApt.clientName : '',
      contactName: baseApt ? baseApt.contactName : '',
      phone: baseApt ? baseApt.phone : '',
      regionDf: baseApt ? baseApt.regionDf : 'Asa Sul',
      address: baseApt ? baseApt.address : '',
      serviceType: 'Manutenção Preventiva Trimestral',
      durationMin: 90,
      price: 480,
      notes: 'Revisão preventiva recomendada pela Central de Inteligência MS Soluções.'
    });
  };

  window.closeAppointmentModal = function() {
    AppointmentsModule.closeModal();
  };

  window.onServiceSelectChange = function() {
    AppointmentsModule.handleServiceSelectionChange(state);
  };

  window.saveAppointmentForm = function(e) {
    AppointmentsModule.saveAppointmentFromForm(e, state, () => {
      UIModule.switchTab('agenda');
      UIModule.renderAll(state);
    });
  };

  window.editAppointment = function(id) {
    AppointmentsModule.openEditModal(state, id);
  };

  window.removeAppointment = function(id) {
    AppointmentsModule.deleteAppointment(state, id, () => {
      UIModule.renderAll(state);
    });
  };

  window.changeAppointmentStatus = function(id, newStatus) {
    AppointmentsModule.changeStatus(state, id, newStatus, () => {
      UIModule.renderAll(state);
    });
  };

  window.sendAppointmentWhatsApp = function(id, templateType) {
    AppointmentsModule.sendWhatsAppToClient(state, id, templateType);
  };

  window.toggleAppSound = function() {
    const enabled = AudioService.toggleSound();
    updateSoundButtonUI();
    window.showToast(enabled ? 'Sons e alarmes ativados.' : 'Sons silenciados.');
  };

  window.openSettingsModal = function() {
    const modal = document.getElementById('settings-modal');
    if (!modal) return;
    document.getElementById('cfg-owner-name').value = state.settings?.ownerName || APP_CONSTANTS.OWNER_NAME;
    document.getElementById('cfg-admin-pass').value = '';
    document.getElementById('cfg-alarm-lead').value = state.settings?.alarmLeadMinutes || 15;
    const lookerInput = document.getElementById('cfg-looker-url');
    if (lookerInput) lookerInput.value = state.settings?.lookerStudioUrl || '';
    updateBackupHealthUI();
    if (window.AuthModule && typeof AuthModule.refresh2FAStatusUI === 'function') {
      AuthModule.refresh2FAStatusUI();
    }
    modal.classList.remove('hidden');
    UIModule.refreshIcons();
  };

  function updateBackupHealthUI() {
    const labelEl = document.getElementById('backup-last-date-label');
    const reminderEl = document.getElementById('backup-reminder-banner');
    const lastIso = state.settings?.lastBackupAt || '';

    if (!lastIso) {
      if (labelEl) labelEl.textContent = 'Nenhum backup manual baixado ainda';
      if (reminderEl) reminderEl.classList.remove('hidden');
      return;
    }

    const d = new Date(lastIso);
    if (isNaN(d.getTime())) return;
    if (labelEl) {
      labelEl.textContent = `Último backup: ${d.toLocaleDateString('pt-BR')} às ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
    }
    const diffDays = (Date.now() - d.getTime()) / 86400000;
    if (reminderEl) {
      reminderEl.classList.toggle('hidden', diffDays < 7);
    }
  }

  window.closeSettingsModal = function() {
    const modal = document.getElementById('settings-modal');
    if (modal) modal.classList.add('hidden');
  };

  window.saveAdminSettings = async function(e) {
    if (e) e.preventDefault();
    const ownerName = document.getElementById('cfg-owner-name').value.trim() || APP_CONSTANTS.OWNER_NAME;
    const newPassword = document.getElementById('cfg-admin-pass').value.trim();
    const alarmLeadMinutes = Math.max(5, Number(document.getElementById('cfg-alarm-lead').value) || 15);
    const lookerInput = document.getElementById('cfg-looker-url');
    const rawLookerUrl = lookerInput ? lookerInput.value.trim() : (state.settings?.lookerStudioUrl || '');

    if (rawLookerUrl && window.ClientsModule && !ClientsModule.sanitizeLookerUrl(rawLookerUrl)) {
      window.showToast('Informe um link HTTPS válido do Google Looker Studio (https://lookerstudio.google.com/...).');
      return;
    }

    if (newPassword) {
      const pwdRes = await AuthModule.changePassword(newPassword);
      if (!pwdRes.success) {
        window.showToast(pwdRes.error || 'Erro ao alterar a senha do administrador.');
        return;
      }
    }

    state.settings = {
      ...state.settings,
      ownerName,
      alarmLeadMinutes,
      lookerStudioUrl: rawLookerUrl
    };
    delete state.settings.adminPassword;
    StorageManager.saveState(state);
    AuthModule.applyOwnerHeader(state);
    if (window.ClientsModule) ClientsModule.renderLookerCampaignPanel(state);
    window.closeSettingsModal();
    AudioService.playSuccessSound();
    window.showToast(
      newPassword
        ? 'Senha e configurações do Administrador atualizadas com segurança.'
        : 'Configurações do Administrador salvas na nuvem.'
    );
  };

  window.handleAddCustomService = function(e) {
    if (e) e.preventDefault();
    const name = document.getElementById('new-srv-name').value.trim();
    const category = document.getElementById('new-srv-category').value.trim();
    const durationMin = Number(document.getElementById('new-srv-duration').value) || 60;
    const defaultPrice = Number(document.getElementById('new-srv-price').value) || 0;
    if (!name) return;

    ServicesModule.addCustomService(state, { name, category, durationMin, defaultPrice });
    document.getElementById('new-srv-name').value = '';
    document.getElementById('new-srv-category').value = '';
    document.getElementById('new-srv-price').value = '';
    AudioService.playSuccessSound();
    window.showToast(`Serviço "${name}" adicionado ao catálogo!`);
  };

  window.exportAgendaBackup = function() {
    const json = StorageManager.exportBackupJson(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ms-solucoes-backup-360-${StorageManager.getTodayKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    updateBackupHealthUI();
    window.showToast('Backup Completo 360º (.JSON) exportado com sucesso.');
  };

  window.downloadServerBackupSnapshot = async function() {
    try {
      const res = await fetch(`api.php?action=export_backup&_t=${Date.now()}`, {
        cache: 'no-store',
        headers: StorageManager.getAuthHeaders()
      });
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        throw new Error('Servidor MySQL indisponível no modo local');
      }
      const text = await res.text();
      const blob = new Blob([text], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ms-solucoes-mysql-snapshot-${StorageManager.getTodayKey()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      if (state.settings) {
        state.settings.lastBackupAt = new Date().toISOString();
        StorageManager.saveState(state, { skipRemote: true });
      }
      updateBackupHealthUI();
      window.showToast('Snapshot direto do MySQL baixado com sucesso.');
    } catch (e) {
      window.showToast('Modo local ativo: baixando Backup Completo 360º local.');
      window.exportAgendaBackup();
    }
  };

  window.triggerImportBackupFile = function() {
    const input = document.getElementById('backup-restore-file-input');
    if (input) {
      input.value = '';
      input.click();
    }
  };

  window.handleImportBackupFile = function(event) {
    const file = event && event.target && event.target.files ? event.target.files[0] : null;
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(ev) {
      const raw = String(ev.target.result || '');
      const preview = StorageManager.previewBackupJson(raw);
      if (!preview.valid) {
        window.showToast(preview.error || 'Arquivo de backup inválido.');
        return;
      }
      const msg = `Restaurar Backup (v${preview.version})?\n\n` +
        `• Agendamentos: ${preview.counts.appointments}\n` +
        `• Orçamentos: ${preview.counts.quotes}\n` +
        `• Faturamento: ${preview.counts.transactions}\n` +
        `• Clientes / Leads: ${preview.counts.clients}\n\n` +
        `Os dados atuais serão substituídos e sincronizados.`;
      if (!window.confirm(msg)) return;

      const res = StorageManager.importBackupJson(raw, state);
      if (res.success) {
        UIModule.renderAll(state);
        AuthModule.applyOwnerHeader(state);
        updateBackupHealthUI();
        AudioService.playSuccessSound();
        window.showToast('Backup 360º restaurado e sincronizado com sucesso.');
      } else {
        window.showToast(res.error || 'Falha ao restaurar backup.');
      }
    };
    reader.readAsText(file);
  };

  window.exportAgendaBackupPdf = function() {
    ReportsModule.exportScheduleBackupPdf(state);
  };

  window.openClientVoucher = function(aptId) {
    ReportsModule.openClientVoucherModal(state, aptId);
  };

  window.closeClientVoucher = function() {
    ReportsModule.closeClientVoucherModal();
  };

  window.downloadClientVoucherPng = function() {
    ReportsModule.downloadVoucherPng();
  };

  window.copyClientVoucherImage = function() {
    ReportsModule.copyVoucherImageAndOpenWhatsApp();
  };

  window.shareClientVoucherWhatsApp = function() {
    ReportsModule.shareVoucherViaWhatsApp(state);
  };

  window.downloadClientVoucherPdf = function() {
    ReportsModule.downloadClientOrderPdf();
  };

  window.confirmStartFromAlarm = function() {
    AlarmsModule.confirmStartFromAlert(state, () => {
      UIModule.renderAll(state);
    });
  };

  window.closeAlarmModal = function() {
    AlarmsModule.closeAlertModal();
  };

  window.subscribeAdminPush = function() {
    PushModule.subscribeDevice();
  };

  window.testAdminPush = function() {
    PushModule.testPushNotification();
  };

  // Handlers do Módulo de Orçamentos & Propostas Comerciais (QuotesModule)
  window.openNewQuoteModal = function() {
    QuotesModule.openCreateQuoteModal(state);
  };

  window.openQuoteFromAppointment = function(aptId) {
    QuotesModule.openQuoteFromAppointment(state, aptId);
  };

  window.editQuote = function(quoteId) {
    QuotesModule.openEditQuoteModal(state, quoteId);
  };

  window.removeQuote = function(quoteId) {
    QuotesModule.deleteQuote(state, quoteId, () => {
      UIModule.renderAll(state);
    });
  };

  window.closeQuoteModal = function() {
    QuotesModule.closeQuoteModal();
  };

  window.addPresetQuoteItem = function(presetId) {
    QuotesModule.addPresetItemToDraft(presetId);
  };

  window.addCustomQuoteItem = function() {
    QuotesModule.addCustomItemToDraft();
  };

  window.changeDraftQuoteItemQty = function(idx, delta) {
    QuotesModule.changeDraftItemQty(idx, delta);
  };

  window.updateDraftQuoteItemCost = function(idx, val) {
    QuotesModule.updateDraftItemCost(idx, val);
  };

  window.removeDraftQuoteItem = function(idx) {
    QuotesModule.removeDraftItem(idx);
  };

  window.recalculateQuoteDraft = function() {
    QuotesModule.recalculateDraftTotals();
  };

  window.saveQuoteForm = function(e) {
    QuotesModule.saveQuoteFromForm(e, state, () => {
      UIModule.switchTab('quotes');
      UIModule.renderAll(state);
    });
  };

  window.setQuoteStatusFilter = function(statusKey) {
    state.quoteStatusFilter = statusKey || 'all';
    AudioService.playClickSound();
    QuotesModule.renderQuotesSection(state);
  };

  window.handleSearchQuotes = function(query) {
    state.quoteSearchQuery = query || '';
    QuotesModule.renderQuotesSection(state);
  };

  window.approveAndScheduleQuote = function(quoteId) {
    QuotesModule.approveAndScheduleQuote(state, quoteId, () => {
      UIModule.renderAll(state);
    });
  };

  window.sendQuoteWhatsApp = function(quoteId) {
    QuotesModule.sendQuoteWhatsApp(state, quoteId);
  };

  window.openQuotePreview = function(quoteId) {
    QuotesModule.openQuotePreviewModal(state, quoteId);
  };

  window.closeQuotePreview = function() {
    QuotesModule.closeQuotePreviewModal();
  };

  window.downloadQuotePng = function() {
    QuotesModule.downloadQuotePng();
  };

  window.copyQuoteImage = function() {
    QuotesModule.copyQuoteImageAndOpenWhatsApp();
  };

  window.downloadQuotePdfCurrent = function() {
    QuotesModule.downloadQuotePdf(state);
  };

  window.downloadQuotePdfById = function(quoteId) {
    QuotesModule.downloadQuotePdf(state, quoteId);
  };

  // Handlers Globais do Módulo de Faturamento & Fluxo de Caixa
  window.openNewTransactionModal = function(kind, prefill) {
    if (window.FinanceModule) FinanceModule.openCreateModal(kind, prefill);
  };

  window.closeTransactionModal = function() {
    if (window.FinanceModule) FinanceModule.closeModal();
  };

  window.setTransactionModalKind = function(kind) {
    if (window.FinanceModule) FinanceModule.setModalKind(kind);
  };

  window.saveTransactionForm = function(e) {
    if (window.FinanceModule) {
      FinanceModule.saveTransactionFromForm(e, state, () => {
        UIModule.renderAll(state);
      });
    }
  };

  window.editTransaction = function(txId) {
    if (window.FinanceModule) FinanceModule.openEditModal(state, txId);
  };

  window.deleteTransaction = function(txId) {
    if (window.FinanceModule) {
      FinanceModule.deleteTransaction(state, txId, () => {
        UIModule.renderAll(state);
      });
    }
  };

  window.markTransactionPaid = function(txId) {
    if (window.FinanceModule) {
      FinanceModule.markAsPaid(state, txId, () => {
        UIModule.renderAll(state);
      });
    }
  };

  window.sendTransactionWhatsApp = function(txId) {
    if (window.FinanceModule) FinanceModule.sendChargeWhatsApp(state, txId);
  };

  window.exportTransactionReceiptPdf = function(txId) {
    if (window.FinanceModule) FinanceModule.exportReceiptPdf(state, txId);
  };

  window.exportFinancialReportPdf = function() {
    if (window.FinanceModule) FinanceModule.exportFinancialReportPdf(state);
  };

  window.setFinancePeriod = function(period) {
    state.financePeriod = period || 'month';
    AudioService.playClickSound();
    if (window.FinanceModule) FinanceModule.renderFinanceSection(state);
    UIModule.refreshIcons();
  };

  window.setFinanceTypeFilter = function(kind) {
    state.financeTypeFilter = kind || 'all';
    AudioService.playClickSound();
    if (window.FinanceModule) FinanceModule.renderFinanceSection(state);
    UIModule.refreshIcons();
  };

  window.setFinanceStatusFilter = function(statusKey) {
    state.financeStatusFilter = statusKey || 'all';
    AudioService.playClickSound();
    if (window.FinanceModule) FinanceModule.renderFinanceSection(state);
    UIModule.refreshIcons();
  };

  window.handleSearchFinance = function(query) {
    state.financeSearchQuery = query || '';
    if (window.FinanceModule) FinanceModule.renderFinanceSection(state);
    UIModule.refreshIcons();
  };

  // Handlers Globais do Módulo Cliente (CRM WhatsApp + Follow-up + Manutenção + Looker Studio)
  window.setClientSubTab = function(subTab) {
    state.clientSubTab = subTab === 'campaign' ? 'campaign' : 'base';
    AudioService.playClickSound();
    if (window.ClientsModule) ClientsModule.renderClientsSection(state);
    UIModule.refreshIcons();
  };

  window.setClientTempFilter = function(temp) {
    state.clientTempFilter = temp || 'all';
    AudioService.playClickSound();
    if (window.ClientsModule) ClientsModule.renderClientsSection(state);
    UIModule.refreshIcons();
  };

  window.setClientFocusFilter = function(focus) {
    state.clientFocusFilter = focus || 'all';
    AudioService.playClickSound();
    if (window.ClientsModule) ClientsModule.renderClientsSection(state);
    UIModule.refreshIcons();
  };

  window.handleSearchClients = function(query) {
    state.clientSearchQuery = query || '';
    if (window.ClientsModule) ClientsModule.renderClientsSection(state);
    UIModule.refreshIcons();
  };

  window.openNewClientModal = function() {
    if (window.ClientsModule) ClientsModule.openCreateModal(state);
    UIModule.refreshIcons();
  };

  window.editClient = function(clientId) {
    if (window.ClientsModule) ClientsModule.openEditModal(state, clientId);
    UIModule.refreshIcons();
  };

  window.closeClientModal = function() {
    if (window.ClientsModule) ClientsModule.closeModal();
  };

  window.saveClientForm = function(e) {
    if (window.ClientsModule) {
      ClientsModule.saveClientFromForm(e, state, () => {
        UIModule.renderAll(state);
      });
    }
  };

  window.removeClient = function(clientId) {
    if (window.ClientsModule) {
      ClientsModule.deleteClient(state, clientId, () => {
        UIModule.renderAll(state);
      });
    }
  };

  window.registerClientFollowUp = function(clientId, plusDays, isMaintReset) {
    if (window.ClientsModule) {
      ClientsModule.registerQuickFollowUp(state, clientId, plusDays, Boolean(isMaintReset), () => {
        UIModule.renderAll(state);
      });
    }
  };

  window.sendClientSuggestedWhatsApp = function(clientId) {
    if (window.ClientsModule) ClientsModule.openWhatsAppWithSuggestion(state, clientId);
  };

  window.createQuoteFromClient = function(clientId) {
    if (window.ClientsModule) ClientsModule.openQuoteFromClient(state, clientId);
  };

  window.scheduleFromClient = function(clientId, isMaint) {
    if (window.ClientsModule) ClientsModule.scheduleFromClient(state, clientId, Boolean(isMaint));
  };

  window.saveLookerInlineUrl = function(e) {
    if (e) e.preventDefault();
    const input = document.getElementById('looker-inline-url');
    if (window.ClientsModule && input) {
      ClientsModule.saveLookerUrlFromPanel(state, input.value);
    }
  };

  window.exportClientsCsv = function() {
    if (window.ClientsModule) ClientsModule.exportClientsCsv(state);
  };

  // Handlers Globais 2FA (Login Etapa 2 & Configurações)
  window.handleAdminVerify2FA = function(e) {
    AuthModule.handleVerify2FA(e, state, () => {
      onAuthenticatedBoot();
    });
  };

  window.toggleLogin2FABackupMode = function() {
    AuthModule.toggle2FABackupMode();
  };

  window.cancelLogin2FAStep = function() {
    AuthModule.cancel2FAStep();
  };

  window.start2FASetup = function() {
    AuthModule.start2FASetup();
  };

  window.confirm2FASetup = function() {
    AuthModule.confirm2FASetup();
  };

  window.regenerate2FABackupCodes = function() {
    AuthModule.regenerate2FABackupCodes();
  };

  window.disable2FA = function() {
    AuthModule.disable2FA();
  };

  window.copy2FASecret = function() {
    AuthModule.copy2FASecret();
  };

  window.copy2FABackupCodes = function() {
    AuthModule.copy2FABackupCodes();
  };

  window.download2FABackupCodes = function() {
    AuthModule.download2FABackupCodes();
  };
})();
