// landing/assets/js/app.js
// Orquestrador Principal da Landing Page — MS Soluções em Segurança

(function() {
  function initLandingApp() {
    LandingThemeModule.syncThemeIcon();
    LandingNavigationModule.resolveAdminSubdomainUrl();
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  }

  window.toggleLandingTheme = function() {
    LandingThemeModule.toggleTheme();
  };

  document.addEventListener('DOMContentLoaded', initLandingApp);
})();
