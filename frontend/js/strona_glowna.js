document.querySelectorAll('[data-action="logout"]').forEach(button => {
    button.addEventListener('click', logout);
});
document.getElementById('user-profile').addEventListener('click', toggleMenu);
document.querySelector('.nav-toggle').addEventListener('click', () => toggleNavigation());
document.getElementById('toggle-navigation').addEventListener('click', () => toggleNavigation(false));

const API_URL = '/api';

        // Sprawdź czy użytkownik jest zalogowany
        async function checkAuth() {
            const token = localStorage.getItem('access_token');
            const email = localStorage.getItem('user_email');

            if (!token || !email) {
                // Nie zalogowany - przekieruj do logowania
                window.location.href = 'logowanie/index.html';
                return;
            }

            try {
                // Sprawdź czy token jest ważny
                const response = await fetch(`${API_URL}/me`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                
                if (response.ok) {
                    // Sprawdź czy odpowiedź ma treść przed parsowaniem JSON
                    let userData;
                    const contentType = response.headers.get("content-type");
                    if (contentType && contentType.includes("application/json")) {
                        const text = await response.text();
                        if (text) {
                            userData = JSON.parse(text);
                        } else {
                            userData = {};
                        }
                    } else {
                        userData = {};
                    }
                    
                    // Sprawdź czy użytkownik ma awatar - jeśli nie, przekieruj do kreatora
                    if (!userData.avatar) {
                        window.location.href = 'wybor awatara/index.html?new=true';
                        return;
                    }
                    
                    // Zalogowany - pokaż profil
                    document.getElementById('user-profile').classList.add('logged-in');
                    document.getElementById('profile-email').textContent = userData.email;
                    
                    // Ustaw inicjał użytkownika
                    const initial = userData.username ? userData.username[0].toUpperCase() : userData.email[0].toUpperCase();
                    document.getElementById('profile-icon').textContent = initial;

                    try {
                        const resumableResponse = await fetch(`${API_URL}/game-sessions/resumable`, {
                            headers: { 'Authorization': `Bearer ${token}` }
                        });
                        if (resumableResponse.ok) {
                            const resumableGame = await resumableResponse.json();
                            if (resumableGame.invitation_id) {
                                const resumeButton = document.getElementById('resume-game-btn');
                                resumeButton.href = `plansza/index.html?invite_accepted=${encodeURIComponent(resumableGame.invitation_id)}&resume=1`;
                                resumeButton.hidden = false;
                                document.getElementById('play-game-label').textContent = 'NOWA GRA';
                            }
                        }
                    } catch (error) {
                        console.error('Błąd sprawdzania zapisanej gry:', error);
                    }
                } else {
                    // Token nieważny - przekieruj do logowania
                    localStorage.removeItem('access_token');
                    localStorage.removeItem('user_email');
                    window.location.href = 'logowanie/index.html';
                }
            } catch (error) {
                console.error('Błąd sprawdzania autoryzacji:', error);
                // Błąd - przekieruj do logowania
                localStorage.removeItem('access_token');
                localStorage.removeItem('user_email');
                window.location.href = 'logowanie/index.html';
            }
        }

        // Toggle menu
        function toggleMenu() {
            const menu = document.getElementById('profile-menu');
            menu.classList.toggle('show');
        }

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
            if (isOpen) {
                menu.querySelector('a').focus();
            } else if (menu.contains(document.activeElement)) {
                toggle.focus();
            }
        }

        document.querySelectorAll('#mobile-navigation .nav-links a').forEach(function(link) {
            link.addEventListener('click', function() {
                toggleNavigation(false);
            });
        });

        document.addEventListener('keydown', function(event) {
            if (event.key === 'Escape' && document.querySelector('.nav-toggle').getAttribute('aria-expanded') === 'true') {
                toggleNavigation(false);
                document.querySelector('.nav-toggle').focus();
            }
        });

        // Zamknij menu po kliknięciu poza nim
        document.addEventListener('click', function(e) {
            const menu = document.getElementById('profile-menu');
            const profile = document.getElementById('user-profile');
            if (!profile.contains(e.target) && menu.classList.contains('show')) {
                menu.classList.remove('show');
            }
        });

        // Wyloguj
        function logout() {
            localStorage.removeItem('access_token');
            localStorage.removeItem('user_email');
            window.location.reload();
        }

        // Sprawdź autoryzację przy załadowaniu strony
        checkAuth();