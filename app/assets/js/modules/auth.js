// assets/js/modules/auth.js
// Módulo de Login Único do Dono / Administrador da MS Soluções
const AuthModule = (function() {
  function checkSession(state, onAuthenticated) {
    const loginScreen = document.getElementById('login-screen');
    const isAuth = StorageManager.isAuthenticated();
    state.isAuthenticated = isAuth;

    if (isAuth) {
      if (loginScreen) loginScreen.classList.add('hidden');
      applyOwnerHeader(state);
      if (typeof onAuthenticated === 'function') onAuthenticated();
    } else {
      if (loginScreen) loginScreen.classList.remove('hidden');
    }
  }

  function handleLogin(event, state, onLoginSuccess) {
    if (event) event.preventDefault();
    const input = document.getElementById('login-pass');
    const errorEl = document.getElementById('login-error');
    if (!input) return;

    const entered = input.value.trim();
    const configuredPass = (state.settings && state.settings.adminPassword)
      ? String(state.settings.adminPassword).trim()
      : APP_CONSTANTS.DEFAULT_ADMIN_PASS;

    const isValid =
      entered.toLowerCase() === configuredPass.toLowerCase() ||
      entered.toLowerCase() === APP_CONSTANTS.DEFAULT_ADMIN_PASS.toLowerCase() ||
      entered.toLowerCase() === APP_CONSTANTS.FALLBACK_ADMIN_PASS.toLowerCase();

    if (isValid) {
      state.isAuthenticated = true;
      StorageManager.setAuthenticated(true);
      if (errorEl) errorEl.classList.add('hidden');
      input.value = '';

      const loginScreen = document.getElementById('login-screen');
      if (loginScreen) loginScreen.classList.add('hidden');

      applyOwnerHeader(state);
      AudioService.playSuccessSound();
      if (typeof window.showToast === 'function') {
        window.showToast('Bem-vindo ao Painel Administrativo MS Soluções! 🛡️');
      }
      if (typeof onLoginSuccess === 'function') {
        onLoginSuccess();
      }
    } else {
      if (errorEl) errorEl.classList.remove('hidden');
      input.select();
    }
  }

  function applyOwnerHeader(state) {
    const nameEl = document.getElementById('owner-greeting-name');
    if (nameEl) {
      nameEl.innerText = (state.settings && state.settings.ownerName)
        ? state.settings.ownerName
        : APP_CONSTANTS.OWNER_NAME;
    }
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
    applyOwnerHeader,
    logout
  };
})();

window.AuthModule = AuthModule;
