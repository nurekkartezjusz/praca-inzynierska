const API_URL = '/api';
const AVATAR_COLORS = {
    wlosy: ["czarne", "blond", "braz"],
    koszulka: ["czarna", "czerwona", "niebieska", "zielona", "biala", "rozowa"],
    spodnie: ["czarne", "biale", "szare", "niebieskie"]
};
const AVATAR_STYLE_LIMITS = {
    skora: 3,
    usta: 6,
    oczy: 4,
    wlosy: 6,
    koszulka: 3
};
let loadedFriends = [];
let currentUserAvatar = parseAvatarState({});
let selectedFriendUsername = null;

// Bezpieczne parsowanie JSON z odpowiedzi
async function safeJsonParse(response) {
    const contentType = response.headers.get("content-type");
    if (contentType && contentType.includes("application/json")) {
        const text = await response.text();
        if (text) {
            return JSON.parse(text);
        }
    }
    return {};
}

function renderFriendsList() {
    const friendsDiv = document.getElementById('friendsList');
    const query = document.getElementById('friendFilter').value.trim().toLocaleLowerCase();
    const filteredFriends = loadedFriends.map((friend, index) => ({ friend, index })).filter(({ friend }) =>
        friend.username.toLocaleLowerCase().includes(query)
    );

    renderRestingAvatar();

    if (filteredFriends.length === 0) {
        friendsDiv.innerHTML = query
            ? '<div class="empty-state">Nie znaleziono znajomych</div>'
            : '<div class="empty-state">Nie masz jeszcze znajomych. Użyj wyszukiwarki w zakładce „Szukaj i zaproszenia” </div>';
        return;
    }

    friendsDiv.innerHTML = filteredFriends
        .map(({ friend, index }) => createUserCard(friend, 'friend', index))
        .join('');
}

function updateInvitationTabCount() {
    const friendRequests = Number(document.getElementById('requestCount').textContent) || 0;
    const gameInvitations = Number(document.getElementById('gameInvitationCount').textContent) || 0;
    const pendingCount = friendRequests + gameInvitations;
    const countBadge = document.getElementById('pendingInvitationCount');
    countBadge.textContent = pendingCount;
    countBadge.hidden = pendingCount === 0;
}

// Sprawdź czy użytkownik jest zalogowany
function checkAuth() {
    const token = localStorage.getItem('access_token');
    if (!token) {
        window.location.href = '/logowanie/';
    }
    return token;
}

// Pobierz token
function getToken() {
    return localStorage.getItem('access_token');
}

// Wyloguj
function logout() {
    localStorage.removeItem('access_token');
    localStorage.removeItem('user_email');
    showToast('Wylogowano pomyślnie', 'success');
    setTimeout(() => {
        window.location.href = '/logowanie/';
    }, 1000);
}

// Pobierz inicjały użytkownika
function getInitials(username) {
    return (username || '').substring(0, 2).toUpperCase();
}

function createAvatarPreview(user) {
    let avatarState = user.avatar;
    if (!avatarState) {
        return `<div class="avatar-preview">${getInitials(user.username)}</div>`;
    }

    try {
        if (typeof avatarState === 'string') {
            avatarState = JSON.parse(avatarState);
        }
    } catch (error) {
        return `<div class="avatar-preview">${getInitials(user.username)}</div>`;
    }

    if (!avatarState || typeof avatarState !== 'object' || Array.isArray(avatarState)) {
        return `<div class="avatar-preview">${getInitials(user.username)}</div>`;
    }

    const defaults = {
        skora: 1,
        usta: 1,
        oczy: 1,
        wlosy: 1,
        wlosyColorIndex: 0,
        koszulka: 1,
        koszulkaColorIndex: 0
    };
    avatarState = { ...defaults, ...avatarState };

    if (Object.keys(AVATAR_STYLE_LIMITS).some(part =>
        !Number.isInteger(avatarState[part]) ||
        avatarState[part] < 1 ||
        avatarState[part] > AVATAR_STYLE_LIMITS[part]
    )) {
        return `<div class="avatar-preview">${getInitials(user.username)}</div>`;
    }

    const previewLayers = ["skora", "usta", "oczy", "wlosy", "koszulka"].map(part => {
        let filename = `${part}${avatarState[part]}`;
        if (AVATAR_COLORS[part]) {
            const colorIndex = avatarState[`${part}ColorIndex`];
            const color = AVATAR_COLORS[part][colorIndex];
            if (!color) {
                return null;
            }
            filename += `_${color}`;
        }

        return `<img class="layer" src="../wybor%20awatara/img/${part}/${filename}.png" alt="">`;
    });

    if (previewLayers.includes(null)) {
        return `<div class="avatar-preview">${getInitials(user.username)}</div>`;
    }

    return `<div class="avatar-preview avatar-preview-face" role="img" aria-label="Awatar użytkownika">${previewLayers.join('')}</div>`;
}

