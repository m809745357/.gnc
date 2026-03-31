// web/client/src/composables/useToast.js

export function useToast() {
  const toastEl = document.getElementById('toast-container') || createContainer();

  const show = (message, type = 'info') => {
    const toastApp = document.createElement('div');
    toastApp.className = `toast toast-${type}`;
    toastApp.textContent = message;
    toastEl.appendChild(toastApp);

    setTimeout(() => {
      toastApp.classList.add('toast-hide');
      setTimeout(() => toastApp.remove(), 300);
    }, 3000);
  };

  const success = (message) => show(message, 'success');
  const error = (message) => show(message, 'error');
  const warning = (message) => show(message, 'warning');
  const info = (message) => show(message, 'info');

  return { show, success, error, warning, info };
}

function createContainer() {
  const container = document.createElement('div');
  container.id = 'toast-container';
  container.className = 'fixed top-4 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-2';
  document.body.appendChild(container);

  // 添加 Toast 样式
  if (!document.getElementById('toast-styles')) {
    const style = document.createElement('style');
    style.id = 'toast-styles';
    style.textContent = `
      .toast {
        padding: 12px 24px;
        border-radius: 8px;
        color: white;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        transition: all 0.3s ease;
        animation: toast-in 0.3s ease;
      }
      .toast-success { background-color: #10b981; }
      .toast-error { background-color: #ef4444; }
      .toast-warning { background-color: #f59e0b; }
      .toast-info { background-color: #3b82f6; }
      .toast-hide { opacity: 0; transform: translateY(-20px); }
      @keyframes toast-in {
        from { opacity: 0; transform: translateY(-20px); }
        to { opacity: 1; transform: translateY(0); }
      }
    `;
    document.head.appendChild(style);
  }

  return container;
}