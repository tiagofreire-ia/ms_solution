// assets/js/modules/ui.js
// Módulo de Renderização Reativa da Interface do WebApp Admin MS Soluções (100% Mobile-Responsive)
const UIModule = (function() {
  let activeTab = 'agenda';

  function refreshIcons() {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons({ attrs: { 'stroke-width': 1.75 } });
    }
  }

  function switchTab(tabKey) {
    const validTabs = ['agenda', 'clients', 'quotes', 'finance', 'dashboard', 'intelligence', 'catalog'];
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
        btn.classList.add('bg-cyan-500', 'text-slate-950', 'shadow-md');
        btn.classList.remove('text-slate-300');
      } else {
        btn.classList.remove('bg-cyan-500', 'text-slate-950', 'shadow-md');
        btn.classList.add('text-slate-300');
      }
    });

    // Atualiza título da Top Bar Desktop conforme a aba ativa
    updateDesktopTopbarTitle();

    // Fecha o menu gaveta mobile automaticamente ao selecionar um módulo
    const drawer = document.getElementById('mobile-drawer-menu');
    if (drawer && !drawer.classList.contains('hidden')) {
      drawer.classList.add('hidden');
    }

    refreshIcons();
  }

  function formatLongPortugueseDate(dateKey) {
    if (!dateKey) return 'Distrito Federal';
    const parts = dateKey.split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return dateKey;
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    const weekdays = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
    const months = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
    const dayStr = String(parts[2]).padStart(2, '0');
    return `${weekdays[d.getDay()]}, ${dayStr} de ${months[parts[1] - 1]}`;
  }

  function updateDesktopTopbarTitle(activeDateKey) {
    const titleEl = document.getElementById('desktop-topbar-title');
    const dateEl = document.getElementById('desktop-topbar-date');
    const mobileTitleEl = document.getElementById('mobile-topbar-title');
    const mobileDateEl = document.getElementById('mobile-topbar-date');
    const dateKey = activeDateKey || (typeof StorageManager !== 'undefined' ? StorageManager.getTodayKey() : '');
    const tabTitles = {
      agenda: dateKey === (typeof StorageManager !== 'undefined' ? StorageManager.getTodayKey() : '') ? 'Agenda • Hoje' : `Agenda • ${formatDateHeading(dateKey)}`,
      clients: 'Cliente • Base, Follow-up & Campanha',
      quotes: 'Orçamentos & Propostas',
      finance: 'Faturamento & Fluxo de Caixa',
      dashboard: 'Gráficos Operacionais',
      intelligence: 'Previsão & Inteligência',
      catalog: 'Catálogo de Serviços'
    };
    const finalTitle = tabTitles[activeTab] || 'Agenda • Hoje';
    const finalDate = dateKey ? formatLongPortugueseDate(dateKey) : 'Distrito Federal';
    if (titleEl) titleEl.innerText = finalTitle;
    if (dateEl) dateEl.innerText = finalDate;
    if (mobileTitleEl) mobileTitleEl.innerText = finalTitle;
    if (mobileDateEl) mobileDateEl.innerText = finalDate;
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
    updateDesktopTopbarTitle(activeDate);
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
      const priceText = Number(apt.price) > 0
        ? Number(apt.price).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
        : 'Diagnóstico / Cortesia';

      const dateParts = String(apt.dateKey || '').split('-');
      const dateShort = dateParts.length === 3 ? `${dateParts[2]}/${dateParts[1]}` : apt.dateKey;
      const isLast = idx === list.length - 1;

      const accentColors = {
        scheduled: '#00B4D8',
        in_progress: '#F59E0B',
        completed: '#10B981',
        cancelled: '#F43F5E'
      };
      const accentHex = accentColors[apt.status] || '#00B4D8';

      const isFeatured = apt.status === 'in_progress' || idx === 0;

      return `
        <div class="flex items-stretch gap-3 sm:gap-4 min-w-0">
          <!-- Coluna Esquerda Timeline (Desktop >= sm) -->
          <div class="hidden sm:flex flex-col items-center w-16 shrink-0 pt-2">
            <span class="text-sm font-extrabold text-cyan-400 tabular-nums leading-none">${apt.timeSlot || '09:00'}</span>
            <span class="text-[10px] font-semibold text-slate-500 mt-1">${dateShort}</span>
            <span class="w-2.5 h-2.5 rounded-full ${statusMeta.dotClass} shadow-sm mt-2.5 shrink-0"></span>
            ${!isLast ? '<span class="w-[2px] flex-1 min-h-[28px] timeline-stem rounded-full mt-1.5"></span>' : ''}
          </div>

          <!-- Card Liquid Glass estilo iOS 26 (fiel à referência mobile) -->
          <div class="ms-card apt-accent-card ${isFeatured ? 'apt-card-featured' : ''} flex-1 p-4 sm:p-5 overflow-hidden min-w-0" style="--apt-accent: ${accentHex};">
            <div class="flex flex-col gap-3">

              <!-- Linha 1: Horário • RA (Esquerda) + Status Capsule & Editar/Excluir (Direita) -->
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-1.5 min-w-0 text-[11px] font-extrabold uppercase tracking-wider text-cyan-400">
                  <span class="tabular-nums">${apt.timeSlot || '09:00'}</span>
                  <span class="opacity-50">&bull;</span>
                  <span class="truncate">${apt.regionDf || 'Brasília - DF'}</span>
                </div>

                <div class="flex items-center gap-1.5 shrink-0">
                  <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[10px] font-extrabold uppercase tracking-wide ${statusMeta.badgeClass}">
                    <span>${statusMeta.label}</span>
                  </span>
                  <button type="button"
                          onclick="window.editAppointment('${apt.id}')"
                          title="Editar Agendamento"
                          aria-label="Editar Agendamento"
                          class="w-7 h-7 rounded-full btn-card-subtle-glass flex items-center justify-center">
                    <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                  </button>
                  <button type="button"
                          onclick="window.removeAppointment('${apt.id}')"
                          title="Excluir Agendamento"
                          aria-label="Excluir Agendamento"
                          class="w-7 h-7 rounded-full btn-card-subtle-glass hover:text-rose-300 flex items-center justify-center">
                    <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                  </button>
                </div>
              </div>

              <!-- Linha 2: Título, Serviço e Responsável/Valor -->
              <div class="space-y-1 min-w-0">
                <h3 class="text-base sm:text-lg font-extrabold text-white break-words leading-snug">
                  ${apt.clientName}
                </h3>
                <p class="text-xs text-slate-300 flex items-center gap-1.5 min-w-0">
                  <i data-lucide="shield" class="w-3.5 h-3.5 text-cyan-400 shrink-0"></i>
                  <span class="truncate">${apt.serviceType}</span>
                </p>
                <p class="text-[11px] text-slate-400 break-words">
                  ${apt.contactName ? `Responsável: ${apt.contactName} &bull; ` : ''}<strong class="text-emerald-400 font-bold tabular-nums">${priceText}</strong>${apt.technician ? ` &bull; ${apt.technician}` : ''}
                </p>
                ${apt.notes ? `
                  <p class="text-[11px] text-slate-400/90 italic pt-0.5 break-words leading-relaxed">
                    ${apt.notes}
                  </p>
                ` : ''}
              </div>

              <!-- Linha 3: Grid 2x2 de Botões Translúcidos Acetinados (fiel à referência mobile) -->
              <div class="pt-1.5 grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
                <button type="button"
                        onclick="window.sendAppointmentWhatsApp('${apt.id}', 'confirm')"
                        title="Enviar Confirmação no WhatsApp do Cliente"
                        class="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl btn-card-whatsapp text-xs font-bold">
                  <i data-lucide="message-circle" class="w-3.5 h-3.5 shrink-0"></i>
                  <span class="truncate">WhatsApp Cliente</span>
                </button>

                ${apt.status !== 'in_progress' && apt.status !== 'completed' ? `
                  <button type="button"
                          onclick="window.changeAppointmentStatus('${apt.id}', 'in_progress')"
                          title="Iniciar Atendimento"
                          class="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl btn-card-primary-glass text-xs font-bold">
                    <i data-lucide="play" class="w-3.5 h-3.5 shrink-0"></i>
                    <span class="truncate">Iniciar Atendimento</span>
                  </button>
                ` : (apt.status !== 'completed' ? `
                  <button type="button"
                          onclick="window.changeAppointmentStatus('${apt.id}', 'completed')"
                          title="Concluir Atendimento"
                          class="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl btn-card-primary-glass text-xs font-bold">
                    <i data-lucide="check" class="w-3.5 h-3.5 shrink-0"></i>
                    <span class="truncate">Concluir</span>
                  </button>
                ` : '')}

                <button type="button"
                        onclick="window.sendAppointmentWhatsApp('${apt.id}', 'on_way')"
                        title="Avisar Cliente: Equipe em Deslocamento"
                        class="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl btn-card-subtle-glass text-xs font-semibold">
                  <i data-lucide="navigation" class="w-3.5 h-3.5 text-cyan-400 shrink-0"></i>
                  <span class="truncate">A Caminho</span>
                </button>

                <button type="button"
                        onclick="window.openClientVoucher('${apt.id}')"
                        title="Card Visual (PNG) ou Nota (PDF)"
                        class="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl btn-card-subtle-glass text-xs font-semibold">
                  <i data-lucide="badge-check" class="w-3.5 h-3.5 text-cyan-400 shrink-0"></i>
                  <span class="truncate">Card / Nota</span>
                </button>

                <button type="button"
                        onclick="window.openQuoteFromAppointment('${apt.id}')"
                        title="Gerar ou Editar Orçamento Comercial"
                        class="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl btn-card-subtle-glass text-xs font-semibold">
                  <i data-lucide="file-spreadsheet" class="w-3.5 h-3.5 text-cyan-400 shrink-0"></i>
                  <span class="truncate">Orçamento</span>
                </button>
              </div>

            </div>
          </div>
        </div>
      `;
    }).join('');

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
    if (window.FinanceModule) {
      FinanceModule.renderFinanceSection(state);
    }
    if (window.ClientsModule) {
      ClientsModule.renderClientsSection(state);
    }
    DashboardModule.renderWeekStrip(state);
    DashboardModule.renderRegionSummary(state);
    if (typeof DashboardModule.renderRouteAssistant === 'function') {
      DashboardModule.renderRouteAssistant(state);
    }
    renderAppointmentsList(state);
    ServicesModule.renderServicesCatalog(state);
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
