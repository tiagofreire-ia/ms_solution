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
      if (l1) l1.href = target;
      if (l2) l2.href = target;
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
      dot.className = 'w-2 h-2 rounded-full bg-cyan-400 animate-ping';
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
    const loginIcon = document.getElementById('login-theme-icon');
    if (navIcon) navIcon.setAttribute('data-lucide', iconName);
    if (loginIcon) loginIcon.setAttribute('data-lucide', iconName);
    UIModule.refreshIcons();
  }

  window.toggleAppTheme = function() {
    const isDark = document.documentElement.classList.toggle('dark');
    localStorage.setItem('ms_solucoes_theme', isDark ? 'dark' : 'light');
    AudioService.playClickSound();
    updateThemeButtonUI();
    window.showToast(isDark ? 'Modo Escuro ativado 🌙' : 'Modo Claro ativado ☀️');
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
    window.showToast(enabled ? 'Sons e alarmes ativados 🔊' : 'Sons silenciados 🔇');
  };

  window.openSettingsModal = function() {
    const modal = document.getElementById('settings-modal');
    if (!modal) return;
    document.getElementById('cfg-owner-name').value = state.settings?.ownerName || APP_CONSTANTS.OWNER_NAME;
    document.getElementById('cfg-admin-pass').value = '';
    document.getElementById('cfg-alarm-lead').value = state.settings?.alarmLeadMinutes || 15;
    modal.classList.remove('hidden');
  };

  window.closeSettingsModal = function() {
    const modal = document.getElementById('settings-modal');
    if (modal) modal.classList.add('hidden');
  };

  window.saveAdminSettings = async function(e) {
    if (e) e.preventDefault();
    const ownerName = document.getElementById('cfg-owner-name').value.trim() || APP_CONSTANTS.OWNER_NAME;
    const newPassword = document.getElementById('cfg-admin-pass').value.trim();
    const alarmLeadMinutes = Math.max(5, Number(document.getElementById('cfg-alarm-lead').value) || 15);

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
      alarmLeadMinutes
    };
    delete state.settings.adminPassword;
    StorageManager.saveState(state);
    AuthModule.applyOwnerHeader(state);
    window.closeSettingsModal();
    AudioService.playSuccessSound();
    window.showToast(
      newPassword
        ? 'Senha e configurações do Administrador atualizadas com segurança! 🔐'
        : 'Configurações do Administrador salvas na nuvem! ⚙️'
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
    a.download = `ms-solucoes-backup-${StorageManager.getTodayKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    window.showToast('Backup JSON exportado com sucesso! 💾');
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
})();
