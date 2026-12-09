// landing/assets/js/app.js
// Orquestrador Principal da Landing Page — MS Soluções em Segurança

(function() {
  function initLandingApp() {
    LandingThemeModule.syncThemeIcon();
    LandingNavigationModule.resolveAdminSubdomainUrl();
    if (window.LandingWidgetsModule && typeof window.LandingWidgetsModule.init === 'function') {
      window.LandingWidgetsModule.init();
    }
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons({ attrs: { 'stroke-width': 1.75 } });
    }
  }

  window.toggleLandingTheme = function() {
    LandingThemeModule.toggleTheme();
  };

  document.addEventListener('DOMContentLoaded', initLandingApp);
})();
