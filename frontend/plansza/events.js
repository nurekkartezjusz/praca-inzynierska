// Obsługa kliknięć oznaczonych data-action (zamiast inline onclick, który blokuje CSP).
document.addEventListener('click', function (event) {
    var element = event.target.closest('[data-action]');
    if (!element) return;

    var action = element.dataset.action;
    var arg = element.dataset.arg;

    if (action === 'navigate') {
        window.location.href = arg;
    } else if (action === 'reload') {
        window.location.reload();
    } else if (typeof window[action] === 'function') {
        if (arg === undefined) {
            window[action]();
        } else {
            window[action](arg);
        }
    }
});
