// landing/assets/js/modules/theme.js
// Módulo de Controle Dual-Theme (Modo Escuro NOC & Modo Claro Diurno) da Landing Page

const LandingThemeModule = (function() {
  function syncThemeIcon() {
    const isDark = document.documentElement.classList.contains('dark');
    const icon = document.getElementById('landing-theme-icon');
    if (icon) {
      icon.setAttribute('data-lucide', isDark ? 'sun' : 'moon');
    }
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons({ attrs: { 'stroke-width': 1.75 } });
    }
  }

  function toggleTheme() {
    const isDark = document.documentElement.classList.toggle('dark');
    try {
      localStorage.setItem(LANDING_CONSTANTS.THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch (e) {}
    syncThemeIcon();
  }

  return {
    syncThemeIcon,
    toggleTheme
  };
})();

window.LandingThemeModule = LandingThemeModule;
