// assets/js/modules/finance.js
// Módulo Completo de Faturamento & Fluxo de Caixa 360º — MS Soluções em Segurança
const FinanceModule = (function() {
  function formatCurrency(val) {
    return Number(val || 0).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    });
  }

  function formatBrDate(dateKey) {
    if (!dateKey) return '--/--/----';
    const parts = String(dateKey).split('-');
    if (parts.length !== 3) return dateKey;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  function getTodayKey() {
    if (typeof StorageManager !== 'undefined' && typeof StorageManager.getTodayKey === 'function') {
      return StorageManager.getTodayKey();
    }
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function getEffectiveStatus(tx, todayKey) {
    if (!tx) return 'pending';
    if (tx.status === 'paid') return 'paid';
    const refToday = todayKey || getTodayKey();
    if (tx.dueDate && String(tx.dueDate) < refToday) {
      return 'overdue';
    }
    return 'pending';
  }

  function getMonthOffsetKey(baseDateStr, deltaMonths) {
    const parts = String(baseDateStr || getTodayKey()).split('-').map(Number);
    const d = new Date(parts[0], (parts[1] - 1) + deltaMonths, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  function filterByPeriod(transactions, period, todayKey) {
    const list = Array.isArray(transactions) ? transactions.filter(Boolean) : [];
    const refToday = todayKey || getTodayKey();
    const currentMonth = refToday.slice(0, 7);
    const prevMonth = getMonthOffsetKey(refToday, -1);

    if (!period || period === 'all') return list;
    if (period === 'month') {
      return list.filter(tx => {
        const ref = tx.status === 'paid' ? (tx.paidDate || tx.dueDate || '') : (tx.dueDate || '');
        return String(ref).startsWith(currentMonth);
      });
    }
    if (period === 'prev_month') {
      return list.filter(tx => {
        const ref = tx.status === 'paid' ? (tx.paidDate || tx.dueDate || '') : (tx.dueDate || '');
        return String(ref).startsWith(prevMonth);
      });
    }
    if (period === 'quarter') {
      const refDate = new Date(refToday + 'T12:00:00');
      const cutoff = new Date(refDate);
      cutoff.setDate(cutoff.getDate() - 90);
      const cutoffKey = `${cutoff.getFullYear()}-${String(cutoff.getMonth() + 1).padStart(2, '0')}-${String(cutoff.getDate()).padStart(2, '0')}`;
      return list.filter(tx => {
        const ref = tx.status === 'paid' ? (tx.paidDate || tx.dueDate || '') : (tx.dueDate || '');
        return String(ref) >= cutoffKey;
      });
    }
    return list;
  }

  function calculateSummary(transactions, period, todayKey) {
    const refToday = todayKey || getTodayKey();
    const scoped = filterByPeriod(transactions, period || 'month', refToday);

    let receivedTotal = 0;
    let pendingTotal = 0;
    let overdueTotal = 0;
    let overdueCount = 0;
    let expenseTotal = 0;
    let paidIncomeCount = 0;
    let pendingIncomeCount = 0;
    let expenseCount = 0;

    scoped.forEach(tx => {
      const amt = Number(tx.amount) || 0;
      const effStatus = getEffectiveStatus(tx, refToday);
      if (tx.kind === 'expense') {
        expenseTotal += amt;
        expenseCount++;
      } else {
        if (effStatus === 'paid') {
          receivedTotal += amt;
          paidIncomeCount++;
        } else {
          pendingTotal += amt;
          pendingIncomeCount++;
          if (effStatus === 'overdue') {
            overdueTotal += amt;
            overdueCount++;
          }
        }
      }
    });

    const netProfit = receivedTotal - expenseTotal;
    const marginPct = receivedTotal > 0 ? Math.round((netProfit / receivedTotal) * 1000) / 10 : 0;

    return {
      scopedCount: scoped.length,
      receivedTotal,
      pendingTotal,
      overdueTotal,
      overdueCount,
      expenseTotal,
      netProfit,
      marginPct,
      paidIncomeCount,
      pendingIncomeCount,
      expenseCount
    };
  }

  function getFilteredTransactions(state) {
    const today = getTodayKey();
    const periodList = filterByPeriod(state.transactions || [], state.financePeriod || 'month', today);
    const typeFilter = state.financeTypeFilter || 'all';
    const statusFilter = state.financeStatusFilter || 'all';
    const query = String(state.financeSearchQuery || '').trim().toLowerCase();

    return periodList
      .filter(tx => {
        if (typeFilter !== 'all' && tx.kind !== typeFilter) return false;
        const eff = getEffectiveStatus(tx, today);
        if (statusFilter !== 'all' && eff !== statusFilter) return false;
        if (query) {
          const hay = [
            tx.title,
            tx.clientName,
            tx.category,
            tx.regionDf,
            tx.paymentMethod,
            tx.notes
          ].join(' ').toLowerCase();
          if (!hay.includes(query)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const cmpDate = String(b.dueDate || '').localeCompare(String(a.dueDate || ''));
        if (cmpDate !== 0) return cmpDate;
        return (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0);
      });
  }

  // =========================================================================
  // 1. KPIs FINANCEIROS + SPARKLINES SVG ANIMADOS
  // =========================================================================
  function renderFinanceKPIs(state) {
    const today = getTodayKey();
    const summary = calculateSummary(state.transactions || [], state.financePeriod || 'month', today);

    const elReceived = document.getElementById('fin-kpi-received');
    const elPending = document.getElementById('fin-kpi-pending');
    const elPendingSub = document.getElementById('fin-kpi-pending-sub');
    const elExpense = document.getElementById('fin-kpi-expense');
    const elProfit = document.getElementById('fin-kpi-profit');
    const elMargin = document.getElementById('fin-kpi-margin');

    if (elReceived) elReceived.innerText = formatCurrency(summary.receivedTotal);
    if (elPending) elPending.innerText = formatCurrency(summary.pendingTotal);
    if (elPendingSub) {
      elPendingSub.innerText = summary.overdueCount > 0
        ? `${summary.overdueCount} atrasado${summary.overdueCount > 1 ? 's' : ''} (${formatCurrency(summary.overdueTotal)})`
        : `${summary.pendingIncomeCount} lançamento${summary.pendingIncomeCount === 1 ? '' : 's'} em aberto`;
    }
    if (elExpense) elExpense.innerText = formatCurrency(summary.expenseTotal);
    if (elProfit) elProfit.innerText = formatCurrency(summary.netProfit);
    if (elMargin) elMargin.innerText = `Margem líquida: ${summary.marginPct.toFixed(1).replace('.', ',')}%`;

    if (window.DashboardModule && typeof DashboardModule.buildSparklineSvg === 'function') {
      const renderSpark = (id, vals, c1, c2) => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = DashboardModule.buildSparklineSvg(vals, c1, c2, id, true);
      };
      renderSpark('fin-spark-received', [2800, 4200, 3900, 5600, Math.max(5200, summary.receivedTotal)], '#059669', '#34D399');
      renderSpark('fin-spark-pending', [1900, 2600, 2100, 3400, Math.max(1800, summary.pendingTotal)], '#F59E0B', '#FBBF24');
      renderSpark('fin-spark-expense', [1600, 1200, 2100, 1450, Math.max(1500, summary.expenseTotal)], '#E11D48', '#FB7185');
      renderSpark('fin-spark-profit', [1400, 2700, 2400, 4100, Math.max(3000, summary.netProfit)], '#00B4D8', '#3A86FF');
    }
  }

  // =========================================================================
  // 2. GRÁFICO EXCLUSIVO 01: FLUXO DE CAIXA EM CURVAS DUPLAS (6 MESES)
  // =========================================================================
  function renderCashflowAreaChart(state) {
    const container = document.getElementById('finance-cashflow-chart');
    if (!container) return;

    const today = getTodayKey();
    const all = Array.isArray(state.transactions) ? state.transactions : [];
    const monthNames = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

    const series = [];
    for (let offset = -5; offset <= 0; offset++) {
      const ym = getMonthOffsetKey(today, offset);
      const mIdx = Number(ym.split('-')[1]) - 1;
      let inc = 0;
      let exp = 0;
      all.forEach(tx => {
        if (!tx) return;
        const ref = tx.status === 'paid' ? (tx.paidDate || tx.dueDate || '') : (tx.dueDate || '');
        if (!String(ref).startsWith(ym)) return;
        const amt = Number(tx.amount) || 0;
        if (tx.kind === 'expense') exp += amt;
        else inc += amt;
      });
      series.push({ ym, label: monthNames[mIdx] || ym, inc, exp });
    }

    // Se meses antigos estiverem zerados no primeiro uso, projeta curva base suave preservando meses reais
    const hasHistoric = series.slice(0, 4).some(s => s.inc > 0 || s.exp > 0);
    const plotSeries = series.map((s, idx) => {
      if (hasHistoric || idx >= 4) return s;
      const baseInc = [3900, 5200, 4700, 6100][idx] || 4200;
      const baseExp = [1450, 1800, 1600, 1950][idx] || 1500;
      return { ...s, inc: s.inc > 0 ? s.inc : baseInc, exp: s.exp > 0 ? s.exp : baseExp, estimated: true };
    });

    const w = 520;
    const h = 185;
    const padL = 18;
    const padR = 18;
    const padT = 18;
    const padB = 28;
    const maxVal = Math.max(1000, ...plotSeries.map(p => Math.max(p.inc, p.exp))) * 1.15;

    const buildSpline = (vals) => {
      const coords = vals.map((v, i) => {
        const x = padL + (i / (vals.length - 1)) * (w - padL - padR);
        const y = (h - padB) - (v / maxVal) * (h - padT - padB);
        return [Number(x.toFixed(1)), Number(y.toFixed(1))];
      });
      let line = `M ${coords[0][0]} ${coords[0][1]}`;
      for (let i = 0; i < coords.length - 1; i++) {
        const [x0, y0] = coords[i];
        const [x1, y1] = coords[i + 1];
        const cx = Number(((x0 + x1) / 2).toFixed(1));
        line += ` C ${cx} ${y0}, ${cx} ${y1}, ${x1} ${y1}`;
      }
      const area = `${line} L ${coords[coords.length - 1][0]} ${h - padB} L ${coords[0][0]} ${h - padB} Z`;
      return { coords, line, area };
    };

    const incSpline = buildSpline(plotSeries.map(p => p.inc));
    const expSpline = buildSpline(plotSeries.map(p => p.exp));

    const gridYs = [0.25, 0.5, 0.75, 1].map(f => Number(((h - padB) - f * (h - padT - padB)).toFixed(1)));
    const gridLines = gridYs.map(y => `<line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="rgba(148,163,184,0.14)" stroke-dasharray="3 5" stroke-width="1"/>`).join('');

    const xLabels = plotSeries.map((p, i) => {
      const x = incSpline.coords[i][0];
      return `<text x="${x}" y="${h - 6}" text-anchor="middle" font-size="10.5" font-weight="700" class="finance-chart-axis-text">${p.label}</text>`;
    }).join('');

    const incDots = incSpline.coords.map(([x, y], i) => `
      <circle cx="${x}" cy="${y}" r="3.5" fill="#10B981" stroke="#040A12" stroke-width="1.5" class="spark-area-anim">
        <title>${plotSeries[i].label}: Receita ${formatCurrency(plotSeries[i].inc)}</title>
      </circle>
    `).join('');

    const expDots = expSpline.coords.map(([x, y], i) => `
      <circle cx="${x}" cy="${y}" r="3" fill="#FB7185" stroke="#040A12" stroke-width="1.5" class="spark-area-anim">
        <title>${plotSeries[i].label}: Despesa ${formatCurrency(plotSeries[i].exp)}</title>
      </circle>
    `).join('');

    container.innerHTML = `
      <svg viewBox="0 0 ${w} ${h}" class="w-full h-48 sm:h-52 overflow-visible" preserveAspectRatio="none" role="img" aria-label="Curvas de Fluxo de Caixa dos últimos 6 meses">
        <defs>
          <linearGradient id="fin-inc-stroke" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#00B4D8" />
            <stop offset="100%" stop-color="#10B981" />
          </linearGradient>
          <linearGradient id="fin-inc-area" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#10B981" stop-opacity="0.34" />
            <stop offset="100%" stop-color="#00B4D8" stop-opacity="0.01" />
          </linearGradient>
          <linearGradient id="fin-exp-stroke" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#F43F5E" />
            <stop offset="100%" stop-color="#FB7185" />
          </linearGradient>
          <linearGradient id="fin-exp-area" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#F43F5E" stop-opacity="0.22" />
            <stop offset="100%" stop-color="#F43F5E" stop-opacity="0.01" />
          </linearGradient>
        </defs>
        ${gridLines}
        <path d="${expSpline.area}" fill="url(#fin-exp-area)" class="spark-area-anim" />
        <path d="${incSpline.area}" fill="url(#fin-inc-area)" class="spark-area-anim" />
        <path d="${expSpline.line}" fill="none" stroke="url(#fin-exp-stroke)" stroke-width="2" stroke-dasharray="5 4" stroke-linecap="round" class="spark-line-anim" />
        <path d="${incSpline.line}" fill="none" stroke="url(#fin-inc-stroke)" stroke-width="2.8" stroke-linecap="round" class="spark-line-anim" />
        ${expDots}
        ${incDots}
        ${xLabels}
      </svg>
    `;
  }

  // =========================================================================
  // 3. GRÁFICO EXCLUSIVO 02: GAUGE SEMICIRCULAR DE MARGEM + BARRA SEGMENTADA
  // =========================================================================
  function renderMarginAndPaymentGauge(state) {
    const container = document.getElementById('finance-margin-payment-chart');
    if (!container) return;

    const today = getTodayKey();
    const summary = calculateSummary(state.transactions || [], state.financePeriod || 'month', today);
    const scoped = filterByPeriod(state.transactions || [], state.financePeriod || 'month', today);

    // Arco semicircular 180° para Margem de Lucro (0%..100%)
    const clampedMargin = Math.max(0, Math.min(100, summary.marginPct));
    const r = 64;
    const semiCircumference = Math.PI * r;
    const dashLen = (clampedMargin / 100) * semiCircumference;

    // Composição proporcional das formas de pagamento (receitas do período)
    const payTotals = {};
    let totalIncomeScope = 0;
    scoped.filter(tx => tx.kind === 'income').forEach(tx => {
      const m = tx.paymentMethod || 'pix';
      const amt = Number(tx.amount) || 0;
      payTotals[m] = (payTotals[m] || 0) + amt;
      totalIncomeScope += amt;
    });

    const methodsMeta = APP_CONSTANTS.PAYMENT_METHODS || {};
    const segments = Object.entries(payTotals)
      .sort((a, b) => b[1] - a[1])
      .map(([key, val]) => {
        const meta = methodsMeta[key] || { label: key, color: '#00B4D8' };
        const pct = totalIncomeScope > 0 ? Math.round((val / totalIncomeScope) * 100) : 0;
        return { key, label: meta.label, color: meta.color, val, pct };
      });

    const stackedSegmentsHtml = segments.length > 0
      ? segments.map((s, idx) => `
          <div title="${s.label}: ${formatCurrency(s.val)} (${s.pct}%)"
               class="h-full chart-bar-grow-x first:rounded-l-full last:rounded-r-full"
               style="width: ${Math.max(4, s.pct)}%; background: ${s.color}; animation-delay: ${idx * 70}ms;"></div>
        `).join('')
      : `<div class="h-full w-full bg-slate-700/40 rounded-full"></div>`;

    const legendHtml = segments.length > 0
      ? segments.map(s => `
          <div class="flex items-center justify-between gap-2 text-[11px]">
            <span class="inline-flex items-center gap-1.5 text-slate-300 font-semibold truncate">
              <span class="w-2 h-2 rounded-full shrink-0" style="background: ${s.color}"></span>
              <span>${s.label}</span>
            </span>
            <strong class="text-white font-bold tabular-nums shrink-0">${s.pct}% <span class="text-slate-400 font-normal">(${formatCurrency(s.val)})</span></strong>
          </div>
        `).join('')
      : `<p class="text-[11px] text-slate-500 text-center">Lance receitas para ver a composição por forma de pagamento.</p>`;

    container.innerHTML = `
      <div class="flex flex-col items-center">
        <!-- Gauge Semicircular 180° -->
        <div class="relative w-44 h-24 flex items-end justify-center">
          <svg viewBox="0 0 160 92" class="w-44 h-24 overflow-visible" role="img" aria-label="Margem de Lucro Líquido">
            <defs>
              <linearGradient id="fin-gauge-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stop-color="#00B4D8" />
                <stop offset="55%" stop-color="#3A86FF" />
                <stop offset="100%" stop-color="#10B981" />
              </linearGradient>
            </defs>
            <path d="M 16 80 A ${r} ${r} 0 0 1 144 80"
                  fill="none" stroke="rgba(148,163,184,0.16)" stroke-width="12" stroke-linecap="round" />
            <path d="M 16 80 A ${r} ${r} 0 0 1 144 80"
                  fill="none" stroke="url(#fin-gauge-grad)" stroke-width="12" stroke-linecap="round"
                  stroke-dasharray="${dashLen.toFixed(1)} ${semiCircumference.toFixed(1)}"
                  class="donut-svg-anim" />
          </svg>
          <div class="absolute bottom-0 text-center">
            <strong class="block text-2xl font-black text-white tabular-nums leading-none">${clampedMargin.toFixed(1).replace('.', ',')}%</strong>
            <span class="block text-[10px] font-bold uppercase tracking-wider text-emerald-400 mt-1">Margem Real</span>
          </div>
        </div>

        <!-- Barra Proporcional Segmentada de Formas de Pagamento -->
        <div class="w-full mt-5 pt-4 border-t border-white/10 space-y-2.5">
          <div class="flex items-center justify-between text-[11px]">
            <span class="font-bold text-slate-400">Formas de Pagamento</span>
            <span class="text-cyan-400 font-bold tabular-nums">${formatCurrency(totalIncomeScope)}</span>
          </div>
          <div class="w-full h-2.5 rounded-full kpi-progress-track overflow-hidden flex gap-0.5 p-[1px]">
            ${stackedSegmentsHtml}
          </div>
          <div class="space-y-1.5 pt-1">
            ${legendHtml}
          </div>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // 4. FILTROS & LISTA DE LANÇAMENTOS FINANCEIROS
  // =========================================================================
  function renderFinanceFiltersUI(state) {
    const period = state.financePeriod || 'month';
    const typeFilter = state.financeTypeFilter || 'all';
    const statusFilter = state.financeStatusFilter || 'all';

    document.querySelectorAll('[data-finance-period]').forEach(btn => {
      const active = btn.getAttribute('data-finance-period') === period;
      btn.classList.toggle('bg-cyan-500', active);
      btn.classList.toggle('text-slate-950', active);
      btn.classList.toggle('border-cyan-400', active);
      btn.classList.toggle('text-slate-300', !active);
    });

    document.querySelectorAll('[data-finance-filter]').forEach(btn => {
      const [kind, val] = (btn.getAttribute('data-finance-filter') || '').split(':');
      const active = (kind === 'type' && val === typeFilter) || (kind === 'status' && val === statusFilter);
      btn.classList.toggle('bg-cyan-500', active);
      btn.classList.toggle('text-slate-950', active);
      btn.classList.toggle('border-cyan-400', active);
      btn.classList.toggle('text-slate-300', !active);
    });
  }

  function renderTransactionsList(state) {
    const container = document.getElementById('finance-transactions-list');
    const countBadge = document.getElementById('finance-count-badge');
    if (!container) return;

    const today = getTodayKey();
    const list = getFilteredTransactions(state);
    if (countBadge) {
      countBadge.innerText = `${list.length} ${list.length === 1 ? 'lançamento' : 'lançamentos'}`;
    }

    if (list.length === 0) {
      container.innerHTML = `
        <div class="ms-card p-8 text-center space-y-3">
          <div class="w-12 h-12 rounded-2xl glass-icon-well flex items-center justify-center text-cyan-400 mx-auto">
            <i data-lucide="wallet" class="w-6 h-6"></i>
          </div>
          <h3 class="text-sm font-extrabold text-white">Nenhum lançamento encontrado neste filtro</h3>
          <p class="text-xs text-slate-400 max-w-md mx-auto">
            Registre novas receitas ou despesas para acompanhar o faturamento e o lucro líquido em tempo real.
          </p>
        </div>
      `;
      return;
    }

    const methodsMeta = APP_CONSTANTS.PAYMENT_METHODS || {};
    const statusMetaMap = APP_CONSTANTS.FINANCE_STATUS_META || {};

    container.innerHTML = list.map(tx => {
      const isExpense = tx.kind === 'expense';
      const effStatus = getEffectiveStatus(tx, today);
      const stMeta = statusMetaMap[effStatus] || statusMetaMap.pending;
      const methodLabel = (methodsMeta[tx.paymentMethod] && methodsMeta[tx.paymentMethod].label) || 'Pix';
      const accentHex = isExpense ? '#F43F5E' : (effStatus === 'paid' ? '#10B981' : (effStatus === 'overdue' ? '#F43F5E' : '#F59E0B'));
      const amountClass = isExpense ? 'text-rose-400' : (effStatus === 'paid' ? 'text-emerald-400' : 'text-amber-400');
      const sign = isExpense ? '− ' : '+ ';

      return `
        <div class="ms-card apt-accent-card p-4 sm:p-5 overflow-hidden min-w-0" style="--apt-accent: ${accentHex};">
          <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
            <!-- Esquerda: Metadados do Lançamento -->
            <div class="space-y-1 min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-2 text-[10px] font-extrabold uppercase tracking-wider">
                <span class="${isExpense ? 'text-rose-400' : 'text-cyan-400'}">
                  ${isExpense ? 'Despesa' : 'Receita'} &bull; ${tx.category || 'Geral'}
                </span>
                <span class="px-2 py-0.5 rounded-full border ${stMeta.badgeClass}">
                  ${stMeta.label} &bull; ${methodLabel}
                </span>
                <span class="text-slate-400 tabular-nums">
                  ${effStatus === 'paid' ? `Pago em ${formatBrDate(tx.paidDate || tx.dueDate)}` : `Vence ${formatBrDate(tx.dueDate)}`}
                </span>
              </div>

              <h4 class="text-sm sm:text-base font-extrabold text-white break-words leading-snug">
                ${tx.title}
              </h4>

              <p class="text-xs text-slate-400 break-words">
                ${tx.clientName ? `<strong class="text-slate-200 font-semibold">${tx.clientName}</strong>` : 'Lançamento Direto'}${tx.regionDf ? ` &bull; ${tx.regionDf}` : ''}
              </p>

              ${tx.notes ? `<p class="text-[11px] text-slate-400/90 italic pt-0.5 break-words">${tx.notes}</p>` : ''}
            </div>

            <!-- Direita: Valor + Ações 1-Toque -->
            <div class="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-stretch sm:items-center lg:items-end xl:items-center gap-2.5 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-white/10">
              <strong class="text-lg sm:text-xl font-black tabular-nums ${amountClass} sm:mr-2">
                ${sign}${formatCurrency(tx.amount)}
              </strong>

              <div class="flex flex-wrap items-center gap-1.5">
                ${effStatus !== 'paid' ? `
                  <button type="button"
                          onclick="window.markTransactionPaid('${tx.id}')"
                          title="Confirmar Recebimento / Pagamento"
                          class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl btn-card-whatsapp text-xs font-bold">
                    <i data-lucide="check-circle-2" class="w-3.5 h-3.5"></i>
                    <span>Marcar Pago</span>
                  </button>
                ` : ''}

                ${!isExpense && effStatus !== 'paid' && tx.phone ? `
                  <button type="button"
                          onclick="window.sendTransactionWhatsApp('${tx.id}')"
                          title="Enviar Lembrete Cordial no WhatsApp"
                          class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl btn-card-primary-glass text-xs font-bold">
                    <i data-lucide="message-circle" class="w-3.5 h-3.5"></i>
                    <span>Cobrar WhatsApp</span>
                  </button>
                ` : ''}

                ${!isExpense && effStatus === 'paid' ? `
                  <button type="button"
                          onclick="window.exportTransactionReceiptPdf('${tx.id}')"
                          title="Emitir Recibo em PDF"
                          class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl btn-card-subtle-glass text-xs font-semibold">
                    <i data-lucide="file-text" class="w-3.5 h-3.5 text-cyan-400"></i>
                    <span>Recibo PDF</span>
                  </button>
                ` : ''}

                <button type="button"
                        onclick="window.editTransaction('${tx.id}')"
                        title="Editar Lançamento"
                        aria-label="Editar Lançamento"
                        class="w-8 h-8 rounded-xl btn-card-subtle-glass flex items-center justify-center">
                  <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                </button>

                <button type="button"
                        onclick="window.deleteTransaction('${tx.id}')"
                        title="Excluir Lançamento"
                        aria-label="Excluir Lançamento"
                        class="w-8 h-8 rounded-xl btn-card-subtle-glass hover:text-rose-300 flex items-center justify-center">
                  <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                </button>
              </div>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderFinanceSection(state) {
    renderFinanceKPIs(state);
    renderCashflowAreaChart(state);
    renderMarginAndPaymentGauge(state);
    renderFinanceFiltersUI(state);
    renderTransactionsList(state);
  }

  // =========================================================================
  // 5. MODAL CRIAR / EDITAR LANÇAMENTO + AÇÕES
  // =========================================================================
  function populateCategoryOptions(kind, selectedCat) {
    const sel = document.getElementById('tx-category');
    if (!sel) return;
    const cats = (APP_CONSTANTS.FINANCE_CATEGORIES && APP_CONSTANTS.FINANCE_CATEGORIES[kind]) || ['Geral'];
    sel.innerHTML = cats.map(c => `<option value="${c}">${c}</option>`).join('');
    if (selectedCat && cats.includes(selectedCat)) {
      sel.value = selectedCat;
    }
  }

  function setModalKind(kind) {
    const clean = kind === 'expense' ? 'expense' : 'income';
    const hiddenInput = document.getElementById('tx-kind');
    if (hiddenInput) hiddenInput.value = clean;

    const btnInc = document.getElementById('tx-kind-btn-income');
    const btnExp = document.getElementById('tx-kind-btn-expense');
    if (btnInc && btnExp) {
      btnInc.classList.toggle('btn-card-whatsapp', clean === 'income');
      btnInc.classList.toggle('btn-card-subtle-glass', clean !== 'income');
      btnExp.classList.toggle('btn-glass-danger', clean === 'expense');
      btnExp.classList.toggle('text-rose-300', clean === 'expense');
      btnExp.classList.toggle('btn-card-subtle-glass', clean !== 'expense');
    }
    populateCategoryOptions(clean);
  }

  function openCreateModal(kind, prefill) {
    const modal = document.getElementById('transaction-modal');
    if (!modal) return;
    const form = document.getElementById('transaction-form');
    if (form) form.reset();

    const k = kind === 'expense' ? 'expense' : 'income';
    const titleEl = document.getElementById('transaction-modal-title');
    if (titleEl) titleEl.innerText = k === 'expense' ? 'Nova Despesa / Custo' : 'Nova Receita / Faturamento';

    const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val ?? ''; };
    setVal('tx-id', '');
    setVal('tx-appointment-id', prefill && prefill.appointmentId ? prefill.appointmentId : '');
    setVal('tx-quote-id', prefill && prefill.quoteId ? prefill.quoteId : '');
    setModalKind(k);

    if (prefill) {
      if (prefill.category) populateCategoryOptions(k, prefill.category);
      setVal('tx-title', prefill.title || '');
      setVal('tx-client', prefill.clientName || '');
      setVal('tx-phone', prefill.phone || '');
      setVal('tx-region', prefill.regionDf || 'Asa Sul');
      setVal('tx-amount', prefill.amount || '');
      setVal('tx-payment-method', prefill.paymentMethod || 'pix');
      setVal('tx-status', prefill.status || 'paid');
      setVal('tx-due-date', prefill.dueDate || getTodayKey());
      setVal('tx-notes', prefill.notes || '');
    } else {
      setVal('tx-due-date', getTodayKey());
      setVal('tx-status', 'paid');
      setVal('tx-payment-method', 'pix');
    }

    modal.classList.remove('hidden');
    if (window.UIModule) UIModule.refreshIcons();
  }

  function openEditModal(state, txId) {
    const tx = (state.transactions || []).find(t => t.id === txId);
    if (!tx) return;
    openCreateModal(tx.kind, tx);
    const idEl = document.getElementById('tx-id');
    const titleEl = document.getElementById('transaction-modal-title');
    if (idEl) idEl.value = tx.id;
    if (titleEl) titleEl.innerText = tx.kind === 'expense' ? 'Editar Despesa' : 'Editar Receita';
  }

  function closeModal() {
    const modal = document.getElementById('transaction-modal');
    if (modal) modal.classList.add('hidden');
  }

  function saveTransactionFromForm(event, state, onSaved) {
    if (event) event.preventDefault();
    const getVal = (id) => {
      const el = document.getElementById(id);
      return el ? el.value.trim() : '';
    };

    const id = getVal('tx-id') || `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const kind = getVal('tx-kind') === 'expense' ? 'expense' : 'income';
    const amount = parseFloat(String(getVal('tx-amount')).replace(',', '.')) || 0;
    const title = getVal('tx-title');
    if (!title || amount <= 0) {
      if (typeof window.showToast === 'function') {
        window.showToast('Informe a descrição e um valor maior que zero.');
      }
      return;
    }

    const status = getVal('tx-status') === 'pending' ? 'pending' : 'paid';
    const dueDate = getVal('tx-due-date') || getTodayKey();
    const record = {
      id,
      kind,
      category: getVal('tx-category') || (kind === 'expense' ? 'Outras Despesas' : 'Outros Recebimentos'),
      title,
      clientName: getVal('tx-client'),
      phone: getVal('tx-phone'),
      regionDf: getVal('tx-region') || 'Brasília - DF',
      appointmentId: getVal('tx-appointment-id'),
      quoteId: getVal('tx-quote-id'),
      amount,
      paymentMethod: getVal('tx-payment-method') || 'pix',
      status,
      dueDate,
      paidDate: status === 'paid' ? getTodayKey() : '',
      notes: getVal('tx-notes'),
      updatedAt: Date.now()
    };

    if (!Array.isArray(state.transactions)) state.transactions = [];
    const idx = state.transactions.findIndex(t => t.id === id);
    if (idx >= 0) {
      state.transactions[idx] = { ...state.transactions[idx], ...record };
    } else {
      state.transactions.unshift(record);
    }

    StorageManager.saveState(state);
    closeModal();
    if (typeof AudioService !== 'undefined') AudioService.playSuccessSound();
    if (typeof window.showToast === 'function') {
      window.showToast(kind === 'expense' ? 'Despesa registrada no caixa.' : 'Receita lançada no faturamento!');
    }
    if (typeof onSaved === 'function') onSaved();
  }

  function markAsPaid(state, txId, onUpdated) {
    const tx = (state.transactions || []).find(t => t.id === txId);
    if (!tx) return;
    tx.status = 'paid';
    tx.paidDate = getTodayKey();
    tx.updatedAt = Date.now();
    StorageManager.saveState(state);
    if (typeof AudioService !== 'undefined') AudioService.playSuccessSound();
    if (typeof window.showToast === 'function') {
      window.showToast(`Lançamento "${tx.title}" marcado como PAGO!`);
    }
    if (typeof onUpdated === 'function') onUpdated();
  }

  function deleteTransaction(state, txId, onUpdated) {
    const tx = (state.transactions || []).find(t => t.id === txId);
    if (!tx) return;
    if (typeof window.confirm === 'function' && !window.confirm(`Deseja excluir o lançamento "${tx.title}"?`)) {
      return;
    }
    state.transactions = (state.transactions || []).filter(t => t.id !== txId);
    if (!Array.isArray(state.deletedIds)) state.deletedIds = [];
    if (!state.deletedIds.includes(txId)) state.deletedIds.push(txId);
    StorageManager.saveState(state);
    if (typeof window.showToast === 'function') {
      window.showToast('Lançamento financeiro removido.');
    }
    if (typeof onUpdated === 'function') onUpdated();
  }

  function sendChargeWhatsApp(state, txId) {
    const tx = (state.transactions || []).find(t => t.id === txId);
    if (!tx) return;
    const cleanPhone = String(tx.phone || '').replace(/\D/g, '');
    if (!cleanPhone) {
      if (typeof window.showToast === 'function') window.showToast('Telefone do cliente não cadastrado neste lançamento.');
      return;
    }
    const intl = cleanPhone.startsWith('55') ? cleanPhone : `55${cleanPhone}`;
    const msg = `Olá${tx.clientName ? `, ${tx.clientName}` : ''}! Tudo bem?\n\nAqui é da *MS Soluções em Segurança*.\nEnviamos um lembrete referente ao pagamento de *${tx.title}*:\n\n• *Valor:* ${formatCurrency(tx.amount)}\n• *Vencimento:* ${formatBrDate(tx.dueDate)}\n\nCaso já tenha realizado o pagamento, por favor desconsidere ou nos envie o comprovante por aqui. Estamos à disposição!`;
    window.open(`https://wa.me/${intl}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  }

  // Integração 360º: registra automaticamente receita quando ordem é concluída ou orçamento aprovado
  function syncFromAppointment(state, apt) {
    if (!apt || !apt.id || Number(apt.price) <= 0) return false;
    if (!Array.isArray(state.transactions)) state.transactions = [];
    const exists = state.transactions.some(t => t.appointmentId === apt.id);
    if (exists) return false;

    state.transactions.unshift({
      id: `tx_apt_${apt.id}`,
      kind: 'income',
      category: String(apt.serviceType || 'Serviço').split('—')[0].trim(),
      title: `${apt.serviceType || 'Atendimento Técnico'}`,
      clientName: apt.clientName || 'Cliente MS Soluções',
      phone: apt.phone || '',
      regionDf: apt.regionDf || 'Brasília - DF',
      appointmentId: apt.id,
      quoteId: '',
      amount: Number(apt.price),
      paymentMethod: 'pix',
      status: 'pending',
      dueDate: apt.dateKey || getTodayKey(),
      paidDate: '',
      notes: 'Gerado automaticamente ao concluir atendimento na Agenda.',
      updatedAt: Date.now()
    });
    StorageManager.saveState(state);
    return true;
  }

  function syncFromQuote(state, quote) {
    if (!quote || !quote.id || Number(quote.totalValue) <= 0) return false;
    if (!Array.isArray(state.transactions)) state.transactions = [];

    let changed = false;
    const incomeId = `tx_quo_${quote.id}`;
    if (!state.transactions.some(t => t.id === incomeId || (t.quoteId === quote.id && t.kind === 'income'))) {
      state.transactions.unshift({
        id: incomeId,
        kind: 'income',
        category: String(quote.serviceType || 'Projeto de Segurança').split('—')[0].trim(),
        title: `Proposta ${quote.code || ''} — ${quote.serviceType || 'Projeto'}`.trim(),
        clientName: quote.clientName || 'Cliente MS Soluções',
        phone: quote.phone || '',
        regionDf: quote.regionDf || 'Brasília - DF',
        appointmentId: quote.appointmentId || '',
        quoteId: quote.id,
        amount: Number(quote.totalValue),
        paymentMethod: 'pix',
        status: 'pending',
        dueDate: getTodayKey(),
        paidDate: '',
        notes: `Gerado a partir da aprovação da proposta ${quote.code || ''}.`,
        updatedAt: Date.now()
      });
      changed = true;
    }

    // Lança também o custo interno previsto dos itens/equipamentos da proposta (se > 0)
    const computedCost = Number(quote.costTotal) > 0
      ? Number(quote.costTotal)
      : (Array.isArray(quote.items)
          ? quote.items
              .filter(it => it && it.billingType !== 'monthly')
              .reduce((sum, it) => sum + ((Math.max(1, Number(it.qty) || 1)) * (Math.max(0, Number(it.unitCost) || 0))), 0)
          : 0);

    const costId = `tx_quo_cost_${quote.id}`;
    if (computedCost > 0 && !state.transactions.some(t => t.id === costId || (t.quoteId === quote.id && t.kind === 'expense'))) {
      state.transactions.unshift({
        id: costId,
        kind: 'expense',
        category: 'Compra de Equipamentos',
        title: `Custo Previsto — Proposta ${quote.code || ''}`.trim(),
        clientName: quote.clientName || 'Projeto MS Soluções',
        phone: '',
        regionDf: quote.regionDf || 'Brasília - DF',
        appointmentId: quote.appointmentId || '',
        quoteId: quote.id,
        amount: computedCost,
        paymentMethod: 'pix',
        status: 'pending',
        dueDate: getTodayKey(),
        paidDate: '',
        notes: `Custo interno estimado dos equipamentos/implantação da proposta ${quote.code || ''}.`,
        updatedAt: Date.now()
      });
      changed = true;
    }

    if (changed) StorageManager.saveState(state);
    return changed;
  }

  // =========================================================================
  // 6. EMISSÃO DE RECIBO PDF & FECHAMENTO FINANCEIRO PDF (100% CLIENT-SIDE)
  // =========================================================================
  function exportReceiptPdf(state, txId) {
    const tx = (state.transactions || []).find(t => t.id === txId);
    if (!tx) return;
    if (!window.jspdf || !window.jspdf.jsPDF) {
      if (typeof window.showToast === 'function') window.showToast('Biblioteca PDF carregando. Tente novamente.');
      return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    const methodsMeta = APP_CONSTANTS.PAYMENT_METHODS || {};
    const methodLabel = (methodsMeta[tx.paymentMethod] && methodsMeta[tx.paymentMethod].label) || 'Pix';

    doc.setFillColor(4, 10, 18);
    doc.rect(0, 0, 210, 38, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text('MS SOLUÇÕES EM SEGURANÇA', 16, 18);
    doc.setFontSize(10);
    doc.setTextColor(0, 180, 216);
    doc.text('RECIBO DE PAGAMENTO • BRASÍLIA E DISTRITO FEDERAL', 16, 26);

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text(`Valor Recebido: ${formatCurrency(tx.amount)}`, 16, 54);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.text(`Recebemos de: ${tx.clientName || 'Cliente MS Soluções'}`, 16, 68);
    doc.text(`Referente a: ${tx.title}`, 16, 77);
    doc.text(`Categoria: ${tx.category || 'Serviços de Segurança Eletrônica'}`, 16, 86);
    doc.text(`Forma de Pagamento: ${methodLabel}`, 16, 95);
    doc.text(`Data do Pagamento: ${formatBrDate(tx.paidDate || tx.dueDate)}`, 16, 104);
    if (tx.regionDf) doc.text(`Região / Local: ${tx.regionDf} - DF`, 16, 113);

    doc.setDrawColor(203, 213, 225);
    doc.line(16, 134, 194, 134);
    doc.setFontSize(9.5);
    doc.setTextColor(100, 116, 139);
    doc.text('MS Soluções em Segurança • WhatsApp (61) 98583-3734 • mssolucoes.oficialdf@gmail.com', 16, 144);
    doc.text('Sua tranquilidade é a nossa missão.', 16, 151);

    doc.save(`Recibo-MS-${tx.id.slice(-6)}.pdf`);
    if (typeof window.showToast === 'function') window.showToast('Recibo em PDF baixado com sucesso!');
  }

  function exportFinancialReportPdf(state) {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      if (typeof window.showToast === 'function') window.showToast('Biblioteca PDF carregando. Tente novamente.');
      return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    const today = getTodayKey();
    const summary = calculateSummary(state.transactions || [], state.financePeriod || 'month', today);
    const list = getFilteredTransactions(state);

    doc.setFillColor(4, 10, 18);
    doc.rect(0, 0, 210, 34, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text('MS SOLUÇÕES — FECHAMENTO FINANCEIRO', 14, 16);
    doc.setFontSize(9.5);
    doc.setTextColor(0, 180, 216);
    doc.text(`Gerado em ${formatBrDate(today)} • Fluxo de Caixa & Lucro Líquido`, 14, 24);

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(10.5);
    doc.setFont('helvetica', 'bold');
    doc.text(`Recebido: ${formatCurrency(summary.receivedTotal)}`, 14, 46);
    doc.text(`A Receber: ${formatCurrency(summary.pendingTotal)}`, 74, 46);
    doc.text(`Despesas: ${formatCurrency(summary.expenseTotal)}`, 134, 46);
    doc.text(`Lucro Líquido: ${formatCurrency(summary.netProfit)} (${summary.marginPct.toFixed(1)}%)`, 14, 54);

    if (typeof doc.autoTable === 'function') {
      const rows = list.map(tx => [
        formatBrDate(tx.dueDate),
        tx.kind === 'expense' ? 'Despesa' : 'Receita',
        tx.title,
        tx.clientName || '-',
        getEffectiveStatus(tx, today) === 'paid' ? 'Pago' : 'Pendente',
        `${tx.kind === 'expense' ? '-' : '+'} ${formatCurrency(tx.amount)}`
      ]);

      doc.autoTable({
        startY: 62,
        head: [['Data', 'Tipo', 'Descrição', 'Cliente', 'Status', 'Valor']],
        body: rows,
        styles: { fontSize: 8.5, cellPadding: 2.5 },
        headStyles: { fillColor: [8, 22, 38], textColor: [255, 255, 255] }
      });
    }

    doc.save(`Fechamento-Financeiro-MS-${today}.pdf`);
    if (typeof window.showToast === 'function') window.showToast('Relatório Financeiro (.PDF) baixado!');
  }

  return {
    getEffectiveStatus,
    filterByPeriod,
    calculateSummary,
    getFilteredTransactions,
    renderFinanceSection,
    openCreateModal,
    openEditModal,
    closeModal,
    setModalKind,
    saveTransactionFromForm,
    markAsPaid,
    deleteTransaction,
    sendChargeWhatsApp,
    syncFromAppointment,
    syncFromQuote,
    exportReceiptPdf,
    exportFinancialReportPdf
  };
})();

window.FinanceModule = FinanceModule;