function parseAvatarState(avatarState) {
    if (typeof avatarState === 'string') {
        try {
            avatarState = JSON.parse(avatarState);
        } catch (error) {
            return null;
        }
    }

    if (!avatarState || typeof avatarState !== 'object' || Array.isArray(avatarState)) {
        return null;
    }

    const defaults = {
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
    const state = { ...defaults, ...avatarState };
    const limits = { ...AVATAR_STYLE_LIMITS, spodnie: 3 };

    if (Object.keys(limits).some(part =>
        !Number.isInteger(state[part]) || state[part] < 1 || state[part] > limits[part]
    )) {
        return null;
    }

    if (Object.keys(AVATAR_COLORS).some(part => {
        const colorIndex = state[`${part}ColorIndex`];
        return !Number.isInteger(colorIndex) || colorIndex < 0 || colorIndex >= AVATAR_COLORS[part].length;
    })) {
        return null;
    }

    return state;
}

function renderAvatar(avatarState) {
    if (!avatarState) return;

    ["skora", "usta", "oczy", "wlosy", "koszulka", "spodnie"].forEach(part => {
        const image = document.getElementById(`friend-avatar-${part}`);
        const colorOptions = AVATAR_COLORS[part];
        let filename = `${part}${avatarState[part]}`;

        if (colorOptions) {
            const color = colorOptions[avatarState[`${part}ColorIndex`]] || colorOptions[0];
            filename += `_${color}`;
        }

        const src = `../wybor%20awatara/img/${part}/${filename}.png`;
        if (image.getAttribute('src') !== src) {
            image.src = src;
        }
    });
}

function renderRestingAvatar() {
    const selectedFriend = loadedFriends.find(friend => friend.username === selectedFriendUsername);
    renderAvatar(selectedFriend
        ? parseAvatarState(selectedFriend.avatar) || currentUserAvatar
        : currentUserAvatar);
}

function renderOwnAvatar(avatarState) {
    const parsedAvatar = parseAvatarState(avatarState);
    currentUserAvatar = parsedAvatar || parseAvatarState({});
    renderRestingAvatar();
}

async function loadCurrentUser() {
    try {
        const response = await fetch(`${API_URL}/me`, {
            headers: { 'Authorization': `Bearer ${getToken()}` }
        });

        if (!response.ok) {
            throw new Error('Błąd pobierania profilu');
        }

        const user = await safeJsonParse(response);
        renderOwnAvatar(user.avatar);
    } catch (error) {
        console.error('Błąd pobierania profilu:', error);
        showToast('Nie udało się pobrać awatara gracza', 'error');
    }
}

// Wyszukaj użytkowników
async function searchUsers() {
    const query = document.getElementById('searchInput').value.trim();
    const resultsDiv = document.getElementById('searchResults');
    
    if (query.length === 0) {
        resultsDiv.innerHTML = '';
        return;
    }

    if (query.length < 2) {
        resultsDiv.innerHTML = '<div class="empty-state">Wpisz co najmniej 2 znaki</div>';
        return;
    }

    try {
        const token = getToken();
        const response = await fetch(`${API_URL}/users/search?query=${encodeURIComponent(query)}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (!response.ok) {
            throw new Error('Błąd wyszukiwania');
        }

        const users = await safeJsonParse(response);
        
        if (users.length === 0) {
            resultsDiv.innerHTML = '<div class="empty-state">Nie znaleziono użytkowników</div>';
            return;
        }

        resultsDiv.innerHTML = users.map(user => createUserCard(user, 'search')).join('');
    } catch (error) {
        console.error('Błąd:', error);
        showToast('Błąd wyszukiwania użytkowników', 'error');
    }
}

// Pobierz zaproszenia
async function loadFriendRequests() {
    try {
        const token = getToken();
        const response = await fetch(`${API_URL}/friends/requests`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (!response.ok) {
            throw new Error('Błąd pobierania zaproszeń');
        }

        const requests = await safeJsonParse(response);
        const requestsDiv = document.getElementById('friendRequests');
        const countSpan = document.getElementById('requestCount');
        
        countSpan.textContent = requests.length;
        updateInvitationTabCount();

        if (requests.length === 0) {
            requestsDiv.innerHTML = '<div class="empty-state">Brak nowych zaproszeń</div>';
            return;
        }

        requestsDiv.innerHTML = requests.map(req => {
            const user = {
                ...req.requester,
                friendship_id: req.friendship_id,
                friendship_status: 'pending_received'
            };
            return createUserCard(user, 'request');
        }).join('');
    } catch (error) {
        console.error('Błąd:', error);
        showToast('Błąd pobierania zaproszeń', 'error');
    }
}

// Pobierz listę znajomych
async function loadFriends() {
    try {
        const token = getToken();
        const response = await fetch(`${API_URL}/friends`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (!response.ok) {
            throw new Error('Błąd pobierania znajomych');
        }

        const friends = await safeJsonParse(response);
        const friendsDiv = document.getElementById('friendsList');
        const countSpan = document.getElementById('friendCount');
        loadedFriends = friends;
        if (selectedFriendUsername && !loadedFriends.some(friend => friend.username === selectedFriendUsername)) {
            selectedFriendUsername = null;
        }
        countSpan.textContent = friends.length;

        if (friends.length === 0) {
            friendsDiv.innerHTML = '<div class="empty-state">Nie masz jeszcze znajomych. Użyj wyszukiwarki w zakładce „Szukaj i zaproszenia”</div>';
            renderRestingAvatar();
            return;
        }

        renderFriendsList();
    } catch (error) {
        console.error('Błąd:', error);
        showToast('Błąd pobierania znajomych', 'error');
    }
}

// Stwórz kartę użytkownika
function escapeAttr(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function createUserCard(user, type, friendIndex) {
    let actions = '';
    let status = '';
    const uname = escapeAttr(user.username);

    if (type === 'search') {
        switch (user.friendship_status) {
            case 'none':
                actions = `<button class="btn-success" data-action="sendFriendRequest" data-username="${uname}">Dodaj do znajomych</button>`;
                break;
            case 'pending_sent':
                status = '<span class="status pending">Wysłano zaproszenie</span>';
                break;
            case 'pending_received':
                actions = `
                    <button class="btn-success" data-action="acceptFriendRequest" data-id="${user.friendship_id}">Zaakceptuj</button>
                    <button class="btn-danger-small" data-action="rejectFriendRequest" data-id="${user.friendship_id}">Odrzuć</button>
                `;
                break;
            case 'friends':
                actions = `<button class="btn-danger-small" data-action="removeFriend" data-id="${user.friendship_id}" data-username="${uname}">Usuń</button>`;
                break;
        }
    } else if (type === 'request') {
        actions = `
            <button class="btn-success" data-action="acceptFriendRequest" data-id="${user.friendship_id}">Zaakceptuj</button>
            <button class="btn-danger-small" data-action="rejectFriendRequest" data-id="${user.friendship_id}">Odrzuć</button>
        `;
    } else if (type === 'friend') {
        actions = `
            <button class="btn-invite-game" data-action="inviteToGame" data-username="${uname}">Zaproś do gry</button>
            <button class="btn-danger-small" data-action="removeFriend" data-id="${user.friendship_id}" data-username="${uname}">Usuń</button>
        `;
    }

    return `
        <div class="user-card${type === 'friend' ? ` user-card--friend${selectedFriendUsername === user.username ? ' is-selected' : ''}` : ''}"${type === 'friend' ? ` data-friend-index="${friendIndex}"` : ''}>
            <div class="user-info">
                ${createAvatarPreview(user)}
                <div class="user-details">
                    <div class="username">${user.username}</div>
                    ${status}
                </div>
            </div>
            <div class="user-actions">
                ${actions}
            </div>
        </div>
    `;
}

// Wyślij zaproszenie
async function sendFriendRequest(username) {
    try {
        const token = getToken();
        const response = await fetch(`${API_URL}/friends/request`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                addressee_username: username
            })
        });

        const data = await safeJsonParse(response);

        if (!response.ok) {
            throw new Error(data.detail || 'Błąd wysyłania zaproszenia');
        }

        showToast(`Wysłano zaproszenie do ${username}`, 'success');
        searchUsers(); // Odśwież wyniki wyszukiwania
    } catch (error) {
        console.error('Błąd:', error);
        showToast(error.message, 'error');
    }
}

// Zaakceptuj zaproszenie
async function acceptFriendRequest(friendshipId) {
    try {
        const token = getToken();
        const response = await fetch(`${API_URL}/friends/accept/${friendshipId}`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}` }
        });

        const data = await safeJsonParse(response);

        if (!response.ok) {
            throw new Error(data.detail || 'Błąd akceptowania zaproszenia');
        }

        showToast(data.message, 'success');
        loadFriendRequests();
        loadFriends();
        searchUsers(); // Odśwież wyniki jeśli są
    } catch (error) {
        console.error('Błąd:', error);
        showToast(error.message, 'error');
    }
}

