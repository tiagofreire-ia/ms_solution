// assets/js/modules/alarms.js
// Motor de Lembretes Sonoros de Próximos Agendamentos do Dia para o Dono
const AlarmsModule = (function() {
  const TRIGGERED_KEY = 'ms_solucoes_triggered_alarms_v1';
  let activeAlertAptId = null;

  function getTriggeredMap() {
    try {
      return JSON.parse(localStorage.getItem(TRIGGERED_KEY) || '{}');
    } catch (e) {
      return {};
    }
  }

  function markTriggered(key) {
    const map = getTriggeredMap();
    map[key] = Date.now();
    localStorage.setItem(TRIGGERED_KEY, JSON.stringify(map));
  }

  function checkUpcomingAppointments(state) {
    if (!state || !state.isAuthenticated) return;
    const today = StorageManager.getTodayKey();
    const now = new Date();
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    const leadMin = Number(state.settings?.alarmLeadMinutes) || 15;
    const triggered = getTriggeredMap();

    const todayScheduled = (state.appointments || []).filter(a =>
      a && a.dateKey === today && a.status === 'scheduled'
    );

    for (const apt of todayScheduled) {
      const parts = String(apt.timeSlot || '').split(':');
      if (parts.length !== 2) continue;
      const aptMinutes = Number(parts[0]) * 60 + Number(parts[1]);
      const diff = aptMinutes - nowMinutes;

      const alarmKey = `${today}_${apt.id}`;
      if (diff >= 0 && diff <= leadMin && !triggered[alarmKey]) {
        markTriggered(alarmKey);
        triggerAppointmentAlert(apt, diff);
        break;
      }
    }
  }

  function triggerAppointmentAlert(apt, minutesLeft) {
    activeAlertAptId = apt.id;
    AudioService.playAlarmChime();

    const modal = document.getElementById('alarm-alert-modal');
    const titleEl = document.getElementById('alarm-alert-title');
    const descEl = document.getElementById('alarm-alert-desc');

    if (titleEl) {
      titleEl.innerText = minutesLeft === 0
        ? `Horário do Atendimento (${apt.timeSlot})!`
        : `Atendimento em ${minutesLeft} min (${apt.timeSlot})`;
    }
    if (descEl) {
      descEl.innerText = `${apt.clientName} • ${apt.serviceType} (${apt.regionDf})`;
    }
    if (modal) {
      modal.classList.remove('hidden');
    }

    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(`🛡️ MS Soluções • ${apt.timeSlot}`, {
          body: `${apt.clientName} — ${apt.serviceType} (${apt.regionDf})`,
          icon: './assets/icons/icon-192.png'
        });
      } catch (e) {}
    }
  }

  function confirmStartFromAlert(state, onUpdated) {
    const modal = document.getElementById('alarm-alert-modal');
    if (modal) modal.classList.add('hidden');
    if (activeAlertAptId) {
      AppointmentsModule.changeStatus(state, activeAlertAptId, 'in_progress', onUpdated);
      activeAlertAptId = null;
    }
  }

  function closeAlertModal() {
    const modal = document.getElementById('alarm-alert-modal');
    if (modal) modal.classList.add('hidden');
    activeAlertAptId = null;
  }

  return {
    checkUpcomingAppointments,
    triggerAppointmentAlert,
    confirmStartFromAlert,
    closeAlertModal
  };
})();

window.AlarmsModule = AlarmsModule;
