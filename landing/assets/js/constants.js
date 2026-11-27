// landing/assets/js/constants.js
// Constantes e Configuração de Design System da Landing Page — MS Soluções em Segurança

const LANDING_CONSTANTS = {
  COMPANY_NAME: 'MS Soluções em Segurança Integrada',
  THEME_STORAGE_KEY: 'ms_solucoes_theme',
  WHATSAPP_NUMBER: '5561999999999',
  LOCAL_ADMIN_PATH: '../app/index.html',
  SUBDOMAIN_PREFIX: 'app.'
};

window.LANDING_CONSTANTS = LANDING_CONSTANTS;

// Aplica imediatamente o tema salvo antes da pintura do DOM (Evita FOUC)
(function applySavedThemeEarly() {
  try {
    const savedTheme = localStorage.getItem(LANDING_CONSTANTS.THEME_STORAGE_KEY);
    if (savedTheme === 'light') {
      document.documentElement.classList.remove('dark');
    } else {
      document.documentElement.classList.add('dark');
    }
  } catch (e) {}
})();

// Configuração do Tailwind CDN
if (window.tailwind) {
  window.tailwind.config = {
    darkMode: 'class',
    theme: {
      extend: {
        fontFamily: {
          sans: ['"Plus Jakarta Sans"', 'sans-serif']
        },
        colors: {
          ms: {
            bg: '#060d16',
            card: '#0b1623',
            border: '#172a3f',
            cyan: '#06b6d4',
            teal: '#14b8a6',
            emerald: '#10b981'
          }
        }
      }
    }
  };
}
