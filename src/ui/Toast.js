const KIND_STYLES = {
  narrative: { bg: 'rgba(20, 28, 22, 0.85)', border: 'rgba(220, 200, 160, 0.35)', color: '#f3ead8' },
  hint: { bg: 'rgba(20, 35, 30, 0.85)', border: 'rgba(160, 200, 180, 0.35)', color: '#dff0e5' },
  event: { bg: 'rgba(20, 30, 22, 0.85)', border: 'rgba(200, 220, 160, 0.4)', color: '#f0f3d8' },
  win: { bg: 'rgba(40, 30, 18, 0.92)', border: 'rgba(255, 220, 130, 0.5)', color: '#ffeec2' }
};

export class ToastManager {
  constructor() {
    let container = document.getElementById('toasts');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toasts';
      container.style.cssText = `
        position: fixed;
        top: 12%;
        left: 50%;
        transform: translateX(-50%);
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
        z-index: 8;
        pointer-events: none;
        font-family: ui-rounded, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      `;
      document.body.appendChild(container);
    }
    this.container = container;
  }

  show(text, opts = {}) {
    const { duration = 2500, kind = 'event' } = opts;
    const style = KIND_STYLES[kind] || KIND_STYLES.event;

    const el = document.createElement('div');
    el.textContent = text;
    el.style.cssText = `
      background: ${style.bg};
      color: ${style.color};
      border: 1px solid ${style.border};
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      padding: 10px 18px;
      border-radius: 999px;
      font-size: 14px;
      letter-spacing: 0.01em;
      box-shadow: 0 6px 24px rgba(0,0,0,0.35);
      transform: translateY(-10px) scale(0.96);
      opacity: 0;
      transition: transform 320ms cubic-bezier(.2,.7,.2,1), opacity 280ms ease;
      will-change: transform, opacity;
      max-width: 80vw;
      text-align: center;
    `;
    this.container.appendChild(el);

    requestAnimationFrame(() => {
      el.style.transform = 'translateY(0) scale(1)';
      el.style.opacity = '1';
    });

    setTimeout(() => {
      el.style.transform = 'translateY(-6px) scale(0.98)';
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 360);
    }, duration);
  }
}
