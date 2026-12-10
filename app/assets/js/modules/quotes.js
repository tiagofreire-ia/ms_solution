// assets/js/modules/quotes.js
// Módulo de Orçamentos & Propostas Comerciais (Ciclo Completo 360º: Vistoria -> Orçamento PDF/PNG/WhatsApp -> Aprovar & Agendar Instalação)
const QuotesModule = (function() {
  let draftItems = [];
  let currentPreviewQuote = null;

  function formatCurrency(val) {
    return Number(val || 0).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    });
  }

  function formatBrDate(dateKey) {
    if (!dateKey) return '';
    const parts = String(dateKey).split('-');
    return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : dateKey;
  }

  function generateQuoteCode(state) {
    const year = new Date().getFullYear();
    const count = ((state && Array.isArray(state.quotes)) ? state.quotes.length : 0) + 101;
    return `PROP-${year}-${String(count).padStart(4, '0')}`;
  }

  // Calcula Subtotal de Implantação, Desconto, Total Final, Mensalidade NOC e Lucro Interno Estimado (invisível ao cliente)
  function calculateTotals(items, discountVal) {
    const list = Array.isArray(items) ? items : [];
    let subtotal = 0;
    let monthlyFee = 0;
    let costTotal = 0;
    let monthlyCost = 0;

    list.forEach(item => {
      const qty = Math.max(1, Number(item.qty) || 1);
      const price = Math.max(0, Number(item.unitPrice) || 0);
      const cost = Math.max(0, Number(item.unitCost) || 0);
      const lineTotal = qty * price;
      const lineCost = qty * cost;
      if (item.billingType === 'monthly') {
        monthlyFee += lineTotal;
        monthlyCost += lineCost;
      } else {
        subtotal += lineTotal;
        costTotal += lineCost;
      }
    });

    const discount = Math.min(subtotal, Math.max(0, Number(discountVal) || 0));
    const totalValue = Math.max(0, subtotal - discount);
    const estimatedProfit = totalValue - costTotal;
    const profitMarginPct = totalValue > 0 ? Math.round((estimatedProfit / totalValue) * 1000) / 10 : 0;

    return {
      subtotal,
      discount,
      totalValue,
      monthlyFee,
      costTotal,
      monthlyCost,
      estimatedProfit,
      profitMarginPct
    };
  }

  // Sugere kits iniciais automaticamente de acordo com o tipo de serviço
  function getRecommendedItemsForService(serviceType) {
    const s = String(serviceType || '').toLowerCase();
    const presets = APP_CONSTANTS.DEFAULT_QUOTE_ITEMS || [];
    const pick = (id, qty = 1) => {
      const found = presets.find(p => p.id === id);
      if (!found) return null;
      return {
        id: 'qi_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        name: found.name,
        qty,
        unitPrice: found.unitPrice,
        unitCost: Number(found.unitCost) || 0,
        billingType: found.billingType || 'one_time'
      };
    };

    if (s.includes('portaria')) {
      return [
        pick('qitem_portaria_kit', 1),
        pick('qitem_leitor_facial', 1),
        pick('qitem_nobreak_6h', 1),
        pick('qitem_mao_de_obra', 1),
        pick('qitem_noc_mensal', 1)
      ].filter(Boolean);
    }
    if (s.includes('cftv') || s.includes('câmera') || s.includes('camera')) {
      return [
        pick('qitem_cftv_kit8', 1),
        pick('qitem_mao_de_obra', 1),
        pick('qitem_noc_mensal', 1)
      ].filter(Boolean);
    }
    if (s.includes('facial') || s.includes('acesso')) {
      return [
        pick('qitem_leitor_facial', 2),
        pick('qitem_fechadura_eclusa', 1),
        pick('qitem_mao_de_obra', 1)
      ].filter(Boolean);
    }
    return [
      pick('qitem_mao_de_obra', 1)
    ].filter(Boolean);
  }

  function getFilteredQuotes(state) {
    const all = Array.isArray(state.quotes) ? state.quotes : [];
    const statusFilter = state.quoteStatusFilter || 'all';
    const query = String(state.quoteSearchQuery || '').trim().toLowerCase();

    return all
      .filter(q => {
        if (!q) return false;
        if (statusFilter !== 'all' && q.status !== statusFilter) return false;
        if (query) {
          const hay = [
            q.code,
            q.clientName,
            q.contactName,
            q.regionDf,
            q.serviceType,
            q.address,
            q.notes
          ].join(' ').toLowerCase();
          if (!hay.includes(query)) return false;
        }
        return true;
      })
      .sort((a, b) => (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0));
  }

  function updateQuotesKPIs(state) {
    const all = Array.isArray(state.quotes) ? state.quotes : [];
    const active = all.filter(q => q && q.status !== 'rejected');
    const approved = all.filter(q => q && q.status === 'approved');

    const pipelineTotal = active.reduce((sum, q) => sum + (Number(q.totalValue) || 0), 0);
    const approvedTotal = approved.reduce((sum, q) => sum + (Number(q.totalValue) || 0), 0);
    const monthlyRecurring = active.reduce((sum, q) => sum + (Number(q.monthlyFee) || 0), 0);
    const conversionRate = all.length > 0 ? Math.round((approved.length / all.length) * 100) : 0;

    const elPipeline = document.getElementById('quote-kpi-pipeline');
    const elApproved = document.getElementById('quote-kpi-approved');
    const elConversion = document.getElementById('quote-kpi-conversion');
    const elMrr = document.getElementById('quote-kpi-mrr');

    if (elPipeline) elPipeline.innerText = formatCurrency(pipelineTotal);
    if (elApproved) elApproved.innerText = formatCurrency(approvedTotal);
    if (elConversion) elConversion.innerText = `${conversionRate}% (${approved.length}/${all.length})`;
    if (elMrr) elMrr.innerText = `${formatCurrency(monthlyRecurring)}/mês`;

    // Renderiza gráficos sparkline SVG nos 4 KPI cards comerciais de Orçamentos
    if (window.DashboardModule && typeof DashboardModule.buildSparklineSvg === 'function') {
      const renderQuoteSpark = (id, values, c1, c2) => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = DashboardModule.buildSparklineSvg(values, c1, c2, id, true);
      };
      const sortedVals = active.slice(0, 6).reverse().map(q => Number(q.totalValue) || 0);
      const pipeSeries = sortedVals.length >= 2 ? sortedVals : [3200, 4800, 4100, 6500, Math.max(7200, pipelineTotal)];
      const appSeries = [1500, 2900, 3400, 4800, Math.max(5200, approvedTotal)];
      const convSeries = [25, 38, 42, 55, Math.max(30, conversionRate)];
      const mrrSeries = [450, 690, 980, 1250, Math.max(1400, monthlyRecurring)];

      renderQuoteSpark('quote-spark-pipeline', pipeSeries, '#00B4D8', '#3A86FF');
      renderQuoteSpark('quote-spark-approved', appSeries, '#059669', '#34D399');
      renderQuoteSpark('quote-spark-conversion', convSeries, '#F59E0B', '#FBBF24');
      renderQuoteSpark('quote-spark-mrr', mrrSeries, '#00B4D8', '#38E8FF');
    }
  }

  function renderQuoteStatusPills(state) {
    const current = state.quoteStatusFilter || 'all';
    document.querySelectorAll('[data-quote-status-pill]').forEach(btn => {
      const val = btn.getAttribute('data-quote-status-pill');
      if (val === current) {
        btn.classList.add('bg-cyan-500', 'text-slate-950', 'border-cyan-400');
        btn.classList.remove('bg-slate-900/80', 'text-slate-300', 'border-slate-800');
      } else {
        btn.classList.remove('bg-cyan-500', 'text-slate-950', 'border-cyan-400');
        btn.classList.add('bg-slate-900/80', 'text-slate-300', 'border-slate-800');
      }
    });
  }

  function renderQuotesList(state) {
    const container = document.getElementById('quotes-list-container');
    const countBadge = document.getElementById('quotes-count-badge');
    if (!container) return;

    const list = getFilteredQuotes(state);
    if (countBadge) {
      countBadge.innerText = `${list.length} ${list.length === 1 ? 'orçamento' : 'orçamentos'}`;
    }

    if (list.length === 0) {
      container.innerHTML = `
        <div class="ms-card p-7 sm:p-10 text-center space-y-3.5">
          <div class="w-12 h-12 rounded-full glass-icon-well flex items-center justify-center text-cyan-400 mx-auto">
            <i data-lucide="file-spreadsheet" class="w-6 h-6"></i>
          </div>
          <h4 class="text-sm font-extrabold text-white">Nenhum orçamento encontrado para este filtro</h4>
          <p class="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
            Crie uma nova proposta comercial com kits pré-cadastrados de Portaria Remota, CFTV 24h e Controle Facial ou gere a partir de uma visita na Agenda.
          </p>
          <div class="pt-2">
            <button type="button"
                    onclick="window.openNewQuoteModal()"
                    class="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full btn-glass-primary font-extrabold text-xs">
              <i data-lucide="plus-circle" class="w-4 h-4"></i>
              <span>+ Criar Novo Orçamento</span>
            </button>
          </div>
        </div>
      `;
      if (window.UIModule) UIModule.refreshIcons();
      return;
    }

    container.innerHTML = list.map(quote => {
      const statusMeta = (APP_CONSTANTS.QUOTE_STATUS_META && APP_CONSTANTS.QUOTE_STATUS_META[quote.status])
        || APP_CONSTANTS.QUOTE_STATUS_META.draft;
      const items = Array.isArray(quote.items) ? quote.items : [];
      const createdBr = formatBrDate(quote.createdAtKey);
      const validBr = formatBrDate(quote.validUntilKey);

      return `
        <div class="ms-card p-5 sm:p-6 overflow-hidden">
          <div class="flex flex-col gap-4">

            <!-- Cabeçalho do Card de Orçamento + Editar/Excluir discretos no canto -->
            <div class="flex items-start justify-between gap-2 pb-3 border-b border-white/10">
              <div class="flex flex-wrap items-center gap-2 min-w-0">
                <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full glass-pill text-xs font-black text-cyan-400 tabular-nums">
                  <i data-lucide="file-text" class="w-3.5 h-3.5"></i>
                  <span>${quote.code || 'PROP-2026'}</span>
                </span>
                <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-extrabold ${statusMeta.badgeClass}">
                  <span class="w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}"></span>
                  <span>${statusMeta.label}</span>
                </span>
                <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full glass-inset-panel text-cyan-300 text-[10px] font-bold">
                  <i data-lucide="map-pin" class="w-3 h-3 shrink-0"></i>
                  <span>${quote.regionDf || 'Brasília - DF'}</span>
                </span>
                <span class="text-[11px] text-slate-400 font-semibold">
                  Emitido: <strong class="text-slate-200">${createdBr}</strong>
                  ${validBr ? ` • Validade: <strong class="text-amber-300">${validBr}</strong>` : ''}
                </span>
              </div>

              <!-- Editar & Excluir discretos no canto superior direito -->
              <div class="flex items-center gap-1.5 shrink-0">
                <button type="button"
                        onclick="window.editQuote('${quote.id}')"
                        title="Editar Orçamento"
                        aria-label="Editar Orçamento"
                        class="w-8 h-8 rounded-full btn-glass-neutral text-slate-400 hover:text-white flex items-center justify-center">
                  <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                </button>

                <button type="button"
                        onclick="window.removeQuote('${quote.id}')"
                        title="Excluir Orçamento"
                        aria-label="Excluir Orçamento"
                        class="w-8 h-8 rounded-full btn-glass-neutral hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 flex items-center justify-center">
                  <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                </button>
              </div>
            </div>

            <!-- Cliente + Resumo Financeiro -->
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div class="lg:col-span-7 space-y-2.5 min-w-0">
                <h3 class="text-base sm:text-lg font-extrabold text-white break-words">${quote.clientName}</h3>
                <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300">
                  <span class="font-semibold text-cyan-300 flex items-center gap-1.5">
                    <i data-lucide="shield" class="w-3.5 h-3.5 shrink-0"></i>
                    <span>${quote.serviceType}</span>
                  </span>
                  ${quote.contactName ? `
                    <span class="text-slate-400 flex items-center gap-1">
                      <i data-lucide="user" class="w-3.5 h-3.5 shrink-0"></i>
                      <span>${quote.contactName}</span>
                    </span>
                  ` : ''}
                </div>

                <!-- Lista Compacta dos Itens do Orçamento -->
                <div class="glass-inset-panel rounded-2xl p-3.5 space-y-1.5">
                  <div class="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-400 pb-1.5 border-b border-white/10">
                    <span>Itens e Equipamentos (${items.length})</span>
                    <span>Subtotal</span>
                  </div>
                  ${items.slice(0, 4).map(it => {
                    const lineVal = (Number(it.qty) || 1) * (Number(it.unitPrice) || 0);
                    const isMonthly = it.billingType === 'monthly';
                    return `
                      <div class="flex items-center justify-between gap-2 text-xs">
                        <span class="text-slate-300 truncate">
                          <strong class="text-cyan-400">${it.qty}x</strong> ${it.name}
                          ${isMonthly ? '<span class="ml-1 px-1.5 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 text-[9px] font-bold">MENSAL</span>' : ''}
                        </span>
                        <span class="font-bold tabular-nums ${isMonthly ? 'text-cyan-300' : 'text-slate-200'} shrink-0">
                          ${formatCurrency(lineVal)}${isMonthly ? '/mês' : ''}
                        </span>
                      </div>
                    `;
                  }).join('')}
                  ${items.length > 4 ? `
                    <p class="text-[10px] text-cyan-400 font-bold pt-0.5">+ ${items.length - 4} item(ns) adicionais na proposta completa</p>
                  ` : ''}
                </div>

                ${quote.notes ? `
                  <p class="text-[11px] text-slate-400 italic break-words">${quote.notes}</p>
                ` : ''}
              </div>

              <!-- Quadro Financeiro Destacado em Liquid Glass -->
              <div class="lg:col-span-5 glass-inset-panel rounded-2xl p-4 space-y-2">
                <div class="flex items-center justify-between text-xs text-slate-400">
                  <span>Subtotal Implantação:</span>
                  <span class="font-bold text-slate-200 tabular-nums">${formatCurrency(quote.subtotal)}</span>
                </div>
                ${Number(quote.discount) > 0 ? `
                  <div class="flex items-center justify-between text-xs text-emerald-400">
                    <span>Desconto Comercial:</span>
                    <span class="font-bold tabular-nums">- ${formatCurrency(quote.discount)}</span>
                  </div>
                ` : ''}
                <div class="flex items-center justify-between pt-2 border-t border-white/10">
                  <span class="text-xs font-extrabold uppercase tracking-wider text-slate-300">Total Implantação:</span>
                  <strong class="text-base sm:text-lg font-extrabold text-emerald-400 tabular-nums">${formatCurrency(quote.totalValue)}</strong>
                </div>
                ${Number(quote.monthlyFee) > 0 ? `
                  <div class="flex items-center justify-between pt-1.5 border-t border-white/10 text-xs">
                    <span class="font-bold text-cyan-300">Mensalidade NOC 24h:</span>
                    <strong class="font-extrabold text-cyan-400 tabular-nums">${formatCurrency(quote.monthlyFee)}/mês</strong>
                  </div>
                ` : ''}
                ${(() => {
                  const calc = calculateTotals(items, quote.discount);
                  const profitColor = calc.estimatedProfit >= 0 ? 'text-emerald-400' : 'text-rose-400';
                  return `
                    <div class="mt-2 pt-2 border-t border-dashed border-white/15 space-y-1 text-[11px]">
                      <div class="flex items-center justify-between text-slate-400">
                        <span class="inline-flex items-center gap-1"><i data-lucide="eye-off" class="w-3 h-3 text-slate-500"></i><span>Custo Interno:</span></span>
                        <span class="font-bold text-rose-300 tabular-nums">${formatCurrency(calc.costTotal)}</span>
                      </div>
                      <div class="flex items-center justify-between">
                        <span class="font-bold text-slate-300">Seu Lucro Estimado:</span>
                        <strong class="font-extrabold tabular-nums ${profitColor}">
                          ${formatCurrency(calc.estimatedProfit)} <span class="text-[10px] opacity-80">(${calc.profitMarginPct.toFixed(1).replace('.', ',')}%)</span>
                        </strong>
                      </div>
                    </div>
                  `;
                })()}
                <div class="pt-1 text-[10px] text-slate-400 flex items-center gap-1.5 min-w-0" title="${quote.paymentTerms || ''}">
                  <i data-lucide="credit-card" class="w-3 h-3 text-cyan-400 shrink-0"></i>
                  <span class="truncate">${quote.paymentTerms || '50% na aprovação + 50% na entrega'}</span>
                </div>
              </div>
            </div>

            <!-- Barra de Ações do Orçamento em Pílulas Liquid Glass -->
            <div class="pt-3.5 border-t border-white/10 grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
              <!-- Botão Principal: Aprovar & Agendar Instalação -->
              <button type="button"
                      onclick="window.approveAndScheduleQuote('${quote.id}')"
                      title="Aprovar Orçamento e Agendar Instalação na Agenda"
                      class="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full btn-glass-primary text-xs font-extrabold">
                <i data-lucide="calendar-check" class="w-3.5 h-3.5 shrink-0"></i>
                <span>Aprovar &amp; Agendar</span>
              </button>

              <!-- Botão Proposta Visual (Card PNG + PDF) -->
              <button type="button"
                      onclick="window.openQuotePreview('${quote.id}')"
                      title="Gerar Proposta em PDF ou Card PNG para WhatsApp"
                      class="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full btn-glass-secondary text-xs font-extrabold">
                <i data-lucide="file-check-2" class="w-3.5 h-3.5 shrink-0"></i>
                <span>PDF / Card</span>
              </button>

              <!-- Botão Baixar PDF Direto -->
              <button type="button"
                      onclick="window.downloadQuotePdfById('${quote.id}')"
                      title="Baixar Proposta Comercial Completa em PDF"
                      class="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full btn-glass-neutral text-slate-200 text-xs font-bold">
                <i data-lucide="download" class="w-3.5 h-3.5 text-cyan-400 shrink-0"></i>
                <span>Baixar PDF</span>
              </button>

              <!-- Botão Enviar Resumo no WhatsApp -->
              <button type="button"
                      onclick="window.sendQuoteWhatsApp('${quote.id}')"
                      title="Enviar Proposta Formatada no WhatsApp do Cliente"
                      class="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full btn-glass-neutral text-emerald-300 text-xs font-extrabold">
                <i data-lucide="message-circle" class="w-3.5 h-3.5 shrink-0"></i>
                <span>WhatsApp</span>
              </button>
            </div>

          </div>
        </div>
      `;
    }).join('');

    if (window.UIModule) UIModule.refreshIcons();
  }

  function renderQuotesSection(state) {
    updateQuotesKPIs(state);
    renderQuoteStatusPills(state);
    renderQuotesList(state);
  }

  // =========================================================================
  // MODAL DE CRIAÇÃO / EDIÇÃO DE ORÇAMENTO (#quote-modal)
  // =========================================================================
  function renderQuickKitsInModal() {
    const container = document.getElementById('quote-preset-kits-grid');
    if (!container) return;
    const presets = APP_CONSTANTS.DEFAULT_QUOTE_ITEMS || [];

    container.innerHTML = presets.map(item => {
      const isMonthly = item.billingType === 'monthly';
      return `
        <button type="button"
                onclick="window.addPresetQuoteItem('${item.id}')"
                class="text-left p-3 rounded-2xl btn-glass-neutral flex items-center justify-between gap-2 group">
          <div class="min-w-0">
            <span class="block text-[10px] font-extrabold uppercase tracking-wider ${isMonthly ? 'text-cyan-400' : 'text-emerald-400'}">
              ${item.category} ${isMonthly ? '• Mensal' : ''}
            </span>
            <p class="text-xs font-bold text-white truncate group-hover:text-cyan-300 transition">${item.name}</p>
            <span class="text-[11px] font-extrabold text-slate-300 tabular-nums">${formatCurrency(item.unitPrice)}${isMonthly ? '/mês' : ''}</span>
          </div>
          <div class="w-7 h-7 rounded-full glass-icon-well flex items-center justify-center text-cyan-400 shrink-0">
            <i data-lucide="plus" class="w-3.5 h-3.5"></i>
          </div>
        </button>
      `;
    }).join('');

    if (window.UIModule) UIModule.refreshIcons();
  }

  function renderDraftItemsList() {
    const container = document.getElementById('quote-draft-items-container');
    if (!container) return;

    if (draftItems.length === 0) {
      container.innerHTML = `
        <div class="p-4 rounded-xl bg-slate-950/60 border border-dashed border-slate-800 text-center text-xs text-slate-400">
          Nenhum item adicionado. Toque em um dos <strong>Kits Rápidos acima</strong> ou adicione um item personalizado abaixo.
        </div>
      `;
      recalculateDraftTotals();
      return;
    }

    container.innerHTML = draftItems.map((item, idx) => {
      const lineTotal = (Number(item.qty) || 1) * (Number(item.unitPrice) || 0);
      const isMonthly = item.billingType === 'monthly';
      const unitCostVal = Number(item.unitCost) || 0;
      return `
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-2xl glass-inset-panel">
          <div class="min-w-0 flex-1 space-y-1">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="text-xs font-bold text-white break-words">${item.name}</span>
              ${isMonthly
                ? '<span class="px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 text-[9px] font-extrabold uppercase">Mensal NOC</span>'
                : '<span class="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-[9px] font-extrabold uppercase">Implantação</span>'}
            </div>
            <div class="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
              <span>Venda unit.: <strong class="text-slate-200 tabular-nums">${formatCurrency(item.unitPrice)}</strong></span>
              <label class="inline-flex items-center gap-1.5 text-rose-300/90">
                <span>Custo unit. R$</span>
                <input type="number" min="0" step="10" value="${unitCostVal}"
                       onchange="window.updateDraftQuoteItemCost(${idx}, this.value)"
                       oninput="window.updateDraftQuoteItemCost(${idx}, this.value)"
                       title="Custo interno (não aparece no PDF nem no Card do cliente)"
                       class="ms-input w-20 rounded-lg px-2 py-0.5 text-[11px] font-bold text-rose-300 tabular-nums">
              </label>
            </div>
          </div>

          <div class="flex items-center justify-between sm:justify-end gap-2 shrink-0">
            <div class="inline-flex items-center rounded-full glass-segmented-pill">
              <button type="button" onclick="window.changeDraftQuoteItemQty(${idx}, -1)"
                      class="px-2.5 py-1 text-xs font-bold text-slate-300 hover:text-white">-</button>
              <span class="px-2 text-xs font-extrabold text-cyan-400 tabular-nums">${item.qty}</span>
              <button type="button" onclick="window.changeDraftQuoteItemQty(${idx}, 1)"
                      class="px-2.5 py-1 text-xs font-bold text-slate-300 hover:text-white">+</button>
            </div>

            <span class="text-xs font-extrabold text-emerald-400 min-w-[95px] text-right tabular-nums">
              ${formatCurrency(lineTotal)}${isMonthly ? '/mês' : ''}
            </span>

            <button type="button" onclick="window.removeDraftQuoteItem(${idx})"
                    title="Remover Item"
                    class="w-7 h-7 rounded-full btn-glass-neutral hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 flex items-center justify-center">
              <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
            </button>
          </div>
        </div>
      `;
    }).join('');

    recalculateDraftTotals();
    if (window.UIModule) UIModule.refreshIcons();
  }

  function recalculateDraftTotals() {
    const discountEl = document.getElementById('quote-discount');
    const discountVal = discountEl ? Number(discountEl.value) || 0 : 0;
    const totals = calculateTotals(draftItems, discountVal);

    const elSub = document.getElementById('quote-summary-subtotal');
    const elDisc = document.getElementById('quote-summary-discount');
    const elTot = document.getElementById('quote-summary-total');
    const elMrr = document.getElementById('quote-summary-monthly');
    const elCost = document.getElementById('quote-summary-cost');
    const elProfit = document.getElementById('quote-summary-profit');
    const elMargin = document.getElementById('quote-summary-margin');

    if (elSub) elSub.innerText = formatCurrency(totals.subtotal);
    if (elDisc) elDisc.innerText = `- ${formatCurrency(totals.discount)}`;
    if (elTot) elTot.innerText = formatCurrency(totals.totalValue);
    if (elMrr) elMrr.innerText = `${formatCurrency(totals.monthlyFee)}/mês`;
    if (elCost) elCost.innerText = formatCurrency(totals.costTotal);
    if (elProfit) {
      elProfit.innerText = formatCurrency(totals.estimatedProfit);
      elProfit.classList.toggle('text-emerald-400', totals.estimatedProfit >= 0);
      elProfit.classList.toggle('text-rose-400', totals.estimatedProfit < 0);
    }
    if (elMargin) {
      elMargin.innerText = `${totals.profitMarginPct.toFixed(1).replace('.', ',')}%`;
    }
    return totals;
  }

  function populateQuoteSelects(state) {
    const regSelect = document.getElementById('quote-region-df');
    if (regSelect && regSelect.options.length === 0) {
      regSelect.innerHTML = (APP_CONSTANTS.DF_REGIONS || []).map(r => `<option value="${r}">${r}</option>`).join('');
    }

    const srvSelect = document.getElementById('quote-service-type');
    if (srvSelect) {
      const services = ServicesModule.getServicesList(state);
      srvSelect.innerHTML = services.map(s => `<option value="${s.name}">${s.name}</option>`).join('');
    }

    const paySelect = document.getElementById('quote-payment-terms');
    if (paySelect && paySelect.options.length === 0) {
      paySelect.innerHTML = (APP_CONSTANTS.PAYMENT_OPTIONS || []).map(p => `<option value="${p}">${p}</option>`).join('');
    }
  }

  function openCreateQuoteModal(state, prefill = {}) {
    const modal = document.getElementById('quote-modal');
    if (!modal) return;

    populateQuoteSelects(state);
    renderQuickKitsInModal();

    document.getElementById('quote-modal-title').innerText = prefill.appointmentId
      ? 'Gerar Orçamento da Visita Técnica'
      : 'Novo Orçamento & Proposta Comercial';

    document.getElementById('quote-id').value = '';
    document.getElementById('quote-appointment-id').value = prefill.appointmentId || '';
    document.getElementById('quote-code').value = prefill.code || generateQuoteCode(state);
    document.getElementById('quote-client-name').value = prefill.clientName || '';
    document.getElementById('quote-contact-name').value = prefill.contactName || '';
    document.getElementById('quote-phone').value = prefill.phone || '';
    document.getElementById('quote-region-df').value = prefill.regionDf || 'Asa Sul';
    document.getElementById('quote-address').value = prefill.address || '';

    const srvSelect = document.getElementById('quote-service-type');
    if (prefill.serviceType && srvSelect) {
      srvSelect.value = prefill.serviceType;
    }

    document.getElementById('quote-valid-until').value = prefill.validUntilKey || StorageManager.getOffsetDateKey(15);
    document.getElementById('quote-status').value = prefill.status || 'sent';
    document.getElementById('quote-discount').value = prefill.discount || 0;
    document.getElementById('quote-notes').value = prefill.notes || 'Garantia integral de 12 meses nos equipamentos e suporte tático com plantão Central NOC 24/7.';

    draftItems = Array.isArray(prefill.items) && prefill.items.length > 0
      ? prefill.items.map(it => ({ ...it }))
      : getRecommendedItemsForService(prefill.serviceType || (srvSelect ? srvSelect.value : 'Portaria Remota'));

    renderDraftItemsList();
    modal.classList.remove('hidden');
    modal.scrollTop = 0;
    const bodyEl = document.getElementById('quote-modal-body');
    if (bodyEl) bodyEl.scrollTop = 0;
  }

  function openQuoteFromAppointment(state, aptId) {
    const apt = (state.appointments || []).find(a => a.id === aptId);
    if (!apt) return;

    // Verifica se já existe orçamento vinculado a este agendamento
    const existing = (state.quotes || []).find(q => q.appointmentId === aptId);
    if (existing) {
      openEditQuoteModal(state, existing.id);
      return;
    }

    openCreateQuoteModal(state, {
      appointmentId: apt.id,
      clientName: apt.clientName,
      contactName: apt.contactName,
      phone: apt.phone,
      regionDf: apt.regionDf,
      address: apt.address,
      serviceType: apt.serviceType,
      notes: apt.notes ? `Referente à visita agendada (${apt.notes}). Garantia de 12 meses + Suporte NOC 24/7.` : ''
    });
  }

  function openEditQuoteModal(state, quoteId) {
    const quote = (state.quotes || []).find(q => q.id === quoteId);
    if (!quote) return;
    const modal = document.getElementById('quote-modal');
    if (!modal) return;

    populateQuoteSelects(state);
    renderQuickKitsInModal();

    document.getElementById('quote-modal-title').innerText = `Editar Orçamento • ${quote.code || ''}`;
    document.getElementById('quote-id').value = quote.id;
    document.getElementById('quote-appointment-id').value = quote.appointmentId || '';
    document.getElementById('quote-code').value = quote.code || generateQuoteCode(state);
    document.getElementById('quote-client-name').value = quote.clientName || '';
    document.getElementById('quote-contact-name').value = quote.contactName || '';
    document.getElementById('quote-phone').value = quote.phone || '';
    document.getElementById('quote-region-df').value = quote.regionDf || 'Asa Sul';
    document.getElementById('quote-address').value = quote.address || '';
    document.getElementById('quote-service-type').value = quote.serviceType || 'Portaria Remota — Vistoria & Projeto';
    document.getElementById('quote-valid-until').value = quote.validUntilKey || StorageManager.getOffsetDateKey(15);
    document.getElementById('quote-status').value = quote.status || 'sent';
    document.getElementById('quote-payment-terms').value = quote.paymentTerms || APP_CONSTANTS.PAYMENT_OPTIONS[0];
    document.getElementById('quote-discount').value = Number(quote.discount) || 0;
    document.getElementById('quote-notes').value = quote.notes || '';

    draftItems = Array.isArray(quote.items) ? quote.items.map(i => ({ ...i })) : [];
    renderDraftItemsList();
    modal.classList.remove('hidden');
    modal.scrollTop = 0;
    const bodyEl = document.getElementById('quote-modal-body');
    if (bodyEl) bodyEl.scrollTop = 0;
  }

  function closeQuoteModal() {
    const modal = document.getElementById('quote-modal');
    if (modal) modal.classList.add('hidden');
  }

  function addPresetItemToDraft(presetId) {
    const preset = (APP_CONSTANTS.DEFAULT_QUOTE_ITEMS || []).find(p => p.id === presetId);
    if (!preset) return;

    const existing = draftItems.find(it => it.name === preset.name && it.billingType === preset.billingType);
    if (existing) {
      existing.qty = (Number(existing.qty) || 1) + 1;
    } else {
      draftItems.push({
        id: 'qi_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        name: preset.name,
        qty: 1,
        unitPrice: Number(preset.unitPrice) || 0,
        unitCost: Number(preset.unitCost) || 0,
        billingType: preset.billingType || 'one_time'
      });
    }
    AudioService.playClickSound();
    renderDraftItemsList();
  }

  function addCustomItemToDraft() {
    const nameInput = document.getElementById('custom-qitem-name');
    const qtyInput = document.getElementById('custom-qitem-qty');
    const priceInput = document.getElementById('custom-qitem-price');
    const costInput = document.getElementById('custom-qitem-cost');
    const typeSelect = document.getElementById('custom-qitem-type');

    const name = nameInput ? nameInput.value.trim() : '';
    const qty = Math.max(1, Number(qtyInput ? qtyInput.value : 1) || 1);
    const unitPrice = Math.max(0, Number(priceInput ? priceInput.value : 0) || 0);
    const unitCost = Math.max(0, Number(costInput ? costInput.value : 0) || 0);
    const billingType = typeSelect ? typeSelect.value : 'one_time';

    if (!name) {
      if (typeof window.showToast === 'function') {
        window.showToast('Informe a descrição do equipamento ou serviço para adicionar.');
      }
      return;
    }

    draftItems.push({
      id: 'qi_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      name,
      qty,
      unitPrice,
      unitCost,
      billingType
    });

    if (nameInput) nameInput.value = '';
    if (qtyInput) qtyInput.value = '1';
    if (priceInput) priceInput.value = '';
    if (costInput) costInput.value = '';
    AudioService.playClickSound();
    renderDraftItemsList();
  }

  function updateDraftItemCost(index, costVal) {
    if (!draftItems[index]) return;
    draftItems[index].unitCost = Math.max(0, Number(costVal) || 0);
    recalculateDraftTotals();
  }

  function changeDraftItemQty(index, delta) {
    if (!draftItems[index]) return;
    const nextQty = (Number(draftItems[index].qty) || 1) + delta;
    if (nextQty <= 0) {
      draftItems.splice(index, 1);
    } else {
      draftItems[index].qty = nextQty;
    }
    AudioService.playClickSound();
    renderDraftItemsList();
  }

  function removeDraftItem(index) {
    if (!draftItems[index]) return;
    draftItems.splice(index, 1);
    AudioService.playClickSound();
    renderDraftItemsList();
  }

  function saveQuoteFromForm(event, state, onSaved) {
    if (event) event.preventDefault();

    const id = document.getElementById('quote-id').value.trim();
    const appointmentId = document.getElementById('quote-appointment-id').value.trim();
    const code = document.getElementById('quote-code').value.trim() || generateQuoteCode(state);
    const clientName = document.getElementById('quote-client-name').value.trim();
    const contactName = document.getElementById('quote-contact-name').value.trim();
    const phone = document.getElementById('quote-phone').value.trim();
    const regionDf = document.getElementById('quote-region-df').value;
    const address = document.getElementById('quote-address').value.trim();
    const serviceType = document.getElementById('quote-service-type').value;
    const validUntilKey = document.getElementById('quote-valid-until').value || StorageManager.getOffsetDateKey(15);
    const status = document.getElementById('quote-status').value || 'sent';
    const paymentTerms = document.getElementById('quote-payment-terms').value;
    const discount = Math.max(0, Number(document.getElementById('quote-discount').value) || 0);
    const notes = document.getElementById('quote-notes').value.trim();

    if (!clientName) {
      window.showToast('Informe o nome do Condomínio, Empresa ou Cliente.');
      return;
    }

    if (draftItems.length === 0) {
      window.showToast('Adicione pelo menos 1 item ou kit ao orçamento.');
      return;
    }

    const totals = calculateTotals(draftItems, discount);
    const now = Date.now();

    if (!Array.isArray(state.quotes)) state.quotes = [];

    let savedQuote = null;
    if (id) {
      const idx = state.quotes.findIndex(q => q.id === id);
      const existing = idx >= 0 ? state.quotes[idx] : {};
      savedQuote = {
        ...existing,
        id,
        code,
        appointmentId,
        clientName,
        contactName,
        phone,
        regionDf,
        address,
        serviceType,
        status,
        createdAtKey: existing.createdAtKey || StorageManager.getTodayKey(),
        validUntilKey,
        paymentTerms,
        warrantyMonths: 12,
        items: draftItems.map(i => ({ ...i })),
        subtotal: totals.subtotal,
        discount: totals.discount,
        totalValue: totals.totalValue,
        monthlyFee: totals.monthlyFee,
        costTotal: totals.costTotal,
        monthlyCost: totals.monthlyCost,
        estimatedProfit: totals.estimatedProfit,
        profitMarginPct: totals.profitMarginPct,
        notes,
        updatedAt: now
      };
      if (idx >= 0) {
        state.quotes[idx] = savedQuote;
      } else {
        state.quotes.unshift(savedQuote);
      }
    } else {
      savedQuote = {
        id: 'quo_' + now + '_' + Math.random().toString(36).slice(2, 6),
        code,
        appointmentId,
        clientName,
        contactName,
        phone,
        regionDf,
        address,
        serviceType,
        status,
        createdAtKey: StorageManager.getTodayKey(),
        validUntilKey,
        paymentTerms,
        warrantyMonths: 12,
        items: draftItems.map(i => ({ ...i })),
        subtotal: totals.subtotal,
        discount: totals.discount,
        totalValue: totals.totalValue,
        monthlyFee: totals.monthlyFee,
        costTotal: totals.costTotal,
        monthlyCost: totals.monthlyCost,
        estimatedProfit: totals.estimatedProfit,
        profitMarginPct: totals.profitMarginPct,
        notes,
        updatedAt: now
      };
      state.quotes.unshift(savedQuote);
    }

    // Se estiver vinculado a um agendamento, sincroniza o valor orçado na agenda
    if (appointmentId && Array.isArray(state.appointments)) {
      const apt = state.appointments.find(a => a.id === appointmentId);
      if (apt && totals.totalValue > 0) {
        apt.price = totals.totalValue;
        apt.updatedAt = now;
      }
    }

    StorageManager.saveState(state);
    closeQuoteModal();
    AudioService.playSuccessSound();
    if (typeof window.showToast === 'function') {
      window.showToast(`Orçamento ${savedQuote.code} salvo com sucesso.`);
    }
    if (typeof onSaved === 'function') onSaved(savedQuote);
  }

  function deleteQuote(state, quoteId, onDeleted) {
    if (!Array.isArray(state.quotes)) return;
    const target = state.quotes.find(q => q.id === quoteId);
    if (!target) return;

    state.quotes = state.quotes.filter(q => q.id !== quoteId);
    if (!Array.isArray(state.deletedIds)) state.deletedIds = [];
    if (!state.deletedIds.includes(quoteId)) {
      state.deletedIds.push(quoteId);
    }

    StorageManager.saveState(state);
    AudioService.playClickSound();
    if (typeof window.showToast === 'function') {
      window.showToast(`Orçamento ${target.code} removido.`);
    }
    if (typeof onDeleted === 'function') onDeleted();
  }

  // Aprova o orçamento com 1 clique e abre/atualiza o Agendamento de Instalação
  function approveAndScheduleQuote(state, quoteId, onCompleted) {
    const quote = (state.quotes || []).find(q => q.id === quoteId);
    if (!quote) return;

    const now = Date.now();
    quote.status = 'approved';
    quote.updatedAt = now;
    StorageManager.saveState(state);
    if (window.FinanceModule && typeof FinanceModule.syncFromQuote === 'function') {
      FinanceModule.syncFromQuote(state, quote);
    }

    AudioService.playSuccessSound();
    if (typeof window.confetti === 'function') {
      window.confetti({ particleCount: 55, spread: 60, origin: { y: 0.7 } });
    }

    const itemsSummary = (quote.items || [])
      .map(it => `${it.qty}x ${it.name}`)
      .join(' | ');

    if (typeof onCompleted === 'function') onCompleted(quote);

    // Abre o Modal de Agendamento já preenchido para marcar a Instalação / Execução do Orçamento Aprovado
    if (window.AppointmentsModule && typeof AppointmentsModule.openCreateModal === 'function') {
      AppointmentsModule.openCreateModal(state, {
        clientName: quote.clientName,
        contactName: quote.contactName,
        phone: quote.phone,
        regionDf: quote.regionDf,
        address: quote.address,
        serviceType: quote.serviceType,
        durationMin: 120,
        price: quote.totalValue,
        priority: 'alta',
        notes: `[ORÇAMENTO APROVADO ${quote.code}] Itens: ${itemsSummary}. Condição: ${quote.paymentTerms || ''}`
      });
    }

    if (typeof window.showToast === 'function') {
      window.showToast(`Orçamento ${quote.code} aprovado. Defina a data da instalação.`);
    }
  }

  // =========================================================================
  // ENVIO DE PROPOSTA FORMATADA NO WHATSAPP (1 TOQUE)
  // =========================================================================
  function buildQuoteWhatsAppText(quote) {
    const contact = quote.contactName ? ` (${quote.contactName})` : '';
    const itemsLines = (quote.items || []).map(it => {
      const sub = (Number(it.qty) || 1) * (Number(it.unitPrice) || 0);
      const suffix = it.billingType === 'monthly' ? '/mês' : '';
      return `• *${it.qty}x* ${it.name} — *${formatCurrency(sub)}${suffix}*`;
    }).join('\n');

    const discountLine = Number(quote.discount) > 0
      ? `\n• *Desconto Especial:* - ${formatCurrency(quote.discount)}`
      : '';
    const monthlyLine = Number(quote.monthlyFee) > 0
      ? `\n• *Monitoramento NOC 24/7:* *${formatCurrency(quote.monthlyFee)}/mês*`
      : '';

    return `Olá${contact}! Tudo bem?\n\nSegue a *Proposta Comercial ${quote.code}* elaborada pela *MS Soluções em Segurança* para *${quote.clientName}* (${quote.regionDf || 'DF'}):\n\n• *Solução:* ${quote.serviceType}\n\n*ITENS E EQUIPAMENTOS:*\n${itemsLines}\n${discountLine}\n• *TOTAL DE IMPLANTAÇÃO:* *${formatCurrency(quote.totalValue)}*${monthlyLine}\n• *Condição de Pagamento:* ${quote.paymentTerms || 'A combinar'}\n• *Validade da Proposta:* ${formatBrDate(quote.validUntilKey)}\n\nFicamos à disposição para aprovar e agendar a instalação!`;
  }

  function sendQuoteWhatsApp(state, quoteId) {
    const quote = (state.quotes || []).find(q => q.id === quoteId);
    if (!quote) return;

    const cleanPhone = String(quote.phone || '').replace(/\D/g, '');
    const targetPhone = cleanPhone.length >= 10
      ? (cleanPhone.startsWith('55') ? cleanPhone : `55${cleanPhone}`)
      : APP_CONSTANTS.COMPANY_WHATSAPP;

    const msg = buildQuoteWhatsAppText(quote);
    const url = `https://wa.me/${targetPhone}?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  // =========================================================================
  // CARD VISUAL DE ORÇAMENTO EM IMAGEM PNG (1080x1350 VIA HTML5 CANVAS)
  // =========================================================================
  function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function renderQuoteCardCanvas(quote) {
    const canvas = document.getElementById('quote-preview-canvas');
    if (!canvas || !quote) return;

    const W = 1080;
    const H = 1350;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background Institucional Escuro
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, '#040911');
    bgGrad.addColorStop(0.5, '#091525');
    bgGrad.addColorStop(1, '#050c16');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Moldura externa
    drawRoundedRect(ctx, 36, 36, W - 72, H - 72, 38);
    ctx.strokeStyle = 'rgba(6, 182, 212, 0.45)';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Faixa Superior
    const topGrad = ctx.createLinearGradient(60, 60, W - 60, 230);
    topGrad.addColorStop(0, '#083344');
    topGrad.addColorStop(1, '#064e3b');
    drawRoundedRect(ctx, 64, 64, W - 128, 175, 28);
    ctx.fillStyle = topGrad;
    ctx.fill();

    ctx.fillStyle = '#22d3ee';
    ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('MS SOLUÇÕES EM SEGURANÇA • BRASÍLIA / DF', 100, 118);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 44px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('PROPOSTA COMERCIAL & ORÇAMENTO', 100, 172);

    ctx.fillStyle = '#a7f3d0';
    ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`Protocolo: ${quote.code}  •  Validade: ${formatBrDate(quote.validUntilKey)}`, 100, 212);

    // Bloco Cliente
    drawRoundedRect(ctx, 64, 265, W - 128, 195, 24);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.8)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#38bdf8';
    ctx.font = '800 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('CONDOMÍNIO / EMPRESA / CLIENTE', 96, 308);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 34px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(String(quote.clientName || 'Cliente MS').slice(0, 44), 96, 355);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 23px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`Região: ${quote.regionDf || 'Brasília - DF'}  •  ${String(quote.serviceType || '').slice(0, 42)}`, 96, 398);
    ctx.fillText(`Responsável: ${quote.contactName || 'Gestão / Síndico'}`, 96, 434);

    // Bloco de Itens
    drawRoundedRect(ctx, 64, 485, W - 128, 490, 24);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.8)';
    ctx.stroke();

    ctx.fillStyle = '#22d3ee';
    ctx.font = '800 21px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('ITENS, EQUIPAMENTOS & SERVIÇOS INCLUSOS', 96, 532);

    const items = Array.isArray(quote.items) ? quote.items : [];
    let yPos = 582;
    items.slice(0, 6).forEach(it => {
      const sub = (Number(it.qty) || 1) * (Number(it.unitPrice) || 0);
      const isMonthly = it.billingType === 'monthly';
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 23px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`${it.qty}x  ${String(it.name).slice(0, 44)}`, 96, yPos);

      ctx.fillStyle = isMonthly ? '#38bdf8' : '#34d399';
      ctx.font = '800 23px "Plus Jakarta Sans", sans-serif';
      const priceStr = `${formatCurrency(sub)}${isMonthly ? '/mês' : ''}`;
      ctx.fillText(priceStr, W - 100 - ctx.measureText(priceStr).width, yPos);

      yPos += 62;
    });

    // Bloco Totalizador Financeiro
    drawRoundedRect(ctx, 64, 1000, W - 128, 215, 26);
    ctx.fillStyle = 'rgba(6, 78, 59, 0.35)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.55)';
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`Subtotal: ${formatCurrency(quote.subtotal)}   |   Desconto: - ${formatCurrency(quote.discount)}`, 96, 1048);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 40px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`TOTAL IMPLANTAÇÃO: ${formatCurrency(quote.totalValue)}`, 96, 1108);

    if (Number(quote.monthlyFee) > 0) {
      ctx.fillStyle = '#22d3ee';
      ctx.font = '800 26px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`+ Monitoramento NOC 24/7: ${formatCurrency(quote.monthlyFee)}/mês`, 96, 1152);
    }

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`Pagamento: ${String(quote.paymentTerms || '').slice(0, 64)}`, 96, 1192);

    // Rodapé
    ctx.fillStyle = '#64748b';
    ctx.font = '700 19px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('MS Soluções em Segurança • Garantia 12 Meses • Plantão NOC 24/7 • Brasília/DF', 96, 1272);
  }

  function openQuotePreviewModal(state, quoteId) {
    const quote = (state.quotes || []).find(q => q.id === quoteId);
    if (!quote) return;
    currentPreviewQuote = quote;

    const modal = document.getElementById('quote-preview-modal');
    if (!modal) return;
    modal.classList.remove('hidden');
    renderQuoteCardCanvas(quote);
  }

  function closeQuotePreviewModal() {
    const modal = document.getElementById('quote-preview-modal');
    if (modal) modal.classList.add('hidden');
  }

  function downloadQuotePng() {
    const canvas = document.getElementById('quote-preview-canvas');
    if (!canvas || !currentPreviewQuote) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `proposta-${currentPreviewQuote.code || 'ms-solucoes'}.png`;
    a.click();
    if (typeof window.showToast === 'function') {
      window.showToast('Card de Orçamento (.PNG) baixado com sucesso.');
    }
  }

  function copyQuoteImageAndOpenWhatsApp() {
    const canvas = document.getElementById('quote-preview-canvas');
    if (!canvas || !currentPreviewQuote) return;

    if (navigator.clipboard && window.ClipboardItem) {
      canvas.toBlob(async (blob) => {
        try {
          const item = new ClipboardItem({ 'image/png': blob });
          await navigator.clipboard.write([item]);
          window.showToast('Imagem do Orçamento copiada. Cole (Ctrl+V) no WhatsApp do cliente.');
        } catch (err) {
          downloadQuotePng();
        }
      });
    } else {
      downloadQuotePng();
    }
  }

  // =========================================================================
  // EXPORTAÇÃO DE PROPOSTA COMERCIAL EXECUTIVA EM PDF (jsPDF + AutoTable)
  // =========================================================================
  function downloadQuotePdf(state, quoteId) {
    const quote = quoteId
      ? (state.quotes || []).find(q => q.id === quoteId)
      : currentPreviewQuote;

    if (!quote) return;

    if (!window.jspdf || !window.jspdf.jsPDF) {
      if (typeof window.showToast === 'function') {
        window.showToast('Biblioteca PDF carregando... Tente novamente em instantes.');
      }
      return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

    // Cabeçalho Institucional Escuro MS Soluções
    doc.setFillColor(6, 13, 22);
    doc.rect(0, 0, 210, 38, 'F');

    doc.setTextColor(6, 182, 212);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.text('MS SOLUCOES EM SEGURANCA INTEGRADA', 14, 15);

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(11);
    doc.text(`PROPOSTA COMERCIAL EXECUTIVA  |  ${quote.code || 'PROP-2026'}`, 14, 23);

    doc.setTextColor(148, 163, 184);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(`Emissao: ${formatBrDate(quote.createdAtKey)}   |   Validade: ${formatBrDate(quote.validUntilKey)}   |   Brasilia e Distrito Federal`, 14, 31);

    // Quadro Dados do Cliente
    doc.setFillColor(241, 245, 249);
    doc.roundedRect(14, 44, 182, 30, 3, 3, 'F');

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(`CLIENTE / CONDOMINIO: ${quote.clientName || ''}`, 18, 52);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(`Responsavel / Sindico: ${quote.contactName || 'Nao informado'}   |   WhatsApp: ${quote.phone || '-'}`, 18, 59);
    doc.text(`Regiao (RA): ${quote.regionDf || 'Brasilia - DF'}   |   Endereco: ${quote.address || '-'}`, 18, 65);
    doc.text(`Solucao Principal: ${quote.serviceType || 'Projeto de Seguranca Eletronica'}`, 18, 71);

    // Tabela de Itens do Orçamento
    const rows = (quote.items || []).map((it, i) => {
      const qty = Number(it.qty) || 1;
      const unit = Number(it.unitPrice) || 0;
      const sub = qty * unit;
      const typeLabel = it.billingType === 'monthly' ? 'Mensalidade NOC' : 'Implantacao / Unico';
      return [
        String(i + 1).padStart(2, '0'),
        it.name,
        typeLabel,
        String(qty),
        formatCurrency(unit),
        formatCurrency(sub)
      ];
    });

    if (typeof doc.autoTable === 'function') {
      doc.autoTable({
        startY: 80,
        head: [['#', 'Descricao do Equipamento / Servico', 'Modalidade', 'Qtd', 'Unitario', 'Subtotal']],
        body: rows,
        theme: 'grid',
        headStyles: {
          fillColor: [8, 51, 68],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 8.5
        },
        bodyStyles: {
          fontSize: 8.5,
          textColor: [30, 41, 59]
        },
        columnStyles: {
          0: { cellWidth: 10, halign: 'center' },
          2: { cellWidth: 32 },
          3: { cellWidth: 12, halign: 'center' },
          4: { cellWidth: 26, halign: 'right' },
          5: { cellWidth: 28, halign: 'right' }
        }
      });
    }

    const finalY = (doc.lastAutoTable && doc.lastAutoTable.finalY) ? doc.lastAutoTable.finalY + 8 : 150;

    // Resumo Financeiro
    doc.setFillColor(236, 253, 245);
    doc.roundedRect(14, finalY, 182, 34, 3, 3, 'F');

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(`Subtotal de Implantacao: ${formatCurrency(quote.subtotal)}`, 18, finalY + 8);
    doc.text(`Desconto Comercial Concedido: - ${formatCurrency(quote.discount)}`, 18, finalY + 14);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(4, 120, 87);
    doc.text(`VALOR TOTAL DE IMPLANTACAO: ${formatCurrency(quote.totalValue)}`, 18, finalY + 23);

    if (Number(quote.monthlyFee) > 0) {
      doc.setFontSize(9.5);
      doc.setTextColor(14, 116, 144);
      doc.text(`+ Mensalidade Recorrente (Monitoramento Central NOC 24/7): ${formatCurrency(quote.monthlyFee)}/mes`, 18, finalY + 30);
    }

    // Condições Comerciais e Observações
    const condY = finalY + 42;
    doc.setTextColor(30, 41, 59);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('CONDICOES COMERCIAIS, GARANTIA & SLA:', 14, condY);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(`• Forma de Pagamento: ${quote.paymentTerms || '50% na aprovacao + 50% na entrega'}`, 14, condY + 6);
    doc.text(`• Garantia & Suporte: ${quote.warrantyMonths || 12} meses de garantia + Plantao Tecnico NOC 24/7 no Distrito Federal.`, 14, condY + 12);
    if (quote.notes) {
      const splitNotes = doc.splitTextToSize(`• Observacoes Tecnicas: ${quote.notes}`, 180);
      doc.text(splitNotes, 14, condY + 18);
    }

    // Rodapé
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(8);
    doc.text('MS Solucoes em Seguranca • Desenvolvido por Optima Tecnologia (www.optimati.com.br)', 14, 285);

    doc.save(`proposta-${quote.code || 'ms-solucoes'}.pdf`);
    if (typeof window.showToast === 'function') {
      window.showToast(`Proposta Comercial ${quote.code} exportada em PDF.`);
    }
  }

  return {
    calculateTotals,
    getFilteredQuotes,
    updateQuotesKPIs,
    renderQuotesSection,
    openCreateQuoteModal,
    openQuoteFromAppointment,
    openEditQuoteModal,
    closeQuoteModal,
    addPresetItemToDraft,
    addCustomItemToDraft,
    updateDraftItemCost,
    changeDraftItemQty,
    removeDraftItem,
    recalculateDraftTotals,
    saveQuoteFromForm,
    deleteQuote,
    approveAndScheduleQuote,
    sendQuoteWhatsApp,
    openQuotePreviewModal,
    closeQuotePreviewModal,
    downloadQuotePng,
    copyQuoteImageAndOpenWhatsApp,
    downloadQuotePdf
  };
})();

window.QuotesModule = QuotesModule;
