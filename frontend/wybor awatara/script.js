const config = {
    skora: 3,
    usta: 6,
    oczy: 4,
    wlosy: 6,
    koszulka: 3,
    spodnie: 3
};
const colors = {
    wlosy: ["czarne", "blond", "braz"],
    koszulka: ["czarna", "czerwona", "niebieska", "zielona", "biala", "rozowa"],
    spodnie: ["czarne", "biale", "szare", "niebieskie"]
};
const state = {
    skora: 1,
    usta: 1,
    oczy: 1,
    wlosy: 1,
    wlosyColorIndex: 0,
    koszulka: 1,
    koszulkaColorIndex: 0,
    spodnie: 1,
    spodnieColorIndex: 0
};
let avatarReady = false;

function prev(part) {
    changeStyle(part, -1);
}
function next(part) {
    changeStyle(part, 1);
}
function prevColor(part) {
    changeColor(part, -1);
}
function nextColor(part) {
    changeColor(part, 1);
}
function changeStyle(part, direction) {
    state[part] += direction;
    if (state[part] > config[part]) state[part] = 1;
    if (state[part] < 1) state[part] = config[part];
    update(part);
}
function changeColor(part, direction) {
    const colorKey = part + "ColorIndex";
    const availableColors = colors[part];
    state[colorKey] += direction;
    if (state[colorKey] >= availableColors.length) state[colorKey] = 0;
    if (state[colorKey] < 0) state[colorKey] = availableColors.length - 1;
    update(part);
}
function update(part) {
    const img = document.getElementById(part);
    let path = "";
    if (colors[part]) {
        const styleNum = state[part];
        const color = colors[part][state[part + "ColorIndex"]];
        path = `img/${part}/${part}${styleNum}_${color}.png`;
    } else {
        path = `img/${part}/${part}${state[part]}.png`;
    }
    img.src = path;
}
window.onload = async () => {
    ["skora", "usta", "oczy", "wlosy", "koszulka", "spodnie"].forEach(update);
    
    const urlParams = new URLSearchParams(window.location.search);
    const isNewUser = urlParams.get('new') === 'true';

    const closeBtn = document.getElementById('close-btn');
    if (isNewUser && closeBtn) {
        closeBtn.style.display = 'none';
        avatarReady = true;
        return;
    }

    const token = localStorage.getItem('access_token');
    if (!token) {
        showError('Musisz być zalogowany, aby zmienić awatara.');
        return;
    }

    try {
        const response = await fetch('/api/me', {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!response.ok) {
            showError('Nie udało się wczytać awatara.');
            return;
        }

        const userData = await response.json();
        if (userData.avatar) {
            const savedAvatar = typeof userData.avatar === 'string'
                ? JSON.parse(userData.avatar)
                : userData.avatar;

            if (!savedAvatar || typeof savedAvatar !== 'object' || Array.isArray(savedAvatar)) {
                throw new Error('Nieprawidłowy format zapisanego awatara.');
            }

            Object.keys(state).forEach((part) => {
                if (Object.prototype.hasOwnProperty.call(savedAvatar, part)) {
                    state[part] = savedAvatar[part];
                }
            });
            ["skora", "usta", "oczy", "wlosy", "koszulka", "spodnie"].forEach(update);
        }

        avatarReady = true;
    } catch (error) {
        console.error("Błąd wczytywania awatara:", error);
        showError('Nie udało się wczytać awatara.');
    }
};

async function startGame() {
    if (!avatarReady) {
        showError('Poczekaj, aż awatar zostanie wczytany.');
        return;
    }

    const API_URL = '/api';
    const token = localStorage.getItem('access_token');

    if (!token) {
        alert("Musisz być zalogowany!");
        window.location.href = '../logowanie/index.html';
        return;
    }

    try {
        // Zapisz awatar do bazy
        const response = await fetch(`${API_URL}/avatar`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                avatar: JSON.stringify(state)
            })
        });

        if (response.ok) {
            showSuccess('Awatar zapisany pomyślnie!');
            
            // Sprawdź czy to nowy użytkownik
            const urlParams = new URLSearchParams(window.location.search);
            const isNewUser = urlParams.get('new') === 'true';
            
            setTimeout(() => {
                // Nowy użytkownik -> strona główna, istniejący -> profil
                window.location.href = isNewUser ? '../index.html' : '../statystyki/index.html';
            }, 1500);
        } else {
            showError('Błąd zapisywania awatara');
        }
    } catch (error) {
        console.error("Błąd:", error);
        showError('Błąd połączenia z serwerem');
    }
}

document.addEventListener('click', function (event) {
    const element = event.target.closest('[data-action]');
    if (!element) return;
    const action = element.dataset.action;
    const arg = element.dataset.arg;
    if (action === 'navigate') {
        window.location.href = arg;
    } else if (typeof window[action] === 'function') {
        window[action](arg);
    }
});
