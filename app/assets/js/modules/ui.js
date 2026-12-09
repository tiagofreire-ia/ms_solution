// assets/js/modules/ui.js
// Módulo de Renderização Reativa da Interface do WebApp Admin MS Soluções (100% Mobile-Responsive)
const UIModule = (function() {
  let activeTab = 'agenda';

  function refreshIcons() {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  }

  function switchTab(tabKey) {
    const validTabs = ['agenda', 'quotes', 'dashboard', 'intelligence', 'catalog'];
    activeTab = validTabs.includes(tabKey) ? tabKey : 'agenda';

    try {
      sessionStorage.setItem('ms_solucoes_active_tab', activeTab);
    } catch (e) {}

    // Atualiza visibilidade dos painéis por aba
    document.querySelectorAll('[data-tab-panel]').forEach(panel => {
      const allowed = (panel.getAttribute('data-tab-panel') || '').split(/\s+/);
      if (allowed.includes(activeTab)) {
        panel.classList.remove('hidden');
      } else {
        panel.classList.add('hidden');
      }
    });

    // Atualiza estado visual dos botões da Navbar Desktop e da Bottom Bar Mobile
    document.querySelectorAll('[data-app-tab]').forEach(btn => {
      const btnTab = btn.getAttribute('data-app-tab');
      if (btnTab === activeTab) {
        btn.classList.add('bg-cyan-500', 'text-slate-950', 'shadow-md', 'shadow-cyan-500/20');
        btn.classList.remove('text-slate-300', 'hover:text-white', 'hover:bg-slate-800/70');
      } else {
        btn.classList.remove('bg-cyan-500', 'text-slate-950', 'shadow-md', 'shadow-cyan-500/20');
        btn.classList.add('text-slate-300', 'hover:text-white', 'hover:bg-slate-800/70');
      }
    });

    // Fecha o menu gaveta mobile automaticamente ao selecionar um módulo
    const drawer = document.getElementById('mobile-drawer-menu');
    if (drawer && !drawer.classList.contains('hidden')) {
      drawer.classList.add('hidden');
    }

    refreshIcons();
  }

  function initTabs() {
    let saved = 'agenda';
    try {
      saved = sessionStorage.getItem('ms_solucoes_active_tab') || 'agenda';
    } catch (e) {}
    switchTab(saved);
  }

  function formatDateHeading(dateKey) {
    if (!dateKey) return '';
    const today = StorageManager.getTodayKey();
    const parts = dateKey.split('-');
    if (parts.length !== 3) return dateKey;
    const brDate = `${parts[2]}/${parts[1]}/${parts[0]}`;
    if (dateKey === today) return `Hoje • ${brDate}`;
    return brDate;
  }

  function renderSelectedDateHeader(state) {
    const label = document.getElementById('selected-date-heading');
    const picker = document.getElementById('header-date-picker');
    const activeDate = state.selectedDateKey || StorageManager.getTodayKey();

    if (label) label.innerText = formatDateHeading(activeDate);
    if (picker && picker.value !== activeDate) picker.value = activeDate;
  }

  function renderStatusFilterPills(state) {
    const current = state.statusFilter || 'all';
    document.querySelectorAll('[data-status-pill]').forEach(btn => {
      const val = btn.getAttribute('data-status-pill');
      if (val === current) {
        btn.classList.add('bg-cyan-500', 'text-slate-950', 'border-cyan-400');
        btn.classList.remove('bg-slate-900/80', 'text-slate-300', 'border-slate-800');
      } else {
        btn.classList.remove('bg-cyan-500', 'text-slate-950', 'border-cyan-400');
        btn.classList.add('bg-slate-900/80', 'text-slate-300', 'border-slate-800');
      }
    });
  }

  function renderAppointmentsList(state) {
    const container = document.getElementById('appointments-list-container');
    const countBadge = document.getElementById('appointments-count-badge');
    if (!container) return;

    const list = AppointmentsModule.getFilteredAppointments(state);
    if (countBadge) {
      countBadge.innerText = `${list.length} ${list.length === 1 ? 'agendamento' : 'agendamentos'}`;
    }

    if (list.length === 0) {
      container.innerHTML = `
        <div class="ms-card p-7 sm:p-10 text-center space-y-3.5">
          <div class="w-12 h-12 rounded-full glass-icon-well flex items-center justify-center text-cyan-400 mx-auto">
            <i data-lucide="calendar-check-2" class="w-6 h-6"></i>
          </div>
          <h4 class="text-sm font-extrabold text-white">Nenhum agendamento encontrado para este filtro</h4>
          <p class="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
            Toque em <strong>"+ Novo Agendamento"</strong> para lançar uma visita técnica, instalação de Portaria Remota, CFTV 24h ou manutenção preventiva.
          </p>
          <div class="pt-2">
            <button type="button"
                    onclick="window.openNewAppointmentModal()"
                    class="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full btn-glass-primary font-extrabold text-xs">
              <i data-lucide="plus" class="w-4 h-4"></i>
              <span>Lançar Agendamento Agora</span>
            </button>
          </div>
        </div>
      `;
      refreshIcons();
      return;
    }

    container.innerHTML = list.map((apt, idx) => {
      const statusMeta = APP_CONSTANTS.STATUS_META[apt.status] || APP_CONSTANTS.STATUS_META.scheduled;
      const priorityMeta = APP_CONSTANTS.PRIORITY_META[apt.priority] || APP_CONSTANTS.PRIORITY_META.normal;
      const priceText = Number(apt.price) > 0
        ? Number(apt.price).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
        : 'Diagnóstico / Cortesia';

      const dateParts = String(apt.dateKey || '').split('-');
      const dateShort = dateParts.length === 3 ? `${dateParts[2]}/${dateParts[1]}` : apt.dateKey;
      const isLast = idx === list.length - 1;

      return `
        <div class="flex flex-col sm:flex-row items-stretch gap-2.5 sm:gap-4 min-w-0">
          <!-- Coluna Esquerda: Timeline Limpa com Horário em Destaque -->
          <div class="flex sm:flex-col items-center sm:items-center justify-between sm:justify-start gap-2 sm:w-24 shrink-0 sm:pt-2">
            <div class="inline-flex sm:flex-col items-center gap-1.5 sm:gap-0.5 px-3.5 sm:px-3 py-1.5 sm:py-2.5 rounded-full sm:rounded-[20px] glass-pill text-center">
              <span class="text-sm sm:text-base font-black text-cyan-400 tabular-nums leading-none">${apt.timeSlot || '09:00'}</span>
              <span class="text-[10px] font-bold text-slate-400">${dateShort}</span>
              <span class="text-[9px] text-slate-500 font-semibold">${apt.durationMin || 60} min</span>
            </div>
            <div class="hidden sm:flex flex-col items-center flex-1 w-full pt-2">
              <span class="w-2.5 h-2.5 rounded-full ${statusMeta.dotClass} shadow-sm shrink-0"></span>
              ${!isLast ? '<span class="w-[2px] flex-1 min-h-[28px] timeline-stem rounded-full mt-1.5"></span>' : ''}
            </div>
          </div>

          <!-- Card Liquid Glass Arejado -->
          <div class="ms-card flex-1 p-5 sm:p-6 overflow-hidden min-w-0">
            <div class="flex flex-col gap-4">

              <!-- Topo do Card: Badges + Ações Discretas (Editar / Excluir no Canto) -->
              <div class="flex items-start justify-between gap-2 pb-3 border-b border-white/10">
                <div class="flex flex-wrap items-center gap-1.5 min-w-0">
                  <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-extrabold ${statusMeta.badgeClass}">
                    <span class="w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}"></span>
                    <span>${statusMeta.label}</span>
                  </span>
                  <span class="px-2.5 py-1 rounded-full border text-[10px] font-bold ${priorityMeta.class}">
                    ${priorityMeta.label}
                  </span>
                  <span class="px-2.5 py-1 rounded-full glass-inset-panel text-cyan-300 text-[10px] font-bold">
                    📍 ${apt.regionDf || 'Brasília - DF'}
                  </span>
                </div>

                <!-- Editar & Excluir como Ícones Discretos no Canto -->
                <div class="flex items-center gap-1.5 shrink-0">
                  <button type="button"
                          onclick="window.editAppointment('${apt.id}')"
                          title="Editar Agendamento"
                          aria-label="Editar Agendamento"
                          class="w-8 h-8 rounded-full btn-glass-neutral text-slate-400 hover:text-white flex items-center justify-center">
                    <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                  </button>

                  <button type="button"
                          onclick="window.removeAppointment('${apt.id}')"
                          title="Excluir Agendamento"
                          aria-label="Excluir Agendamento"
                          class="w-8 h-8 rounded-full btn-glass-neutral hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 flex items-center justify-center">
                    <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                  </button>
                </div>
              </div>

              <!-- Corpo do Card: Cliente + Metadados Limpos -->
              <div class="space-y-2.5 min-w-0">
                <h3 class="text-base sm:text-lg font-extrabold text-white break-words leading-snug">${apt.clientName}</h3>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-300">
                  <div class="flex items-center gap-1.5 font-semibold text-cyan-300 min-w-0">
                    <i data-lucide="shield" class="w-3.5 h-3.5 shrink-0"></i>
                    <span class="truncate">${apt.serviceType}</span>
                  </div>

                  <div class="flex items-center gap-1.5 font-bold text-emerald-400 min-w-0">
                    <i data-lucide="banknote" class="w-3.5 h-3.5 shrink-0"></i>
                    <span class="truncate">${priceText}</span>
                  </div>

                  ${apt.contactName ? `
                    <div class="flex items-center gap-1.5 text-slate-400 min-w-0">
                      <i data-lucide="user" class="w-3.5 h-3.5 shrink-0"></i>
                      <span class="truncate">${apt.contactName}</span>
                    </div>
                  ` : ''}

                  <div class="flex items-center gap-1.5 text-slate-400 min-w-0">
                    <i data-lucide="hard-hat" class="w-3.5 h-3.5 text-emerald-400 shrink-0"></i>
                    <span class="truncate">${apt.technician || 'Equipe Técnica MS'}</span>
                  </div>
                </div>

                ${apt.address ? `
                  <p class="text-[11px] text-slate-400 flex items-start gap-1.5 pt-0.5 break-words">
                    <i data-lucide="map-pinned" class="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5"></i>
                    <span>${apt.address}</span>
                  </p>
                ` : ''}

                ${apt.notes ? `
                  <p class="text-[11px] text-slate-400 glass-inset-panel rounded-2xl px-3.5 py-2.5 break-words leading-relaxed">
                    ${apt.notes}
                  </p>
                ` : ''}
              </div>

              <!-- Barra de Ações Agrupada: Pílula Verde WhatsApp em Destaque + Ações Translúcidas -->
              <div class="pt-3.5 border-t border-white/10 grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
                <!-- Destaque Primário: WhatsApp -->
                <button type="button"
                        onclick="window.sendAppointmentWhatsApp('${apt.id}', 'confirm')"
                        title="Enviar Confirmação no WhatsApp do Cliente"
                        class="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full btn-glass-primary text-xs font-extrabold">
                  <i data-lucide="message-circle" class="w-3.5 h-3.5 shrink-0"></i>
                  <span>WhatsApp</span>
                </button>

                ${apt.status !== 'in_progress' && apt.status !== 'completed' ? `
                  <button type="button"
                          onclick="window.changeAppointmentStatus('${apt.id}', 'in_progress')"
                          title="Iniciar Atendimento"
                          class="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full btn-glass-neutral text-amber-300 text-xs font-bold">
                    <i data-lucide="play" class="w-3.5 h-3.5 shrink-0"></i>
                    <span>Iniciar</span>
                  </button>
                ` : ''}

                ${apt.status !== 'completed' ? `
                  <button type="button"
                          onclick="window.changeAppointmentStatus('${apt.id}', 'completed')"
                          title="Marcar como Concluído"
                          class="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full btn-glass-neutral text-emerald-300 text-xs font-bold">
                    <i data-lucide="check-circle-2" class="w-3.5 h-3.5 shrink-0"></i>
                    <span>Concluir</span>
                  </button>
                ` : ''}

                <!-- Orçamento -->
                <button type="button"
                        onclick="window.openQuoteFromAppointment('${apt.id}')"
                        title="Gerar ou Editar Orçamento Comercial para este Cliente"
                        class="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full btn-glass-neutral text-amber-300 text-xs font-bold">
                  <i data-lucide="file-spreadsheet" class="w-3.5 h-3.5 shrink-0"></i>
                  <span>Orçamento</span>
                </button>

                <!-- Card / Nota -->
                <button type="button"
                        onclick="window.openClientVoucher('${apt.id}')"
                        title="Gerar Card Visual (PNG) ou Nota de Visita (PDF) para o Cliente"
                        class="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full btn-glass-secondary text-xs font-bold">
                  <i data-lucide="badge-check" class="w-3.5 h-3.5 shrink-0"></i>
                  <span>Card / Nota</span>
                </button>

                <!-- A Caminho -->
                <button type="button"
                        onclick="window.sendAppointmentWhatsApp('${apt.id}', 'on_way')"
                        title="Avisar Cliente: Equipe em Deslocamento"
                        class="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full btn-glass-neutral text-cyan-300 text-xs font-bold">
                  <i data-lucide="navigation" class="w-3.5 h-3.5 shrink-0"></i>
                  <span>A Caminho</span>
                </button>
              </div>

            </div>
          </div>
        </div>
      `;
    }).join('');

    // Fecha o menu gaveta mobile automaticamente ao selecionar um módulo
    const drawer = document.getElementById('mobile-drawer-menu');
    if (drawer && !drawer.classList.contains('hidden')) {
      drawer.classList.add('hidden');
    }

    refreshIcons();
  }

  function renderAll(state) {
    renderSelectedDateHeader(state);
    renderStatusFilterPills(state);
    DashboardModule.updateKPIs(state);
    DashboardModule.renderAnalyticsCharts(state);
    if (window.IntelligenceModule) {
      IntelligenceModule.renderIntelligenceCenter(state);
    }
    if (window.QuotesModule) {
      QuotesModule.renderQuotesSection(state);
    }
    DashboardModule.renderWeekStrip(state);
    DashboardModule.renderRegionSummary(state);
    renderAppointmentsList(state);
    ServicesModule.renderServicesCatalog(state);
    // Fecha o menu gaveta mobile automaticamente ao selecionar um módulo
    const drawer = document.getElementById('mobile-drawer-menu');
    if (drawer && !drawer.classList.contains('hidden')) {
      drawer.classList.add('hidden');
    }

    refreshIcons();
  }

  return {
    refreshIcons,
    switchTab,
    initTabs,
    renderSelectedDateHeader,
    renderStatusFilterPills,
    renderAppointmentsList,
    renderAll
  };
})();

window.UIModule = UIModule;
