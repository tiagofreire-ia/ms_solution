// assets/js/modules/auth.js
// Módulo de Login Único do Dono / Administrador da MS Soluções
// Autenticação segura via api.php (password_hash + Token HMAC-SHA256) com fallback offline SHA-256 (sem senhas hardcoded)
const AuthModule = (function() {
  let isSetupMode = false;

  async function sha256Hex(text) {
    const data = new TextEncoder().encode(text);
    if (window.crypto && window.crypto.subtle) {
      const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(hashBuffer))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
    }
    // Fallback determinístico caso executado em contexto HTTP sem SubtleCrypto
    let h = 2166136261;
    for (let i = 0; i < data.length; i++) {
      h ^= data[i];
      h = Math.imul(h, 16777619);
    }
    return 'fnv_' + (h >>> 0).toString(16).padStart(8, '0');
  }

  function updateLoginModeUI(setupRequired) {
    isSetupMode = Boolean(setupRequired);
    const helperEl = document.getElementById('login-helper-text');
    const submitLabel = document.getElementById('login-submit-label');
    const input = document.getElementById('login-pass');

    if (isSetupMode) {
      if (helperEl) {
        helperEl.textContent = 'Primeiro acesso: defina uma senha forte de administrador (mínimo 8 caracteres). Ela será armazenada com hash seguro.';
        helperEl.classList.remove('hidden');
      }
      if (submitLabel) {
        submitLabel.textContent = 'Definir Senha e Entrar';
      }
      if (input) {
        input.placeholder = 'Crie sua senha (mín. 8 caracteres)';
        input.setAttribute('autocomplete', 'new-password');
      }
    } else {
      if (helperEl) {
        helperEl.classList.add('hidden');
      }
      if (submitLabel) {
        submitLabel.textContent = 'Entrar no Painel';
      }
      if (input) {
        input.placeholder = 'Senha de administrador';
        input.setAttribute('autocomplete', 'current-password');
      }
    }
  }

  function showLoginError(message) {
    const errorEl = document.getElementById('login-error');
    if (errorEl) {
      errorEl.textContent = message || 'Senha incorreta. Verifique sua credencial de administrador.';
      errorEl.classList.remove('hidden');
    }
  }

  function unlockDashboard(state, onAuthenticated, showWelcomeToast) {
    state.isAuthenticated = true;
    const loginScreen = document.getElementById('login-screen');
    const errorEl = document.getElementById('login-error');
    const input = document.getElementById('login-pass');

    if (errorEl) errorEl.classList.add('hidden');
    if (input) input.value = '';
    if (loginScreen) loginScreen.classList.add('hidden');

    applyOwnerHeader(state);
    if (showWelcomeToast) {
      AudioService.playSuccessSound();
      if (typeof window.showToast === 'function') {
        window.showToast('Bem-vindo ao Painel Administrativo MS Soluções.');
      }
    }
    if (typeof onAuthenticated === 'function') {
      onAuthenticated();
    }
  }

  function checkSession(state, onAuthenticated) {
    const loginScreen = document.getElementById('login-screen');
    const localAuth = StorageManager.isAuthenticated();
    state.isAuthenticated = localAuth;

    if (localAuth) {
      if (loginScreen) loginScreen.classList.add('hidden');
      applyOwnerHeader(state);
      if (typeof onAuthenticated === 'function') onAuthenticated();
    } else {
      if (loginScreen) loginScreen.classList.remove('hidden');
    }

    // Verifica estado de autenticação no backend (ou cai para modo local/offline)
    fetch(`api.php?action=auth_status&_t=${Date.now()}`, {
      cache: 'no-store',
      headers: StorageManager.getAuthHeaders()
    })
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(data => {
        if (!data || !data.success) return;
        updateLoginModeUI(!data.configured);

        if (data.authenticated) {
          StorageManager.setAuthenticated(true);
          if (!state.isAuthenticated) {
            unlockDashboard(state, onAuthenticated, false);
          }
        } else if (state.isAuthenticated) {
          // Token expirado ou inválido no servidor: exige novo login
          StorageManager.setAuthenticated(false);
          state.isAuthenticated = false;
          if (loginScreen) loginScreen.classList.remove('hidden');
        }
      })
      .catch(() => {
        // Offline ou preview estático sem PHP: verifica se há hash local configurado
        const hasLocalHash = Boolean(StorageManager.getLocalPassHash());
        updateLoginModeUI(!hasLocalHash);
      });
  }

  async function handleLogin(event, state, onLoginSuccess) {
    if (event) event.preventDefault();
    const input = document.getElementById('login-pass');
    if (!input) return;

    const entered = input.value.trim();
    if (!entered) {
      showLoginError('Informe sua senha de administrador.');
      return;
    }

    if (isSetupMode && entered.length < 8) {
      showLoginError('Para sua segurança, defina uma senha com no mínimo 8 caracteres.');
      input.select();
      return;
    }

    const endpoint = isSetupMode ? 'api.php?action=setup_admin' : 'api.php?action=login';

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: entered })
      });

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error('Backend PHP indisponível');
      }

      const data = await res.json();
      if (res.ok && data && data.success) {
        const localHash = await sha256Hex(entered);
        StorageManager.setLocalPassHash(localHash);
        StorageManager.setAuthenticated(true, data.token || '');
        updateLoginModeUI(false);
        unlockDashboard(state, onLoginSuccess, true);
        return;
      }

      if (data && data.configured === false) {
        updateLoginModeUI(true);
      }
      showLoginError((data && data.error) || 'Senha incorreta. Verifique sua credencial de administrador.');
      input.select();
    } catch (e) {
      // Fallback offline-first (quando rodando estático sem servidor PHP)
      const enteredHash = await sha256Hex(entered);
      const savedHash = StorageManager.getLocalPassHash();

      if (!savedHash) {
        if (entered.length < 8) {
          showLoginError('No primeiro acesso, defina uma senha com no mínimo 8 caracteres.');
          input.select();
          return;
        }
        StorageManager.setLocalPassHash(enteredHash);
        StorageManager.setAuthenticated(true);
        updateLoginModeUI(false);
        unlockDashboard(state, onLoginSuccess, true);
        return;
      }

      if (enteredHash === savedHash) {
        StorageManager.setAuthenticated(true);
        unlockDashboard(state, onLoginSuccess, true);
      } else {
        showLoginError('Senha incorreta. Verifique sua credencial de administrador.');
        input.select();
      }
    }
  }

  async function changePassword(newPassword) {
    const cleanPass = String(newPassword || '').trim();
    if (cleanPass.length < 8) {
      return { success: false, error: 'A nova senha deve ter no mínimo 8 caracteres.' };
    }

    const localHash = await sha256Hex(cleanPass);

    try {
      const res = await fetch('api.php?action=change_password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...StorageManager.getAuthHeaders()
        },
        body: JSON.stringify({ newPassword: cleanPass })
      });

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error('Backend PHP indisponível');
      }

      const data = await res.json();
      if (res.ok && data && data.success) {
        StorageManager.setLocalPassHash(localHash);
        if (data.token) {
          StorageManager.setAuthToken(data.token);
        }
        return { success: true };
      }
      return { success: false, error: (data && data.error) || 'Falha ao atualizar senha no servidor.' };
    } catch (e) {
      // Fallback offline/estático
      StorageManager.setLocalPassHash(localHash);
      return { success: true, offline: true };
    }
  }

  function applyOwnerHeader(state) {
    const ownerName = (state.settings && state.settings.ownerName)
      ? state.settings.ownerName
      : APP_CONSTANTS.OWNER_NAME;
    const nameEl = document.getElementById('owner-greeting-name');
    if (nameEl) nameEl.innerText = ownerName;
    document.querySelectorAll('[data-owner-name]').forEach(el => {
      el.innerText = ownerName;
    });
  }

  function logout(state) {
    StorageManager.setAuthenticated(false);
    state.isAuthenticated = false;
    const loginScreen = document.getElementById('login-screen');
    const input = document.getElementById('login-pass');
    const errorEl = document.getElementById('login-error');
    if (input) input.value = '';
    if (errorEl) errorEl.classList.add('hidden');
    if (loginScreen) loginScreen.classList.remove('hidden');
    if (typeof window.showToast === 'function') {
      window.showToast('Sessão administrativa encerrada com segurança.');
    }
  }

  return {
    checkSession,
    handleLogin,
    changePassword,
    applyOwnerHeader,
    logout
  };
})();

window.AuthModule = AuthModule;