// Odrzuć zaproszenie
async function rejectFriendRequest(friendshipId) {
    try {
        const token = getToken();
        const response = await fetch(`${API_URL}/friends/reject/${friendshipId}`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}` }
        });

        const data = await safeJsonParse(response);

        if (!response.ok) {
            throw new Error(data.detail || 'Błąd odrzucania zaproszenia');
        }

        showToast(data.message, 'success');
        loadFriendRequests();
        searchUsers(); // Odśwież wyniki jeśli są
    } catch (error) {
        console.error('Błąd:', error);
        showToast(error.message, 'error');
    }
}

// Zmienna przechowująca użytkownika do zaproszenia
let currentInvitedUser = null;

// Zaproś znajomego do gry - otwórz modal
function inviteToGame(username) {
    currentInvitedUser = username;
    document.getElementById('invitedUsername').textContent = username;
    const modal = document.getElementById('gameModal');
    modal.style.display = 'flex';
    modal.classList.add('show');
}

// Zamknij modal wyboru gry
function closeGameModal() {
    const modal = document.getElementById('gameModal');
    modal.classList.remove('show');
    setTimeout(() => {
        modal.style.display = 'none';
    }, 300);
    currentInvitedUser = null;
}

// Wybierz grę i wyślij zaproszenie
async function selectGame(game) {
    if (!currentInvitedUser) return;
    
    const gameNames = {
        'wielka-studencka-batalla': 'Wielka Studencka Batalla'
    };
    
    try {
        const token = getToken();
        const response = await fetch(`${API_URL}/game-invitations/send`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                invitee_username: currentInvitedUser,
                game_type: game
            })
        });

        const data = await safeJsonParse(response);

        if (!response.ok) {
            throw new Error(data.detail || 'Błąd wysyłania zaproszenia');
        }

        showToast(`Zaproszenie do gry "${gameNames[game]}" zostało wysłane do ${currentInvitedUser}! Przejdź do planszy...`, 'success');
        closeGameModal();
        
        if (game === 'wielka-studencka-batalla') {
            setTimeout(() => {
                window.location.href = '/plansza/';
            }, 1000);
        } else {
            loadGameInvitations(); // Odśwież listę zaproszeń
        }
    } catch (error) {
        console.error('Błąd:', error);
        showToast(error.message, 'error');
        closeGameModal();
    }
}

// Usuń znajomego
async function removeFriend(friendshipId, username) {
    if (!confirm(`Czy na pewno chcesz usunąć ${username} ze znajomych?`)) {
        return;
    }

    try {
        const token = getToken();
        const response = await fetch(`${API_URL}/friends/${friendshipId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });

        const data = await safeJsonParse(response);

        if (!response.ok) {
            throw new Error(data.detail || 'Błąd usuwania znajomego');
        }

        showToast(data.message, 'success');
        loadFriends();
        searchUsers(); // Odśwież wyniki jeśli są
    } catch (error) {
        console.error('Błąd:', error);
        showToast(error.message, 'error');
    }
}

