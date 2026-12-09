// assets/js/modules/dashboard.js
// Módulo de Métricas Operacionais, Gráficos Analíticos (Barras, Rosca/Donut e Funil), Calendário de 7 Dias e Mapa de RAs do DF
const DashboardModule = (function() {
  function formatCurrency(val) {
    return Number(val || 0).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    });
  }

  function buildSparklineSvg(values, strokeStart, strokeEnd, gradId, wide) {
    const pts = (Array.isArray(values) && values.length >= 2) ? values : [2, 4, 3, 5, 4, 7];
    const w = wide ? 180 : 96;
    const h = 38;
    const padX = 5;
    const padTop = 6;
    const padBottom = 5;
    const min = Math.min(...pts);
    const max = Math.max(...pts);
    const span = max - min || 1;

    const coords = pts.map((v, i) => {
      const x = padX + (i / (pts.length - 1)) * (w - padX * 2);
      const y = (h - padBottom) - ((v - min) / span) * (h - padTop - padBottom);
      return [Number(x.toFixed(1)), Number(y.toFixed(1))];
    });

    let linePath = `M ${coords[0][0]} ${coords[0][1]}`;
    for (let i = 0; i < coords.length - 1; i++) {
      const [x0, y0] = coords[i];
      const [x1, y1] = coords[i + 1];
      const cx = Number(((x0 + x1) / 2).toFixed(1));
      linePath += ` C ${cx} ${y0}, ${cx} ${y1}, ${x1} ${y1}`;
    }

    const last = coords[coords.length - 1];
    const first = coords[0];
    const areaPath = `${linePath} L ${last[0]} ${h} L ${first[0]} ${h} Z`;

    return `
      <svg viewBox="0 0 ${w} ${h}" class="w-full h-full overflow-visible" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="${gradId}-stroke" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="${strokeStart}" />
            <stop offset="100%" stop-color="${strokeEnd}" />
          </linearGradient>
          <linearGradient id="${gradId}-fill" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="${strokeEnd}" stop-opacity="0.34" />
            <stop offset="100%" stop-color="${strokeStart}" stop-opacity="0.01" />
          </linearGradient>
        </defs>
        <path d="${areaPath}" fill="url(#${gradId}-fill)" class="spark-area-anim" />
        <path d="${linePath}" fill="none" stroke="url(#${gradId}-stroke)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" class="spark-line-anim" />
        <circle cx="${last[0]}" cy="${last[1]}" r="3" fill="${strokeEnd}" class="spark-area-anim" />
        <circle cx="${last[0]}" cy="${last[1]}" r="6" fill="${strokeEnd}" fill-opacity="0.22" class="spark-area-anim" />
      </svg>
    `;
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

    // Monta séries de 6 dias para os gráficos sparkline nos 4 KPI cards
    const baseDate = new Date(activeDate + 'T12:00:00');
    const daySeries = [];
    const pendingSeries = [];
    const completedSeries = [];
    const revenueSeries = [];

    for (let offset = -4; offset <= 1; offset++) {
      const d = new Date(baseDate);
      d.setDate(d.getDate() + offset);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const list = all.filter(a => a.dateKey === key && a.status !== 'cancelled');
      daySeries.push(list.length);
      pendingSeries.push(list.filter(a => a.status === 'scheduled' || a.status === 'in_progress').length);
      completedSeries.push(list.filter(a => a.status === 'completed').length);
      revenueSeries.push(list.reduce((s, a) => s + (Number(a.price) || 0), 0));
    }

    const withCurve = (arr, fallback) => (Math.max(...arr) === Math.min(...arr) ? fallback : arr);

    const renderSpark = (id, series, fallback, c1, c2, wide) => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = buildSparklineSvg(withCurve(series, fallback), c1, c2, id, wide);
    };

    renderSpark('kpi-spark-day', daySeries, [1, 2, 1.5, 3, 2.4, Math.max(3.5, dayApts.length)], '#00B4D8', '#38E8FF', false);
    renderSpark('kpi-spark-pending', pendingSeries, [2, 1.4, 2.6, 1.8, 2.2, Math.max(1.6, pendingDay.length)], '#F59E0B', '#FBBF24', false);
    renderSpark('kpi-spark-completed', completedSeries, [1, 1.4, 1.9, 2.6, 3.3, Math.max(4, completedMonth.length)], '#059669', '#34D399', false);
    renderSpark('kpi-spark-revenue', revenueSeries, [1200, 2600, 2100, 4200, 3800, Math.max(5400, monthRevenue)], '#00B4D8', '#3A86FF', true);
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
        ? 'week-day-active shadow-lg'
        : 'glass-inset-panel text-slate-300 hover:border-cyan-400/35';

      let dotColor = 'bg-slate-600';
      if (item.totalCount > 0) {
        dotColor = item.isSelected ? 'bg-white' : (item.allDone ? 'bg-emerald-400' : 'bg-cyan-400');
      }

      return `
        <button type="button"
                onclick="window.selectAgendaDate('${item.key}')"
                class="rounded-2xl py-2 px-1 sm:p-2.5 text-center transition flex flex-col items-center justify-between gap-0.5 min-w-0 ${activeClasses}">
          <span class="text-[9px] sm:text-[10px] font-bold uppercase tracking-tight truncate w-full ${item.isSelected ? 'opacity-90' : (item.isToday ? 'text-emerald-400' : 'text-slate-400')}">
            ${item.weekday}
          </span>
          <span class="text-sm sm:text-base font-extrabold tabular-nums leading-tight">${item.dayNumber}</span>
          <div class="flex items-center gap-1 mt-0.5">
            <span class="w-1.5 h-1.5 rounded-full ${dotColor}"></span>
            <span class="text-[9px] font-bold tabular-nums ${item.isSelected ? 'opacity-90' : 'text-slate-400'}">${item.totalCount}</span>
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

    const totalAll = Math.max(1, all.length);

    container.innerHTML = entries.map(([region, count], idx) => {
      const pct = Math.max(12, Math.round((count / totalAll) * 100));
      return `
        <div class="space-y-1.5">
          <div class="flex items-center justify-between gap-2 text-xs">
            <span class="font-semibold text-slate-200 truncate">${region}</span>
            <span class="text-[11px] font-bold text-slate-400 shrink-0 tabular-nums">
              ${pct}% <span class="opacity-60">(${count})</span>
            </span>
          </div>
          <div class="w-full h-1.5 rounded-full kpi-progress-track overflow-hidden">
            <div class="h-full rounded-full ra-bar-fill chart-bar-grow-x" style="width: ${pct}%; animation-delay: ${idx * 70}ms"></div>
          </div>
        </div>
      `;
    }).join('');
  }

  // =========================================================================
  // ASSISTENTE DE ROTA & RADAR DF (DADOS REAIS DO PRÓXIMO ATENDIMENTO)
  // =========================================================================
  function renderRouteAssistant(state) {
    const container = document.getElementById('route-assistant-content');
    const etaPill = document.getElementById('route-assistant-eta-pill');
    if (!container) return;

    const all = (state.appointments || []).filter(a => a && a.status !== 'cancelled' && a.status !== 'completed');
    const activeDate = state.selectedDateKey || StorageManager.getTodayKey();
    const dayQueue = all
      .filter(a => a.dateKey === activeDate)
      .sort((a, b) => String(a.timeSlot || '').localeCompare(String(b.timeSlot || '')));

    const targetApt =
      dayQueue.find(a => a.status === 'in_progress') ||
      dayQueue[0] ||
      all.sort((a, b) => `${a.dateKey}_${a.timeSlot}`.localeCompare(`${b.dateKey}_${b.timeSlot}`))[0] ||
      null;

    // Coordenadas estilizadas no mapa SVG do DF (Central NOC no Plano Piloto: 196, 84)
    const regionMeta = {
      'Asa Sul': { x: 184, y: 112, eta: 9 },
      'Plano Piloto': { x: 196, y: 84, eta: 6 },
      'Asa Norte': { x: 204, y: 58, eta: 10 },
      'Sudoeste': { x: 158, y: 92, eta: 11 },
      'Noroeste': { x: 172, y: 54, eta: 12 },
      'Lago Sul': { x: 242, y: 126, eta: 15 },
      'Lago Norte': { x: 246, y: 52, eta: 16 },
      'Guará': { x: 136, y: 118, eta: 16 },
      'Park Way': { x: 172, y: 148, eta: 19 },
      'Águas Claras': { x: 102, y: 118, eta: 22 },
      'Vicente Pires': { x: 108, y: 86, eta: 21 },
      'Taguatinga': { x: 74, y: 108, eta: 24 },
      'Ceilândia': { x: 46, y: 98, eta: 30 },
      'Samambaia': { x: 64, y: 142, eta: 29 },
      'Sobradinho': { x: 256, y: 28, eta: 26 },
      'Gama': { x: 132, y: 164, eta: 35 }
    };

    const regionName = targetApt ? (targetApt.regionDf || 'Asa Sul') : 'Asa Sul';
    const matchedKey = Object.keys(regionMeta).find(k => regionName.toLowerCase().includes(k.toLowerCase())) || 'Asa Sul';
    const dest = regionMeta[matchedKey];
    const origin = { x: 196, y: 84 };
    const midX = Math.round((origin.x + dest.x) / 2);
    const midY = Math.round(Math.min(origin.y, dest.y) - 12);

    const isMoving = targetApt && targetApt.status === 'in_progress';
    const statusLabel = targetApt ? (isMoving ? 'EM DESLOCAMENTO' : 'PRÓXIMA ROTA') : 'CENTRAL LIVRE';
    const statusClass = isMoving
      ? 'bg-amber-500/20 text-amber-300 border-amber-400/40'
      : 'bg-cyan-500/20 text-cyan-300 border-cyan-400/40';

    if (etaPill) {
      etaPill.innerText = targetApt ? `~${dest.eta} min` : 'NOC 24h';
    }

    const destQuery = encodeURIComponent(
      targetApt
        ? `${targetApt.address || targetApt.clientName}, ${regionName}, Brasília - DF`
        : 'Setor Comercial Sul, Brasília - DF'
    );
    const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${destQuery}`;

    container.innerHTML = `
      <div class="route-map-surface relative p-3.5 space-y-3">
        <!-- Mapa Vetorial Estilizado de Brasília / DF com Rota Animada -->
        <div class="relative h-44 rounded-2xl overflow-hidden border border-white/10">
          <svg viewBox="0 0 320 180" class="w-full h-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <defs>
              <linearGradient id="route-line-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stop-color="#10B981" />
                <stop offset="50%" stop-color="#00B4D8" />
                <stop offset="100%" stop-color="#3A86FF" />
              </linearGradient>
              <radialGradient id="dest-glow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stop-color="#00B4D8" stop-opacity="0.55" />
                <stop offset="100%" stop-color="#00B4D8" stop-opacity="0" />
              </radialGradient>
            </defs>

            <!-- Malha Viária Sutil DF -->
            <g stroke="rgba(148,163,184,0.16)" stroke-width="1" fill="none">
              <path d="M0 40 L320 40 M0 90 L320 90 M0 140 L320 140 M60 0 L60 180 M130 0 L130 180 M200 0 L200 180 M270 0 L270 180" />
              <path d="M22 114 Q110 106 196 84 Q240 74 295 45" stroke="rgba(148,163,184,0.28)" stroke-width="1.5" />
              <path d="M180 12 L205 168" stroke="rgba(148,163,184,0.28)" stroke-width="1.5" />
              <path d="M62 148 Q128 124 184 112 Q228 118 262 130" stroke="rgba(148,163,184,0.22)" stroke-width="1.2" />
            </g>

            <!-- Silhueta do Lago Paranoá -->
            <path d="M224 38 C252 46, 272 68, 266 96 C260 122, 240 146, 218 136 C210 128, 224 110, 228 92 C232 74, 212 52, 224 38 Z"
                  fill="rgba(0, 180, 216, 0.14)" stroke="rgba(0, 180, 216, 0.28)" stroke-width="1" />

            <!-- Rota Animada NOC -> Destino -->
            <path d="M ${origin.x} ${origin.y} Q ${midX} ${midY} ${dest.x} ${dest.y}"
                  fill="none" stroke="url(#route-line-grad)" stroke-width="3" stroke-linecap="round" class="route-path-anim" />

            <!-- Origem: Central NOC -->
            <circle cx="${origin.x}" cy="${origin.y}" r="8" fill="rgba(16,185,129,0.22)" />
            <circle cx="${origin.x}" cy="${origin.y}" r="3.5" fill="#10B981" />

            <!-- Destino: Atendimento Atual -->
            <circle cx="${dest.x}" cy="${dest.y}" r="18" fill="url(#dest-glow)" />
            <circle cx="${dest.x}" cy="${dest.y}" r="5" fill="#00B4D8" stroke="#ffffff" stroke-width="1.5" />

            <!-- Rótulos das RAs Principais -->
            <g font-size="8.5" font-weight="700" class="route-map-labels" font-family="Plus Jakarta Sans, sans-serif">
              <text x="196" y="74" text-anchor="middle">Plano Piloto</text>
              <text x="184" y="128" text-anchor="middle">Asa Sul</text>
              <text x="260" y="142" text-anchor="middle">Lago Sul</text>
              <text x="68" y="124" text-anchor="middle">Taguatinga</text>
              <text x="108" y="106" text-anchor="middle">Águas Claras</text>
            </g>
          </svg>
        </div>

        <!-- Cartão Translúcido Inferior com Equipe, ETA e Ação Real no Maps -->
        <div class="route-overlay-card rounded-2xl p-3.5 space-y-2.5">
          <div class="flex items-start justify-between gap-2">
            <div class="flex items-center gap-2.5 min-w-0">
              <div class="w-8 h-8 rounded-xl glass-icon-well flex items-center justify-center text-cyan-400 shrink-0">
                <i data-lucide="users" class="w-4 h-4"></i>
              </div>
              <div class="min-w-0">
                <strong class="block text-xs font-extrabold text-white truncate">
                  ${targetApt ? (targetApt.technician || 'Equipe Tática 01') : 'Equipe Tática 01 (Plantão)'}
                </strong>
                <span class="block text-[10px] text-slate-400 truncate">
                  ${targetApt ? `Tempo estimado: ${dest.eta} min • ${targetApt.timeSlot || '09:00'}` : 'Nenhuma rota pendente no momento'}
                </span>
              </div>
            </div>
            <span class="px-2 py-0.5 rounded-lg border text-[9px] font-extrabold tracking-wide shrink-0 ${statusClass}">
              ${statusLabel}
            </span>
          </div>

          <div class="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
            <span class="text-[11px] text-slate-300 truncate">
              ${targetApt ? `${targetApt.clientName} • ${regionName}` : 'Central NOC • Setor Comercial Sul'}
            </span>
            <a href="${mapsUrl}"
               target="_blank"
               rel="noopener noreferrer"
               class="inline-flex items-center gap-1 px-3 py-1.5 rounded-full btn-glass-secondary text-[10px] font-extrabold shrink-0">
              <i data-lucide="map-pin" class="w-3 h-3"></i>
              <span>Abrir Rota</span>
            </a>
          </div>
        </div>
      </div>
    `;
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

    container.innerHTML = points.map((p, idx) => {
      const heightPct = p.count > 0 ? Math.max(22, Math.round((p.count / maxVal) * 100)) : 10;
      const barStyle = p.isSelected
        ? 'background: linear-gradient(180deg, #38E8FF 0%, #00B4D8 45%, #3A86FF 100%); box-shadow: 0 8px 20px rgba(0, 180, 216, 0.38);'
        : (p.count > 0 ? 'background: linear-gradient(180deg, rgba(56, 232, 255, 0.78) 0%, rgba(0, 180, 216, 0.65) 48%, rgba(58, 134, 255, 0.55) 100%);' : 'background: linear-gradient(180deg, rgba(148, 163, 184, 0.24) 0%, rgba(148, 163, 184, 0.10) 100%);');

      return `
        <button type="button"
                onclick="window.selectAgendaDate('${p.key}')"
                class="flex-1 flex flex-col items-center justify-end h-full gap-1.5 group min-w-0">
          <span class="text-[10px] font-extrabold tabular-nums ${p.count > 0 ? 'text-cyan-300' : 'text-slate-500'}">${p.count}</span>
          <div class="w-full max-w-[30px] h-28 flex items-end justify-center glass-inset-panel rounded-full p-1">
            <div class="w-full rounded-full chart-bar-grow-y" style="height: ${heightPct}%; ${barStyle} animation-delay: ${idx * 60}ms;"></div>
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

    const gradPairs = [
      ['#38E8FF', '#00B4D8'],
      ['#00B4D8', '#3A86FF'],
      ['#34D399', '#059669'],
      ['#FBBF24', '#F97316'],
      ['#A78BFA', '#6366F1']
    ];
    const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const total = Math.max(1, active.length);

    const radius = 44;
    const circumference = 2 * Math.PI * radius;
    let accumulatedPct = 0;

    const defsSvg = gradPairs.map(([c1, c2], idx) => `
      <linearGradient id="donut-grad-${idx}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${c1}" />
        <stop offset="100%" stop-color="${c2}" />
      </linearGradient>
    `).join('');

    const circlesSvg = entries.length > 0
      ? entries.map(([name, cnt], idx) => {
          const pct = cnt / total;
          const dash = pct * circumference;
          const offset = -accumulatedPct * circumference;
          accumulatedPct += pct;
          return `<circle cx="60" cy="60" r="${radius}" fill="transparent" stroke="url(#donut-grad-${idx % gradPairs.length})" stroke-width="14" stroke-dasharray="${dash} ${circumference}" stroke-dashoffset="${offset}" stroke-linecap="round"/>`;
        }).join('')
      : `<circle cx="60" cy="60" r="${radius}" fill="transparent" stroke="#334155" stroke-width="14"/>`;

    const legendHtml = entries.length > 0
      ? entries.map(([name, cnt], idx) => {
          const pct = Math.round((cnt / total) * 100);
          const [c1, c2] = gradPairs[idx % gradPairs.length];
          return `
            <div class="flex items-center justify-between gap-2 text-[11px] min-w-0">
              <div class="flex items-center gap-2 min-w-0">
                <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:linear-gradient(135deg, ${c1}, ${c2})"></span>
                <span class="text-slate-300 font-semibold truncate">${name}</span>
              </div>
              <strong class="text-white font-extrabold shrink-0">${cnt} (${pct}%)</strong>
            </div>
          `;
        }).join('')
      : `<p class="text-xs text-slate-500">Cadastre agendamentos para visualizar a distribuição.</p>`;

    container.innerHTML = `
      <div class="relative w-28 h-28 shrink-0 flex items-center justify-center">
        <svg viewBox="0 0 120 120" class="w-28 h-28 -rotate-90 donut-svg-anim">
          <defs>${defsSvg}</defs>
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
      { key: 'completed', label: 'Concluídos', grad: 'linear-gradient(90deg, #059669 0%, #34D399 100%)', textColor: 'text-emerald-400' },
      { key: 'in_progress', label: 'Em Atendimento', grad: 'linear-gradient(90deg, #F59E0B 0%, #FB923C 100%)', textColor: 'text-amber-400' },
      { key: 'scheduled', label: 'Agendados', grad: 'linear-gradient(90deg, #00B4D8 0%, #3A86FF 100%)', textColor: 'text-cyan-400' },
      { key: 'cancelled', label: 'Cancelados', grad: 'linear-gradient(90deg, #F43F5E 0%, #FB7185 100%)', textColor: 'text-rose-400' }
    ];

    container.innerHTML = groups.map((g, idx) => {
      const cnt = all.filter(a => a.status === g.key).length;
      const pct = all.length > 0 ? Math.round((cnt / total) * 100) : 0;
      return `
        <div class="space-y-1">
          <div class="flex items-center justify-between text-[11px]">
            <span class="font-bold text-slate-300">${g.label}</span>
            <strong class="${g.textColor} font-extrabold">${cnt} (${pct}%)</strong>
          </div>
          <div class="w-full h-2 rounded-full kpi-progress-track overflow-hidden">
            <div class="h-full rounded-full chart-bar-grow-x" style="width: ${Math.max(cnt > 0 ? 8 : 0, pct)}%; background: ${g.grad}; animation-delay: ${idx * 80}ms;"></div>
          </div>
        </div>
      `;
    }).join('');
  }

  return {
    buildSparklineSvg,
    updateKPIs,
    renderWeekStrip,
    renderRegionSummary,
    renderRouteAssistant,
    renderAnalyticsCharts
  };
})();

window.DashboardModule = DashboardModule;
