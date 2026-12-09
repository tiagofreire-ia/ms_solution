// landing/assets/js/constants.js
// Constantes e Configuração de Design System da Landing Page — MS Soluções em Segurança (@mssolucoes.oficialdf)

const LANDING_CONSTANTS = {
  COMPANY_NAME: 'MS Soluções em Segurança Integrada',
  THEME_STORAGE_KEY: 'ms_solucoes_theme',
  WHATSAPP_NUMBER: '5561985833734',
  WHATSAPP_DISPLAY: '(61) 98583-3734',
  EMAIL: 'mssolucoes.oficialdf@gmail.com',
  INSTAGRAM: '@mssolucoes.oficialdf',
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

// Configuração do Tailwind CDN (Paleta Oficial Apple Liquid Glass)
if (window.tailwind) {
  window.tailwind.config = {
    darkMode: 'class',
    theme: {
      extend: {
        fontFamily: {
          sans: ['"Plus Jakarta Sans"', '-apple-system', 'BlinkMacSystemFont', 'sans-serif']
        },
        colors: {
          ms: {
            bg: '#040A12',
            card: '#101E30',
            border: 'rgba(255, 255, 255, 0.10)',
            cyan: '#00B4D8',
            royal: '#3A86FF',
            emerald: '#10B981'
          }
        }
      }
    }
  };
}