// ============================================
// Zaproszenia do gier
// ============================================

// Pobierz otrzymane zaproszenia do gier
async function loadGameInvitations() {
    try {
        const token = getToken();
        const response = await fetch(`${API_URL}/game-invitations/received`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (!response.ok) {
            throw new Error('Błąd pobierania zaproszeń do gier');
        }

        const invitations = await safeJsonParse(response);
        const invitationsDiv = document.getElementById('gameInvitations');
        const countSpan = document.getElementById('gameInvitationCount');
        
        if (countSpan) {
            countSpan.textContent = invitations.length;
            updateInvitationTabCount();
        }

        if (!invitationsDiv) return;

        if (invitations.length === 0) {
            invitationsDiv.innerHTML = '<div class="empty-state">Brak zaproszeń do gier</div>';
            return;
        }

        const gameNames = {
            'wielka-studencka-batalla': 'Wielka Studencka Batalla'
        };

        invitationsDiv.innerHTML = invitations.map(inv => {
            return `
                <div class="user-card game-invitation-card">
                    <div class="user-info">
                        ${createAvatarPreview(inv.inviter)}
                        <div class="user-details">
                            <div class="username">${inv.inviter.username}</div>
                            <div class="game-type">zaprasza Cię do gry: <strong>${gameNames[inv.game_type]}</strong></div>
                            <div class="invitation-time">${formatTime(inv.created_at)}</div>
                        </div>
                    </div>
                    <div class="user-actions">
                        <button class="btn-success" data-action="acceptGameInvitation" data-id="${inv.id}" data-game="${escapeAttr(inv.game_type)}">Zagraj</button>
                        <button class="btn-danger-small" data-action="declineGameInvitation" data-id="${inv.id}">Odrzuć</button>
                    </div>
                </div>
            `;
        }).join('');
    } catch (error) {
        console.error('Błąd:', error);
        showToast('Błąd pobierania zaproszeń do gier', 'error');
    }
}

// Formatuj czas
function formatTime(timestamp) {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    
    if (diffMins < 1) return 'Teraz';
    if (diffMins < 60) return `${diffMins} min temu`;
    
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours} godz. temu`;
    
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays} dni temu`;
}

