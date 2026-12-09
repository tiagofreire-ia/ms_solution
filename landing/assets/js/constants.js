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
  SUBDOMAIN_PREFIX: 'app.',
  WHATSAPP_BUBBLE_MESSAGES: [
    'Precisa de orçamento para seu condomínio? Fale conosco!',
    'Quer reduzir até 50% dos custos com Portaria Remota?',
    'Solicite uma vistoria técnica gratuita em Brasília e DF.',
    'Dúvidas sobre câmeras Intelbras ou PPA? Chame no WhatsApp!',
    'Proteja sua residência com fechadura digital e portão automático.',
    'Conheça o controle de acesso por reconhecimento facial Control iD.',
    'Atendimento rápido em todo o DF. Como podemos ajudar hoje?',
    'Quer modernizar a segurança da sua empresa? Peça uma proposta.',
    'Monitoramento 24h em tempo real direto no seu celular.',
    'Agende uma avaliação técnica sem compromisso no seu imóvel.',
    'Seu portão eletrônico precisa de instalação ou manutenção?',
    'Fale agora com um especialista da MS Soluções em Segurança.',
    'Soluções completas em CFTV, alarmes e controle de acesso.',
    'Tire suas dúvidas sobre portaria inteligente em poucos minutos.',
    'Sua tranquilidade é a nossa missão. Clique e converse conosco!'
  ]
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
