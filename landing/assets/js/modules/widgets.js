// landing/assets/js/modules/widgets.js
// Widgets Interativos da Landing Page: Botão Scroll-to-Top e Balão Flutuante WhatsApp (15 mensagens aleatórias)

const LandingWidgetsModule = (function() {
  let currentMsgIndex = -1;
  let rotationTimer = null;
  let isPaused = false;
  let isDismissed = false;

  function pickRandomIndex(total, excludeIndex) {
    if (total <= 1) return 0;
    let next = Math.floor(Math.random() * total);
    while (next === excludeIndex) {
      next = Math.floor(Math.random() * total);
    }
    return next;
  }

  function buildWhatsAppUrl(contextPhrase) {
    const num = (window.LANDING_CONSTANTS && LANDING_CONSTANTS.WHATSAPP_NUMBER) || '5561985833734';
    const baseMsg = contextPhrase
      ? `Olá! Vim pelo site da MS Soluções em Segurança (${contextPhrase}) e gostaria de um atendimento.`
      : 'Olá! Vim pelo site da MS Soluções em Segurança e gostaria de solicitar um orçamento.';
    return `https://wa.me/${num}?text=${encodeURIComponent(baseMsg)}`;
  }

  function initScrollToTop() {
    const btn = document.getElementById('scroll-to-top-btn');
    if (!btn) return;

    function toggleVisibility() {
      const visible = window.scrollY > 300;
      btn.classList.toggle('opacity-100', visible);
      btn.classList.toggle('pointer-events-auto', visible);
      btn.classList.toggle('translate-y-0', visible);
      btn.classList.toggle('opacity-0', !visible);
      btn.classList.toggle('pointer-events-none', !visible);
      btn.classList.toggle('translate-y-2', !visible);
    }

    btn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    window.addEventListener('scroll', toggleVisibility, { passive: true });
    toggleVisibility();
  }

  function initWhatsAppBubble() {
    const bubble = document.getElementById('whatsapp-bubble');
    const textEl = document.getElementById('whatsapp-bubble-text');
    const bubbleLink = document.getElementById('whatsapp-bubble-link');
    const fabBtn = document.getElementById('floating-whatsapp-btn');
    const closeBtn = document.getElementById('whatsapp-bubble-close');
    const messages = (window.LANDING_CONSTANTS && LANDING_CONSTANTS.WHATSAPP_BUBBLE_MESSAGES) || [];

    if (!bubble || !textEl || messages.length === 0) return;

    function applyMessage(index, animate) {
      const msg = messages[index];
      const href = buildWhatsAppUrl(msg);

      if (animate) {
        textEl.classList.add('whatsapp-bubble-fade');
        setTimeout(() => {
          textEl.textContent = msg;
          if (bubbleLink) bubbleLink.href = href;
          if (fabBtn) fabBtn.href = href;
          textEl.classList.remove('whatsapp-bubble-fade');
        }, 220);
      } else {
        textEl.textContent = msg;
        if (bubbleLink) bubbleLink.href = href;
        if (fabBtn) fabBtn.href = href;
      }
    }

    currentMsgIndex = pickRandomIndex(messages.length, -1);
    applyMessage(currentMsgIndex, false);

    rotationTimer = setInterval(() => {
      if (isPaused || isDismissed) return;
      currentMsgIndex = pickRandomIndex(messages.length, currentMsgIndex);
      applyMessage(currentMsgIndex, true);
    }, 6500);

    bubble.addEventListener('mouseenter', () => { isPaused = true; });
    bubble.addEventListener('mouseleave', () => { isPaused = false; });

    if (closeBtn) {
      closeBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        isDismissed = true;
        if (rotationTimer) clearInterval(rotationTimer);
        bubble.classList.add('opacity-0', 'translate-y-2', 'pointer-events-none');
        setTimeout(() => {
          bubble.classList.add('hidden');
        }, 260);
      });
    }
  }

  function init() {
    initScrollToTop();
    initWhatsAppBubble();
  }

  return {
    init,
    pickRandomIndex,
    buildWhatsAppUrl
  };
})();

window.LandingWidgetsModule = LandingWidgetsModule;
