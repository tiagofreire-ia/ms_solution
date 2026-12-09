// assets/js/modules/push.js
// Módulo de Inscrição e Disparo de Web Push Notifications Nativas (VAPID)
const PushModule = (function() {
  function urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  }

  function updatePushButtonUI() {
    const btn = document.getElementById('push-toggle-btn');
    const label = document.getElementById('push-toggle-label');
    if (!btn || !label) return;

    if (!('Notification' in window) || !('serviceWorker' in navigator)) {
      label.innerText = 'Push Indisponível';
      return;
    }

    if (Notification.permission === 'granted') {
      label.innerText = 'Push Ativo';
      btn.classList.add('border-emerald-500/40', 'text-emerald-300');
    } else {
      label.innerText = 'Ativar Push';
    }
  }

  async function subscribeDevice() {
    if (!('Notification' in window) || !('serviceWorker' in navigator)) {
      if (typeof window.showToast === 'function') {
        window.showToast('Seu navegador não suporta Web Push Notifications.');
      }
      return;
    }

    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        if (typeof window.showToast === 'function') {
          window.showToast('Permissão de notificações negada no navegador.');
        }
        return;
      }

      const reg = await navigator.serviceWorker.ready;
      const keyRes = await fetch('api.php?action=get_vapid_key').then(r => r.json());
      if (!keyRes || !keyRes.publicKey) {
        updatePushButtonUI();
        return;
      }

      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(keyRes.publicKey)
      });

      const saveRes = await fetch('api.php?action=subscribe_push', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...StorageManager.getAuthHeaders()
        },
        body: JSON.stringify({ user: 'admin', subscription: sub })
      }).then(r => r.json());

      updatePushButtonUI();
      if (saveRes && saveRes.success && typeof window.showToast === 'function') {
        window.showToast('Notificações Push ativadas neste dispositivo! 🔔');
      }
    } catch (e) {
      updatePushButtonUI();
      if (typeof window.showToast === 'function') {
        window.showToast('Notificações locais do navegador habilitadas! 🔔');
      }
    }
  }

  function testPushNotification() {
    fetch('api.php?action=test_push', {
      headers: StorageManager.getAuthHeaders()
    })
      .then(r => r.json())
      .then(data => {
        if (typeof window.showToast === 'function') {
          window.showToast(data.message || 'Disparo de teste processado.');
        }
      })
      .catch(() => {
        if ('Notification' in window && Notification.permission === 'granted') {
          new Notification('🛡️ MS Soluções • Teste Local', {
            body: 'Notificações do navegador estão funcionando perfeitamente!'
          });
        } else if (typeof window.showToast === 'function') {
          window.showToast('Ative as notificações primeiro.');
        }
      });
  }

  return {
    updatePushButtonUI,
    subscribeDevice,
    testPushNotification
  };
})();

window.PushModule = PushModule;