// Zaakceptuj zaproszenie do gry
async function acceptGameInvitation(invitationId, gameType) {
    try {
        const token = getToken();
        const response = await fetch(`${API_URL}/game-invitations/accept/${invitationId}`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}` }
        });

        const data = await safeJsonParse(response);

        if (!response.ok) {
            throw new Error(data.detail || 'Błąd akceptowania zaproszenia');
        }

        showToast(`Zaproszenie zaakceptowane! Przechodzę do gry...`, 'success');
        
        // Przekieruj do odpowiedniej gry
         const gameUrls = {
    'wielka-studencka-batalla': '/plansza/?invite_accepted=' + (data.room_id || invitationId)
    };
        
        setTimeout(() => {
            window.location.href = gameUrls[gameType] || '/plansza/';
        }, 1500);
    } catch (error) {
        console.error('Błąd:', error);
        showToast(error.message, 'error');
    }
}

// Odrzuć zaproszenie do gry
async function declineGameInvitation(invitationId) {
    try {
        const token = getToken();
        const response = await fetch(`${API_URL}/game-invitations/decline/${invitationId}`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}` }
        });

        const data = await safeJsonParse(response);

        if (!response.ok) {
            throw new Error(data.detail || 'Błąd odrzucania zaproszenia');
        }

        showToast(data.message, 'success');
        loadGameInvitations();
    } catch (error) {
        console.error('Błąd:', error);
        showToast(error.message, 'error');
    }
}

