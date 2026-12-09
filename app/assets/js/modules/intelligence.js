// assets/js/modules/intelligence.js
// Módulo de Inteligência Operacional, Previsão de Demanda/Receita e Recomendações de Ação (Como Agir & Prever)
const IntelligenceModule = (function() {
  function formatCurrency(val) {
    return Number(val || 0).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    });
  }

  function timeToMinutes(timeStr) {
    const parts = String(timeStr || '09:00').split(':');
    if (parts.length !== 2) return 540;
    return Number(parts[0]) * 60 + Number(parts[1]);
  }

  function minutesToTime(min) {
    const h = String(Math.floor(min / 60)).padStart(2, '0');
    const m = String(min % 60).padStart(2, '0');
    return `${h}:${m}`;
  }

  // Analisa toda a base de agendamentos e gera previsões e ações recomendadas com 1 toque
  function analyzeOperationalIntelligence(state) {
    const all = Array.isArray(state.appointments) ? state.appointments : [];
    const active = all.filter(a => a && a.status !== 'cancelled');
    const todayKey = StorageManager.getTodayKey();
    const selectedDate = state.selectedDateKey || todayKey;
    const monthPrefix = selectedDate.slice(0, 7);

    // 1. ANÁLISE FINANCEIRA, CONVERSÃO DE VISTORIAS & FORECAST DO MÊS
    const monthActive = active.filter(a => String(a.dateKey || '').startsWith(monthPrefix));
    const currentRevenue = monthActive.reduce((acc, a) => acc + (Number(a.price) || 0), 0);
    const paidServices = monthActive.filter(a => Number(a.price) > 0);
    const avgTicket = paidServices.length > 0
      ? paidServices.reduce((acc, a) => acc + Number(a.price), 0) / paidServices.length
      : 1450;

    // Vistorias/Diagnósticos gratuitos (price == 0) representam funil de vendas para novos projetos
    const freeInspections = active.filter(a => Number(a.price) === 0);
    const estimatedConversionValue = freeInspections.length > 0
      ? Math.round(freeInspections.length * avgTicket * 0.65)
      : Math.round(avgTicket);
    const projectedRevenue = currentRevenue + estimatedConversionValue;
    const leadToFollowUp = freeInspections[0] || active[0] || null;

    // 2. INTELIGÊNCIA LOGÍSTICA DF: ROTA DO DIA, COLISÕES E MELHOR JANELA LIVRE
    const dayItems = active
      .filter(a => a.dateKey === selectedDate)
      .sort((a, b) => timeToMinutes(a.timeSlot) - timeToMinutes(b.timeSlot));

    // Detecta RA dominante do dia para agrupar rota
    const dayRegions = {};
    dayItems.forEach(a => {
      const r = a.regionDf || 'Asa Sul';
      dayRegions[r] = (dayRegions[r] || 0) + 1;
    });
    const topDayRegion = Object.entries(dayRegions).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Asa Sul';
    const distinctRegionsToday = Object.keys(dayRegions);

    // Detecta conflitos de horário no mesmo dia
    let conflictPair = null;
    for (let i = 0; i < dayItems.length - 1; i++) {
      const curEnd = timeToMinutes(dayItems[i].timeSlot) + (Number(dayItems[i].durationMin) || 60);
      const nextStart = timeToMinutes(dayItems[i + 1].timeSlot);
      if (curEnd > nextStart) {
        conflictPair = [dayItems[i], dayItems[i + 1]];
        break;
      }
    }

    // Descobre a melhor janela livre entre 08:30 e 17:30
    const candidateSlots = ['08:30', '10:30', '14:00', '16:00'];
    let bestFreeSlot = '10:30';
    for (const slot of candidateSlots) {
      const slotMin = timeToMinutes(slot);
      const busy = dayItems.some(a => {
        const start = timeToMinutes(a.timeSlot);
        const end = start + (Number(a.durationMin) || 60);
        return slotMin >= start - 30 && slotMin < end + 15;
      });
      if (!busy) {
        bestFreeSlot = slot;
        break;
      }
    }

    // 3. PREVISÃO DE RETORNO & CICLO DE MANUTENÇÃO PREVENTIVA (RECORRÊNCIA)
    const completedInstalls = active.filter(a =>
      a.status === 'completed' ||
      String(a.serviceType || '').toLowerCase().includes('cftv') ||
      String(a.serviceType || '').toLowerCase().includes('acesso') ||
      String(a.serviceType || '').toLowerCase().includes('portaria')
    );
    const preventiveCandidate = completedInstalls[0] || active[0] || null;

    // 4. RISCO DE SLA & PRIORIDADE TÁTICA (CHAMADOS URGENTES / ALTA PRIORIDADE)
    const urgentPending = active.filter(a =>
      (a.status === 'scheduled' || a.status === 'in_progress') &&
      (a.priority === 'urgente' || a.priority === 'alta')
    );
    const nextUrgent = urgentPending[0] || dayItems.find(a => a.status === 'scheduled') || null;

    // Cálculo do Score Operacional (0 a 100%)
    const completedTotal = active.filter(a => a.status === 'completed').length;
    const baseScore = active.length > 0 ? Math.round(72 + (completedTotal / active.length) * 24) : 90;
    const finalScore = Math.min(99, Math.max(65, conflictPair ? baseScore - 12 : baseScore));

    return {
      score: finalScore,
      currentRevenue,
      avgTicket,
      freeInspectionsCount: freeInspections.length,
      estimatedConversionValue,
      projectedRevenue,
      leadToFollowUp,
      dayCount: dayItems.length,
      topDayRegion,
      distinctRegionsCount: distinctRegionsToday.length,
      conflictPair,
      bestFreeSlot,
      preventiveCandidate,
      urgentPendingCount: urgentPending.length,
      nextUrgent
    };
  }

  function renderIntelligenceCenter(state) {
    const container = document.getElementById('intelligence-cards-grid');
    const scoreBadge = document.getElementById('intelligence-health-badge');
    if (!container) return;

    const intel = analyzeOperationalIntelligence(state);

    if (scoreBadge) {
      const iconName = intel.conflictPair ? 'alert-triangle' : 'brain-circuit';
      const label = intel.conflictPair
        ? `Atenção: Sobreposição de Horário • Score ${intel.score}%`
        : `Inteligência Ativa • Eficiência Prevista ${intel.score}%`;
      scoreBadge.innerHTML = `<i data-lucide="${iconName}" class="w-3.5 h-3.5 text-cyan-400 shrink-0"></i><span>${label}</span>`;
    }

    // Card 1: Previsão Financeira & Conversão de Vistorias
    const card1LeadName = intel.leadToFollowUp ? intel.leadToFollowUp.clientName : 'Novos Condomínios DF';
    const card1ActionAttr = intel.leadToFollowUp
      ? `onclick="window.sendAppointmentWhatsApp('${intel.leadToFollowUp.id}', 'confirm')"`
      : `onclick="window.openNewAppointmentModal()"`;
    const card1BtnLabel = intel.leadToFollowUp
      ? `Fazer Follow-up: ${card1LeadName.slice(0, 22)}`
      : 'Agendar Nova Vistoria';

    // Card 2: Logística de Rota DF & Janela Livre
    const logisticsStatus = intel.conflictPair
      ? `Sobreposição detectada entre <strong>${intel.conflictPair[0].timeSlot}</strong> e <strong>${intel.conflictPair[1].timeSlot}</strong>. Reajuste um dos horários.`
      : (intel.distinctRegionsCount > 2
          ? `Rota dispersa hoje (${intel.distinctRegionsCount} RAs). Concentre novos encaixes em <strong>${intel.topDayRegion}</strong> às <strong>${intel.bestFreeSlot}</strong>.`
          : `Rota concentrada em <strong>${intel.topDayRegion}</strong>. Melhor janela livre hoje às <strong>${intel.bestFreeSlot}</strong> para encaixe sem trânsito.`);

    // Card 3: Previsão de Manutenção Preventiva (Receita Recorrente)
    const prevName = intel.preventiveCandidate ? intel.preventiveCandidate.clientName : 'Condomínio Cliente';
    const prevRegion = intel.preventiveCandidate ? intel.preventiveCandidate.regionDf : 'Asa Sul';
    const prevId = intel.preventiveCandidate ? intel.preventiveCandidate.id : '';

    // Card 4: Prioridade Tática & SLA NOC
    const urgentTitle = intel.nextUrgent
      ? `${intel.nextUrgent.clientName} (${intel.nextUrgent.timeSlot})`
      : 'Sem chamados críticos pendentes';
    const urgentActionAttr = intel.nextUrgent
      ? `onclick="window.sendAppointmentWhatsApp('${intel.nextUrgent.id}', 'on_way')"`
      : `onclick="window.openNewAppointmentModal()"`;

    container.innerHTML = `
      <!-- CARD 1: PREVISÃO DE RECEITA & CONVERSÃO COMERCIAL -->
      <div class="ms-card p-5 sm:p-6 flex flex-col justify-between gap-4 min-w-0">
        <div class="space-y-2.5 min-w-0">
          <div class="flex items-center justify-between gap-2">
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full glass-pill text-emerald-300 text-[10px] font-extrabold uppercase tracking-wider">
              <i data-lucide="trending-up" class="w-3 h-3 shrink-0"></i>
              <span>Previsão Financeira (30d)</span>
            </span>
            <div class="w-8 h-8 rounded-full bg-emerald-500/12 border border-white/10 flex items-center justify-center text-emerald-400 shrink-0">
              <i data-lucide="sparkles" class="w-4 h-4"></i>
            </div>
          </div>

          <h4 class="text-sm sm:text-base font-extrabold text-white leading-snug">
            Projeção de Fechamento: <span class="text-emerald-400 tabular-nums">${formatCurrency(intel.projectedRevenue)}</span>
          </h4>

          <p class="text-[11px] text-slate-300 leading-relaxed break-words">
            Você possui <strong>${intel.freeInspectionsCount} vistoria(s) diagnóstica(s)</strong> no funil. Com ticket médio de <strong>${formatCurrency(intel.avgTicket)}</strong>, converter essas vistorias adiciona <strong>+${formatCurrency(intel.estimatedConversionValue)}</strong> ao mês.
          </p>
        </div>

        <button type="button"
                ${card1ActionAttr}
                class="w-full py-2.5 px-4 rounded-full btn-glass-primary text-xs font-extrabold flex items-center justify-between gap-2">
          <span class="inline-flex items-center gap-1.5 truncate"><i data-lucide="message-circle" class="w-3.5 h-3.5 shrink-0"></i><span class="truncate">${card1BtnLabel}</span></span>
          <i data-lucide="arrow-right" class="w-3.5 h-3.5 shrink-0"></i>
        </button>
      </div>

      <!-- CARD 2: INTELIGÊNCIA LOGÍSTICA & ROTA POR RA DO DF -->
      <div class="ms-card p-5 sm:p-6 flex flex-col justify-between gap-4 min-w-0">
        <div class="space-y-2.5 min-w-0">
          <div class="flex items-center justify-between gap-2">
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full glass-pill text-cyan-300 text-[10px] font-extrabold uppercase tracking-wider">
              <i data-lucide="map-pin" class="w-3 h-3 shrink-0"></i>
              <span>Logística &amp; Rota DF</span>
            </span>
            <div class="w-8 h-8 rounded-full glass-icon-well flex items-center justify-center text-cyan-400 shrink-0">
              <i data-lucide="route" class="w-4 h-4"></i>
            </div>
          </div>

          <h4 class="text-sm sm:text-base font-extrabold text-white leading-snug">
            Janela Ideal às <span class="text-cyan-400 tabular-nums">${intel.bestFreeSlot}</span> em <span class="text-cyan-400">${intel.topDayRegion}</span>
          </h4>

          <p class="text-[11px] text-slate-300 leading-relaxed break-words">
            ${logisticsStatus}
          </p>
        </div>

        <button type="button"
                onclick="window.scheduleSmartSlot('${intel.bestFreeSlot}', '${intel.topDayRegion}')"
                class="w-full py-2.5 px-4 rounded-full btn-glass-secondary text-xs font-extrabold flex items-center justify-between gap-2">
          <span class="truncate">Encaixar às ${intel.bestFreeSlot} (${intel.topDayRegion})</span>
          <i data-lucide="calendar-plus" class="w-3.5 h-3.5 shrink-0"></i>
        </button>
      </div>

      <!-- CARD 3: PREVISÃO DE MANUTENÇÃO PREVENTIVA & RECORRÊNCIA -->
      <div class="ms-card p-5 sm:p-6 flex flex-col justify-between gap-4 min-w-0">
        <div class="space-y-2.5 min-w-0">
          <div class="flex items-center justify-between gap-2">
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full glass-inset-panel text-indigo-300 text-[10px] font-extrabold uppercase tracking-wider">
              <i data-lucide="repeat" class="w-3 h-3 shrink-0"></i>
              <span>Retenção &amp; Preventiva</span>
            </span>
            <div class="w-8 h-8 rounded-full bg-indigo-500/12 border border-white/10 flex items-center justify-center text-indigo-400 shrink-0">
              <i data-lucide="refresh-cw" class="w-4 h-4"></i>
            </div>
          </div>

          <h4 class="text-sm sm:text-base font-extrabold text-white leading-snug truncate">
            Ciclo Preventivo: ${prevName}
          </h4>

          <p class="text-[11px] text-slate-300 leading-relaxed break-words">
            Sistemas de CFTV, Nobreaks e Controle Facial em <strong>${prevRegion}</strong> exigem revisão trimestral para evitar falhas críticas e gerar receita recorrente (R$ 480,00).
          </p>
        </div>

        <button type="button"
                onclick="window.scheduleSmartPreventive('${prevId}')"
                class="w-full py-2.5 px-4 rounded-full btn-glass-neutral text-indigo-300 text-xs font-extrabold flex items-center justify-between gap-2">
          <span class="truncate">Agendar Revisão Preventiva (+R$ 480)</span>
          <i data-lucide="wrench" class="w-3.5 h-3.5 shrink-0"></i>
        </button>
      </div>

      <!-- CARD 4: COMO AGIR AGORA (PRIORIDADE TÁTICA & SLA NOC 24/7) -->
      <div class="ms-card p-5 sm:p-6 flex flex-col justify-between gap-4 min-w-0">
        <div class="space-y-2.5 min-w-0">
          <div class="flex items-center justify-between gap-2">
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full glass-inset-panel text-amber-300 text-[10px] font-extrabold uppercase tracking-wider">
              <i data-lucide="zap" class="w-3 h-3 shrink-0"></i>
              <span>Próxima Ação Crítica</span>
            </span>
            <div class="w-8 h-8 rounded-full bg-amber-500/12 border border-white/10 flex items-center justify-center text-amber-400 shrink-0">
              <i data-lucide="zap" class="w-4 h-4"></i>
            </div>
          </div>

          <h4 class="text-sm sm:text-base font-extrabold text-white leading-snug truncate">
            ${urgentTitle}
          </h4>

          <p class="text-[11px] text-slate-300 leading-relaxed break-words">
            ${intel.urgentPendingCount > 0
              ? `Existem <strong>${intel.urgentPendingCount} chamado(s) de prioridade Alta/Urgente</strong> aguardando execução. Notifique o deslocamento da equipe para blindar o SLA.`
              : `Todos os chamados prioritários estão sob controle. Antecipe o aviso de deslocamento do próximo cliente do dia.`}
          </p>
        </div>

        <button type="button"
                ${urgentActionAttr}
                class="w-full py-2.5 px-4 rounded-full btn-glass-secondary text-xs font-extrabold flex items-center justify-between gap-2">
          <span class="truncate">Avisar "Equipe A Caminho" (1-Toque)</span>
          <i data-lucide="navigation" class="w-3.5 h-3.5 shrink-0"></i>
        </button>
      </div>
    `;
  }

  return {
    analyzeOperationalIntelligence,
    renderIntelligenceCenter
  };
})();

window.IntelligenceModule = IntelligenceModule;
