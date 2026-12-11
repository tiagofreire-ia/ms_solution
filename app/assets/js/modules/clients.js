// assets/js/modules/clients.js
// Módulo Cliente: CRM WhatsApp, Qualificação, Follow-up com Métricas, Base de Manutenção/Limpeza & Looker Studio
const ClientsModule = (function() {
  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatCurrency(val) {
    return (Number(val) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  function formatBrDate(dateKey) {
    if (!dateKey) return '-';
    const parts = String(dateKey).split('-');
    return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : dateKey;
  }

  function daysDiff(dateKeyA, dateKeyB) {
    if (!dateKeyA || !dateKeyB) return null;
    const a = new Date(dateKeyA + 'T00:00:00');
    const b = new Date(dateKeyB + 'T00:00:00');
    if (isNaN(a.getTime()) || isNaN(b.getTime())) return null;
    return Math.round((a.getTime() - b.getTime()) / 86400000);
  }

  function addDaysToDateKey(dateKey, offsetDays) {
    const base = dateKey ? new Date(dateKey + 'T12:00:00') : new Date();
    if (isNaN(base.getTime())) return StorageManager.getOffsetDateKey(offsetDays);
    base.setDate(base.getDate() + Number(offsetDays || 0));
    const y = base.getFullYear();
    const m = String(base.getMonth() + 1).padStart(2, '0');
    const d = String(base.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function getSourceLabel(sourceId) {
    const found = (APP_CONSTANTS.CLIENT_SOURCES || []).find(s => s.id === sourceId);
    return found ? found.label : (sourceId || 'WhatsApp Direto');
  }

  function getProfileLabel(profileId) {
    const found = (APP_CONSTANTS.CLIENT_PROFILES || []).find(p => p.id === profileId);
    return found ? found.label : 'Condomínio';
  }

  function isFollowUpDue(client, todayKey) {
    if (!client || client.stage === 'lost') return false;
    if (!client.nextFollowUpDate) return false;
    return String(client.nextFollowUpDate) <= String(todayKey);
  }

  function isMaintenanceDue(client, todayKey) {
    if (!client || client.stage === 'lost') return false;
    if (client.stage === 'maintenance') return true;
    if (!client.nextMaintenanceDate) return false;
    const diff = daysDiff(client.nextMaintenanceDate, todayKey);
    return diff !== null && diff <= 15;
  }

  function sanitizeLookerUrl(rawUrl) {
    const url = String(rawUrl || '').trim();
    if (!url) return '';
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'https:') return '';
      const host = parsed.hostname.toLowerCase();
      if (host === 'lookerstudio.google.com' || host === 'datastudio.google.com') {
        return parsed.toString();
      }
      return '';
    } catch (e) {
      return '';
    }
  }

  function toLookerEmbedUrl(validUrl) {
    if (!validUrl) return '';
    if (validUrl.includes('/embed/reporting/')) return validUrl;
    if (validUrl.includes('/reporting/')) {
      return validUrl.replace('/reporting/', '/embed/reporting/');
    }
    return validUrl;
  }

  // =========================================================================
  // 1. MÉTRICAS DE FOLLOW-UP, CONVERSÃO & MANUTENÇÃO PREVENTIVA
  // =========================================================================
  function calculateMetrics(clients, todayKey) {
    const today = todayKey || StorageManager.getTodayKey();
    const list = Array.isArray(clients) ? clients : [];
    const activeList = list.filter(c => c.stage !== 'lost');

    const totalCount = list.length;
    const hotCount = activeList.filter(c => c.temperature === 'hot').length;
    const followUpDueCount = activeList.filter(c => isFollowUpDue(c, today)).length;
    const maintenanceDueCount = activeList.filter(c => isMaintenanceDue(c, today)).length;
    const convertedCount = list.filter(c => c.stage === 'active' || c.stage === 'maintenance').length;
    const conversionRate = totalCount > 0 ? Math.round((convertedCount / totalCount) * 100) : 0;
    const pipelineValue = activeList.reduce((acc, c) => acc + (Number(c.estimatedValue) || 0), 0);

    return {
      totalCount,
      hotCount,
      followUpDueCount,
      maintenanceDueCount,
      convertedCount,
      conversionRate,
      pipelineValue
    };
  }

  // =========================================================================
  // 2. MOTOR DE SUGESTÕES INTELIGENTES DE CONTATO (MANTER LEAD ATIVO)
  // =========================================================================
  function getSuggestedContactAction(client, todayKey) {
    const today = todayKey || StorageManager.getTodayKey();
    const contact = client.contactName ? client.contactName.split('(')[0].trim() : client.name;
    const region = client.regionDf || 'DF';
    const service = client.serviceInterest || 'segurança eletrônica';
    const equip = client.installedEquipment || service;
    const daysSinceLast = client.lastContactDate ? daysDiff(today, client.lastContactDate) : null;

    if (isMaintenanceDue(client, today)) {
      return {
        type: 'maintenance',
        badge: 'Manutenção / Limpeza',
        badgeClass: 'bg-teal-500/15 text-teal-300 border-teal-500/35',
        buttonLabel: 'Oferecer Manutenção',
        reason: client.nextMaintenanceDate
          ? `Revisão preventiva prevista para ${formatBrDate(client.nextMaintenanceDate)} (ciclo ${client.maintenanceCycleDays || 90}d).`
          : `Cliente na base de manutenção preventiva (ciclo ${client.maintenanceCycleDays || 90}d).`,
        whatsappMessage: `Olá ${contact}! Tudo bem?\n\nAqui é da *MS Soluções em Segurança*. Passando para avisar que está no período recomendado para *limpeza de lentes e manutenção preventiva* (${equip}) em *${client.name}*.\n\nManter o sistema revisado evita falhas em câmeras, nobreaks e portões. Posso reservar um horário para nossa equipe técnica em ${region}?`
      };
    }

    if (client.stage === 'proposal' || client.stage === 'negotiation') {
      return {
        type: 'proposal_followup',
        badge: 'Acompanhar Proposta',
        badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
        buttonLabel: 'Acompanhar Orçamento',
        reason: daysSinceLast !== null && daysSinceLast >= 2
          ? `Proposta enviada há ${daysSinceLast} dia(s) — retomar agora aumenta a taxa de fechamento.`
          : 'Proposta em aberto — mantenha contato próximo com o decisor.',
        whatsappMessage: `Olá ${contact}! Tudo bem?\n\nAqui é da *MS Soluções em Segurança*. Passando para acompanhar o orçamento de *${service}* que enviamos para *${client.name}*.\n\nFicou alguma dúvida técnica ou gostaria de ajustar a condição de pagamento para aprovarmos a instalação?`
      };
    }

    if (client.stage === 'new' || client.stage === 'qualifying') {
      if (client.temperature === 'cold' || (daysSinceLast !== null && daysSinceLast >= 5)) {
        return {
          type: 'reactivate',
          badge: 'Reaquecer Lead',
          badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
          buttonLabel: 'Reaquecer no WhatsApp',
          reason: daysSinceLast !== null
            ? `Sem contato há ${daysSinceLast} dia(s) — envie um toque leve para manter o lead ativo.`
            : 'Lead em espera — vale reabrir conversa oferecendo avaliação gratuita.',
          whatsappMessage: `Olá ${contact}! Tudo certo por aí?\n\nAqui é da *MS Soluções em Segurança*. Como conversamos recentemente sobre *${service}* em *${client.name}* (${region}), seguimos à disposição caso queira agendar uma *vistoria técnica gratuita* sem compromisso esta semana.`
        };
      }
      return {
        type: 'qualify',
        badge: 'Qualificar & Agendar',
        badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35',
        buttonLabel: 'Qualificar no WhatsApp',
        reason: 'Lead recente — responda rápido e ofereça vistoria gratuita para converter.',
        whatsappMessage: `Olá ${contact}! Obrigado pelo contato com a *MS Soluções em Segurança*.\n\nPara montar a melhor solução em *${service}* para *${client.name}* (${region}), posso agendar uma rápida *vistoria técnica gratuita* ainda esta semana? Qual turno fica melhor para você?`
      };
    }

    return {
      type: 'relationship',
      badge: 'Relacionamento Ativo',
      badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
      buttonLabel: 'Falar no WhatsApp',
      reason: 'Cliente ativo — acompanhe satisfação e antecipe novas demandas ou manutenção.',
      whatsappMessage: `Olá ${contact}! Tudo bem?\n\nAqui é da *MS Soluções em Segurança*. Passando para saber se está tudo funcionando 100% com os equipamentos em *${client.name}*. Qualquer necessidade de ajuste, ampliação ou limpeza preventiva, conte com nossa equipe!`
    };
  }

  // =========================================================================
  // 3. FILTRAGEM E RENDERIZAÇÃO DOS KPIs & CARDS
  // =========================================================================
  function getFilteredClients(state) {
    const today = StorageManager.getTodayKey();
    const list = Array.isArray(state.clients) ? state.clients : [];
    const tempFilter = state.clientTempFilter || 'all';
    const focusFilter = state.clientFocusFilter || 'all';
    const query = (state.clientSearchQuery || '').trim().toLowerCase();

    return list
      .filter(c => {
        if (tempFilter !== 'all' && c.temperature !== tempFilter) return false;
        if (focusFilter === 'followup' && !isFollowUpDue(c, today)) return false;
        if (focusFilter === 'maintenance' && !isMaintenanceDue(c, today)) return false;
        if (focusFilter === 'active' && c.stage !== 'active' && c.stage !== 'maintenance') return false;
        if (focusFilter === 'negotiation' && c.stage !== 'proposal' && c.stage !== 'negotiation') return false;
        if (query) {
          const hay = `${c.name} ${c.contactName} ${c.phone} ${c.regionDf} ${c.serviceInterest} ${c.installedEquipment} ${c.notes}`.toLowerCase();
          if (!hay.includes(query)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const dueA = isFollowUpDue(a, today) || isMaintenanceDue(a, today) ? 1 : 0;
        const dueB = isFollowUpDue(b, today) || isMaintenanceDue(b, today) ? 1 : 0;
        if (dueA !== dueB) return dueB - dueA;
        const tempRank = { hot: 3, warm: 2, cold: 1 };
        const tDiff = (tempRank[b.temperature] || 0) - (tempRank[a.temperature] || 0);
        if (tDiff !== 0) return tDiff;
        return (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0);
      });
  }

  function updateClientsKPIs(state) {
    const today = StorageManager.getTodayKey();
    const m = calculateMetrics(state.clients || [], today);

    const elTotal = document.getElementById('client-kpi-total');
    const elHot = document.getElementById('client-kpi-hot-sub');
    const elFollow = document.getElementById('client-kpi-followup');
    const elMaint = document.getElementById('client-kpi-maintenance');
    const elConv = document.getElementById('client-kpi-conversion');
    const elPipe = document.getElementById('client-kpi-pipe-sub');

    if (elTotal) elTotal.innerText = String(m.totalCount);
    if (elHot) elHot.innerText = `${m.hotCount} lead(s) quente(s)`;
    if (elFollow) elFollow.innerText = String(m.followUpDueCount);
    if (elMaint) elMaint.innerText = String(m.maintenanceDueCount);
    if (elConv) elConv.innerText = `${m.conversionRate}%`;
    if (elPipe) elPipe.innerText = `${m.convertedCount} ativos • ${formatCurrency(m.pipelineValue)}`;

    if (window.DashboardModule && typeof DashboardModule.buildSparklineSvg === 'function') {
      const sp1 = document.getElementById('client-spark-total');
      const sp2 = document.getElementById('client-spark-followup');
      const sp3 = document.getElementById('client-spark-maintenance');
      const sp4 = document.getElementById('client-spark-conversion');
      if (sp1) sp1.innerHTML = DashboardModule.buildSparklineSvg([Math.max(1, m.totalCount - 3), Math.max(1, m.totalCount - 2), Math.max(1, m.totalCount - 1), m.totalCount], '#00B4D8', '#3A86FF', 'cli-tot', true);
      if (sp2) sp2.innerHTML = DashboardModule.buildSparklineSvg([1, 2, Math.max(1, m.followUpDueCount), m.followUpDueCount], '#F59E0B', '#FB923C', 'cli-fol', false);
      if (sp3) sp3.innerHTML = DashboardModule.buildSparklineSvg([0, 1, Math.max(1, m.maintenanceDueCount), m.maintenanceDueCount], '#14B8A6', '#00B4D8', 'cli-mnt', false);
      if (sp4) sp4.innerHTML = DashboardModule.buildSparklineSvg([15, 25, Math.max(20, m.conversionRate - 5), Math.max(5, m.conversionRate)], '#10B981', '#00B4D8', 'cli-cnv', true);
    }
  }

  function renderSubTabs(state) {
    const activeSub = state.clientSubTab || 'base';
    const basePanel = document.getElementById('clients-base-panel');
    const campaignPanel = document.getElementById('clients-campaign-panel');

    if (basePanel) basePanel.classList.toggle('hidden', activeSub !== 'base');
    if (campaignPanel) campaignPanel.classList.toggle('hidden', activeSub !== 'campaign');

    document.querySelectorAll('[data-client-subtab]').forEach(btn => {
      const key = btn.getAttribute('data-client-subtab');
      if (key === activeSub) {
        btn.classList.add('bg-cyan-500', 'text-slate-950', 'border-cyan-400');
        btn.classList.remove('text-slate-300', 'border-white/10');
      } else {
        btn.classList.remove('bg-cyan-500', 'text-slate-950', 'border-cyan-400');
        btn.classList.add('text-slate-300', 'border-white/10');
      }
    });

    if (activeSub === 'campaign') {
      renderLookerCampaignPanel(state);
    }
  }

  function renderFilterPills(state) {
    const curTemp = state.clientTempFilter || 'all';
    const curFocus = state.clientFocusFilter || 'all';

    document.querySelectorAll('[data-client-filter]').forEach(btn => {
      const [kind, val] = (btn.getAttribute('data-client-filter') || '').split(':');
      const active = (kind === 'temp' && val === curTemp) || (kind === 'focus' && val === curFocus);
      if (active) {
        btn.classList.add('bg-cyan-500', 'text-slate-950', 'border-cyan-400');
        btn.classList.remove('text-slate-300', 'border-white/10');
      } else {
        btn.classList.remove('bg-cyan-500', 'text-slate-950', 'border-cyan-400');
        btn.classList.add('text-slate-300', 'border-white/10');
      }
    });
  }

  function renderClientsList(state) {
    const container = document.getElementById('clients-list-container');
    if (!container) return;

    const today = StorageManager.getTodayKey();
    const list = getFilteredClients(state);

    if (list.length === 0) {
      container.innerHTML = `
        <div class="ms-card ms-card-lg p-10 text-center space-y-3">
          <div class="w-12 h-12 rounded-2xl glass-icon-well mx-auto flex items-center justify-center text-cyan-400">
            <i data-lucide="users" class="w-6 h-6"></i>
          </div>
          <h4 class="text-sm font-extrabold text-white">Nenhum cliente ou lead neste filtro</h4>
          <p class="text-xs text-slate-400 max-w-md mx-auto">
            Cadastre quem chamou no WhatsApp, qualifique pela temperatura e acompanhe os retornos e manutenções preventivas por aqui.
          </p>
          <button type="button" onclick="window.openNewClientModal()"
                  class="inline-flex items-center gap-2 px-5 py-2.5 rounded-full btn-glass-primary text-xs font-extrabold">
            <i data-lucide="user-plus" class="w-4 h-4"></i>
            <span>Cadastrar Primeiro Cliente</span>
          </button>
        </div>
      `;
      return;
    }

    container.innerHTML = list.map(c => {
      const tempMeta = (APP_CONSTANTS.CLIENT_TEMPERATURES && APP_CONSTANTS.CLIENT_TEMPERATURES[c.temperature])
        || { label: 'Morno', badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/35', dotClass: 'bg-amber-400' };
      const stageMeta = (APP_CONSTANTS.CLIENT_STAGES && APP_CONSTANTS.CLIENT_STAGES[c.stage])
        || { label: 'Novo Contato', badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35' };
      const suggestion = getSuggestedContactAction(c, today);
      const followDue = isFollowUpDue(c, today);
      const maintDue = isMaintenanceDue(c, today);

      const accentBar = c.temperature === 'hot'
        ? 'bg-rose-400'
        : (maintDue ? 'bg-teal-400' : (c.temperature === 'warm' ? 'bg-amber-400' : 'bg-sky-400'));

      return `
        <article class="ms-card p-4 sm:p-6 relative overflow-hidden">
          <span class="absolute left-0 top-4 bottom-4 w-1 rounded-r-full ${accentBar}"></span>

          <div class="pl-2 space-y-3.5">
            <!-- Cabeçalho do Card -->
            <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
              <div class="min-w-0 space-y-1.5">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${tempMeta.badgeClass}">
                    <span class="w-1.5 h-1.5 rounded-full ${tempMeta.dotClass}"></span>
                    ${escapeHtml(tempMeta.label)}
                  </span>
                  <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${stageMeta.badgeClass}">
                    ${escapeHtml(stageMeta.label)}
                  </span>
                  <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-white/5 text-slate-300 border border-white/10">
                    ${escapeHtml(getSourceLabel(c.source))}
                  </span>
                  ${followDue ? `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/20 text-amber-300 border border-amber-400/40">Retorno Hoje/Atrasado</span>` : ''}
                  ${maintDue ? `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-teal-500/20 text-teal-300 border border-teal-400/40">Manutenção / Limpeza</span>` : ''}
                </div>

                <h4 class="text-sm sm:text-base font-extrabold text-white leading-snug break-words">
                  ${escapeHtml(c.name)}
                </h4>
                <p class="text-[11px] text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span class="inline-flex items-center gap-1"><i data-lucide="user" class="w-3.5 h-3.5 text-cyan-400"></i>${escapeHtml(c.contactName || 'Sem contato')}</span>
                  <span class="inline-flex items-center gap-1"><i data-lucide="map-pin" class="w-3.5 h-3.5 text-cyan-400"></i>${escapeHtml(c.regionDf || 'DF')} (${escapeHtml(getProfileLabel(c.profileType))})</span>
                  ${Number(c.estimatedValue) > 0 ? `<span class="inline-flex items-center gap-1 text-emerald-400 font-bold"><i data-lucide="banknote" class="w-3.5 h-3.5"></i>${formatCurrency(c.estimatedValue)}</span>` : ''}
                </p>
              </div>

              <div class="flex items-center gap-1.5 shrink-0">
                <button type="button" onclick="window.editClient('${c.id}')" title="Editar Cliente"
                        class="w-8 h-8 rounded-full btn-glass-neutral text-slate-300 hover:text-cyan-300 flex items-center justify-center">
                  <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                </button>
                <button type="button" onclick="window.removeClient('${c.id}')" title="Excluir Cliente"
                        class="w-8 h-8 rounded-full btn-glass-neutral text-slate-400 hover:text-rose-400 flex items-center justify-center">
                  <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                </button>
              </div>
            </div>

            <!-- Interesse, Equipamentos & Datas de Follow-up / Manutenção -->
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px]">
              <div class="glass-inset-panel rounded-xl px-3 py-2">
                <span class="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Interesse / Equipamentos</span>
                <strong class="block text-slate-200 font-semibold mt-0.5 truncate" title="${escapeHtml(c.installedEquipment || c.serviceInterest || '-')}">
                  ${escapeHtml(c.installedEquipment || c.serviceInterest || 'Avaliação técnica')}
                </strong>
              </div>
              <div class="glass-inset-panel rounded-xl px-3 py-2">
                <span class="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Follow-up (Último / Próximo)</span>
                <strong class="block ${followDue ? 'text-amber-300' : 'text-slate-200'} font-bold mt-0.5">
                  ${formatBrDate(c.lastContactDate)} &rarr; ${formatBrDate(c.nextFollowUpDate)}
                </strong>
              </div>
              <div class="glass-inset-panel rounded-xl px-3 py-2">
                <span class="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Manutenção / Limpeza (${c.maintenanceCycleDays || 90}d)</span>
                <strong class="block ${maintDue ? 'text-teal-300' : 'text-slate-200'} font-bold mt-0.5">
                  ${c.nextMaintenanceDate ? formatBrDate(c.nextMaintenanceDate) : 'Sem ciclo ativo'}
                </strong>
              </div>
            </div>

            <!-- Sugestão Inteligente de Contato -->
            <div class="glass-inset-panel rounded-xl px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 border border-cyan-400/15">
              <div class="min-w-0">
                <span class="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-cyan-400">
                  <i data-lucide="sparkles" class="w-3.5 h-3.5 shrink-0"></i>
                  <span>Sugestão: ${escapeHtml(suggestion.badge)}</span>
                </span>
                <p class="text-[11px] text-slate-300 mt-0.5 leading-snug">${escapeHtml(suggestion.reason)}</p>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <button type="button" onclick="window.registerClientFollowUp('${c.id}', 3)" title="Marcar contato hoje e lembrar em 3 dias"
                        class="px-2.5 py-1.5 rounded-full btn-glass-neutral text-[10px] font-extrabold text-slate-200 hover:text-cyan-300">
                  +3d
                </button>
                <button type="button" onclick="window.registerClientFollowUp('${c.id}', 7)" title="Marcar contato hoje e lembrar em 7 dias"
                        class="px-2.5 py-1.5 rounded-full btn-glass-neutral text-[10px] font-extrabold text-slate-200 hover:text-cyan-300">
                  +7d
                </button>
                <button type="button" onclick="window.registerClientFollowUp('${c.id}', ${Number(c.maintenanceCycleDays) || 90}, true)" title="Registrar manutenção/limpeza e agendar próximo ciclo"
                        class="px-2.5 py-1.5 rounded-full btn-glass-neutral text-[10px] font-extrabold text-teal-300 hover:text-white">
                  +${Number(c.maintenanceCycleDays) || 90}d Manut.
                </button>
              </div>
            </div>

            ${c.notes ? `<p class="text-[11px] text-slate-400 leading-relaxed">${escapeHtml(c.notes)}</p>` : ''}

            <!-- Botões de Ação 1-Clique (Grid 2x2 no Mobile, Linha no Desktop) -->
            <div class="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 pt-1">
              <button type="button" onclick="window.sendClientSuggestedWhatsApp('${c.id}')"
                      class="px-3.5 py-2 rounded-full btn-card-whatsapp font-extrabold text-[11px] flex items-center justify-center gap-1.5">
                <i data-lucide="message-circle" class="w-3.5 h-3.5 shrink-0"></i>
                <span class="truncate">${escapeHtml(suggestion.buttonLabel)}</span>
              </button>

              <button type="button" onclick="window.createQuoteFromClient('${c.id}')"
                      class="px-3.5 py-2 rounded-full btn-card-action-cyan font-bold text-[11px] flex items-center justify-center gap-1.5">
                <i data-lucide="file-spreadsheet" class="w-3.5 h-3.5 shrink-0"></i>
                <span>Orçamento</span>
              </button>

              <button type="button" onclick="window.scheduleFromClient('${c.id}', false)"
                      class="px-3.5 py-2 rounded-full btn-card-subtle-glass font-bold text-[11px] flex items-center justify-center gap-1.5">
                <i data-lucide="calendar-plus" class="w-3.5 h-3.5 shrink-0 text-cyan-400"></i>
                <span>Agendar Visita</span>
              </button>

              <button type="button" onclick="window.scheduleFromClient('${c.id}', true)"
                      class="px-3.5 py-2 rounded-full btn-card-subtle-glass font-bold text-[11px] flex items-center justify-center gap-1.5">
                <i data-lucide="wrench" class="w-3.5 h-3.5 shrink-0 text-teal-400"></i>
                <span>Manutenção / Limpeza</span>
              </button>
            </div>
          </div>
        </article>
      `;
    }).join('');
  }

  // =========================================================================
  // 4. PAINEL EMBUTIDO DO LOOKER STUDIO (SUB-ABA CAMPANHA)
  // =========================================================================
  function renderLookerCampaignPanel(state) {
    const rawUrl = (state.settings && state.settings.lookerStudioUrl) || '';
    const validUrl = sanitizeLookerUrl(rawUrl);
    const embedUrl = toLookerEmbedUrl(validUrl);

    const inputEl = document.getElementById('looker-inline-url');
    const emptyBox = document.getElementById('looker-empty-state');
    const frameBox = document.getElementById('looker-embed-container');
    const iframe = document.getElementById('looker-studio-iframe');
    const openBtn = document.getElementById('looker-open-external-btn');

    if (inputEl && document.activeElement !== inputEl) {
      inputEl.value = rawUrl;
    }

    if (!validUrl) {
      if (emptyBox) emptyBox.classList.remove('hidden');
      if (frameBox) frameBox.classList.add('hidden');
      if (iframe && iframe.getAttribute('src')) iframe.removeAttribute('src');
      if (openBtn) openBtn.classList.add('hidden');
      return;
    }

    if (emptyBox) emptyBox.classList.add('hidden');
    if (frameBox) frameBox.classList.remove('hidden');
    if (openBtn) {
      openBtn.href = validUrl;
      openBtn.classList.remove('hidden');
    }
    if (iframe && iframe.getAttribute('src') !== embedUrl) {
      iframe.setAttribute('src', embedUrl);
    }
  }

  function saveLookerUrlFromPanel(state, rawUrl) {
    const trimmed = String(rawUrl || '').trim();
    if (trimmed && !sanitizeLookerUrl(trimmed)) {
      if (typeof window.showToast === 'function') {
        window.showToast('Informe um link válido do Google Looker Studio (https://lookerstudio.google.com/...).');
      }
      return false;
    }
    if (!state.settings) state.settings = {};
    state.settings.lookerStudioUrl = trimmed;
    StorageManager.saveState(state);
    renderLookerCampaignPanel(state);
    if (typeof window.showToast === 'function') {
      window.showToast(trimmed ? 'Painel da campanha Looker Studio vinculado com sucesso.' : 'Link do Looker Studio removido.');
    }
    return true;
  }

  function renderClientsSection(state) {
    updateClientsKPIs(state);
    renderSubTabs(state);
    renderFilterPills(state);
    renderClientsList(state);
    if (window.UIModule && typeof UIModule.refreshIcons === 'function') {
      UIModule.refreshIcons();
    }
  }

  // =========================================================================
  // 5. MODAL DE CADASTRO / EDIÇÃO & AÇÕES RÁPIDAS
  // =========================================================================
  function populateClientSelects(state) {
    const regSel = document.getElementById('client-region-df');
    if (regSel && regSel.options.length === 0) {
      regSel.innerHTML = (APP_CONSTANTS.DF_REGIONS || []).map(r => `<option value="${r}">${r}</option>`).join('');
    }
    const srvSel = document.getElementById('client-service-interest');
    if (srvSel) {
      const services = window.ServicesModule ? ServicesModule.getServicesList(state) : (APP_CONSTANTS.DEFAULT_SERVICES || []);
      srvSel.innerHTML = services.map(s => `<option value="${escapeHtml(s.name)}">${escapeHtml(s.name)}</option>`).join('');
    }
  }

  function openCreateModal(state) {
    const modal = document.getElementById('client-modal');
    if (!modal) return;
    populateClientSelects(state);

    const today = StorageManager.getTodayKey();
    document.getElementById('client-modal-title').innerText = 'Novo Cliente / Lead WhatsApp';
    document.getElementById('client-id').value = '';
    document.getElementById('client-name').value = '';
    document.getElementById('client-contact-name').value = '';
    document.getElementById('client-phone').value = '';
    document.getElementById('client-profile-type').value = 'condominio';
    document.getElementById('client-region-df').value = 'Asa Sul';
    document.getElementById('client-address').value = '';
    document.getElementById('client-source').value = 'whatsapp';
    document.getElementById('client-stage').value = 'new';
    document.getElementById('client-temperature').value = 'hot';
    document.getElementById('client-estimated-value').value = '';
    document.getElementById('client-last-contact').value = today;
    document.getElementById('client-next-followup').value = addDaysToDateKey(today, 2);
    document.getElementById('client-maint-cycle').value = '90';
    document.getElementById('client-next-maint').value = '';
    document.getElementById('client-equipment').value = '';
    document.getElementById('client-notes').value = '';

    modal.classList.remove('hidden');
  }

  function openEditModal(state, clientId) {
    const client = (state.clients || []).find(c => c.id === clientId);
    if (!client) return;
    const modal = document.getElementById('client-modal');
    if (!modal) return;
    populateClientSelects(state);

    document.getElementById('client-modal-title').innerText = `Editar Cliente • ${client.name}`;
    document.getElementById('client-id').value = client.id;
    document.getElementById('client-name').value = client.name || '';
    document.getElementById('client-contact-name').value = client.contactName || '';
    document.getElementById('client-phone').value = client.phone || '';
    document.getElementById('client-profile-type').value = client.profileType || 'condominio';
    document.getElementById('client-region-df').value = client.regionDf || 'Asa Sul';
    document.getElementById('client-address').value = client.address || '';
    document.getElementById('client-source').value = client.source || 'whatsapp';
    const srvSel = document.getElementById('client-service-interest');
    if (srvSel && client.serviceInterest) srvSel.value = client.serviceInterest;
    document.getElementById('client-stage').value = client.stage || 'new';
    document.getElementById('client-temperature').value = client.temperature || 'warm';
    document.getElementById('client-estimated-value').value = Number(client.estimatedValue) || '';
    document.getElementById('client-last-contact').value = client.lastContactDate || '';
    document.getElementById('client-next-followup').value = client.nextFollowUpDate || '';
    document.getElementById('client-maint-cycle').value = String(client.maintenanceCycleDays || 90);
    document.getElementById('client-next-maint').value = client.nextMaintenanceDate || '';
    document.getElementById('client-equipment').value = client.installedEquipment || '';
    document.getElementById('client-notes').value = client.notes || '';

    modal.classList.remove('hidden');
  }

  function closeModal() {
    const modal = document.getElementById('client-modal');
    if (modal) modal.classList.add('hidden');
  }

  function saveClientFromForm(event, state, onSaved) {
    if (event) event.preventDefault();
    const id = document.getElementById('client-id').value.trim();
    const name = document.getElementById('client-name').value.trim();
    if (!name) {
      if (typeof window.showToast === 'function') window.showToast('Informe o nome do cliente ou condomínio.');
      return;
    }

    const stage = document.getElementById('client-stage').value || 'new';
    const maintCycleDays = Math.max(30, Number(document.getElementById('client-maint-cycle').value) || 90);
    let nextMaint = document.getElementById('client-next-maint').value;
    if (!nextMaint && (stage === 'active' || stage === 'maintenance')) {
      nextMaint = addDaysToDateKey(StorageManager.getTodayKey(), maintCycleDays);
    }

    const now = Date.now();
    const record = {
      id: id || ('cli_' + now + '_' + Math.random().toString(36).slice(2, 6)),
      name,
      contactName: document.getElementById('client-contact-name').value.trim(),
      phone: document.getElementById('client-phone').value.trim(),
      profileType: document.getElementById('client-profile-type').value || 'condominio',
      regionDf: document.getElementById('client-region-df').value || 'Asa Sul',
      address: document.getElementById('client-address').value.trim(),
      source: document.getElementById('client-source').value || 'whatsapp',
      serviceInterest: document.getElementById('client-service-interest').value || '',
      stage,
      temperature: document.getElementById('client-temperature').value || 'warm',
      estimatedValue: Math.max(0, Number(document.getElementById('client-estimated-value').value) || 0),
      lastContactDate: document.getElementById('client-last-contact').value || StorageManager.getTodayKey(),
      nextFollowUpDate: document.getElementById('client-next-followup').value || '',
      maintenanceCycleDays: maintCycleDays,
      nextMaintenanceDate: nextMaint,
      installedEquipment: document.getElementById('client-equipment').value.trim(),
      notes: document.getElementById('client-notes').value.trim(),
      updatedAt: now
    };

    if (!Array.isArray(state.clients)) state.clients = [];
    const idx = state.clients.findIndex(c => c.id === record.id);
    if (idx >= 0) {
      state.clients[idx] = record;
    } else {
      state.clients.unshift(record);
    }

    StorageManager.saveState(state);
    closeModal();
    AudioService.playSuccessSound();
    if (typeof window.showToast === 'function') {
      window.showToast(`Cliente "${record.name}" salvo com sucesso.`);
    }
    if (typeof onSaved === 'function') onSaved(record);
  }

  function deleteClient(state, clientId, onDeleted) {
    if (!Array.isArray(state.clients)) return;
    const target = state.clients.find(c => c.id === clientId);
    if (!target) return;

    state.clients = state.clients.filter(c => c.id !== clientId);
    if (!Array.isArray(state.deletedIds)) state.deletedIds = [];
    if (!state.deletedIds.includes(clientId)) state.deletedIds.push(clientId);

    StorageManager.saveState(state);
    AudioService.playClickSound();
    if (typeof window.showToast === 'function') {
      window.showToast(`Registro "${target.name}" removido.`);
    }
    if (typeof onDeleted === 'function') onDeleted();
  }

  function registerQuickFollowUp(state, clientId, plusDays, isMaintenanceReset, onUpdated) {
    const client = (state.clients || []).find(c => c.id === clientId);
    if (!client) return;

    const today = StorageManager.getTodayKey();
    const nextDate = addDaysToDateKey(today, plusDays || 3);
    client.lastContactDate = today;
    client.nextFollowUpDate = nextDate;
    if (isMaintenanceReset) {
      client.nextMaintenanceDate = nextDate;
      if (client.stage === 'maintenance') client.stage = 'active';
    }
    client.updatedAt = Date.now();
    StorageManager.saveState(state);
    AudioService.playSuccessSound();
    if (typeof window.showToast === 'function') {
      window.showToast(
        isMaintenanceReset
          ? `Manutenção registrada! Próximo ciclo preventivo em ${formatBrDate(nextDate)}.`
          : `Contato registrado! Próximo follow-up agendado para ${formatBrDate(nextDate)}.`
      );
    }
    if (typeof onUpdated === 'function') onUpdated(client);
  }

  function openWhatsAppWithSuggestion(state, clientId) {
    const client = (state.clients || []).find(c => c.id === clientId);
    if (!client) return;
    const today = StorageManager.getTodayKey();
    const suggestion = getSuggestedContactAction(client, today);

    const cleanPhone = String(client.phone || '').replace(/\D/g, '');
    const targetPhone = cleanPhone.length >= 10
      ? (cleanPhone.startsWith('55') ? cleanPhone : `55${cleanPhone}`)
      : APP_CONSTANTS.COMPANY_WHATSAPP;

    client.lastContactDate = today;
    client.updatedAt = Date.now();
    StorageManager.saveState(state);

    const url = `https://wa.me/${targetPhone}?text=${encodeURIComponent(suggestion.whatsappMessage)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    renderClientsSection(state);
  }

  function openQuoteFromClient(state, clientId) {
    const client = (state.clients || []).find(c => c.id === clientId);
    if (!client || !window.QuotesModule) return;
    QuotesModule.openCreateQuoteModal(state, {
      clientName: client.name,
      contactName: client.contactName,
      phone: client.phone,
      regionDf: client.regionDf,
      address: client.address,
      serviceType: client.serviceInterest || 'Portaria Remota — Vistoria & Projeto',
      notes: client.installedEquipment ? `Escopo inicial: ${client.installedEquipment}.` : ''
    });
  }

  function scheduleFromClient(state, clientId, isMaintenance) {
    const client = (state.clients || []).find(c => c.id === clientId);
    if (!client || !window.AppointmentsModule) return;
    AppointmentsModule.openCreateModal(state, {
      clientName: client.name,
      contactName: client.contactName,
      phone: client.phone,
      regionDf: client.regionDf,
      address: client.address,
      serviceType: isMaintenance
        ? 'Manutenção Preventiva Trimestral'
        : (client.serviceInterest || 'Portaria Remota — Vistoria & Projeto'),
      durationMin: 90,
      price: isMaintenance ? 480 : (Number(client.estimatedValue) || 0),
      priority: client.temperature === 'hot' ? 'alta' : 'normal',
      notes: isMaintenance
        ? `[MANUTENÇÃO / LIMPEZA PREVENTIVA] Equipamentos: ${client.installedEquipment || 'Sistema MS Soluções'}.`
        : `[LEAD WHATSAPP / ${getSourceLabel(client.source)}] ${client.notes || ''}`
    });
  }

  function exportClientsCsv(state) {
    const list = Array.isArray(state.clients) ? state.clients : [];
    const headers = ['Nome', 'Contato', 'WhatsApp', 'Perfil', 'Regiao_DF', 'Origem', 'Temperatura', 'Etapa', 'Valor_Estimado', 'Ultimo_Contato', 'Proximo_FollowUp', 'Ciclo_Manutencao_Dias', 'Proxima_Manutencao', 'Equipamentos'];
    const escCsv = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
    const rows = [headers.join(';')];
    list.forEach(c => {
      rows.push([
        c.name, c.contactName, c.phone, getProfileLabel(c.profileType), c.regionDf,
        getSourceLabel(c.source), c.temperature, c.stage, Number(c.estimatedValue) || 0,
        c.lastContactDate, c.nextFollowUpDate, c.maintenanceCycleDays || 90,
        c.nextMaintenanceDate, c.installedEquipment
      ].map(escCsv).join(';'));
    });
    const blob = new Blob(['\uFEFF' + rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ms-solucoes-clientes-crm-${StorageManager.getTodayKey()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    if (typeof window.showToast === 'function') {
      window.showToast('Base de Clientes exportada em .CSV (pronta para Looker Studio / Excel).');
    }
  }

  return {
    calculateMetrics,
    getSuggestedContactAction,
    getFilteredClients,
    sanitizeLookerUrl,
    toLookerEmbedUrl,
    renderClientsSection,
    renderLookerCampaignPanel,
    saveLookerUrlFromPanel,
    openCreateModal,
    openEditModal,
    closeModal,
    saveClientFromForm,
    deleteClient,
    registerQuickFollowUp,
    openWhatsAppWithSuggestion,
    openQuoteFromClient,
    scheduleFromClient,
    exportClientsCsv
  };
})();

window.ClientsModule = ClientsModule;
