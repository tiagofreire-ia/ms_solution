// assets/js/modules/auth.js
// Módulo de Login Único do Dono / Administrador da MS Soluções + Verificação em Duas Etapas (2FA / TOTP RFC 6238)
// Autenticação segura via api.php (password_hash + Token HMAC-SHA256 + TOTP) com fallback offline SHA-256 + TotpModule
const AuthModule = (function() {
  let isSetupMode = false;
  let preAuthTokenMemory = '';
  let offline2faPending = false;
  let backupCodeMode = false;
  let pendingSetupSecret = '';
  let lastGeneratedBackupCodes = [];
  let cached2FAStatus = { enabled: false, backupCodesRemaining: 0 };

  async function sha256Hex(text) {
    const data = new TextEncoder().encode(text);
    if (window.crypto && window.crypto.subtle) {
      const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(hashBuffer))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
    }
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

  function show2FAError(message) {
    const errorEl = document.getElementById('login-2fa-error');
    if (errorEl) {
      errorEl.textContent = message || 'Código 2FA inválido ou expirado.';
      errorEl.classList.remove('hidden');
    }
  }

  function setLoginStep(step) {
    const stepPass = document.getElementById('login-step-password');
    const step2fa = document.getElementById('login-step-2fa');
    const err1 = document.getElementById('login-error');
    const err2 = document.getElementById('login-2fa-error');
    const codeInput = document.getElementById('login-2fa-code');

    if (err1) err1.classList.add('hidden');
    if (err2) err2.classList.add('hidden');

    if (step === '2fa') {
      if (stepPass) stepPass.classList.add('hidden');
      if (step2fa) step2fa.classList.remove('hidden');
      backupCodeMode = false;
      update2FAInputModeUI();
      if (codeInput) {
        codeInput.value = '';
        setTimeout(() => codeInput.focus(), 60);
      }
    } else {
      if (step2fa) step2fa.classList.add('hidden');
      if (stepPass) stepPass.classList.remove('hidden');
    }
  }

  function update2FAInputModeUI() {
    const input = document.getElementById('login-2fa-code');
    const desc = document.getElementById('login-2fa-desc');
    const toggleBtn = document.getElementById('login-2fa-toggle-backup');
    if (!input) return;

    if (backupCodeMode) {
      input.setAttribute('inputmode', 'text');
      input.setAttribute('maxlength', '9');
      input.setAttribute('autocomplete', 'off');
      input.placeholder = 'XXXX-XXXX';
      if (desc) desc.textContent = 'Informe um dos seus 8 códigos de recuperação de uso único.';
      if (toggleBtn) toggleBtn.textContent = 'Usar código do autenticador (6 dígitos)';
    } else {
      input.setAttribute('inputmode', 'numeric');
      input.setAttribute('maxlength', '6');
      input.setAttribute('autocomplete', 'one-time-code');
      input.placeholder = '000000';
      if (desc) desc.textContent = 'Digite o código de 6 dígitos do seu aplicativo autenticador.';
      if (toggleBtn) toggleBtn.textContent = 'Usar código de recuperação (XXXX-XXXX)';
    }
    input.value = '';
  }

  function toggle2FABackupMode() {
    backupCodeMode = !backupCodeMode;
    update2FAInputModeUI();
    const input = document.getElementById('login-2fa-code');
    if (input) input.focus();
  }

  function cancel2FAStep() {
    preAuthTokenMemory = '';
    offline2faPending = false;
    backupCodeMode = false;
    setLoginStep('password');
    const passInput = document.getElementById('login-pass');
    if (passInput) {
      passInput.value = '';
      passInput.focus();
    }
  }

  function unlockDashboard(state, onAuthenticated, showWelcomeToast) {
    state.isAuthenticated = true;
    preAuthTokenMemory = '';
    offline2faPending = false;

    const loginScreen = document.getElementById('login-screen');
    const errorEl = document.getElementById('login-error');
    const error2El = document.getElementById('login-2fa-error');
    const input = document.getElementById('login-pass');
    const codeInput = document.getElementById('login-2fa-code');

    if (errorEl) errorEl.classList.add('hidden');
    if (error2El) error2El.classList.add('hidden');
    if (input) input.value = '';
    if (codeInput) codeInput.value = '';
    setLoginStep('password');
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
        cached2FAStatus = {
          enabled: Boolean(data.twoFactorEnabled),
          backupCodesRemaining: Number(data.backupCodesRemaining) || 0
        };
        render2FAStatusBadge();

        if (data.authenticated) {
          StorageManager.setAuthenticated(true);
          if (!state.isAuthenticated) {
            unlockDashboard(state, onAuthenticated, false);
          }
        } else if (state.isAuthenticated) {
          StorageManager.setAuthenticated(false);
          state.isAuthenticated = false;
          if (loginScreen) loginScreen.classList.remove('hidden');
        }
      })
      .catch(() => {
        const hasLocalHash = Boolean(StorageManager.getLocalPassHash());
        updateLoginModeUI(!hasLocalHash);
        const local2fa = StorageManager.getLocal2FAConfig();
        cached2FAStatus = {
          enabled: local2fa.enabled,
          backupCodesRemaining: local2fa.backupHashes.length
        };
        render2FAStatusBadge();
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

        // Etapa 2 obrigatória se 2FA estiver ativo no servidor
        if (data.requires2fa && data.preAuthToken) {
          preAuthTokenMemory = data.preAuthToken;
          offline2faPending = false;
          setLoginStep('2fa');
          return;
        }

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
      // Fallback offline-first (preview estático ou sem PHP)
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
        const local2fa = StorageManager.getLocal2FAConfig();
        if (local2fa.enabled) {
          offline2faPending = true;
          preAuthTokenMemory = '';
          setLoginStep('2fa');
          return;
        }
        StorageManager.setAuthenticated(true);
        unlockDashboard(state, onLoginSuccess, true);
      } else {
        showLoginError('Senha incorreta. Verifique sua credencial de administrador.');
        input.select();
      }
    }
  }

  async function handleVerify2FA(event, state, onLoginSuccess) {
    if (event) event.preventDefault();
    const input = document.getElementById('login-2fa-code');
    if (!input) return;

    const code = input.value.trim();
    if (!code) {
      show2FAError('Informe o código de verificação para entrar.');
      return;
    }

    if (preAuthTokenMemory) {
      try {
        const res = await fetch('api.php?action=verify_2fa', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ preAuthToken: preAuthTokenMemory, code })
        });
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) {
          throw new Error('Backend PHP indisponível');
        }
        const data = await res.json();
        if (res.ok && data && data.success && data.token) {
          cached2FAStatus = {
            enabled: true,
            backupCodesRemaining: Number(data.backupCodesRemaining) || 0
          };
          StorageManager.setAuthenticated(true, data.token);
          unlockDashboard(state, onLoginSuccess, true);
          if (data.usedBackupCode && typeof window.showToast === 'function') {
            window.showToast(`Código de recuperação utilizado. Restam ${cached2FAStatus.backupCodesRemaining} código(s).`);
          }
          return;
        }
        show2FAError((data && data.error) || 'Código 2FA inválido ou expirado.');
        input.select();
        return;
      } catch (err) {
        show2FAError('Não foi possível validar o 2FA no servidor. Tente novamente.');
        return;
      }
    }

    // Fallback offline-first com TotpModule
    if (offline2faPending && window.TotpModule) {
      const local2fa = StorageManager.getLocal2FAConfig();
      const totpCheck = TotpModule.verifyTotpCode(local2fa.secret, code, 1);
      if (totpCheck.valid) {
        StorageManager.setAuthenticated(true);
        unlockDashboard(state, onLoginSuccess, true);
        return;
      }
      const normBackup = TotpModule.normalizeBackupCode(code);
      if (normBackup) {
        const bHash = await sha256Hex(normBackup);
        const idx = local2fa.backupHashes.indexOf(bHash);
        if (idx >= 0) {
          local2fa.backupHashes.splice(idx, 1);
          StorageManager.setLocal2FAConfig(local2fa);
          cached2FAStatus = { enabled: true, backupCodesRemaining: local2fa.backupHashes.length };
          StorageManager.setAuthenticated(true);
          unlockDashboard(state, onLoginSuccess, true);
          if (typeof window.showToast === 'function') {
            window.showToast(`Código de recuperação usado. Restam ${local2fa.backupHashes.length}.`);
          }
          return;
        }
      }
      show2FAError('Código 2FA ou de recuperação inválido. Verifique seu aplicativo autenticador.');
      input.select();
      return;
    }

    cancel2FAStep();
  }

  // =========================================================================
  // GERENCIAMENTO 2FA DENTRO DO MODAL CONFIGURAÇÕES
  // =========================================================================
  function render2FAStatusBadge() {
    const badge = document.getElementById('twofa-status-badge');
    const countEl = document.getElementById('twofa-backup-count');
    const inactiveBox = document.getElementById('twofa-inactive-actions');
    const activeBox = document.getElementById('twofa-active-actions');
    const setupBox = document.getElementById('twofa-setup-wizard');

    if (badge) {
      if (cached2FAStatus.enabled) {
        badge.textContent = '2FA Ativo';
        badge.className = 'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border bg-emerald-500/15 text-emerald-400 border-emerald-500/35';
      } else {
        badge.textContent = 'Desativado';
        badge.className = 'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border bg-slate-500/15 text-slate-400 border-slate-500/30';
      }
    }
    if (countEl) {
      countEl.textContent = cached2FAStatus.enabled
        ? `${cached2FAStatus.backupCodesRemaining} código(s) de recuperação restante(s)`
        : 'Proteja o painel com Google Authenticator, Authy ou Apple Senhas.';
    }
    if (inactiveBox) inactiveBox.classList.toggle('hidden', cached2FAStatus.enabled);
    if (activeBox) activeBox.classList.toggle('hidden', !cached2FAStatus.enabled);
    if (setupBox && cached2FAStatus.enabled) setupBox.classList.add('hidden');
  }

  async function refresh2FAStatusUI() {
    try {
      const res = await fetch(`api.php?action=auth_status&_t=${Date.now()}`, {
        cache: 'no-store',
        headers: StorageManager.getAuthHeaders()
      });
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) throw new Error('Offline');
      const data = await res.json();
      if (data && data.success) {
        cached2FAStatus = {
          enabled: Boolean(data.twoFactorEnabled),
          backupCodesRemaining: Number(data.backupCodesRemaining) || 0
        };
      }
    } catch (e) {
      const local2fa = StorageManager.getLocal2FAConfig();
      cached2FAStatus = {
        enabled: local2fa.enabled,
        backupCodesRemaining: local2fa.backupHashes.length
      };
    }
    render2FAStatusBadge();
  }

  function showBackupCodesPanel(codes) {
    lastGeneratedBackupCodes = Array.isArray(codes) ? codes : [];
    const box = document.getElementById('twofa-backup-codes-box');
    const grid = document.getElementById('twofa-backup-codes-grid');
    if (!box || !grid) return;

    grid.innerHTML = lastGeneratedBackupCodes.map(c => `
      <div class="px-2.5 py-1.5 rounded-lg bg-slate-950/70 border border-white/10 text-center font-mono text-xs font-bold text-cyan-300 tracking-wider">
        ${c}
      </div>
    `).join('');
    box.classList.remove('hidden');
  }

  async function start2FASetup() {
    const setupBox = document.getElementById('twofa-setup-wizard');
    const secretText = document.getElementById('twofa-secret-display');
    const qrCanvas = document.getElementById('twofa-qr-canvas');
    const confirmInput = document.getElementById('twofa-confirm-code');
    const codesBox = document.getElementById('twofa-backup-codes-box');

    if (codesBox) codesBox.classList.add('hidden');

    let secret = '';
    let formattedSecret = '';
    let otpauthUri = '';

    try {
      const res = await fetch('api.php?action=2fa_setup_start', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...StorageManager.getAuthHeaders()
        }
      });
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) throw new Error('Offline');
      const data = await res.json();
      if (!data || !data.success) {
        window.showToast((data && data.error) || 'Não foi possível iniciar o 2FA.');
        return;
      }
      secret = data.secret;
      formattedSecret = data.formattedSecret || TotpModule.formatSecret(secret);
      otpauthUri = data.otpauthUri || TotpModule.buildOtpAuthUri(secret, 'Admin', 'MS Solucoes');
    } catch (e) {
      if (!window.TotpModule) return;
      secret = TotpModule.generateSecret(20);
      formattedSecret = TotpModule.formatSecret(secret);
      otpauthUri = TotpModule.buildOtpAuthUri(secret, 'Admin', 'MS Solucoes');
    }

    pendingSetupSecret = secret;
    if (secretText) secretText.textContent = formattedSecret;
    if (qrCanvas && window.TotpModule) {
      TotpModule.renderQrToCanvas(qrCanvas, otpauthUri, 200);
    }
    if (confirmInput) confirmInput.value = '';
    if (setupBox) setupBox.classList.remove('hidden');
  }

  async function confirm2FASetup() {
    const confirmInput = document.getElementById('twofa-confirm-code');
    const code = confirmInput ? confirmInput.value.trim() : '';
    if (!code || code.replace(/\D/g, '').length !== 6) {
      window.showToast('Digite o código de 6 dígitos exibido no seu aplicativo autenticador.');
      return;
    }

    try {
      const res = await fetch('api.php?action=2fa_setup_confirm', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...StorageManager.getAuthHeaders()
        },
        body: JSON.stringify({ code })
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) throw new Error('Offline');
      const data = await res.json();
      if (!res.ok || !data || !data.success) {
        window.showToast((data && data.error) || 'Código incorreto. Tente novamente.');
        return;
      }
      cached2FAStatus = {
        enabled: true,
        backupCodesRemaining: Number(data.backupCodesRemaining) || 8
      };
      pendingSetupSecret = '';
      render2FAStatusBadge();
      showBackupCodesPanel(data.backupCodes || []);
      AudioService.playSuccessSound();
      window.showToast('Verificação em Duas Etapas (2FA) ativada! Salve seus 8 códigos de recuperação.');
      return;
    } catch (e) {
      // Fallback offline/estático
      if (!window.TotpModule || !pendingSetupSecret) {
        window.showToast('Inicie a configuração 2FA novamente.');
        return;
      }
      const check = TotpModule.verifyTotpCode(pendingSetupSecret, code, 1);
      if (!check.valid) {
        window.showToast('Código de 6 dígitos incorreto. Confirme o horário do celular e tente novamente.');
        return;
      }
      const plainCodes = TotpModule.generateBackupCodes(8);
      const hashes = [];
      for (const c of plainCodes) {
        hashes.push(await sha256Hex(c));
      }
      StorageManager.setLocal2FAConfig({
        enabled: true,
        secret: pendingSetupSecret,
        backupHashes: hashes
      });
      cached2FAStatus = { enabled: true, backupCodesRemaining: plainCodes.length };
      pendingSetupSecret = '';
      render2FAStatusBadge();
      showBackupCodesPanel(plainCodes);
      AudioService.playSuccessSound();
      window.showToast('2FA ativado no modo local! Guarde seus 8 códigos de recuperação.');
    }
  }

  async function regenerate2FABackupCodes() {
    const codeInput = document.getElementById('twofa-manage-code');
    const code = codeInput ? codeInput.value.trim() : '';
    if (!code || code.replace(/\D/g, '').length !== 6) {
      window.showToast('Informe o código atual de 6 dígitos do autenticador para gerar novos códigos.');
      if (codeInput) codeInput.focus();
      return;
    }

    try {
      const res = await fetch('api.php?action=2fa_regenerate_codes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...StorageManager.getAuthHeaders()
        },
        body: JSON.stringify({ code })
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) throw new Error('Offline');
      const data = await res.json();
      if (!res.ok || !data || !data.success) {
        window.showToast((data && data.error) || 'Código inválido.');
        return;
      }
      cached2FAStatus.backupCodesRemaining = Number(data.backupCodesRemaining) || 8;
      if (codeInput) codeInput.value = '';
      render2FAStatusBadge();
      showBackupCodesPanel(data.backupCodes || []);
      AudioService.playSuccessSound();
      window.showToast('Novos 8 códigos de recuperação gerados!');
      return;
    } catch (e) {
      const local2fa = StorageManager.getLocal2FAConfig();
      if (!local2fa.enabled || !window.TotpModule) return;
      const check = TotpModule.verifyTotpCode(local2fa.secret, code, 1);
      if (!check.valid) {
        window.showToast('Código de 6 dígitos inválido.');
        return;
      }
      const plainCodes = TotpModule.generateBackupCodes(8);
      const hashes = [];
      for (const c of plainCodes) hashes.push(await sha256Hex(c));
      local2fa.backupHashes = hashes;
      StorageManager.setLocal2FAConfig(local2fa);
      cached2FAStatus.backupCodesRemaining = plainCodes.length;
      if (codeInput) codeInput.value = '';
      render2FAStatusBadge();
      showBackupCodesPanel(plainCodes);
      AudioService.playSuccessSound();
      window.showToast('Novos 8 códigos de recuperação gerados!');
    }
  }

  async function disable2FA() {
    const passInput = document.getElementById('twofa-disable-pass');
    const codeInput = document.getElementById('twofa-manage-code');
    const password = passInput ? passInput.value.trim() : '';
    const code = codeInput ? codeInput.value.trim() : '';

    if (!password || !code) {
      window.showToast('Informe sua senha atual e um código TOTP (ou código de recuperação) para desativar o 2FA.');
      return;
    }

    try {
      const res = await fetch('api.php?action=2fa_disable', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...StorageManager.getAuthHeaders()
        },
        body: JSON.stringify({ password, code })
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) throw new Error('Offline');
      const data = await res.json();
      if (!res.ok || !data || !data.success) {
        window.showToast((data && data.error) || 'Não foi possível desativar o 2FA.');
        return;
      }
      StorageManager.setLocal2FAConfig({ enabled: false });
      cached2FAStatus = { enabled: false, backupCodesRemaining: 0 };
      if (passInput) passInput.value = '';
      if (codeInput) codeInput.value = '';
      const codesBox = document.getElementById('twofa-backup-codes-box');
      if (codesBox) codesBox.classList.add('hidden');
      render2FAStatusBadge();
      window.showToast('Verificação em Duas Etapas (2FA) desativada.');
      return;
    } catch (e) {
      const enteredHash = await sha256Hex(password);
      if (enteredHash !== StorageManager.getLocalPassHash()) {
        window.showToast('Senha atual incorreta.');
        return;
      }
      const local2fa = StorageManager.getLocal2FAConfig();
      const totpOk = window.TotpModule && TotpModule.verifyTotpCode(local2fa.secret, code, 1).valid;
      let backupOk = false;
      if (!totpOk && window.TotpModule) {
        const norm = TotpModule.normalizeBackupCode(code);
        if (norm) {
          const bh = await sha256Hex(norm);
          backupOk = local2fa.backupHashes.includes(bh);
        }
      }
      if (!totpOk && !backupOk) {
        window.showToast('Código 2FA ou de recuperação inválido.');
        return;
      }
      StorageManager.setLocal2FAConfig({ enabled: false });
      cached2FAStatus = { enabled: false, backupCodesRemaining: 0 };
      if (passInput) passInput.value = '';
      if (codeInput) codeInput.value = '';
      const codesBox = document.getElementById('twofa-backup-codes-box');
      if (codesBox) codesBox.classList.add('hidden');
      render2FAStatusBadge();
      window.showToast('Verificação em Duas Etapas (2FA) desativada.');
    }
  }

  function copy2FASecret() {
    if (!pendingSetupSecret) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(pendingSetupSecret).then(() => {
        window.showToast('Chave secreta 2FA copiada.');
      }).catch(() => {});
    }
  }

  function copy2FABackupCodes() {
    if (!lastGeneratedBackupCodes.length) return;
    const txt = `MS Soluções em Segurança — Códigos de Recuperação 2FA\nGuarde em local seguro (cada código vale 1 uso):\n\n${lastGeneratedBackupCodes.join('\n')}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(() => {
        window.showToast('8 códigos de recuperação copiados.');
      }).catch(() => {});
    }
  }

  function download2FABackupCodes() {
    if (!lastGeneratedBackupCodes.length) return;
    const txt = `MS Soluções em Segurança — Códigos de Recuperação 2FA\nGerado em: ${new Date().toLocaleString('pt-BR')}\nCada código pode ser utilizado uma única vez caso perca acesso ao autenticador.\n\n${lastGeneratedBackupCodes.join('\n')}\n`;
    const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ms-solucoes-codigos-2fa-${StorageManager.getTodayKey()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    window.showToast('Arquivo de códigos de recuperação (.txt) baixado.');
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
    preAuthTokenMemory = '';
    offline2faPending = false;
    const loginScreen = document.getElementById('login-screen');
    const input = document.getElementById('login-pass');
    const errorEl = document.getElementById('login-error');
    if (input) input.value = '';
    if (errorEl) errorEl.classList.add('hidden');
    setLoginStep('password');
    if (loginScreen) loginScreen.classList.remove('hidden');
    if (typeof window.showToast === 'function') {
      window.showToast('Sessão administrativa encerrada com segurança.');
    }
  }

  return {
    checkSession,
    handleLogin,
    handleVerify2FA,
    toggle2FABackupMode,
    cancel2FAStep,
    refresh2FAStatusUI,
    start2FASetup,
    confirm2FASetup,
    regenerate2FABackupCodes,
    disable2FA,
    copy2FASecret,
    copy2FABackupCodes,
    download2FABackupCodes,
    changePassword,
    applyOwnerHeader,
    logout
  };
})();

window.AuthModule = AuthModule;
