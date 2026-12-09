// assets/js/modules/services.js
// Módulo de Catálogo de Serviços, Regiões do DF e Equipes Técnicas Configuráveis pelo Dono
const ServicesModule = (function() {
  function getServicesList(state) {
    if (state && state.settings && Array.isArray(state.settings.services) && state.settings.services.length > 0) {
      return state.settings.services;
    }
    return APP_CONSTANTS.DEFAULT_SERVICES;
  }

  function getTechniciansList(state) {
    if (state && state.settings && Array.isArray(state.settings.technicians) && state.settings.technicians.length > 0) {
      return state.settings.technicians;
    }
    return APP_CONSTANTS.DEFAULT_TECHNICIANS;
  }

  function renderServicesCatalog(state) {
    const container = document.getElementById('services-catalog-grid');
    if (!container) return;

    const services = getServicesList(state);
    container.innerHTML = services.map(srv => {
      const priceText = Number(srv.defaultPrice) > 0
        ? `R$ ${Number(srv.defaultPrice).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
        : 'Vistoria / Sob Orçamento';

      return `
        <div class="ms-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5 border border-slate-800 hover:border-cyan-500/40 transition min-w-0">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <div class="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shrink-0">
                <i data-lucide="${srv.icon || 'shield-check'}" class="w-4 h-4"></i>
              </div>
              <span class="px-2.5 py-0.5 rounded-full bg-slate-900 border border-cyan-500/25 text-[10px] font-bold text-cyan-300 truncate max-w-full">
                ${srv.badge || srv.category || 'Serviço MS'}
              </span>
            </div>
            <h4 class="text-xs sm:text-sm font-extrabold text-white mb-1 break-words">${srv.name}</h4>
            <p class="text-[11px] text-slate-400 leading-relaxed break-words">${srv.description || ''}</p>
          </div>
          <div class="pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
            <div class="min-w-0">
              <span class="block text-[10px] text-slate-400">Duração • Base</span>
              <strong class="text-xs font-extrabold text-emerald-400 block truncate">${srv.durationMin || 60} min • ${priceText}</strong>
            </div>
            <button type="button"
                    onclick="window.quickScheduleService('${srv.id}')"
                    class="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-300 text-xs font-bold transition">
              <i data-lucide="calendar-plus" class="w-3.5 h-3.5 shrink-0"></i>
              <span>Agendar</span>
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  function populateSelectOptions(state) {
    const serviceSelect = document.getElementById('apt-service-type');
    const techSelect = document.getElementById('apt-technician');
    const regionSelect = document.getElementById('apt-region-df');
    const regionFilterSelect = document.getElementById('filter-region-df');

    const services = getServicesList(state);
    if (serviceSelect) {
      serviceSelect.innerHTML = services.map(s =>
        `<option value="${s.name}" data-duration="${s.durationMin || 60}" data-price="${s.defaultPrice || 0}">${s.name}</option>`
      ).join('');
    }

    const techs = getTechniciansList(state);
    if (techSelect) {
      techSelect.innerHTML = techs.map(t => `<option value="${t}">${t}</option>`).join('');
    }

    if (regionSelect) {
      regionSelect.innerHTML = APP_CONSTANTS.DF_REGIONS.map(r => `<option value="${r}">${r}</option>`).join('');
    }

    if (regionFilterSelect) {
      const currentVal = regionFilterSelect.value || 'all';
      regionFilterSelect.innerHTML = `<option value="all">Todas as RAs do DF</option>` +
        APP_CONSTANTS.DF_REGIONS.map(r => `<option value="${r}">${r}</option>`).join('');
      regionFilterSelect.value = currentVal;
    }
  }

  function addCustomService(state, serviceObj) {
    if (!state.settings) state.settings = {};
    if (!Array.isArray(state.settings.services)) {
      state.settings.services = [...APP_CONSTANTS.DEFAULT_SERVICES];
    }
    const newSrv = {
      id: 'srv_custom_' + Date.now(),
      name: serviceObj.name.trim(),
      category: serviceObj.category || 'Personalizado',
      durationMin: Number(serviceObj.durationMin) || 60,
      defaultPrice: Number(serviceObj.defaultPrice) || 0,
      icon: 'wrench',
      badge: serviceObj.category || 'Serviço MS',
      description: serviceObj.description || 'Serviço técnico especializado MS Soluções.'
    };
    state.settings.services.push(newSrv);
    StorageManager.saveState(state);
    populateSelectOptions(state);
    renderServicesCatalog(state);
    return newSrv;
  }

  return {
    getServicesList,
    getTechniciansList,
    renderServicesCatalog,
    populateSelectOptions,
    addCustomService
  };
})();

window.ServicesModule = ServicesModule;
