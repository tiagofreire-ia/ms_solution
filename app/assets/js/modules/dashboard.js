// assets/js/modules/dashboard.js
// Módulo de Métricas Operacionais, Gráficos Analíticos (Barras, Rosca/Donut e Funil), Calendário de 7 Dias e Mapa de RAs do DF
const DashboardModule = (function() {
  function formatCurrency(val) {
    return Number(val || 0).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    });
  }

  function updateKPIs(state) {
    const all = Array.isArray(state.appointments) ? state.appointments : [];
    const todayKey = StorageManager.getTodayKey();
    const activeDate = state.selectedDateKey || todayKey;
    const currentMonthPrefix = activeDate.slice(0, 7);

    const dayApts = all.filter(a => a.dateKey === activeDate && a.status !== 'cancelled');
    const pendingDay = dayApts.filter(a => a.status === 'scheduled' || a.status === 'in_progress');
    const completedMonth = all.filter(a => String(a.dateKey || '').startsWith(currentMonthPrefix) && a.status === 'completed');
    const monthRevenue = all
      .filter(a => String(a.dateKey || '').startsWith(currentMonthPrefix) && a.status !== 'cancelled')
      .reduce((acc, item) => acc + (Number(item.price) || 0), 0);

    const elTodayCount = document.getElementById('kpi-day-total');
    const elPendingCount = document.getElementById('kpi-day-pending');
    const elMonthCompleted = document.getElementById('kpi-month-completed');
    const elMonthRevenue = document.getElementById('kpi-month-revenue');

    if (elTodayCount) elTodayCount.innerText = String(dayApts.length);
    if (elPendingCount) elPendingCount.innerText = String(pendingDay.length);
    if (elMonthCompleted) elMonthCompleted.innerText = String(completedMonth.length);
    if (elMonthRevenue) elMonthRevenue.innerText = formatCurrency(monthRevenue);

    // Atualiza as barras de tendência minimalistas dos KPIs
    const monthTotal = all.filter(a => String(a.dateKey || '').startsWith(currentMonthPrefix) && a.status !== 'cancelled').length;
    const setBar = (id, pct) => {
      const el = document.getElementById(id);
      if (el) el.style.width = `${Math.min(100, Math.max(12, Math.round(pct)))}%`;
    };
    setBar('kpi-bar-day', dayApts.length > 0 ? Math.min(100, dayApts.length * 20) : 14);
    setBar('kpi-bar-pending', dayApts.length > 0 ? (pendingDay.length / dayApts.length) * 100 : 12);
    setBar('kpi-bar-completed', monthTotal > 0 ? (completedMonth.length / monthTotal) * 100 : 18);
    setBar('kpi-bar-revenue', monthRevenue > 0 ? Math.min(100, (monthRevenue / 15000) * 100) : 16);
  }

  function renderWeekStrip(state) {
    const strip = document.getElementById('week-calendar-strip');
    if (!strip) return;

    const todayKey = StorageManager.getTodayKey();
    const selectedKey = state.selectedDateKey || todayKey;
    const all = Array.isArray(state.appointments) ? state.appointments : [];

    const baseDate = new Date(selectedKey + 'T12:00:00');
    const weekdays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

    const days = [];
    for (let offset = -2; offset <= 4; offset++) {
      const d = new Date(baseDate);
      d.setDate(d.getDate() + offset);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const key = `${y}-${m}-${day}`;

      const dayItems = all.filter(a => a.dateKey === key && a.status !== 'cancelled');
      const completedCount = dayItems.filter(a => a.status === 'completed').length;

      days.push({
        key,
        weekday: key === todayKey ? 'Hoje' : weekdays[d.getDay()],
        dayNumber: day,
        monthLabel: months[d.getMonth()],
        isSelected: key === selectedKey,
        isToday: key === todayKey,
        totalCount: dayItems.length,
        allDone: dayItems.length > 0 && completedCount === dayItems.length
      });
    }

    strip.innerHTML = days.map(item => {
      const activeClasses = item.isSelected
        ? 'glass-pill text-white shadow-lg'
        : 'glass-inset-panel text-slate-300 hover:border-cyan-400/35';

      let dotColor = 'bg-slate-600';
      if (item.totalCount > 0) {
        dotColor = item.allDone ? 'bg-emerald-400' : 'bg-cyan-400';
      }

      return `
        <button type="button"
                onclick="window.selectAgendaDate('${item.key}')"
                class="rounded-2xl py-2.5 px-1 sm:p-3 text-center transition flex flex-col items-center justify-between gap-1 min-w-0 ${activeClasses}">
          <span class="text-[9px] sm:text-[10px] font-extrabold uppercase tracking-tight sm:tracking-wider truncate w-full ${item.isToday ? 'text-emerald-400' : 'text-slate-400'}">
            ${item.weekday}
          </span>
          <span class="text-sm sm:text-lg font-extrabold tabular-nums leading-none">${item.dayNumber}</span>
          <span class="hidden sm:block text-[10px] text-slate-400">${item.monthLabel}</span>
          <div class="flex items-center gap-1 mt-0.5">
            <span class="w-1.5 h-1.5 rounded-full ${dotColor}"></span>
            <span class="text-[9px] sm:text-[10px] font-bold text-slate-300 tabular-nums">${item.totalCount}</span>
          </div>
        </button>
      `;
    }).join('');
  }

  function renderRegionSummary(state) {
    const container = document.getElementById('region-df-summary');
    if (!container) return;

    const all = (state.appointments || []).filter(a => a.status !== 'cancelled');
    const counts = {};
    all.forEach(a => {
      const reg = a.regionDf || 'Plano Piloto';
      counts[reg] = (counts[reg] || 0) + 1;
    });

    const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 6);
    if (entries.length === 0) {
      container.innerHTML = `<p class="text-xs text-slate-500">Nenhum atendimento ativo distribuído por RA.</p>`;
      return;
    }

    const maxCount = Math.max(1, entries[0][1]);

    container.innerHTML = entries.map(([region, count]) => {
      const pct = Math.round((count / maxCount) * 100);
      return `
        <div class="p-3 rounded-2xl glass-inset-panel text-xs space-y-2">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-1.5 min-w-0">
              <i data-lucide="map-pin" class="w-3.5 h-3.5 text-cyan-400 shrink-0"></i>
              <span class="font-bold text-slate-200 truncate">${region}</span>
            </div>
            <span class="px-2.5 py-0.5 rounded-full glass-pill text-cyan-300 text-[10px] font-extrabold shrink-0 tabular-nums">
              ${count} ${count === 1 ? 'chamado' : 'chamados'}
            </span>
          </div>
          <div class="w-full h-1.5 rounded-full kpi-progress-track overflow-hidden">
            <div class="h-full rounded-full ra-bar-fill transition-all duration-500" style="width: ${pct}%"></div>
          </div>
        </div>
      `;
    }).join('');
  }

  // =========================================================================
  // RENDERIZAÇÃO DOS 3 GRÁFICOS ANALÍTICOS DO DASHBOARD
  // =========================================================================
  function renderAnalyticsCharts(state) {
    renderWeeklyBarsChart(state);
    renderServicesDonutChart(state);
    renderStatusFunnelChart(state);
  }

  function renderWeeklyBarsChart(state) {
    const container = document.getElementById('chart-weekly-bars');
    if (!container) return;

    const todayKey = StorageManager.getTodayKey();
    const selectedKey = state.selectedDateKey || todayKey;
    const all = Array.isArray(state.appointments) ? state.appointments : [];
    const baseDate = new Date(selectedKey + 'T12:00:00');
    const weekdays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

    const points = [];
    let maxVal = 1;

    for (let offset = -3; offset <= 3; offset++) {
      const d = new Date(baseDate);
      d.setDate(d.getDate() + offset);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const key = `${y}-${m}-${day}`;

      const items = all.filter(a => a.dateKey === key && a.status !== 'cancelled');
      const count = items.length;
      if (count > maxVal) maxVal = count;

      points.push({
        key,
        label: key === todayKey ? 'Hoje' : weekdays[d.getDay()],
        dayNum: day,
        count,
        isSelected: key === selectedKey
      });
    }

    container.innerHTML = points.map(p => {
      const heightPct = p.count > 0 ? Math.max(22, Math.round((p.count / maxVal) * 100)) : 10;
      const barStyle = p.isSelected
        ? 'background: linear-gradient(180deg, #00B4D8 0%, #3A86FF 100%); box-shadow: 0 8px 20px rgba(0, 180, 216, 0.35);'
        : (p.count > 0 ? 'background: linear-gradient(180deg, rgba(0, 180, 216, 0.65) 0%, rgba(58, 134, 255, 0.45) 100%);' : 'background: rgba(148, 163, 184, 0.16);');

      return `
        <button type="button"
                onclick="window.selectAgendaDate('${p.key}')"
                class="flex-1 flex flex-col items-center justify-end h-full gap-1.5 group min-w-0">
          <span class="text-[10px] font-extrabold tabular-nums ${p.count > 0 ? 'text-cyan-300' : 'text-slate-500'}">${p.count}</span>
          <div class="w-full max-w-[30px] h-28 flex items-end justify-center glass-inset-panel rounded-full p-1">
            <div class="w-full rounded-full transition-all duration-500" style="height: ${heightPct}%; ${barStyle}"></div>
          </div>
          <span class="text-[10px] font-bold truncate w-full text-center ${p.isSelected ? 'text-cyan-300' : 'text-slate-400'}">${p.label}</span>
        </button>
      `;
    }).join('');
  }

  function renderServicesDonutChart(state) {
    const container = document.getElementById('chart-services-donut');
    if (!container) return;

    const active = (state.appointments || []).filter(a => a.status !== 'cancelled');
    const counts = {};
    active.forEach(a => {
      const raw = String(a.serviceType || 'Visita Técnica');
      const shortName = raw.split('—')[0].trim();
      counts[shortName] = (counts[shortName] || 0) + 1;
    });

    const palette = ['#00B4D8', '#3A86FF', '#10B981', '#F59E0B', '#818CF8'];
    const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const total = Math.max(1, active.length);

    const radius = 44;
    const circumference = 2 * Math.PI * radius;
    let accumulatedPct = 0;

    const circlesSvg = entries.length > 0
      ? entries.map(([name, cnt], idx) => {
          const pct = cnt / total;
          const dash = pct * circumference;
          const offset = -accumulatedPct * circumference;
          accumulatedPct += pct;
          return `<circle cx="60" cy="60" r="${radius}" fill="transparent" stroke="${palette[idx % palette.length]}" stroke-width="14" stroke-dasharray="${dash} ${circumference}" stroke-dashoffset="${offset}" stroke-linecap="round"/>`;
        }).join('')
      : `<circle cx="60" cy="60" r="${radius}" fill="transparent" stroke="#334155" stroke-width="14"/>`;

    const legendHtml = entries.length > 0
      ? entries.map(([name, cnt], idx) => {
          const pct = Math.round((cnt / total) * 100);
          return `
            <div class="flex items-center justify-between gap-2 text-[11px] min-w-0">
              <div class="flex items-center gap-2 min-w-0">
                <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${palette[idx % palette.length]}"></span>
                <span class="text-slate-300 font-semibold truncate">${name}</span>
              </div>
              <strong class="text-white font-extrabold shrink-0">${cnt} (${pct}%)</strong>
            </div>
          `;
        }).join('')
      : `<p class="text-xs text-slate-500">Cadastre agendamentos para visualizar a distribuição.</p>`;

    container.innerHTML = `
      <div class="relative w-28 h-28 shrink-0 flex items-center justify-center">
        <svg viewBox="0 0 120 120" class="w-28 h-28 -rotate-90">
          ${circlesSvg}
        </svg>
        <div class="absolute inset-0 flex flex-col items-center justify-center text-center">
          <strong class="text-lg font-black text-white leading-none">${active.length}</strong>
          <span class="text-[9px] font-bold uppercase text-slate-400 mt-0.5">Ordens</span>
        </div>
      </div>
      <div class="flex-1 w-full space-y-1.5 min-w-0">
        ${legendHtml}
      </div>
    `;
  }

  function renderStatusFunnelChart(state) {
    const container = document.getElementById('chart-status-funnel');
    if (!container) return;

    const all = Array.isArray(state.appointments) ? state.appointments : [];
    const total = Math.max(1, all.length);

    const groups = [
      { key: 'completed', label: 'Concluídos', color: 'bg-emerald-400', textColor: 'text-emerald-400' },
      { key: 'in_progress', label: 'Em Atendimento', color: 'bg-amber-400', textColor: 'text-amber-400' },
      { key: 'scheduled', label: 'Agendados', color: 'bg-cyan-400', textColor: 'text-cyan-400' },
      { key: 'cancelled', label: 'Cancelados', color: 'bg-rose-400', textColor: 'text-rose-400' }
    ];

    container.innerHTML = groups.map(g => {
      const cnt = all.filter(a => a.status === g.key).length;
      const pct = all.length > 0 ? Math.round((cnt / total) * 100) : 0;
      return `
        <div class="space-y-1">
          <div class="flex items-center justify-between text-[11px]">
            <span class="font-bold text-slate-300">${g.label}</span>
            <strong class="${g.textColor} font-extrabold">${cnt} (${pct}%)</strong>
          </div>
          <div class="w-full h-2 rounded-full kpi-progress-track overflow-hidden">
            <div class="h-full rounded-full ${g.color} transition-all duration-500" style="width: ${Math.max(cnt > 0 ? 8 : 0, pct)}%"></div>
          </div>
        </div>
      `;
    }).join('');
  }

  return {
    updateKPIs,
    renderWeekStrip,
    renderRegionSummary,
    renderAnalyticsCharts
  };
})();

window.DashboardModule = DashboardModule;
