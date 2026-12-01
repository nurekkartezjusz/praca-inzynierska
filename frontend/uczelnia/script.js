const tabs = document.querySelectorAll('.info-tab');
        const panels = document.querySelectorAll('.info-tab-panel');
        tabs.forEach(tab => {
            tab.addEventListener('click', () => {
                const selectedTab = tab.dataset.tab;
                tabs.forEach(item => {
                    item.classList.remove('is-active');
                });
                panels.forEach(panel => {
                    panel.classList.remove('is-active');
                });
                tab.classList.add('is-active');
                document
                    .getElementById(selectedTab + '-panel')
                    .classList.add('is-active');
            });
        });

        function toggleNavigation(forceOpen) {
            const toggle = document.querySelector('.nav-toggle');
            const menu = document.getElementById('mobile-navigation');
            const backdrop = document.querySelector('.nav-backdrop');
            const isOpen = forceOpen ?? toggle.getAttribute('aria-expanded') !== 'true';
            toggle.setAttribute('aria-expanded', String(isOpen));
            toggle.setAttribute('aria-label', isOpen ? 'Zamknij menu' : 'Otwórz menu');
            menu.setAttribute('aria-hidden', String(!isOpen));
            menu.classList.toggle('is-open', isOpen);
            backdrop.classList.toggle('is-open', isOpen);
            document.body.classList.toggle('nav-open', isOpen);
            if (isOpen) menu.querySelector('a').focus();
            else if (menu.contains(document.activeElement)) toggle.focus();
        }

        document.querySelectorAll('#mobile-navigation .nav-links a').forEach(function(link) {
            link.addEventListener('click', function() { toggleNavigation(false); });
        });
        document.addEventListener('keydown', function(event) {
            if (event.key === 'Escape' && document.querySelector('.nav-toggle').getAttribute('aria-expanded') === 'true') {
                toggleNavigation(false);
            }
        });

        function logout() {
            localStorage.removeItem('access_token');
            localStorage.removeItem('user_email');
            window.location.href = '/logowanie/';
        }

document.addEventListener('click', function (event) {
    const element = event.target.closest('[data-action]');
    if (!element) return;
    const action = element.dataset.action;
    if (action === 'navigate') {
        window.location.href = element.dataset.arg;
    } else if (typeof window[action] === 'function') {
        window[action]();
    }
});

document.querySelector('.nav-backdrop').addEventListener('click', function () {
    toggleNavigation(false);
});