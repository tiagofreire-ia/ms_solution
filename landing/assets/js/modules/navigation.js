// landing/assets/js/modules/navigation.js
// Módulo de Roteamento de Subdomínio (landingpage.com.br -> app.landingpage.com.br)

const LandingNavigationModule = (function() {
  function resolveAdminSubdomainUrl() {
    const link = document.getElementById('admin-app-link');
    if (!link) return;

    const host = window.location.hostname;
    const isLocal =
      !host ||
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host.startsWith('192.168.');

    if (!isLocal) {
      const cleanHost = host.replace(/^www\./i, '');
      link.href = `${window.location.protocol}//${LANDING_CONSTANTS.SUBDOMAIN_PREFIX}${cleanHost}`;
    } else {
      link.href = LANDING_CONSTANTS.LOCAL_ADMIN_PATH;
    }
  }

  return {
    resolveAdminSubdomainUrl
  };
})();

window.LandingNavigationModule = LandingNavigationModule;