// Wyszukiwanie na Enter
document.getElementById('searchInput').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        searchUsers();
    }
});

// Wyszukiwanie w czasie rzeczywistym (debounce)
let searchTimeout;
document.getElementById('searchInput').addEventListener('input', (e) => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
        searchUsers();
    }, 500);
});

document.getElementById('friendFilter').addEventListener('input', renderFriendsList);

const friendsList = document.getElementById('friendsList');
friendsList.addEventListener('pointerover', event => {
    const card = event.target.closest('.user-card--friend');
    if (!card || card.contains(event.relatedTarget)) return;

    const friend = loadedFriends[Number(card.dataset.friendIndex)];
    if (friend) {
        renderAvatar(parseAvatarState(friend.avatar) || currentUserAvatar);
    }
});
friendsList.addEventListener('pointerout', event => {
    const card = event.target.closest('.user-card--friend');
    if (!card || card.contains(event.relatedTarget)) return;

    const nextCard = event.relatedTarget && event.relatedTarget.closest
        ? event.relatedTarget.closest('.user-card--friend')
        : null;
    if (!nextCard) {
        renderRestingAvatar();
    }
});
friendsList.addEventListener('click', event => {
    if (event.target.closest('button, a, input')) return;

    const card = event.target.closest('.user-card--friend');
    if (!card) return;

    const friend = loadedFriends[Number(card.dataset.friendIndex)];
    if (!friend) return;

    selectedFriendUsername = selectedFriendUsername === friend.username ? null : friend.username;
    friendsList.querySelectorAll('.user-card--friend').forEach(friendCard => {
        friendCard.classList.toggle('is-selected', friendCard === card && selectedFriendUsername !== null);
    });
    renderAvatar(parseAvatarState(friend.avatar) || currentUserAvatar);
});

// Inicjalizacja
checkAuth();
loadCurrentUser();
loadFriendRequests();
loadFriends();
loadGameInvitations();

// Auto-odświeżanie zaproszeń co 30 sekund
setInterval(() => {
    loadGameInvitations();
}, 30000);

// Zamknij modal po kliknięciu poza nim
window.onclick = function(event) {
    const modal = document.getElementById('gameModal');
    if (event.target === modal) {
        closeGameModal();
    }
};

function switchFriendsTab(tabName, focusTab) {
    document.querySelectorAll('.friends-tab').forEach(function(tab) {
        var isSelected = tab.dataset.friendsTab === tabName;
        tab.setAttribute('aria-selected', String(isSelected));
        tab.tabIndex = isSelected ? 0 : -1;
        if (isSelected && focusTab) tab.focus();
    });
    document.querySelectorAll('.friends-panel').forEach(function(panel) {
        var isActive = panel.id === tabName + '-panel';
        panel.classList.toggle('is-active', isActive);
        panel.setAttribute('aria-hidden', String(!isActive));
        if (isActive) panel.removeAttribute('inert');
        else panel.setAttribute('inert', '');
    });
}

document.querySelectorAll('.friends-tab').forEach(function(tab) {
    tab.addEventListener('click', function() {
        switchFriendsTab(tab.dataset.friendsTab, false);
    });
    tab.addEventListener('keydown', function(event) {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        switchFriendsTab(tab.dataset.friendsTab === 'friends' ? 'discover' : 'friends', true);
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

document.querySelector('.nav-backdrop').addEventListener('click', function() {
    toggleNavigation(false);
});

// Obsługa przycisków z data-action (także tych tworzonych dynamicznie w script.js)
document.addEventListener('click', function(event) {
    const element = event.target.closest('[data-action]');
    if (!element) return;

    const data = element.dataset;
    if (typeof window[data.action] !== 'function') return;

    const args = [];
    if (data.id !== undefined) args.push(Number(data.id));
    if (data.username !== undefined) args.push(data.username);
    if (data.game !== undefined) args.push(data.game);
    window[data.action](...args);
});
