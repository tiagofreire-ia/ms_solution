// assets/js/modules/appointments.js
// Módulo de Gestão de Agendamentos (CRUD, Conflitos de Horário, Status e WhatsApp 1-Toque)
const AppointmentsModule = (function() {
  function openCreateModal(state, prefill = {}) {
    const modal = document.getElementById('appointment-modal');
    const title = document.getElementById('appointment-modal-title');
    if (!modal) return;

    ServicesModule.populateSelectOptions(state);

    document.getElementById('apt-id').value = '';
    document.getElementById('apt-client-name').value = prefill.clientName || '';
    document.getElementById('apt-contact-name').value = prefill.contactName || '';
    document.getElementById('apt-phone').value = prefill.phone || '';
    document.getElementById('apt-region-df').value = prefill.regionDf || APP_CONSTANTS.DF_REGIONS[0];
    document.getElementById('apt-address').value = prefill.address || '';
    document.getElementById('apt-date').value = prefill.dateKey || state.selectedDateKey || StorageManager.getTodayKey();
    document.getElementById('apt-time').value = prefill.timeSlot || '09:00';
    document.getElementById('apt-priority').value = prefill.priority || 'normal';
    document.getElementById('apt-status').value = prefill.status || 'scheduled';
    document.getElementById('apt-notes').value = prefill.notes || '';

    const srvSelect = document.getElementById('apt-service-type');
    if (prefill.serviceType && srvSelect) {
      srvSelect.value = prefill.serviceType;
    }

    const services = ServicesModule.getServicesList(state);
    const matchedSrv = services.find(s => s.name === (srvSelect ? srvSelect.value : '')) || services[0];

    document.getElementById('apt-duration').value = prefill.durationMin || (matchedSrv ? matchedSrv.durationMin : 60);
    document.getElementById('apt-price').value = prefill.price !== undefined ? prefill.price : (matchedSrv ? matchedSrv.defaultPrice : 0);

    if (title) title.innerText = 'Novo Agendamento de Serviço';
    const errEl = document.getElementById('apt-form-error');
    if (errEl) errEl.classList.add('hidden');

    modal.classList.remove('hidden');
  }

  function openEditModal(state, aptId) {
    const apt = (state.appointments || []).find(a => a.id === aptId);
    if (!apt) return;

    const modal = document.getElementById('appointment-modal');
    const title = document.getElementById('appointment-modal-title');
    if (!modal) return;

    ServicesModule.populateSelectOptions(state);

    document.getElementById('apt-id').value = apt.id;
    document.getElementById('apt-client-name').value = apt.clientName || '';
    document.getElementById('apt-contact-name').value = apt.contactName || '';
    document.getElementById('apt-phone').value = apt.phone || '';
    document.getElementById('apt-region-df').value = apt.regionDf || APP_CONSTANTS.DF_REGIONS[0];
    document.getElementById('apt-address').value = apt.address || '';

    const srvSelect = document.getElementById('apt-service-type');
    if (srvSelect) {
      if (![...srvSelect.options].some(o => o.value === apt.serviceType)) {
        const opt = document.createElement('option');
        opt.value = apt.serviceType;
        opt.textContent = apt.serviceType;
        srvSelect.appendChild(opt);
      }
      srvSelect.value = apt.serviceType;
    }

    document.getElementById('apt-date').value = apt.dateKey || StorageManager.getTodayKey();
    document.getElementById('apt-time').value = apt.timeSlot || '09:00';
    document.getElementById('apt-duration').value = apt.durationMin || 60;
    document.getElementById('apt-technician').value = apt.technician || APP_CONSTANTS.DEFAULT_TECHNICIANS[0];
    document.getElementById('apt-price').value = apt.price || 0;
    document.getElementById('apt-priority').value = apt.priority || 'normal';
    document.getElementById('apt-status').value = apt.status || 'scheduled';
    document.getElementById('apt-notes').value = apt.notes || '';

    if (title) title.innerText = 'Editar Agendamento';
    const errEl = document.getElementById('apt-form-error');
    if (errEl) errEl.classList.add('hidden');

    modal.classList.remove('hidden');
  }

  function closeModal() {
    const modal = document.getElementById('appointment-modal');
    if (modal) modal.classList.add('hidden');
  }

  function handleServiceSelectionChange(state) {
    const srvSelect = document.getElementById('apt-service-type');
    const idVal = document.getElementById('apt-id').value;
    if (!srvSelect || idVal) return; // Não sobrescreve preço se for edição

    const services = ServicesModule.getServicesList(state);
    const found = services.find(s => s.name === srvSelect.value);
    if (found) {
      document.getElementById('apt-duration').value = found.durationMin || 60;
      document.getElementById('apt-price').value = found.defaultPrice || 0;
    }
  }

  function saveAppointmentFromForm(event, state, onSaved) {
    if (event) event.preventDefault();

    const id = document.getElementById('apt-id').value.trim();
    const clientName = document.getElementById('apt-client-name').value.trim();
    const contactName = document.getElementById('apt-contact-name').value.trim();
    const phone = document.getElementById('apt-phone').value.trim();
    const regionDf = document.getElementById('apt-region-df').value;
    const address = document.getElementById('apt-address').value.trim();
    const serviceType = document.getElementById('apt-service-type').value;
    const dateKey = document.getElementById('apt-date').value;
    const timeSlot = document.getElementById('apt-time').value;
    const durationMin = Math.max(15, Number(document.getElementById('apt-duration').value) || 60);
    const technician = document.getElementById('apt-technician').value;
    const price = Math.max(0, Number(document.getElementById('apt-price').value) || 0);
    const priority = document.getElementById('apt-priority').value;
    const status = document.getElementById('apt-status').value;
    const notes = document.getElementById('apt-notes').value.trim();

    const errEl = document.getElementById('apt-form-error');
    if (!clientName || !dateKey || !timeSlot) {
      if (errEl) {
        errEl.innerText = 'Preencha o nome do condomínio/empresa, a data e o horário.';
        errEl.classList.remove('hidden');
      }
      return;
    }

    const now = Date.now();
    const record = {
      id: id || ('apt_' + now + '_' + Math.random().toString(36).slice(2, 6)),
      clientName,
      contactName,
      phone,
      regionDf,
      address,
      serviceType,
      dateKey,
      timeSlot,
      durationMin,
      technician,
      price,
      priority,
      status,
      notes,
      updatedAt: now
    };

    if (!Array.isArray(state.appointments)) state.appointments = [];
    const existingIdx = state.appointments.findIndex(a => a.id === record.id);
    if (existingIdx >= 0) {
      state.appointments[existingIdx] = record;
    } else {
      state.appointments.push(record);
    }

    state.selectedDateKey = dateKey;
    StorageManager.saveState(state);
    closeModal();
    AudioService.playSuccessSound();

    if (typeof window.showToast === 'function') {
      window.showToast(id ? 'Agendamento atualizado com sucesso.' : 'Novo serviço agendado na nuvem.');
    }
    if (typeof onSaved === 'function') {
      onSaved(record);
    }
  }

  function changeStatus(state, aptId, newStatus, onChanged) {
    const apt = (state.appointments || []).find(a => a.id === aptId);
    if (!apt) return;

    apt.status = newStatus;
    apt.updatedAt = Date.now();
    StorageManager.saveState(state);

    if (newStatus === 'completed') {
      if (window.FinanceModule && typeof FinanceModule.syncFromAppointment === 'function') {
        FinanceModule.syncFromAppointment(state, apt);
      }
      AudioService.playSuccessSound();
      if (typeof window.confetti === 'function') {
        window.confetti({ particleCount: 55, spread: 60, origin: { y: 0.7 } });
      }
    } else {
      AudioService.playClickSound();
    }

    const meta = APP_CONSTANTS.STATUS_META[newStatus] || { label: newStatus };
    if (typeof window.showToast === 'function') {
      window.showToast(`Status alterado para: ${meta.label}`);
    }
    if (typeof onChanged === 'function') {
      onChanged(apt);
    }
  }

  function deleteAppointment(state, aptId, onDeleted) {
    const apt = (state.appointments || []).find(a => a.id === aptId);
    if (!apt) return;

    if (!window.confirm(`Deseja realmente excluir o agendamento de "${apt.clientName}" (${apt.timeSlot})?`)) {
      return;
    }

    state.appointments = (state.appointments || []).filter(a => a.id !== aptId);
    if (!Array.isArray(state.deletedIds)) state.deletedIds = [];
    if (!state.deletedIds.includes(aptId)) {
      state.deletedIds.push(aptId);
    }

    StorageManager.saveState(state);
    AudioService.playClickSound();

    if (typeof window.showToast === 'function') {
      window.showToast('Agendamento removido da agenda.');
    }
    if (typeof onDeleted === 'function') {
      onDeleted(aptId);
    }
  }

  function sendWhatsAppToClient(state, aptId, templateType = 'confirm') {
    const apt = (state.appointments || []).find(a => a.id === aptId);
    if (!apt) return;

    let cleanPhone = String(apt.phone || '').replace(/\D/g, '');
    if (cleanPhone && cleanPhone.length <= 11 && !cleanPhone.startsWith('55')) {
      cleanPhone = '55' + cleanPhone;
    }

    const msg = APP_CONSTANTS.buildWhatsAppMessage(templateType, apt);
    const encoded = encodeURIComponent(msg);
    const url = cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${encoded}`
      : `https://wa.me/?text=${encoded}`;

    window.open(url, '_blank', 'noopener');
  }

  function getFilteredAppointments(state, options = {}) {
    const list = Array.isArray(state.appointments) ? state.appointments : [];
    const targetDate = options.ignoreDate ? null : (state.selectedDateKey || StorageManager.getTodayKey());
    const statusFilter = state.statusFilter || 'all';
    const regionFilter = state.regionFilter || 'all';
    const query = (state.searchQuery || '').trim().toLowerCase();

    return list
      .filter(apt => {
        if (!apt) return false;
        if (targetDate && !query && apt.dateKey !== targetDate) return false;
        if (statusFilter !== 'all' && apt.status !== statusFilter) return false;
        if (regionFilter !== 'all' && apt.regionDf !== regionFilter) return false;
        if (query) {
          const hay = `${apt.clientName || ''} ${apt.contactName || ''} ${apt.serviceType || ''} ${apt.regionDf || ''} ${apt.address || ''} ${apt.notes || ''}`.toLowerCase();
          if (!hay.includes(query)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const dCmp = String(a.dateKey || '').localeCompare(String(b.dateKey || ''));
        if (dCmp !== 0) return dCmp;
        return String(a.timeSlot || '').localeCompare(String(b.timeSlot || ''));
      });
  }

  return {
    openCreateModal,
    openEditModal,
    closeModal,
    handleServiceSelectionChange,
    saveAppointmentFromForm,
    changeStatus,
    deleteAppointment,
    sendWhatsAppToClient,
    getFilteredAppointments
  };
})();

window.AppointmentsModule = AppointmentsModule;
