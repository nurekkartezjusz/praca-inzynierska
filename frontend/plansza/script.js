// Funkcja do przełączania pełnego ekranu dla całej planszy
function toggleBoardFullscreen() {
  const elem = document.documentElement;
  const btn = document.getElementById("fullscreen-btn");

  if (!document.fullscreenElement) {
    // Wejdź w pełny ekran
    if (elem.requestFullscreen) {
      elem.requestFullscreen();
    } else if (elem.webkitRequestFullscreen) {
      /* Safari */
      elem.webkitRequestFullscreen();
    } else if (elem.msRequestFullscreen) {
      /* IE11 */
      elem.msRequestFullscreen();
    }
  } else {
    // Wyjdź z pełnego ekranu
    if (document.exitFullscreen) {
      document.exitFullscreen();
    } else if (document.webkitExitFullscreen) {
      /* Safari */
      document.webkitExitFullscreen();
    } else if (document.msExitFullscreen) {
      /* IE11 */
      document.msExitFullscreen();
    }
  }
}

// Aktualizuj tekst przycisku pełnego ekranu
document.addEventListener("fullscreenchange", updateFullscreenButton);
document.addEventListener("webkitfullscreenchange", updateFullscreenButton);
document.addEventListener("msfullscreenchange", updateFullscreenButton);

// Aktualizuje napis na przycisku po zmianie trybu pełnoekranowego.
function updateFullscreenButton() {
  const btn = document.getElementById("fullscreen-btn");
  if (document.fullscreenElement) {
    btn.innerHTML = "⛶ Wyjdź";
  } else {
    btn.innerHTML = "⛶ Pełny ekran";
  }
}

// Zamknij modal klawiszem ESC
document.addEventListener("keydown", function (e) {
  if (e.key === "Escape") {
    if (document.getElementById("wait-modal").classList.contains("show")) {
      cancelInvitation();
    }
    if (document.getElementById("fp-modal").classList.contains("show")) {
      closeFriendPicker();
    }
  }
});

// MENU
// Otwiera lub zamyka menu główne.
function toggleMenu() {
  document.getElementById("main-menu").classList.toggle("show");
}

// KARTY WYBORU KLASY
const colors = {
  wlosy: ["czarne", "blond", "braz"],
  koszulka: ["czarna", "czerwona", "niebieska", "zielona", "biala", "rozowa"],
  spodnie: ["czarne", "biale", "szare", "niebieskie"],
};

// Ustawia obrazki warstw awatara i dodatków wybranej klasy.
function renderAvatar(avatarState, container) {
  const parts = ["skora", "usta", "oczy", "wlosy", "koszulka", "spodnie"];

  // Dobiera i ustawia plik graficzny dla każdej części awatara.
  parts.forEach((part) => {
    const img = container.querySelector("." + part);
    if (!img) return;
    let path = "";
    if (colors[part]) {
      const styleNum = avatarState[part];
      const colorIndex = avatarState[part + "ColorIndex"];
      const color = colors[part][colorIndex];

      path = `../wybor%20awatara/img/${part}/${part}${styleNum}_${color}.png`;
    } else {
      path = `../wybor%20awatara/img/${part}/${part}${avatarState[part]}.png`;
    }

    img.src = path;
  });
  if (container.closest("#firstCard")) {
    const hantel = container.querySelector(".hantel");
    if (hantel) {
      hantel.src = "img/hantel.png";
    }
  }
  if (container.closest("#secondCard")) {
    const zzz = container.querySelector(".zzz");
    const babelek = container.querySelector(".babelek");
    const skoraNum = avatarState.skora;
    if (zzz) {
      zzz.src = `img/zzz_skora${skoraNum}.png`;
    }
    if (babelek) {
      babelek.src = "img/babelek.png";
    }
  }
  if (container.closest("#thirdCard")) {
    const okulary = container.querySelector(".okulary");
    if (okulary) {
      okulary.src = "img/okulary.png";
    }
  }
}

var currentUserAvatar = null;

// Odczytuje konfigurację awatara z obiektu lub tekstu JSON.
function parseAvatarState(avatar) {
  if (!avatar) return null;
  try {
    var avatarState = typeof avatar === "string" ? JSON.parse(avatar) : avatar;
    return avatarState &&
      typeof avatarState === "object" &&
      !Array.isArray(avatarState)
      ? avatarState
      : null;
  } catch (error) {
    console.warn("Nie udało się odczytać konfiguracji awatara:", error);
    return null;
  }
}

// Tworzy brakujące warstwy awatara i wypełnia je obrazkami.
function renderAvatarLayers(container, avatarState) {
  // Tworzy element obrazu dla każdej brakującej warstwy.
  ["skora", "usta", "oczy", "wlosy", "koszulka", "spodnie"].forEach((part) => {
    if (!container.querySelector("." + part)) {
      const img = document.createElement("img");
      img.className = "layer " + part;
      container.appendChild(img);
    }
  });
  container.classList.add("avatar-container");
  renderAvatar(avatarState, container);
}

// Awatar na kartach
document.addEventListener("DOMContentLoaded", () => {
  const API_URL = "/api";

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

  // Pobiera awatar zalogowanego użytkownika i aktualizuje jego widoki.
  async function loadAvatarForCard() {
    const token = localStorage.getItem("access_token");
    if (!token) return;

    try {
      const response = await fetch(`${API_URL}/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) return;

      const userData = await safeJsonParse(response);
      if (!userData.avatar) return;

      const avatarState = parseAvatarState(userData.avatar);
      if (!avatarState) return;
      currentUserAvatar = avatarState;

      const containers = document.querySelectorAll(".avatar-container");
      // Ustawia pobrany awatar we wszystkich kontenerach.
      containers.forEach((container) => {
        renderAvatar(avatarState, container);
      });

      if (gameState) {
        placeTokens();
        updateGamePanel();
      }
    } catch (err) {
      console.error("Błąd ładowania awatara:", err);
    }
  }

  loadAvatarForCard();
});

// Obrót kart
document.addEventListener("DOMContentLoaded", () => {
  const containers = document.querySelectorAll(".container");

  // Podłącza obracanie do każdej karty.
  containers.forEach((container) => {
    // Po kliknięciu zmienia stronę karty.
    container.addEventListener("click", () => {
      container.classList.toggle("flipped");
    });
  });
});
// Karuzela kart
// Rezerwuje pustą obsługę załadowania strony dla karuzeli kart.
document.addEventListener("DOMContentLoaded", () => {});

// Tooltip
// Podłącza podpowiedzi i obsługę myszy do kart.
document.addEventListener("DOMContentLoaded", () => {
  const tooltip = document.getElementById("tooltip");
  const containers = document.querySelectorAll(".container");

  // Dodaje zachowanie podpowiedzi do każdej karty.
  containers.forEach((container) => {
    // Pokazuje podpowiedź po najechaniu na kartę.
    container.addEventListener("mouseenter", () => {
      tooltip.textContent = "Kliknij, aby obrócić";
      tooltip.style.opacity = 1;
    });

    // Przesuwa podpowiedź razem ze wskaźnikiem myszy.
    container.addEventListener("mousemove", (e) => {
      tooltip.style.left = e.clientX + 15 + "px";
      tooltip.style.top = e.clientY + 15 + "px";
    });

    // Obsługuje podpowiedź po opuszczeniu karty przez wskaźnik.
    container.addEventListener("mouseleave", () => {
      if (!container.classList.add("clicked")) {
        tooltip.style.opacity = 0;
      }
    });

    // Oznacza kartę jako klikniętą i ukrywa podpowiedź.
    container.addEventListener("click", () => {
      container.classList.add("clicked");
      tooltip.style.opacity = 0;
    });
  });
});

// ==========================================
// WYBÓR OPONENTA + KLASY
// ==========================================
var API_URL = "/api";
var pendingInvitationId = null;
var outgoingPollTimer = null;
var incomingPollTimer = null;
var pendingIncomingId = null;
var incomingRequestInFlight = false;
var incomingPollVersion = 0;
var opponentName = "Bot";

// Zmienne i połączenia dla trybu multiplayer
var isMultiplayer = false;
var isBotGame = false;
var multiplayerInvitationId = null;
var ws = null;
var afkDisconnected = false;
var afkReconnectRequested = false;
var lastAfkGameFinished = false;
var pendingGameActions = [];
var wsReconnectTimer = null;
var wsReconnectAttempt = 0;
var gameSessionVersion = 0;
var gamePhase = "class_selection";
var awaitingSavedSessionCheck = false;
var myPlayerId = 0; // 0 = zapraszający, 1 = zaproszony
var myUserId = null;
var roomPlayers = [];
var playerClasses = {};
var isRoomHost = false;
var lobbyPollTimer = null;
var invitationsBeingCancelled = new Set();
var myUsername = localStorage.getItem("user_username") || null;
var myClass = null;
var opponentClass = null;

// Sprawdza lokalnie (bez zapytania do serwera), czy token JWT już wygasł
function isTokenExpired(token) {
  try {
    var payload = JSON.parse(
      atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")),
    );
    return !payload.exp || payload.exp * 1000 < Date.now();
  } catch (e) {
    return true;
  }
}

function initFirstGameRules() {
  var overlay = document.getElementById("first-game-rules-overlay");
  var loadingMessage = document.getElementById("first-game-rules-loading");
  var bookContent = document.getElementById("first-game-rules-content");
  var bookFrame = document.getElementById("first-game-rules-frame");
  var continueButton = document.getElementById("first-game-rules-continue");
  var statusMessage = document.getElementById("first-game-rules-status");
  if (
    !overlay ||
    !loadingMessage ||
    !bookContent ||
    !bookFrame ||
    !continueButton ||
    !statusMessage
  )
    return;

  var token = localStorage.getItem("access_token");
  var storageKey = "firstGameRulesSeen:guest";

  function showOverlay() {
    overlay.hidden = false;
    document.body.classList.add("first-game-rules-open");
  }

  function hideOverlay() {
    overlay.hidden = true;
    document.body.classList.remove("first-game-rules-open");
  }

  function showBook() {
    loadingMessage.hidden = true;
    bookContent.hidden = false;
    showOverlay();
    if (!bookFrame.getAttribute("src")) {
      bookFrame.setAttribute("src", "../zasady/zasady.html?first-game=1");
    }
    continueButton.focus();
  }

  continueButton.addEventListener("click", function () {
    statusMessage.textContent = "";
    continueButton.disabled = true;

    if (!token) {
      try {
        localStorage.setItem(storageKey, "1");
      } catch (error) {
        console.error("Nie udało się zapisać potwierdzenia zasad:", error);
        window.alert("Nie udało się zapamiętać potwierdzenia na tym urządzeniu.");
      }
      hideOverlay();
      continueButton.disabled = false;
      return;
    }

    return fetch(API_URL + "/rules-seen", {
      method: "POST",
      headers: { Authorization: "Bearer " + token },
    })
      .then(function (response) {
        if (!response.ok) throw new Error("Nie udało się zapisać potwierdzenia zasad");
        hideOverlay();
      })
      .catch(function (error) {
        console.error("Nie udało się zapisać potwierdzenia zasad:", error);
        statusMessage.textContent =
          "Nie udało się zapisać potwierdzenia. Sprawdź połączenie i spróbuj ponownie.";
      })
      .finally(function () {
        continueButton.disabled = false;
      });
  });

  if (!token) {
    try {
      if (localStorage.getItem(storageKey) === "1") return;
    } catch (error) {
      console.error("Nie udało się odczytać zapisu o zasadach:", error);
    }
    showBook();
    return;
  }

  showOverlay();
  fetch(API_URL + "/rules-status", {
    headers: { Authorization: "Bearer " + token },
  })
    .then(function (response) {
      if (!response.ok) throw new Error("Nie udało się sprawdzić statusu zasad");
      return response.json();
    })
    .then(function (status) {
      if (typeof status.show_rules !== "boolean") {
        throw new Error("Odpowiedź statusu zasad jest nieprawidłowa");
      }
      if (status.show_rules) showBook();
      else hideOverlay();
    })
    .catch(function (error) {
      console.error("Nie udało się sprawdzić statusu zasad:", error);
      showBook();
    });
}

document.addEventListener("DOMContentLoaded", initFirstGameRules);

// Podłącza przycisk powrotu do gry po rozłączeniu z powodu bezczynności.
document.addEventListener("DOMContentLoaded", function () {
  document
    .getElementById("afk-return-btn")
    // Wysyła żądanie powrotu albo ponownie łączy z pokojem.
    .addEventListener("click", function () {
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "rejoin_game" }));
        return;
      }

      afkDisconnected = false;
      afkReconnectRequested = true;
      connectWebSocket(multiplayerInvitationId);
    });
});

// Nawiązuje połączenie z pokojem gry i obsługuje wiadomości serwera.
function connectWebSocket(invitationId) {
  if (afkDisconnected) return;
  var token = localStorage.getItem("access_token");
  if (!token) return;

  if (
    ws &&
    (ws.readyState === WebSocket.CONNECTING || ws.readyState === WebSocket.OPEN)
  )
    return;

  if (isTokenExpired(token)) {
    alert("Twoja sesja wygasła. Zaloguj się ponownie, aby zagrać.");
    window.location.href = "../logowanie/index.html";
    return;
  }

  isBotGame = false;
  isMultiplayer = true;
  multiplayerInvitationId = invitationId;
  if (wsReconnectTimer) {
    clearTimeout(wsReconnectTimer);
    wsReconnectTimer = null;
  }

  var protocol = window.location.protocol === "https:" ? "wss" : "ws";
  var url =
    protocol +
    "://" +
    window.location.host +
    "/api/ws/game/" +
    invitationId +
    "?token=" +
    encodeURIComponent(token);
  console.log("connectWebSocket: Creating WebSocket connection to", url);
  var socket = new WebSocket(url);
  ws = socket;

  // Po połączeniu przywraca udział w grze i wysyła oczekujące akcje.
  socket.onopen = function () {
    console.log("WebSocket opened");
    if (ws !== socket) return;
    wsReconnectAttempt = 0;
    if (afkReconnectRequested) {
      afkReconnectRequested = false;
      socket.send(JSON.stringify({ type: "rejoin_game" }));
    }
    if (myClass) sendGameAction({ type: "select_class", class: myClass });
    while (pendingGameActions.length && socket.readyState === WebSocket.OPEN) {
      socket.send(pendingGameActions.shift());
    }
  };

  // Rozpoznaje wiadomości serwera i aktualizuje pokój, grę lub czat.
  socket.onmessage = function (event) {
    console.log("socket.onmessage received:", event.data);
    if (ws !== socket) return;
    var data = JSON.parse(event.data);
    if (data.type === "system") {
      console.log("System message received:", {
        has_saved_session: data.has_saved_session,
        awaitingSavedSessionCheck: awaitingSavedSessionCheck,
        player_id: data.player_id,
        role: data.role,
      });
      myPlayerId = Number.isInteger(data.player_id)
        ? data.player_id
        : data.role === "inviter"
          ? 0
          : 1;
      roomPlayers = Array.isArray(data.players) ? data.players : [];
      myUserId = roomPlayers[myPlayerId]?.user_id || myUserId;
      updateMyPlayerSlot();
      isRoomHost = data.host_id === myUserId;
      myUsername = data.username || myUsername;
      if (myClass && myUserId !== null) {
        playerClasses[myUserId] = {
          klass: myClass,
          name: myUsername || "Gracz",
        };
      }
      opponentName = data.opponent_username || "Gracz";
      // Znajduje pierwszego gracza innego niż użytkownik.
      var firstOpponent = roomPlayers.find(function (player) {
        return player.id !== myPlayerId;
      });
      if (firstOpponent) opponentName = firstOpponent.username;
      if (data.has_saved_session) {
        console.log("Has saved session, showing lobby");
        hideLobby();
        awaitingSavedSessionCheck = false;
        document.body.classList.remove("confirmation-open");
        var resumeOverlay = document.querySelector(".overlay");
        var resumeClassPopup = document.querySelector(".class-popup");
        if (resumeOverlay) resumeOverlay.style.display = "none";
        if (resumeClassPopup) resumeClassPopup.style.display = "none";
      } else if (awaitingSavedSessionCheck) {
        console.log(
          "No saved session and awaiting check is true, showing class popup",
        );
        awaitingSavedSessionCheck = false;
        displayClassSelectionPopup();
      } else {
        console.log("Neither condition met - not showing popup or lobby");
      }
      renderLobby();
      if (myClass) sendGameAction({ type: "select_class", class: myClass });
      var chatPanel = document.getElementById("game-chat");
      if (chatPanel) chatPanel.hidden = false;
    } else if (data.type === "game_state") {
      lastAfkGameFinished = Boolean(data.state.gameOver);
      // Wyszukuje stan użytkownika na liście graczy.
      var me = data.state.players.find(function (player) {
        return player.user_id === myUserId;
      });
      document.getElementById("afk-return-btn").hidden = !(
        me &&
        me.afk &&
        !lastAfkGameFinished
      );
      mpEnqueueState(data);
    } else if (data.type === "rejoin_ok") {
      document.getElementById("afk-return-btn").hidden = true;
      showMsg("Wracasz do gry.");
    } else if (data.type === "chat_history") {
      addChatHistory(data.messages);
    } else if (data.type === "chat_message") {
      addChatMessage(data);
    } else if (data.type === "player_joined") {
      if (Array.isArray(data.players)) {
        roomPlayers = data.players;
        updateMyPlayerSlot();
      }
      renderLobby();
      if (myClass) sendGameAction({ type: "select_class", class: myClass });
    } else if (data.type === "player_left") {
      showMsg("⚠️ Przeciwnik " + data.username + " rozłączył się!");
    } else if (data.type === "game_action") {
      handleLobbyAction(data.payload, data.sender_player_id);
    } else if (data.type === "error") {
      var summary = document.getElementById("lobby-summary");
      if (
        summary &&
        document.getElementById("lobby-modal").style.display !== "none"
      ) {
        summary.textContent =
          data.message || "Nie udało się wykonać akcji w lobby.";
      } else {
        showMsg(data.message || "Nie udało się wykonać akcji.");
        if (gameState) mpSyncPhase(mpLastResume, false);
      }
    }
  };

  // Obsługuje rozłączenie za bezczynność lub planuje ponowne połączenie.
  socket.onclose = function (event) {
    if (ws !== socket) return;
    console.log("Rozłączono z serwerem gier. Kod: " + event.code);
    ws = null;

    if (event.code === 4001) {
      afkDisconnected = true;
      pendingGameActions.length = 0;
      document.getElementById("afk-return-btn").hidden = lastAfkGameFinished;
      showMsg("Rozłączono Cię z powodu braku aktywności.");
      return;
    }

    scheduleGameReconnect(invitationId);
  };

  // Zapisuje błąd połączenia WebSocket w konsoli.
  socket.onerror = function (error) {
    console.error("Błąd WebSocket:", error);
  };
}

// Planuje ponowne połączenie z pokojem po rozłączeniu.
function scheduleGameReconnect(invitationId) {
  if (afkDisconnected) return;
  if (!isMultiplayer || wsReconnectTimer) return;
  var delay = Math.min(
    15000,
    1000 * Math.pow(2, Math.min(wsReconnectAttempt, 4)),
  );
  wsReconnectAttempt++;
  showMsg(
    "⏳ Utracono połączenie z grą. Ponawiam próbę za " +
      Math.ceil(delay / 1000) +
      " s...",
  );
  // Po opóźnieniu ponawia połączenie z tym samym pokojem.
  wsReconnectTimer = setTimeout(function () {
    wsReconnectTimer = null;
    connectWebSocket(invitationId);
  }, delay);
}

// Wysyła akcję do pokoju albo kolejkuje wybór klasy do ponownego połączenia.
function sendGameAction(payload) {
  if (afkDisconnected) return false;
  console.log(`sendGameAction called:`, payload);
  var action = Object.assign({}, payload, {
    username:
      myUsername || localStorage.getItem("user_username") || "Bez nazwy",
  });

  if (ws && ws.readyState === WebSocket.OPEN) {
    console.log(`Sending action via WebSocket:`, action);
    ws.send(JSON.stringify(action));
    return true;
  }

  if (!multiplayerInvitationId) return false;
  var serialized = JSON.stringify(action);
  if (action.type !== "select_class") {
    showMsg(
      "❌ Brak połączenia z grą. Poczekaj na ponowne połączenie i ponów akcję.",
    );
    return false;
  }
  if (pendingGameActions.length >= 100) {
    console.error(
      "Kolejka wiadomości gry jest pełna; wybór klasy nie został zakolejkowany.",
    );
    return false;
  }
  pendingGameActions.push(serialized);
  if (!ws) scheduleGameReconnect(multiplayerInvitationId);
  return false;
}

// Zapisuje wybór klasy gracza otrzymany w wiadomości lobby.
function handleLobbyAction(payload, senderPlayerId) {
  if (payload.type !== "select_class") return;
  if (!Number.isInteger(senderPlayerId) || senderPlayerId < 0) return;
  // Wyszukuje gracza, który wysłał wybór klasy.
  var sender = roomPlayers.find(function (player) {
    return player.id === senderPlayerId;
  });
  if (!sender) return;
  playerClasses[sender.user_id] = {
    klass: payload.class,
    name: payload.username || sender.username,
  };
  renderLobby();
}

// Przenosi użytkownika na stronę główną.
function returnToMainPage() {
  window.location.href = "../index.html";
}

// Zamyka wybór przeciwnika i wraca na stronę główną.
function closeChoicePopup() {
  document.body.classList.remove("confirmation-open");
  returnToMainPage();
}

// Wyświetla okno wyboru klasy gracza.
function displayClassSelectionPopup() {
  console.log("displayClassSelectionPopup called");
  var overlay = document.querySelector(".overlay");
  var mainWindow = document.querySelector(".main-window");
  var classPopup = document.querySelector(".class-popup");
  console.log("Elements found:", {
    overlay: !!overlay,
    mainWindow: !!mainWindow,
    classPopup: !!classPopup,
  });
  document.body.classList.add("confirmation-open");
  if (overlay) overlay.style.display = "flex";
  if (mainWindow) mainWindow.style.display = "none";
  if (classPopup) classPopup.style.display = "block";
  console.log(
    "displayClassSelectionPopup finished, classPopup display:",
    classPopup?.style.display,
  );
}

// Sprawdza zapisaną grę przed wyświetleniem wyboru klasy.
function showClassSelectionPopup() {
  if (awaitingSavedSessionCheck) return;
  if (!isMultiplayer || !multiplayerInvitationId) {
    displayClassSelectionPopup();
    return;
  }

  var token = localStorage.getItem("access_token");
  fetch(
    API_URL +
      "/game-sessions/resumable?invitation_id=" +
      encodeURIComponent(multiplayerInvitationId),
    {
      headers: { Authorization: "Bearer " + token },
    },
  )
    // Sprawdza odpowiedź i odczytuje dane zapisanej gry.
    .then(function (response) {
      if (!response.ok)
        throw new Error("Nie udało się sprawdzić zapisanej gry");
      return response.json();
    })
    // Wznawia właściwą grę albo pokazuje wybór klasy.
    .then(function (data) {
      if (gameState) return;
      if (String(data.invitation_id) === String(multiplayerInvitationId)) {
        document.body.classList.remove("confirmation-open");
        showMsg("Wznawianie zapisanej gry...");
        return;
      }
      displayClassSelectionPopup();
    })
    // Zapisuje błąd sprawdzenia i w razie potrzeby pokazuje wybór klasy.
    .catch(function (error) {
      console.error("Błąd sprawdzania zapisanej gry:", error);
      if (!gameState) displayClassSelectionPopup();
    });
}

// Wyświetla lobby i uruchamia okresowe odświeżanie jego stanu.
function showLobby() {
  var modal = document.getElementById("lobby-modal");
  if (modal) modal.style.display = "flex";
  renderLobby();
  if (lobbyPollTimer) clearInterval(lobbyPollTimer);
  lobbyPollTimer = setInterval(refreshLobby, 3000);
}

// Zapisuje identyfikator pokoju w adresie bez przeładowania strony.
function keepGameRoomInUrl(roomId) {
  var url = "/plansza/?invite_accepted=" + encodeURIComponent(roomId);
  window.history.replaceState({}, document.title, url);
}

// Ukrywa lobby i zatrzymuje jego okresowe odświeżanie.
function hideLobby() {
  var modal = document.getElementById("lobby-modal");
  if (modal) modal.style.display = "none";
  if (lobbyPollTimer) clearInterval(lobbyPollTimer);
  lobbyPollTimer = null;
}

// Pobiera stan pokoju, odświeża lobby i w razie potrzeby łączy gospodarza.
function refreshLobby() {
  if (
    !isMultiplayer ||
    !multiplayerInvitationId ||
    !localStorage.getItem("access_token")
  )
    return;
  fetch(
    API_URL + "/game-rooms/" + encodeURIComponent(multiplayerInvitationId),
    {
      headers: {
        Authorization: "Bearer " + localStorage.getItem("access_token"),
      },
    },
  )
    // Sprawdza odpowiedź serwera i odczytuje dane lobby.
    .then(function (response) {
      if (!response.ok) throw new Error("Nie udało się odświeżyć lobby");
      return response.json();
    })
    // Aktualizuje graczy, listę zaproszeń i połączenie gospodarza.
    .then(function (data) {
      roomPlayers = data.players || [];
      updateMyPlayerSlot();
      renderLobby(data.pending || []);
      if (
        isRoomHost &&
        roomPlayers.length >= 2 &&
        (!ws || ws.readyState === WebSocket.CLOSED)
      ) {
        connectWebSocket(multiplayerInvitationId);
      }
    })
    // Zapisuje ostrzeżenie o błędzie odświeżenia lobby.
    .catch(function (error) {
      console.warn(error.message);
    });
}

// Dopasowuje identyfikator lokalnego gracza do listy graczy pokoju.
function updateMyPlayerSlot() {
  if (myUserId === null) return;
  // Wyszukuje użytkownika wśród uczestników pokoju.
  var ownPlayer = roomPlayers.find(function (player) {
    return player.user_id === myUserId;
  });
  if (ownPlayer) myPlayerId = ownPlayer.id;
}

// Wyświetla graczy i zaproszenia oraz aktualizuje przyciski lobby.
function renderLobby(pendingPlayers) {
  var roster = document.getElementById("lobby-roster");
  var summary = document.getElementById("lobby-summary");
  var startButton = document.getElementById("lobby-start-btn");
  var inviteButton = document.getElementById("lobby-invite-btn");
  var classButton = document.getElementById("lobby-class-btn");
  if (!roster || !startButton) return;
  pendingPlayers = pendingPlayers || [];
  roster.replaceChildren();
  // Tworzy wiersz lobby dla każdego uczestnika.
  roomPlayers.forEach(function (player) {
    var item = document.createElement("li");
    var name = document.createElement("span");
    var status = document.createElement("span");
    var picked = playerClasses[player.user_id];
    name.textContent =
      (player.username || "Gracz") +
      (player.user_id === (roomPlayers[0] || {}).user_id ? " (gospodarz)" : "");
    status.textContent = picked ? "Klasa: " + picked.klass : "Wybiera klasę";
    item.append(name, status);
    roster.appendChild(item);
  });
  // Dodaje do listy osoby oczekujące na przyjęcie zaproszenia.
  pendingPlayers.forEach(function (player) {
    var item = document.createElement("li");
    var name = document.createElement("span");
    name.textContent = player.username + " - oczekuje";
    item.appendChild(name);
    if (isRoomHost) {
      var cancelButton = document.createElement("button");
      cancelButton.type = "button";
      cancelButton.className = "lobby-cancel-btn";
      cancelButton.textContent = "Anuluj";
      cancelButton.setAttribute("aria-label", "Anuluj zaproszenie dla " + player.username);
      cancelButton.disabled = invitationsBeingCancelled.has(player.id);
      // Anuluje zaproszenie wybranej osoby, nie zamykając lobby.
      cancelButton.addEventListener("click", function () {
        cancelButton.disabled = true;
        var cancellation = cancelInvitation(player.id);
        if (cancellation) cancellation.finally(function () {
          cancelButton.disabled = false;
        });
      });
      item.appendChild(cancelButton);
    }
    roster.appendChild(item);
  });
  var allClassesChosen =
    roomPlayers.length >= 2 &&
    // Sprawdza, czy uczestnik wybrał klasę.
    roomPlayers.every(function (player) {
      return !!playerClasses[player.user_id];
    });
  summary.textContent =
    roomPlayers.length +
    "/4 graczy; potrzeba co najmniej 2 i wyboru klasy przez każdego.";
  startButton.style.display = isRoomHost ? "" : "none";
  inviteButton.style.display =
    isRoomHost && roomPlayers.length + pendingPlayers.length < 4 ? "" : "none";
  var mySelection = playerClasses[myUserId];
  classButton.textContent = mySelection
    ? "Wybrana klasa: " + mySelection.klass
    : "Wybierz klasę";
  classButton.disabled = !!mySelection;
  startButton.disabled = !allClassesChosen;
}

// Ukrywa lobby i otwiera wybór klasy.
function showLobbyClassPicker() {
  var lobby = document.getElementById("lobby-modal");
  if (lobby) lobby.style.display = "none";
  displayClassSelectionPopup();
}

// Ukrywa okna przygotowania i wyświetla planszę rozpoczętej gry.
function showStartedGame() {
  if (typeof window.startBoardMusic === "function") window.startBoardMusic();
  hideLobby();
  var overlay = document.querySelector(".overlay");
  var classPopup = document.querySelector(".class-popup");
  document.body.classList.remove("confirmation-open");
  if (overlay) overlay.style.display = "none";
  if (classPopup) classPopup.style.display = "none";
  // Pokazuje panel każdego uczestnika rozpoczętej gry.
  gameState.players.forEach(function (player, index) {
    var panel = document.getElementById("gp-p" + (index + 1));
    if (panel) panel.style.display = "flex";
  });
  document.getElementById("dice-panel").style.display = "flex";
  updateGamePanel();
  placeTokens();
}

// Konfiguruje wybór przeciwnika, klasy i obsługę zaproszeń po załadowaniu strony.
document.addEventListener("DOMContentLoaded", function () {
  var urlParams = new URLSearchParams(window.location.search);
  var inviteAcceptedId = urlParams.get("invite_accepted");
  var isResume = urlParams.get("resume") === "1";
  if (inviteAcceptedId) {
    console.log(
      "DOMContentLoaded: Invite accepted detected, inviteAcceptedId=",
      inviteAcceptedId,
    );
    awaitingSavedSessionCheck = true;
    console.log(
      "DOMContentLoaded: Set awaitingSavedSessionCheck=true, calling connectWebSocket",
    );
    connectWebSocket(inviteAcceptedId);

    var choicePopup = document.querySelector(".choice-popup");
    var classPopup = document.querySelector(".class-popup");
    var overlay = document.querySelector(".overlay");
    var mainWindow = document.querySelector(".main-window");

    if (choicePopup) choicePopup.style.display = "none";
    if (mainWindow) mainWindow.style.display = "none";
    if (classPopup) classPopup.style.display = "none";
    if (overlay) overlay.style.display = "none";
    document.body.classList.remove("confirmation-open");
    if (isResume) showMsg("Wznawianie zapisanej gry...");

    window.history.replaceState(
      {},
      document.title,
      "/plansza/?invite_accepted=" +
        encodeURIComponent(inviteAcceptedId) +
        (isResume ? "&resume=1" : ""),
    );
  }
  var confirmationBox = document.getElementById("confirmationBox");
  var wyborKlasy = document.getElementById("wyborKlasy");
  var overlay = document.querySelector(".overlay");
  var classPopup = document.querySelector(".class-popup");
  var mainWindow = document.querySelector(".main-window");
  var selectedClass = null;
  var lobbyClassButton = document.getElementById("lobby-class-btn");
  var lobbyInviteButton = document.getElementById("lobby-invite-btn");
  var lobbyStartButton = document.getElementById("lobby-start-btn");
  if (lobbyClassButton)
    lobbyClassButton.addEventListener("click", showLobbyClassPicker);
  if (lobbyInviteButton)
    lobbyInviteButton.addEventListener("click", openFriendPicker);
  if (lobbyStartButton)
    lobbyStartButton.addEventListener("click", initMultiplayerGame);
  if (!inviteAcceptedId) document.body.classList.add("confirmation-open");

  // Krok 1a: Wybór bota
  var botBtn = document.getElementById("bot-choice-btn");
  if (botBtn) {
    // Wybiera grę z botem i otwiera wybór klasy.
    botBtn.addEventListener("click", function () {
      opponentName = "Bot";
      isBotGame = true;
      isMultiplayer = false;
      multiplayerInvitationId = null;
      hideLobby();
      showClassSelectionPopup();
    });
  }

  // Krok 1b: Wybór znajomego
  var friendBtn = document.getElementById("friend-choice-btn");
  if (friendBtn) {
    // Otwiera listę znajomych do zaproszenia.
    friendBtn.addEventListener("click", function () {
      isBotGame = false;
      openFriendPicker();
    });
  }

  // Krok 2: Wybór klasy
  var klasMap = {
    "btn-sportowiec": { klasa: "sportowiec", nazwa: "Sportowca" },
    "btn-leniuch": { klasa: "leniuch", nazwa: "Leniucha" },
    "btn-madrala": { klasa: "madrala", nazwa: "Mądralę" },
  };
  // Podłącza wybór do każdego przycisku klasy.
  Object.keys(klasMap).forEach(function (id) {
    var btn = document.getElementById(id);
    if (!btn) return;
    // Zapamiętuje wybraną klasę i otwiera potwierdzenie.
    btn.addEventListener("click", function () {
      selectedClass = klasMap[id].klasa;
      if (wyborKlasy) wyborKlasy.textContent = klasMap[id].nazwa;
      setConfirmationOpen(true);
    });
  });

  // Otwiera lub ukrywa potwierdzenie wyboru klasy.
  function setConfirmationOpen(isOpen) {
    if (!confirmationBox) return;
    if (isOpen) {
      document.body.classList.add("confirmation-open");
      confirmationBox.style.display = "flex";
    } else {
      confirmationBox.style.display = "none";
    }
  }

  // Krok 3: Potwierdzenie
  var confirmNo = document.getElementById("confirmNo");
  var confirmYes = document.getElementById("confirmYes");
  if (confirmNo) {
    // Anuluje potwierdzenie, pozostawiając wybór klasy.
    confirmNo.addEventListener("click", function () {
      setConfirmationOpen(false);
    });
  }
  if (confirmYes) {
    // Potwierdza klasę i rozpoczyna grę z botem lub dołącza do lobby.
    confirmYes.addEventListener("click", function () {
      if (!selectedClass) {
        alert("Wybierz klasę!");
        return;
      }
      setConfirmationOpen(false);
      if (isBotGame) {
        document.body.classList.remove("confirmation-open");
        if (overlay) overlay.style.display = "none";
        if (classPopup) classPopup.style.display = "none";
        myClass = selectedClass;
        startBotGame(selectedClass);
        return;
      }
      if (isMultiplayer) {
        myClass = selectedClass;
        if (myUserId !== null) {
          playerClasses[myUserId] = { klass: selectedClass, name: myUsername };
        }
        console.log(
          `selectClass clicked: sending select_class for user ${myUserId}, class=${selectedClass}`,
        );
        sendGameAction({ type: "select_class", class: selectedClass });
        showMsg(
          "Klasa wybrana. Gospodarz rozpocznie grę, gdy wszyscy będą gotowi.",
        );

        var cardsWrapper = document.querySelector(".cards-wrapper");
        if (cardsWrapper) {
          cardsWrapper.innerHTML =
            "<div style=\"text-align:center; padding: 50px; font-size: 1.5rem; color:#fff; font-family:'VT323', monospace;\">Wybrałeś: " +
            selectedClass.toUpperCase() +
            ".<br>Czekanie na oponenta...</div>";
        }

        // Ukryj przyciski i strzałki sterujące w popapie, żeby uniknąć ponownego klikania
        var btns = document.querySelector(".class-popup .buttons");
        if (btns) btns.style.display = "none";
        var ctrl = document.querySelector(".class-popup .control");
        if (ctrl) ctrl.style.display = "none";

        var closeBtn = document.getElementById("class-popup-close-btn");
        if (closeBtn) closeBtn.style.display = "none";

        var classPopup = document.querySelector(".class-popup");
        document.body.classList.remove("confirmation-open");
        if (overlay) overlay.style.display = "none";
        if (classPopup) classPopup.style.display = "none";
        var lobby = document.getElementById("lobby-modal");
        if (lobby) lobby.style.display = "flex";
        renderLobby();
      } else {
        document.body.classList.remove("confirmation-open");
        if (overlay) overlay.style.display = "none";
        initGame(selectedClass);
      }
    });
  }

  // Przychodzące zaproszenia: akceptacja / odrzucenie
  var incAccept = document.getElementById("inc-accept");
  var incDecline = document.getElementById("inc-decline");

  if (incAccept) {
    // Akceptuje otrzymane zaproszenie i łączy użytkownika z pokojem.
    incAccept.addEventListener("click", function () {
      if (!pendingIncomingId || incomingRequestInFlight) return;
      var invitationId = pendingIncomingId;
      incomingRequestInFlight = true;
      incomingPollVersion++;
      var token = localStorage.getItem("access_token");
      fetch(API_URL + "/game-invitations/accept/" + invitationId, {
        method: "POST",
        headers: { Authorization: "Bearer " + token },
      })
        // Odczytuje odpowiedź na akceptację zaproszenia.
        .then(function (r) {
          return r.json().then(function (data) {
            if (!r.ok) {
              if (r.status === 400 || r.status === 404) {
                document.getElementById("inc-modal").classList.remove("show");
                pendingIncomingId = null;
              }
              throw new Error(data.detail || "Nie udało się przyjąć zaproszenia");
            }
            return data;
          });
        })
        // Ukrywa zaproszenie i przygotowuje połączenie z pokojem.
        .then(function (data) {
          document.getElementById("inc-modal").classList.remove("show");
          clearInterval(incomingPollTimer);
          opponentName = data.inviter || "Znajomy";
          awaitingSavedSessionCheck = true;
          connectWebSocket(data.room_id || invitationId);
          keepGameRoomInUrl(data.room_id || invitationId);
          pendingIncomingId = null;
          incomingPollTimer = setInterval(checkIncoming, 5000); // ← WZNÓW POLLING
        })
        // Pokazuje błąd akceptacji zaproszenia.
        .catch(function (e) {
          alert("Błąd: " + e.message);
        })
        .finally(function () {
          incomingRequestInFlight = false;
        });
    });
  }

  if (incDecline) {
    // Odrzuca otrzymane zaproszenie.
    incDecline.addEventListener("click", function () {
      if (!pendingIncomingId || incomingRequestInFlight) return;
      incomingRequestInFlight = true;
      incomingPollVersion++;
      var token = localStorage.getItem("access_token");
      fetch(API_URL + "/game-invitations/decline/" + pendingIncomingId, {
        method: "POST",
        headers: { Authorization: "Bearer " + token },
      })
        .then(function (response) {
          if (!response.ok && response.status !== 400 && response.status !== 404)
            throw new Error("Nie udało się odrzucić zaproszenia");
          document.getElementById("inc-modal").classList.remove("show");
          pendingIncomingId = null;
        })
        .catch(function (error) {
          alert("Błąd: " + error.message);
        })
        .finally(function () {
          incomingRequestInFlight = false;
        });
    });
  }

  // Zacznij sprawdzać przychodzące zaproszenia + przywróć stan wychodzącego
  startIncomingPoll();
  checkPendingOutgoing();
});

// ==========================================
// ZNAJOMI – PICKER + POLLING WYCHODZĄCY
// ==========================================

// Otwiera okno i pobiera listę znajomych możliwych do zaproszenia.
function openFriendPicker() {
  var token = localStorage.getItem("access_token");
  if (!token) {
    alert("Musisz być zalogowany!");
    return;
  }

  var list = document.getElementById("fp-list");
  list.innerHTML = '<div class="fp-loading">Wczytuję znajomych...</div>';
  document.getElementById("fp-modal").classList.add("show");

  fetch(API_URL + "/friends", {
    headers: { Authorization: "Bearer " + token },
  })
    // Sprawdza odpowiedź i odczytuje listę znajomych.
    .then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    })
    // Wyświetla znajomych lub informację o pustej liście.
    .then(function (friends) {
      if (!friends.length) {
        list.innerHTML =
          '<p class="fp-empty">Brak znajomych.<br>Dodaj ich w zakładce <a href="../znajomi/">Znajomi</a>!</p>';
      } else {
        list.innerHTML = friends
          // Tworzy bezpieczny wiersz z przyciskiem zaproszenia znajomego.
          .map(function (f) {
            var safe = escapeHtml(f.username);
            return (
              '<div class="fp-item"><span class="fp-username">' +
              safe +
              '</span><button class="fp-invite-btn" data-action="inviteFriend" data-arg="' +
              safe +
              '">Zaproś</button></div>'
            );
          })
          .join("");
      }
    })
    // Wyświetla błąd pobierania znajomych.
    .catch(function (e) {
      list.innerHTML =
        '<p class="fp-error">Błąd: ' + escapeHtml(e.message) + "</p>";
    });
}

// Ukrywa okno wyboru znajomego.
function closeFriendPicker() {
  document.getElementById("fp-modal").classList.remove("show");
}

// Wysyła zaproszenie znajomemu i przygotowuje lobby lub oczekiwanie.
function inviteFriend(username) {
  var token = localStorage.getItem("access_token");
  closeFriendPicker();
  var inviteUrl =
    isRoomHost && multiplayerInvitationId
      ? API_URL +
        "/game-rooms/" +
        encodeURIComponent(multiplayerInvitationId) +
        "/invite"
      : API_URL + "/game-invitations/send";

  fetch(inviteUrl, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      invitee_username: username,
      game_type: "wielka-studencka-batalla",
    }),
  })
    // Odczytuje odpowiedź na wysłane zaproszenie.
    .then(function (r) {
      // Obsługuje odpowiedź JSON, w tym istniejące aktywne zaproszenie.
      return r.json().then(function (d) {
        // Jeśli już istnieje aktywne zaproszenie – odzyskaj jego ID
        if (
          r.status === 400 &&
          d.detail &&
          d.detail.indexOf("aktywne") !== -1
        ) {
          return recoverPendingInvitation(username);
        }
        if (!r.ok) throw new Error(d.detail || "Błąd wysyłania");
        return d;
      });
    })
    // Aktualizuje stan pokoju po wysłaniu zaproszenia.
    .then(function (data) {
      if (!data || !data.invitation_id) return; // już obsłużone przez recoverPendingInvitation
      if (isRoomHost && multiplayerInvitationId) {
        showMsg("Zaproszenie wysłane do " + username + ".");
        refreshLobby();
        return;
      }
      pendingInvitationId = data.invitation_id;
      multiplayerInvitationId = data.room_id || data.invitation_id;
      keepGameRoomInUrl(multiplayerInvitationId);
      isMultiplayer = true;
      isRoomHost = true;
      roomPlayers = [{ id: 0, username: myUsername || "Gospodarz" }];
      awaitingSavedSessionCheck = false;
      showLobby();
      refreshLobby();
    })
    // Pokazuje błąd wysyłania zaproszenia.
    .catch(function (e) {
      alert("Błąd: " + e.message);
    });
}

// Przywraca istniejące oczekujące zaproszenie po ponownej próbie wysłania.
function recoverPendingInvitation(preferredUsername) {
  var token = localStorage.getItem("access_token");
  return fetch(API_URL + "/game-invitations/my-pending", {
    headers: { Authorization: "Bearer " + token },
  })
    // Odczytuje listę oczekujących zaproszeń.
    .then(function (r) {
      return r.json();
    })
    // Przywraca pierwsze oczekujące zaproszenie do tej gry.
    .then(function (list) {
      // Wybiera zaproszenie dotyczące tej gry.
      var inv = list.find(function (i) {
        return i.game_type === "wielka-studencka-batalla";
      });
      if (!inv) return null;
      var username = inv.invitee_username || preferredUsername;
      pendingInvitationId = inv.id;
      opponentName = username;
      document.getElementById("wait-name").textContent = username;
      document.getElementById("wait-modal").classList.add("show");
      setFriendBtnWaiting(username);
      if (!outgoingPollTimer)
        outgoingPollTimer = setInterval(pollOutgoing, 3000);
      return null; // zablokuj domyślny handler
    });
}

// Sprawdza, czy wysłane zaproszenie zostało przyjęte lub odrzucone.
function pollOutgoing() {
  if (!pendingInvitationId) return;
  var invitationId = pendingInvitationId;
  var token = localStorage.getItem("access_token");
  fetch(API_URL + "/game-invitations/status/" + invitationId, {
    headers: { Authorization: "Bearer " + token },
  })
    // Odczytuje aktualny status wysłanego zaproszenia.
    .then(function (r) {
      return r.json();
    })
    // Reaguje na przyjęcie, odrzucenie lub wygaśnięcie zaproszenia.
    .then(function (data) {
      if (pendingInvitationId !== invitationId) return;
      if (data.status === "accepted") {
        clearInterval(outgoingPollTimer);
        outgoingPollTimer = null;
        document.getElementById("wait-modal").classList.remove("show");
        resetFriendBtn();
        awaitingSavedSessionCheck = true;
        connectWebSocket(data.room_id || pendingInvitationId);
        keepGameRoomInUrl(data.room_id || pendingInvitationId);
        showClassSelectionPopup();
      } else if (data.status === "declined" || data.status === "expired") {
        clearInterval(outgoingPollTimer);
        outgoingPollTimer = null;
        document.getElementById("wait-modal").classList.remove("show");
        resetFriendBtn();
        pendingInvitationId = null;
        alert(
          "Znajomy " +
            (data.status === "declined"
              ? "odrzucił zaproszenie."
              : "nie odpowiedział w czasie."),
        );
      }
    })
    // Pozostawia obsługę kolejnej próbie sprawdzenia statusu.
    .catch(function () {});
}

// Anuluje oczekujące zaproszenie i aktualizuje interfejs.
function cancelInvitation(invitationId) {
  var id = invitationId || pendingInvitationId;
  if (!id || invitationsBeingCancelled.has(id)) return;
  invitationsBeingCancelled.add(id);
  var token = localStorage.getItem("access_token");
  return fetch(API_URL + "/game-invitations/cancel/" + encodeURIComponent(id), {
    method: "POST",
    headers: { Authorization: "Bearer " + token },
  })
    // Aktualizuje interfejs dopiero po potwierdzeniu anulowania przez serwer.
    .then(function (response) {
      return response.json().then(function (data) {
        if (!response.ok) throw new Error(data.detail || "Nie udało się anulować zaproszenia");
      });
    })
    .then(function () {
      if (pendingInvitationId === id) {
        clearInterval(outgoingPollTimer);
        outgoingPollTimer = null;
        pendingInvitationId = null;
        document.getElementById("wait-modal").classList.remove("show");
        resetFriendBtn();
      }
      showCancelToast("Zaproszenie anulowane.");
    })
    .catch(function (error) {
      alert("Błąd: " + error.message);
    })
    .finally(function () {
      invitationsBeingCancelled.delete(id);
      if (isRoomHost && multiplayerInvitationId) refreshLobby();
    });
}

// Wyświetla na krótko komunikat o anulowaniu zaproszenia.
function showCancelToast(msg) {
  var toast = document.getElementById("cancel-toast");
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.add("show");
  // Ukrywa komunikat po upływie ustawionego czasu.
  setTimeout(function () {
    toast.classList.remove("show");
  }, 2500);
}

// Zmienia przycisk znajomych w opcję anulowania i pokazuje stan oczekiwania.
function setFriendBtnWaiting(username) {
  var btn = document.getElementById("friend-choice-btn");
  var col = document.querySelector(".friends-column");
  if (!btn) return;
  btn.textContent = "Anuluj zaproszenie";
  btn.classList.add("choice-btn-cancel");
  // Anuluje zaproszenie po kliknięciu przycisku oczekiwania.
  btn.onclick = function () {
    cancelInvitation();
  };
  var status = document.getElementById("friend-invite-status");
  if (!status) {
    status = document.createElement("p");
    status.id = "friend-invite-status";
    status.className = "friend-invite-status";
    if (col) col.appendChild(status);
  }
  status.textContent = "Oczekiwanie na " + username + "...";
}

// Przywraca przycisk wyboru znajomego i usuwa stan oczekiwania.
function resetFriendBtn() {
  var btn = document.getElementById("friend-choice-btn");
  if (btn) {
    btn.textContent = "Wybierz znajomego";
    btn.classList.remove("choice-btn-cancel");
    // Ponownie otwiera listę znajomych po kliknięciu.
    btn.onclick = function () {
      openFriendPicker();
    };
  }
  var status = document.getElementById("friend-invite-status");
  if (status) status.remove();
}

// ==========================================
// POLLING PRZYCHODZĄCYCH ZAPROSZEŃ
// ==========================================

// Uruchamia okresowe sprawdzanie otrzymanych zaproszeń.
function startIncomingPoll() {
  checkIncoming();
  incomingPollTimer = setInterval(checkIncoming, 5000);
}

// Odtwarza stan pokoju z istniejącego zaproszenia wychodzącego.
function checkPendingOutgoing() {
  var token = localStorage.getItem("access_token");
  if (!token) return;
  fetch(API_URL + "/game-invitations/my-pending", {
    headers: { Authorization: "Bearer " + token },
  })
    // Odczytuje oczekujące zaproszenia.
    .then(function (r) {
      return r.json();
    })
    // Odtwarza lobby na podstawie znalezionego zaproszenia.
    .then(function (list) {
      var inv =
        // Preferuje zaproszenie będące jednocześnie pokojem gry.
        list.find(function (i) {
          return (
            i.game_type === "wielka-studencka-batalla" && i.id === i.room_id
          );
        }) ||
        // Jeśli nie ma takiego pokoju, wybiera zaproszenie do tej gry.
        list.find(function (i) {
          return i.game_type === "wielka-studencka-batalla";
        });
      if (!inv) return;
      pendingInvitationId = inv.id;
      multiplayerInvitationId = inv.room_id || inv.id;
      isMultiplayer = true;
      isRoomHost = true;
      roomPlayers = [{ id: 0, username: myUsername || "Gospodarz" }];
      showLobby();
      refreshLobby();
    })
    // Pomija błąd sprawdzenia oczekujących zaproszeń.
    .catch(function () {});
}

// Sprawdza otrzymane zaproszenia i pokazuje nowe zaproszenie.
function checkIncoming() {
  var token = localStorage.getItem("access_token");
  if (!token || incomingRequestInFlight) return;
  var pollVersion = ++incomingPollVersion;
  fetch(API_URL + "/game-invitations/received", {
    headers: { Authorization: "Bearer " + token },
  })
    // Odczytuje otrzymane zaproszenia.
    .then(function (r) {
      if (!r.ok) throw new Error("Nie udało się sprawdzić zaproszeń");
      return r.json();
    })
    // Pokazuje zaproszenie, jeśli nie jest już obsługiwane inne.
    .then(function (invs) {
      if (incomingRequestInFlight || pollVersion !== incomingPollVersion) return;
      if (pendingIncomingId) {
        var stillPending = invs.some(function (invitation) {
          return invitation.id === pendingIncomingId;
        });
        if (stillPending) return;
        document.getElementById("inc-modal").classList.remove("show");
        pendingIncomingId = null;
        showCancelToast("Zaproszenie nie jest już aktywne.");
      }
      // Wyszukuje zaproszenie do tej gry.
      var inv = invs.find(function (i) {
        return i.game_type === "wielka-studencka-batalla";
      });
      if (inv && !pendingIncomingId) {
        // ← DODAJ WARUNEK
        pendingIncomingId = inv.id;
        document.getElementById("inc-from").textContent = inv.inviter.username;
        document.getElementById("inc-modal").classList.add("show");
      }
    })
    // Zapisuje błąd i ponawia sprawdzenie przy następnym odświeżeniu.
    .catch(function (error) {
      console.warn(error.message);
    });
}

// Zamienia znaki specjalne na encje HTML przed wstawieniem tekstu.
function escapeHtml(str) {
  // Zastępuje każdy znaleziony znak odpowiadającą mu encją HTML.
  return String(str).replace(/[&<>"']/g, function (m) {
    return {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[m];
  });
}

// ==========================================
// SILNIK GRY - WIELKA STUDENCKA BATALIA
// ==========================================

// Odczytuje typ pola planszy na podstawie jego klasy CSS.
function getCellType(pos) {
  var el = document.querySelector(".c" + pos);
  if (!el) return "sala";
  var types = [
    "start",
    "sala",
    "lazienka",
    "aula",
    "dziekanat",
    "praktyki",
    "szansa",
    "biblioteka",
    "strefarelaksu",
    "automaty",
    "stolowka",
    "piwnica",
  ];
  for (var i = 0; i < types.length; i++) {
    if (el.classList.contains(types[i])) return types[i];
  }
  return "sala";
}

// Zwraca nazwę pola z jego elementu na planszy.
function getCellName(pos) {
  var el = document.querySelector(".c" + pos);
  return el ? el.textContent : "Sala";
}

// Określa piętro planszy dla podanej pozycji.
function getFloor(pos) {
  if (typeof pos !== "number") return 1;
  if (pos >= 84 && pos <= 101) return 3;
  if (pos >= 50 && pos <= 83) return 2;
  return 1;
}

// Zwraca liczbę kryształów wymaganą na danym piętrze.
function getCrystalGoal(pos) {
  var floor = getFloor(pos);
  if (floor === 3) return 5; // Pięćo 3: 5 kryształków
  if (floor === 2) return 15; // Pięćo 2: 15 kryształków
  return 30; // Pięćo 1: 30 kryształków
}

var SZANSA_KARTY = [
  // Przyznaje graczowi punkt zdrowia za stypendium.
  function (p) {
    p.hp += 1;
    return { msg: p.name + ': "Stypendium naukowe!" → +1 HP', p: p };
  },
  // Odbiera punkt zdrowia za niezaliczone kolokwium.
  function (p) {
    p.hp = Math.max(0, p.hp - 1);
    return { msg: p.name + ': "Oblałeś kolokwium!" → -1 HP', p: p };
  },
  // Przyznaje punkt szczęścia za odwołane zajęcia.
  function (p) {
    p.luck += 1;
    return {
      msg: p.name + ': "Prowadzący odwołał zajęcia!" → +1 szczęście',
      p: p,
    };
  },
  // Odbiera do dwóch punktów wiedzy za niezapowiedzianą kartkówkę.
  function (p) {
    p.wisdom = Math.max(0, p.wisdom - 2);
    return { msg: p.name + ': "Niespodziewana kartkówka!" → -2 wiedzy', p: p };
  },
  // Przyznaje dwa punkty wiedzy za znalezione notatki.
  function (p) {
    p.wisdom += 2;
    return {
      msg: p.name + ': "Znalazłeś notatki starszego rocznika!" → +2 wiedzy',
      p: p,
    };
  },
  // Przyznaje dwie monety za przelew od rodziców.
  function (p) {
    p.coins += 2;
    return { msg: p.name + ': "Przelew od rodziców!" → +2 monety', p: p };
  },
  // Odbiera do dwóch monet za wyrobienie nowej legitymacji.
  function (p) {
    p.coins = Math.max(0, p.coins - 2);
    return {
      msg:
        p.name +
        ': "Zgubiłeś legitymację studencką!" → Wyrobienie nowej kosztuje -2 monety',
      p: p,
    };
  },
  // Przyznaje kryształ i monetę za wygranie konkursu.
  function (p) {
    p.crystals += 1;
    p.coins += 1;
    return {
      msg:
        p.name +
        ': "Wygrałeś konkurs rzetelności naukowej!" → +1 Kryształek, +1 moneta',
      p: p,
    };
  },
];

var STATYSTYKI = {
  sportowiec: { hp: 5, luck: 2, wisdom: 3 },
  leniuch: { hp: 3, luck: 5, wisdom: 2 },
  madrala: { hp: 3, luck: 2, wisdom: 5 },
};

var gameState = null;
var _prevStats = [null, null, null, null];
var startModalCallback = null;
var quizContext = null;
var quizCardVisible = false;

// Wysyła żądanie rozpoczęcia gry, gdy gospodarz i gracze są gotowi.
function initMultiplayerGame() {
  if (
    gameState ||
    !isRoomHost ||
    roomPlayers.length < 2 ||
    roomPlayers.length > 4 ||
    // Sprawdza, czy któryś uczestnik nadal nie ma wybranej klasy.
    roomPlayers.some(function (player) {
      return !playerClasses[player.user_id];
    })
  )
    return;
  sendGameAction({ type: "game_init" });
  showMsg("Uruchamianie gry...");
}

// Rozpoczyna grę z botem dla wybranej klasy.
function initGame(playerClass) {
  startBotGame(playerClass);
}

// Oblicza następne pole gracza, uwzględniając kryształy i przejścia między piętrami.
function advanceOneStep(player, pos) {
  var floor = getFloor(pos);
  if (floor === 3) {
    if (pos === 101) {
      return player.crystals >= 5 ? 50 : 84;
    }
    return pos + 1;
  } else if (floor === 2) {
    if (pos === 83) {
      return player.crystals >= 10 ? 0 : 50;
    }
    return pos + 1;
  } else if (floor === 1) {
    if (pos === 49) {
      return 0; // Standard loop on Parter
    }
    return pos + 1;
  }
  return pos;
}

// Animuje ruch pionka po kolejnych polach i po zakończeniu wywołuje przekazany callback.
function animatePlayerMovement(player, path, onComplete) {
  var playerIndex = gameState.players.indexOf(player);
  var isCurrentUser = isMultiplayer
    ? player.id === myPlayerId
    : player.id === 0;
  var token = document.querySelector(".player-token-" + (playerIndex + 1));
  if (!token || path.length === 0) {
    onComplete();
    return;
  }
  var boardMap = token.closest(".board-map");
  var stepDuration = 250;
  isPlayerMoving = true;

  var proxy = token.cloneNode(true);
  var shadowProxy = token.cloneNode(true);
  var tokenRect = token.getBoundingClientRect();
  var shadowOffsetX = 2 * (token.offsetWidth ? tokenRect.width / token.offsetWidth : 1);
  var shadowOffsetY = 2 * (token.offsetHeight ? tokenRect.height / token.offsetHeight : 1);
  proxy.classList.remove("player-token-current");
  shadowProxy.classList.remove("player-token-current");
  [shadowProxy, proxy].forEach(function (movingToken) {
    movingToken.style.position = "fixed";
    movingToken.style.right = "auto";
    movingToken.style.bottom = "auto";
    movingToken.style.width = tokenRect.width + "px";
    movingToken.style.height = tokenRect.height + "px";
    movingToken.style.margin = "0";
    movingToken.style.overflow = "visible";
  });
  shadowProxy.style.left = tokenRect.left + shadowOffsetX + "px";
  shadowProxy.style.top = tokenRect.top + shadowOffsetY + "px";
  shadowProxy.style.zIndex = "5999";
  shadowProxy.style.filter = "brightness(0)";
  shadowProxy.style.opacity = "0.75";
  proxy.style.filter = "none";
  proxy.style.left = tokenRect.left + "px";
  proxy.style.top = tokenRect.top + "px";
  proxy.style.zIndex = "6000";
  function removeMovingTokens() {
    shadowProxy.remove();
    proxy.remove();
  }
  document.body.appendChild(shadowProxy);
  document.body.appendChild(proxy);
  token.style.visibility = "hidden";

  var previousFloor = getFloor(player.pos);
  // Odtwarza animację fajerwerków nad wskazanym polem.
  function showFirework(cell) {
    var rect = cell.getBoundingClientRect();
    var container = document.createElement("div");

    container.style.cssText =
      "position:fixed;pointer-events:none;z-index:7000;" +
      "width:200px;height:200px;" +
      "left:" +
      (rect.left + rect.width / 2 - 100) +
      "px;" +
      "top:" +
      (rect.top + rect.height / 2 - 100) +
      "px";

    document.body.appendChild(container);

    var animation;
    try {
      animation = lottie.loadAnimation({
        container: container,
        renderer: "svg",
        loop: false,
        autoplay: true,
        path: "/plansza/fireworks.json",
      });
    } catch (error) {
      container.remove();
      throw error;
    }

    // Po zakończeniu usuwa odtwarzacz i element animacji.
    animation.addEventListener("complete", function () {
      animation.destroy();
      container.remove();
    });
    // Zapisuje błąd pobrania animacji i usuwa jej element.
    animation.addEventListener("data_failed", function () {
      console.error("Nie udało się załadować animacji fajerwerków.");
      animation.destroy();
      container.remove();
    });
  }

  // Animuje jeden krok pionka, dostosowując położenie kamery.
  function animateStep(stepIndex) {
    if (stepIndex >= path.length) {
      removeMovingTokens();
      token.style.visibility = "";
      isPlayerMoving = false;
      onComplete();
      return;
    }

    var nextCell = document.querySelector(".c" + path[stepIndex]);
    if (!nextCell) {
      removeMovingTokens();
      token.style.visibility = "";
      isPlayerMoving = false;
      onComplete();
      return;
    }

    nextCell.appendChild(token);
    var targetRect = token.getBoundingClientRect();
    var cameraDeltaX = 0;
    var cameraDeltaY = 0;

    if (isCurrentUser && boardZoom > 1 && boardMap) {
      cameraDeltaX =
        window.innerWidth / 2 - (targetRect.left + targetRect.width / 2);
      cameraDeltaY =
        window.innerHeight / 2 - (targetRect.top + targetRect.height / 2);
      var currentTransform = new DOMMatrix(
        getComputedStyle(boardMap).transform,
      );
      boardCameraX = currentTransform.m41 + cameraDeltaX;
      boardCameraY = currentTransform.m42 + cameraDeltaY;
      boardMap.style.transitionDuration = stepDuration + "ms";
      boardMap.style.transitionTimingFunction = "ease-in-out";
      updateBoardCamera(boardMap);
    }
    var targetLeft = targetRect.left + cameraDeltaX;
    var targetTop = targetRect.top + cameraDeltaY;

    if (
      typeof proxy.animate !== "function" ||
      typeof shadowProxy.animate !== "function"
    ) {
      removeMovingTokens();
      token.style.visibility = "";
      isPlayerMoving = false;
      onComplete();
      return;
    }

    var animation = proxy.animate(
      [
        {
          left: proxy.style.left,
          top: proxy.style.top,
          width: proxy.style.width,
          height: proxy.style.height,
        },
        {
          left: targetLeft + "px",
          top: targetTop + "px",
          width: targetRect.width + "px",
          height: targetRect.height + "px",
        },
      ],
      {
        duration: stepDuration,
        easing: "ease-in-out",
      },
    );
    var shadowAnimation = shadowProxy.animate(
      [
        {
          left: shadowProxy.style.left,
          top: shadowProxy.style.top,
          width: shadowProxy.style.width,
          height: shadowProxy.style.height,
        },
        {
          left: targetLeft + shadowOffsetX + "px",
          top: targetTop + shadowOffsetY + "px",
          width: targetRect.width + "px",
          height: targetRect.height + "px",
        },
      ],
      {
        duration: stepDuration,
        easing: "ease-in-out",
      },
    );
    var animationCompleted = false;
    var animationWatchdog = setTimeout(finishAnimationStep, stepDuration + 500);

    // Kończy bieżący krok, sprawdza zmianę piętra i rozpoczyna następny krok.
    function finishAnimationStep() {
      if (animationCompleted) return;
      animationCompleted = true;
      clearTimeout(animationWatchdog);
      proxy.style.left = targetLeft + "px";
      proxy.style.top = targetTop + "px";
      proxy.style.width = targetRect.width + "px";
      proxy.style.height = targetRect.height + "px";
      shadowProxy.style.left = targetLeft + shadowOffsetX + "px";
      shadowProxy.style.top = targetTop + shadowOffsetY + "px";
      shadowProxy.style.width = targetRect.width + "px";
      shadowProxy.style.height = targetRect.height + "px";
      animation.cancel();
      shadowAnimation.cancel();
      if (stepIndex === path.length - 1 && boardMap) {
        boardMap.style.removeProperty("transition-duration");
        boardMap.style.removeProperty("transition-timing-function");
      }
      if (typeof path[stepIndex] === "number") {
        var floor = getFloor(path[stepIndex]);
        if (floor !== previousFloor) {
          try {
            showFirework(nextCell);
          } catch (error) {
            console.error("Nie udało się uruchomić animacji fajerwerków.", error);
          }
        }
        previousFloor = floor;
      }
      animateStep(stepIndex + 1);
    }

    animation.onfinish = finishAnimationStep;
  }

  animateStep(0);
}

// Wyznacza trasę po rzucie i po animacji rozlicza start oraz pole docelowe.
function executeRoll(val) {
  var player = gameState.players[gameState.turn];
  document.getElementById("dice-num").textContent = val;
  document.getElementById("dice-btn").disabled = true;
  gameState.rolled = true;

  // Movement sequence checking for passing start
  var currentFloor = getFloor(player.pos);
  var passedStartCount = 0;
  var movementPath = [];

  var currentPos = player.pos;
  for (var i = 0; i < val; i++) {
    var prevPos = currentPos;
    var nextPos = advanceOneStep(player, prevPos);
    var floorCurrent = getFloor(prevPos);
    var floorNext = getFloor(nextPos);

    if (floorNext === floorCurrent) {
      // Checks wrapping on same floor (passing Start)
      if (
        (floorCurrent === 3 && prevPos === 101 && nextPos === 84) ||
        (floorCurrent === 2 && prevPos === 83 && nextPos === 50) ||
        (floorCurrent === 1 && prevPos === 49 && nextPos === 0)
      ) {
        passedStartCount++;
      }
    }
    currentPos = nextPos;
    movementPath.push(nextPos);
  }

  // Po ruchu zapisuje pozycję i rozlicza przejście przez start.
  animatePlayerMovement(player, movementPath, function () {
    player.pos = currentPos;
    placeTokens();
    updateGamePanel();

    // Rozpoczyna rozliczanie pola po zakończeniu ruchu i obsługi startu.
    function arriveOnField() {
      if (getFloor(player.pos) !== currentFloor)
        player.boughtCrystalThisFloor = false;
      gamePhase = "awaiting_field_resolution";
      triggerFieldArrival(player);
    }
    if (passedStartCount > 0) {
      handlePassStart(player, arriveOnField);
    } else {
      arriveOnField();
    }
  });
}

// Wysyła rzut do serwera albo wykonuje go lokalnie, uwzględniając pominiętą turę.
function rollDice() {
  if (!gameState || gameState.rolled || gameState.gameOver) return;
  if (isBotGame) {
    document.getElementById("dice-btn").disabled = true;
    mpSend({ type: "roll" });
    return;
  }
  if (isMultiplayer) {
    if (gameState.turn !== myPlayerId) return;
    document.getElementById("dice-btn").disabled = true;
    mpSend({ type: "roll" });
    return;
  }
  var player = gameState.players[gameState.turn];

  // Check if player is currently in practice or piwnica skip status
  if (player.skipTurnsLeft > 0) {
    player.skipTurnsLeft--;
    showMsg(
      "⏳ " +
        player.name +
        " odbywa praktyki/przerwę! Pozostało tur do opuszczenia: " +
        player.skipTurnsLeft,
    );
    gameState.rolled = true;
    gamePhase = "turn_resolution";
    updateGamePanel();
    scheduleNextTurn(1800);
    return;
  }

  var val = Math.floor(Math.random() * 6) + 1;
  executeRoll(val);
}

// Rozlicza czesne przy przejściu przez start i obsługuje bonus lub utratę kryształu.
function handlePassStart(player, onFinished) {
  var floor = getFloor(player.pos);
  var tuition = floor === 1 ? 3 : 1;

  if (player.tempCzesnePaid) {
    player.tempCzesnePaid = false;
    showMsg("🎫 " + player.name + " mija Start! Czesne opłacone z góry!");
    updateGamePanel();
    promptStartBonus(player, onFinished);
  } else {
    if (player.coins >= tuition) {
      player.coins -= tuition;
      showMsg(
        "🪙 " +
          player.name +
          " mija Start i płaci czesne: " +
          tuition +
          " monety (pozostało: " +
          player.coins +
          ")",
      );
      updateGamePanel();
      promptStartBonus(player, onFinished);
    } else {
      player.crystals = Math.max(0, player.crystals - 1);
      showMsg(
        "⚠️ Brak monet na czesne (" +
          tuition +
          ")! " +
          player.name +
          " traci 1 kryształek! (pozostało: " +
          player.crystals +
          ")",
      );
      updateGamePanel();

      if (player.crystals === 0) {
        var currentFloor = getFloor(player.pos);
        if (currentFloor === 2) {
          player.pos = 84;
          showMsg(
            "📉 " +
              player.name +
              " ma 0 kryształków! Zostaje cofnięty/a na 2. piętro (Start III, cell 84)!",
          );
          placeTokens();
          updateGamePanel();
        } else if (currentFloor === 1) {
          player.pos = 50;
          showMsg(
            "📉 " +
              player.name +
              " ma 0 kryształków! Zostaje cofnięty/a na 1. piętro (Start II, cell 50)!",
          );
          placeTokens();
          updateGamePanel();
        }
      }
      onFinished();
    }
  }
}

// Pokazuje wybór bonusu po opłaceniu czesnego lub losuje bonus przeciwnika.
function promptStartBonus(player, onFinished) {
  if (player.id === myPlayerId) {
    var floor = getFloor(player.pos);
    var tuition = floor === 1 ? 3 : 1;
    document.getElementById("start-tuition-msg").textContent =
      "Pomyślnie opłacono czesne w wysokości " + tuition + " 🪙.";
    document.getElementById("start-modal").style.display = "flex";
    startModalCallback = onFinished;
  } else {
    var choices = ["coin", "hp", "luck"];
    var b = choices[Math.floor(Math.random() * choices.length)];
    if (b === "coin") {
      player.coins += 1;
      showMsg(
        "🤖 " + player.name + " wybrał darmową monetę jako bonus semestralny!",
      );
    } else if (b === "hp") {
      player.hp += 1;
      showMsg(
        "🤖 " +
          player.name +
          " wybrał punkt zdrowia (+1 HP) jako bonus semestralny!",
      );
    } else {
      player.luck += 1;
      showMsg(
        "🤖 " +
          player.name +
          " wybrał punkt szczęścia (+1 szczęścia) jako bonus semestralny!",
      );
    }
    updateGamePanel();
    setTimeout(onFinished, 1200);
  }
}

// Przekazuje lub lokalnie przyznaje wybrany bonus semestralny.
function claimStartBonus(type) {
  if (isBotGame) {
    document.getElementById("start-modal").style.display = "none";
    mpSend({ type: "claim_bonus", bonus: type });
    return;
  }
  if (isMultiplayer) {
    document.getElementById("start-modal").style.display = "none";
    mpSend({ type: "claim_bonus", bonus: type });
    return;
  }
  if (!gameState) return;
  var player = gameState.players[myPlayerId];
  if (type === "coin") {
    player.coins += 1;
    showMsg("🎉 Wybrałeś/aś dodatkową monetę!");
  } else if (type === "hp") {
    player.hp += 1;
    showMsg("🎉 Wybrałeś/aś dodatkowe zdrowie (+1 HP)!");
  } else if (type === "luck") {
    player.luck += 1;
    showMsg("🎉 Wybrałeś/aś punkt szczęścia studenta (+1 szczęścia)!");
  }
  document.getElementById("start-modal").style.display = "none";
  updateGamePanel();

  if (startModalCallback) {
    var cb = startModalCallback;
    startModalCallback = null;
    cb();
  }
}

// Wykonuje wybraną kartę szansy i rozlicza jej skutki.
function executeChanceCard(cardIndex) {
  var player = gameState.players[gameState.turn];
  var card = SZANSA_KARTY[cardIndex];
  var result = card(player);

  showMsg(result.msg);
  if (typeof animateDiceCard === "function") {
    animateDiceCard(result.msg);
  }

  updateGamePanel();

  scheduleNextTurn(2000);
}

// Wyświetla animowaną kartę komunikatu, jeśli funkcja animacji jest dostępna.
function safeAnimateDiceCard(message) {
  if (typeof animateDiceCard === "function") {
    animateDiceCard(message);
  }
}

// Rozlicza działanie pola, na którym zatrzymał się gracz.
function triggerFieldArrival(player) {
  gamePhase = "resolving_field";
  var type = getCellType(player.pos);
  if (type === "sala") {
    triggerQuiz(player, 1);
  } else if (type === "aula") {
    triggerQuiz(player, 2);
  } else if (type === "dziekanat") {
    triggerDziekanat(player);
  } else if (type === "lazienka") {
    showMsg(
      "🚽 " +
        player.name +
        " w łazience: Pusta kabina! Chwila oddechu, nic się nie dzieje.",
    );
    scheduleNextTurn(1500);
  } else if (type === "praktyki") {
    // Praktyki możliwe tylko do 2 razy
    if (player.practicesCompleted < 2) {
      player.practicesCompleted++;
      player.crystals += 1;
      if (player.hasShortenCard) {
        player.skipTurnsLeft = 1;
        player.hasShortenCard = false;
        showMsg(
          "📋 " +
            player.name +
            " realizuje praktyki (" +
            player.practicesCompleted +
            "/2)! Masz kartę skróconych praktyk → tracisz tylko 1 turę i otrzymujesz +1 kryształek! 💎",
        );
      } else if (player.klass === "sportowiec") {
        player.skipTurnsLeft = 2;
        showMsg(
          "🏃 " +
            player.name +
            " realizuje praktyki (" +
            player.practicesCompleted +
            "/2)! Jako Sportowiec kończysz je szybciej → tracisz 2 tury i otrzymujesz +1 kryształek! 💎",
        );
      } else {
        player.skipTurnsLeft = 3;
        showMsg(
          "💼 " +
            player.name +
            " realizuje praktyki (" +
            player.practicesCompleted +
            "/2)! Tracisz 3 tury i otrzymujesz +1 kryształek! 💎",
        );
      }
      updateGamePanel();
      scheduleNextTurn(2200);
    } else {
      // Po 2 praktykach - pole staje się zwykłą salą (pytanie)
      showMsg(
        "📚 " +
          player.name +
          " odwiedza pole praktyk, ale już zaliczył praktyki 2 razy! Zwykła sala - pytanie!",
      );
      triggerQuiz(player, 1);
    }
  } else if (type === "biblioteka") {
    player.wisdom += 1;
    player.hints += 1;
    var floor = getFloor(player.pos);
    if (floor === 1) {
      if (player.id === myPlayerId) {
        if (player.coins >= 2) {
          var yes = confirm(
            "📖 Biblioteka: Czy chcesz wymienić 2 monety na 1 Kryształek? 💎",
          );
          if (yes) {
            player.coins -= 2;
            player.crystals += 1;
            showMsg("📖 Wymiana w bibliotece: -2 monety → +1 Kryształek!");
          } else {
            showMsg("📖 Odmówiłeś/aś wymiany w bibliotece.");
          }
        } else {
          showMsg(
            "📖 Biblioteka: Nie masz wystarczająco dużo monet (min. 2 🪙) na wymianę na kryształek!",
          );
        }
      } else {
        if (player.coins >= 2 && player.crystals < 15) {
          player.coins -= 2;
          player.crystals += 1;
          showMsg(
            "🤖 " +
              player.name +
              " wymienił 2 monety na 1 Kryształek w bibliotece!",
          );
        }
      }
    } else {
      var message =
        "📖 " +
        player.name +
        " w bibliotece: Otrzymuje +1 mądrości 🧠 oraz darmową podpowiedź 💡!";
      showMsg(message);
      safeAnimateDiceCard(message);
    }
    updateGamePanel();
    scheduleNextTurn(2000);
  } else if (type === "strefarelaksu") {
    player.luck += 1;
    var message =
      "⭐ " +
      player.name +
      " w strefie relaksu: Odpoczynek pomaga w nauce! +1 szczęścia!";
    showMsg(message);
    safeAnimateDiceCard(message);
    updateGamePanel();
    scheduleNextTurn(1500);
  } else if (type === "stolowka") {
    var floor = getFloor(player.pos);
    var message;
    if (floor === 1) {
      message = "🥪 Stołówka na parterze jest zamknięta! Brak bonusów.";
    } else {
      player.hp += 1;
      message =
        "🥪 " +
        player.name +
        " w stołówce: Pożywny obiad regeneruje zdrowie! +1 HP! ♥";
    }
    showMsg(message);
    safeAnimateDiceCard(message);
    updateGamePanel();
    scheduleNextTurn(1500);
  } else if (type === "piwnica") {
    player.hp = Math.max(0, player.hp - 1);
    player.skipTurnsLeft = 1;
    showMsg("🚬 " + player.name + " na podwórku traci 1 HP i 1 kolejkę!");
    updateGamePanel();
    scheduleNextTurn(1500);
  } else if (type === "automaty") {
    if (player.coins >= 1) {
      player.coins -= 1;
      var hpGained = player.klass === "sportowiec" ? 2 : 1;
      player.hp += hpGained;
      showMsg(
        "🥤 " +
          player.name +
          " zjadł przekąskę z automatu! Koszt: -1 moneta, zysk: +" +
          hpGained +
          " HP! ♥",
      );
    } else {
      showMsg(
        "🥤 " +
          player.name +
          " wchodzi na pole automatów, ale nie ma monet na zakup batona.",
      );
    }
    updateGamePanel();
    scheduleNextTurn(2000);
  } else if (type === "szansa") {
    var cardIndex = Math.floor(Math.random() * SZANSA_KARTY.length);
    executeChanceCard(cardIndex);
  } else {
    showMsg(player.name + " stoi na bezpiecznym polu.");
    scheduleNextTurn(1500);
  }
}

// Zgłasza, że rozstrzyganie quizu należy do serwera.
function triggerQuiz() {
  console.error("Quiz rozstrzyga serwer.");
}

// Animuje kartę pytania, a następnie wywołuje obsługę quizu.
function triggerQuizAnimated(player, quizType) {
  const stack = document.querySelector(".k32 .card-top");
  const flight = document.querySelector(".question-card-flight");
  const inner = document.querySelector(".question-card-test-inner");
  if (!stack || !flight || !inner) {
    console.error("Nie znaleziono elementów animacji karty.");
    triggerQuiz(player, quizType);
    return;
  }
  const rect = stack.getBoundingClientRect();
  const startX = rect.left + rect.width / 2;
  const startY = rect.top + rect.height / 2;
  const endX = window.innerWidth / 2;
  const endY = window.innerHeight / 2;
  const startScale = Math.min(0.65, rect.width / 280);
  flight.style.left = startX + "px";
  flight.style.top = startY + "px";
  flight.style.display = "block";
  flight.style.animation = "none";
  inner.style.animation = "none";
  void flight.offsetWidth;
  flight.animate(
    [
      {
        left: startX + "px",
        top: startY + "px",
        transform: `translate(-50%, -50%) rotate(-90deg) scale(${startScale})`,
      },
      {
        left: endX + "px",
        top: endY + "px",
        transform: "translate(-50%, -50%) rotate(0deg) scale(1)",
      },
    ],
    {
      duration: 650,
      easing: "cubic-bezier(.2, .8, .3, 1)",
      fill: "forwards",
    },
  );
  inner.animate(
    [{ transform: "rotateY(0deg)" }, { transform: "rotateY(180deg)" }],
    {
      duration: 200,
      delay: 650,
      easing: "ease-in",
      fill: "forwards",
    },
  );
  // Po animacji karty ukrywa ją i przekazuje obsługę quizu dalej.
  setTimeout(function () {
    flight.style.display = "none";
    triggerQuiz(player, quizType);
  }, 900);
}

// Wyświetla pytanie, odpowiedzi i dostępne podpowiedzi oraz obsługuje wybór odpowiedzi.
function renderQuizModal(q, number, total, hiddenAnswers, wisdomUsed, player, onAnswer) {
  document.getElementById("quiz-card-question-text").innerHTML =
    `<strong>Pytanie ${number} z ${total}:</strong><br><br>${q.q}`;
  var answersContainer = document.getElementById("quiz-card-answers-container");
  answersContainer.innerHTML = "";
  // Tworzy przycisk dla każdej odpowiedzi na pytanie.
  q.a.forEach(function (ans, index) {
    var btn = document.createElement("button");
    btn.className = "";
    btn.innerHTML = `<span style="color:#402462; font-weight:bold; margin-right:8px;">
                ${String.fromCharCode(65 + index)}:
            </span> ${ans}`;
    // Blokuje odpowiedzi i rozpoczyna zamykanie karty po wyborze.
    btn.onclick = function () {
      if (btn.disabled) return;
      // Blokuje każdy przycisk odpowiedzi.
      answersContainer.querySelectorAll("button").forEach(function (button) {
        button.disabled = true;
      });
      var flight = document.querySelector(".question-card-flight");
      var card = document.getElementById("question-card-test");
      if (!flight || !card) {
        onAnswer(index);
        return;
      }
      var currentTransform = getComputedStyle(flight).transform;
      if (currentTransform === "none") {
        currentTransform = "translateY(0)";
      }
      // Po krótkiej przerwie animuje zniknięcie karty.
      setTimeout(function () {
        var animation = flight.animate(
          [
            {
              transform: currentTransform,
              opacity: 1,
            },
            {
              transform: currentTransform + " translateY(120vh)",
              opacity: 1,
            },
          ],
          {
            duration: 300,
            easing: "ease-in",
            fill: "forwards",
          },
        );
        // Po animacji planuje ukrycie karty i przekazanie odpowiedzi.
        animation.onfinish = function () {
          // Resetuje wygląd karty i przekazuje indeks wybranej odpowiedzi.
          setTimeout(function () {
            card.style.display = "none";
            flight.style.transform = "";
            flight.style.opacity = "";
            quizCardVisible = false;
            onAnswer(index);
          }, 100);
        };
      }, 300);
    };
    answersContainer.appendChild(btn);
  });
  // Wyszarza odpowiedzi ukryte przez użycie podpowiedzi.
  (hiddenAnswers || []).forEach(function (index) {
    var hiddenButton = answersContainer.children[index];

    if (hiddenButton) {
      hiddenButton.style.opacity = "0.3";
      hiddenButton.style.pointerEvents = "none";
    }
  });
  updateQuizActionButtons(q, hiddenAnswers || [], wisdomUsed, player);
  document.getElementById("quiz-modal").style.display = "none";
  document.getElementById("question-card-test").style.display = "none";
  quizCardVisible = false;
  var questionCard = document.getElementById("question-card-test");
  questionCard.style.display = "block";
  if (!quizCardVisible) {
    quizCardVisible = true;
    animateQuizCard();
  }
}

function updateQuizActionButtons(q, hiddenAnswers, wisdomUsed, player) {
  var hintBtn = document.getElementById("quiz-hint-btn");
  if (hintBtn) {
    hintBtn.style.display = "block";
    if (hiddenAnswers.length > 0) {
      hintBtn.disabled = true;
      hintBtn.innerHTML = "💡 Usunięto już odpowiedź w tym pytaniu";
    } else if (player.hints > 0) {
      hintBtn.disabled = false;
      hintBtn.innerHTML = `💡 Użyj darmowej podpowiedzi (Dostępne: ${player.hints})`;
    } else if (player.coins >= 1) {
      hintBtn.disabled = false;
      hintBtn.innerHTML = "🪙 Kup podpowiedź 50/50 (Koszt: 1 moneta)";
    } else {
      hintBtn.disabled = true;
      hintBtn.innerHTML = "💡 Podpowiedź 50/50 – brak dostępnych zasobów";
    }
  }

  var wisdomBtn = document.getElementById("quiz-wisdom-btn");
  if (!wisdomBtn) return;
  wisdomBtn.style.display = "block";
  if (wisdomUsed) {
    wisdomBtn.disabled = true;
    wisdomBtn.innerHTML = "🧠 Mądrość została już użyta w tym quizie";
  } else if (hiddenAnswers.length > 0) {
    wisdomBtn.disabled = true;
    wisdomBtn.innerHTML = "🧠 W tym pytaniu użyto już podpowiedzi";
  } else if (player.wisdom > 0) {
    wisdomBtn.disabled = false;
    wisdomBtn.innerHTML = `🧠 Usuń błędną odpowiedź (koszt: 1 mądrości, masz: ${player.wisdom})`;
  } else {
    wisdomBtn.disabled = true;
    wisdomBtn.innerHTML = "🧠 Brak punktów mądrości";
  }
}

// Animuje przelot i odwrócenie karty pytania.
function animateQuizCard() {
  const stack = document.querySelector(".k32 .card-top");
  const flight = document.querySelector(".question-card-flight");
  const inner = document.querySelector(".question-card-test-inner");
  if (!stack || !flight || !inner) {
    console.error("Nie znaleziono stosu lub karty quizowej.");
    return false;
  }
  const rect = stack.getBoundingClientRect();
  const startX = rect.left + rect.width / 2;
  const startY = rect.top + rect.height / 2;
  const endX = window.innerWidth / 2;
  const endY = window.innerHeight / 2;
  const startScale = Math.min(0.65, rect.width / 420);
  // Anuluje poprzednie animacje przelotu karty.
  flight.getAnimations().forEach((animation) => animation.cancel());
  // Anuluje poprzednie animacje odwracania karty.
  inner.getAnimations().forEach((animation) => animation.cancel());
  flight.style.left = startX + "px";
  flight.style.top = startY + "px";
  flight.style.display = "block";
  inner.style.transform = "rotateY(0deg)";
  void flight.offsetWidth;
  const flightAnimation = flight.animate(
    [
      {
        left: startX + "px",
        top: startY + "px",
        transform: `translate(-50%, -50%) rotate(-90deg) scale(${startScale})`,
      },
      {
        left: endX + "px",
        top: endY + "px",
        transform: "translate(-50%, -50%) rotate(0deg) scale(1)",
      },
    ],
    {
      duration: 650,
      easing: "cubic-bezier(.2, .8, .3, 1)",
      fill: "forwards",
    },
  );
  const flipAnimation = inner.animate(
    [{ transform: "rotateY(0deg)" }, { transform: "rotateY(180deg)" }],
    {
      duration: 200,
      delay: 650,
      easing: "ease-in",
      fill: "forwards",
    },
  );
  return Promise.all([flightAnimation.finished, flipAnimation.finished]);
}

// Przekazuje użycie podpowiedzi serwerowi lub lokalnie ukrywa dwie błędne odpowiedzi.
function useQuiz1Hint() {
  if (isBotGame) {
    mpSend({ type: "use_hint" });
    return;
  }
  if (isMultiplayer) {
    mpSend({ type: "use_hint" });
    return;
  }
  if (!quizContext || (quizContext.hiddenAnswers || []).length > 0) return;
  var player = quizContext.player;
  if (player.hints > 0) {
    player.hints--;
  } else if (player.coins >= 1) {
    player.coins--;
  } else {
    return;
  }
  updateGamePanel();

  var q = quizContext.questions[quizContext.answered];
  var correctIndex = q.c;
  var wrongIndices = [];
  // Zbiera indeksy odpowiedzi innych niż poprawna.
  q.a.forEach(function (_, i) {
    if (i !== correctIndex) wrongIndices.push(i);
  });
  // Losowo przestawia indeksy błędnych odpowiedzi.
  wrongIndices.sort(function () {
    return 0.5 - Math.random();
  });
  var toHide = wrongIndices.slice(0, 2);
  quizContext.hiddenAnswers = toHide;

  var buttons = document.getElementById("quiz-card-answers-container").children;
  for (var i = 0; i < buttons.length; i++) {
    if (toHide.includes(i)) {
      buttons[i].style.opacity = "0.3";
      buttons[i].style.pointerEvents = "none";
    }
  }
  updateQuizActionButtons(q, toHide, quizContext.wisdomUsed, player);
  showMsg("💡 Użyto podpowiedzi! Ukryto 2 błędne odpowiedzi.");
}

function useQuizWisdom() {
  if (isBotGame || isMultiplayer) {
    mpSend({ type: "use_wisdom" });
    return;
  }

  if (!quizContext || !quizContext.player || quizContext.wisdomUsed) return;
  var player = quizContext.player;
  if (player.wisdom < 1 || (quizContext.hiddenAnswers || []).length > 0) return;

  var q = quizContext.questions[quizContext.answered];
  var wrongIndices = [];
  q.a.forEach(function (_, index) {
    if (index !== q.c) wrongIndices.push(index);
  });
  if (wrongIndices.length === 0) return;

  var selected = wrongIndices[Math.floor(Math.random() * wrongIndices.length)];
  player.wisdom--;
  quizContext.hiddenAnswers = [selected];
  quizContext.wisdomUsed = true;

  var buttons = document.getElementById("quiz-card-answers-container").children;
  buttons[selected].style.opacity = "0.3";
  buttons[selected].style.pointerEvents = "none";
  updateQuizActionButtons(q, quizContext.hiddenAnswers, true, player);
  updateGamePanel();
  showMsg("🧠 Użyto 1 punktu mądrości! Usunięto jedną błędną odpowiedź.");
}

var diceCardCanClose = false;
let diceCardCloseTimer = null;

// Pokazuje i animuje kartę komunikatu, planując jej zamknięcie.
function animateDiceCard(message) {
  const stack = document.querySelector(".k35 .card-top");
  const flight = document.querySelector(".dice-card-flight");
  const inner = document.querySelector(".dice-card-inner");
  const messageBox = document.getElementById("dice-card-message");
  if (!stack || !flight || !inner || !messageBox) {
    console.error("Nie znaleziono stosu lub karty k35.");
    return Promise.resolve(false);
  }
  messageBox.textContent = message;
  diceCardCanClose = false;
  const rect = stack.getBoundingClientRect();
  const startX = rect.left + rect.width / 2;
  const startY = rect.top + rect.height / 2;
  const endX = window.innerWidth / 2;
  const endY = window.innerHeight / 2;
  const startScale = Math.min(0.65, rect.width / 420);
  // Anuluje poprzednie animacje przelotu karty komunikatu.
  flight.getAnimations().forEach((animation) => animation.cancel());
  // Anuluje poprzednie animacje odwracania karty komunikatu.
  inner.getAnimations().forEach((animation) => animation.cancel());
  flight.style.left = startX + "px";
  flight.style.top = startY + "px";
  flight.style.display = "block";
  inner.style.transform = "rotateY(0deg)";
  void flight.offsetWidth;
  const flightAnimation = flight.animate(
    [
      {
        left: startX + "px",
        top: startY + "px",
        transform: `translate(-50%, -50%) rotate(90deg) scale(${startScale})`,
      },
      {
        left: endX + "px",
        top: endY + "px",
        transform: "translate(-50%, -50%) rotate(0deg) scale(1)",
      },
    ],
    {
      duration: 650,
      easing: "cubic-bezier(.2, .8, .3, 1)",
      fill: "forwards",
    },
  );
  const flipAnimation = inner.animate(
    [{ transform: "rotateY(0deg)" }, { transform: "rotateY(180deg)" }],
    {
      duration: 200,
      delay: 650,
      easing: "ease-in",
      fill: "forwards",
    },
  );
  return Promise.all([flightAnimation.finished, flipAnimation.finished]).then(
    // Po pokazaniu karty umożliwia jej zamknięcie i ustawia licznik.
    () => {
      diceCardCanClose = true;
      clearTimeout(diceCardCloseTimer);
      // Automatycznie zamyka kartę po ustalonym czasie.
      diceCardCloseTimer = setTimeout(() => {
        closeDiceCard();
      }, 3000);
      return true;
    },
  );
}

// Animuje zamknięcie widocznej karty komunikatu i resetuje jej położenie.
function closeDiceCard() {
  const flight = document.querySelector(".dice-card-flight");
  const inner = document.querySelector(".dice-card-inner");
  if (
    !flight ||
    !inner ||
    flight.style.display === "none" ||
    !diceCardCanClose
  ) {
    return Promise.resolve();
  }
  diceCardCanClose = false;
  clearTimeout(diceCardCloseTimer);
  // Anuluje aktywne animacje przelotu karty.
  flight.getAnimations().forEach((anim) => anim.cancel());
  // Anuluje aktywne animacje odwracania karty.
  inner.getAnimations().forEach((anim) => anim.cancel());
  inner.style.transform = "rotateY(180deg)";
  const centerX = window.innerWidth / 2;
  const centerY = window.innerHeight / 2;
  const flightAnimation = flight.animate(
    [
      {
        left: centerX + "px",
        top: centerY + "px",
        transform: "translate(-50%, -50%) rotate(0deg) scale(1)",
      },
      {
        left: centerX + "px",
        top: "-350px",
        transform: "translate(-50%, -50%) rotate(0deg) scale(1)",
      },
    ],
    {
      duration: 200,
      easing: "cubic-bezier(.4, 0, 1, 1)",
      fill: "forwards",
    },
  );
  // Po zakończeniu przelotu ukrywa kartę i resetuje jej styl.
  return flightAnimation.finished.then(() => {
    flight.style.display = "none";
    flight.style.left = "";
    flight.style.top = "";
    flight.style.transform = "";
    inner.style.transform = "";
  });
}

// Podłącza jednorazowo obsługę zamknięcia karty po kliknięciu.
function bindDiceCardClick() {
  const flight = document.querySelector(".dice-card-flight");
  if (!flight || flight.dataset.diceBound === "1") return;
  flight.dataset.diceBound = "1";
  // Zatrzymuje propagację kliknięcia i zamyka kartę.
  flight.addEventListener("click", function (e) {
    e.stopPropagation();
    closeDiceCard();
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bindDiceCardClick);
} else {
  bindDiceCardClick();
}

window.animateDiceCard = animateDiceCard;
window.closeDiceCard = closeDiceCard;

// Wyświetla dziekanat i dostosowuje dostępne akcje do stanu gracza.
function openDziekanatModal(player) {
  var obronaBtn = document.getElementById("dk-btn-obrona");
  obronaBtn.style.display =
    getFloor(player.pos) === 1 && player.crystals >= 30 ? "flex" : "none";

  document.getElementById("dk-btn-prepay").disabled =
    player.coins < 1 || player.tempCzesnePaid;
  document.getElementById("dk-btn-hp").disabled = player.coins < 2;
  document.getElementById("dk-btn-crystal").disabled =
    player.coins < 3 || player.boughtCrystalThisFloor;
  document.getElementById("dk-btn-shorten").disabled =
    player.coins < 2 || player.hasShortenCard;

  document.getElementById("dziekanat-modal").style.display = "flex";
}

// Otwiera dziekanat dla gracza o identyfikatorze zero.
function triggerDziekanat(player) {
  if (player.id === 0) openDziekanatModal(player);
}

// Zamyka dziekanat i przekazuje wyjście serwerowi albo planuje następną turę.
function closeDziekanatModal() {
  document.getElementById("dziekanat-modal").style.display = "none";
  if (isBotGame || isMultiplayer) {
    mpSend({ type: "dziekanat", choice: "leave" });
  } else {
    scheduleNextTurn(500);
  }
}

// Wysyła wybraną akcję dziekanatu do serwera i zamyka okno.
function applyDziekanat(action) {
  if (isBotGame || isMultiplayer) {
    document.getElementById("dziekanat-modal").style.display = "none";
    mpSend({ type: "dziekanat", choice: action });
    return;
  }
}

// Kończy grę i wyświetla wynik lub dyplom zwycięzcy.
function triggerVictory(winner) {
  gameState.gameOver = true;
  gameState.rolled = true;
  document.getElementById("dice-btn").disabled = true;

  winner.pos = "k25";
  gamePhase = "finished";
  placeTokens();

  var degreeText =
    winner.degree || (winner.klass === "madrala" ? "INŻYNIER" : "LICENCJAT");

  if (winner.id === myPlayerId) {
    document.getElementById("diploma-student-name").textContent =
      winner.name.toUpperCase();
    document.getElementById("diploma-student-class").textContent =
      winner.klass.toUpperCase() + " (WSB MERITO)";
    document.getElementById("diploma-earned-degree").textContent = degreeText;

    var statSummary = `
            <strong>Zebrane Kryształki:</strong> ${winner.crystals} 💎 (wymagane 15)<br>
            <strong>Końcowe Monety:</strong> ${winner.coins} 🪙<br>
            <strong>Mądrość:</strong> ${winner.wisdom} 🧠<br>
            <strong>Szczęście:</strong> ${winner.luck} ⭐<br>
            <strong>Zdrowie (HP):</strong> ${winner.hp} ♥
        `;
    document.getElementById("diploma-stats-summary").innerHTML = statSummary;
    document.getElementById("diploma-modal").style.display = "flex";
    showMsg(`🏆 Gratulacje! Ukończyłeś studia z tytułem ${degreeText}!`);
  } else {
    showMsg(
      `🏆 Gra zakończona! Gracz ${winner.name} obronił pracę jako pierwszy i otrzymał tytuł: ${degreeText}!`,
    );
  }
}

// Planuje rozpoczęcie następnej tury po podanym opóźnieniu.
function scheduleNextTurn(delay) {
  if (!gameState) return;
  var scheduledTurnNumber = Number.isInteger(gameState.turnNumber)
    ? gameState.turnNumber
    : 0;
  // Rozpoczyna następną turę, jeśli numer tury nadal się zgadza.
  setTimeout(function () {
    nextTurn(scheduledTurnNumber);
  }, delay);
}

// Przechodzi do następnego gracza, pomijając nieaktualne wywołania.
function nextTurn(expectedTurnNumber) {
  if (gameState.gameOver) return;
  var currentTurnNumber = Number.isInteger(gameState.turnNumber)
    ? gameState.turnNumber
    : 0;
  if (
    expectedTurnNumber !== undefined &&
    expectedTurnNumber !== currentTurnNumber
  )
    return;
  var endedPlayer = gameState.players[gameState.turn];
  var hpCrystalLost = endedPlayer.hp <= 0 && endedPlayer.crystals > 0;
  if (hpCrystalLost) endedPlayer.crystals--;
  gameState.turn = (gameState.turn + 1) % gameState.players.length;
  gameState.turnNumber = currentTurnNumber + 1;
  gameState.rolled = false;
  gamePhase = "awaiting_roll";
  updateGamePanel();
  var current = gameState.players[gameState.turn];
  var penaltyMessage = hpCrystalLost
    ? endedPlayer.name + " ma 0 HP i traci 1 kryształek. "
    : "";

  if (current.id === 1) {
    showMsg(penaltyMessage + "Tura " + current.name + "...");
    setTimeout(rollDice, 1200);
  } else {
    document.getElementById("dice-btn").disabled = false;
    showMsg(penaltyMessage + "Twoja tura – rzuć kostką!");
  }
}

var boardZoom = 1;
var boardCameraX = 0;
var boardCameraY = 0;
var isPlayerMoving = false;

// Oblicza najmniejsze powiększenie, przy którym plansza mieści się w oknie.
function getMinBoardZoom(board, boardMap) {
  var frameWidth = board.offsetWidth - boardMap.offsetWidth;
  var frameHeight = board.offsetHeight - boardMap.offsetHeight;
  var availableWidth = Math.max(1, window.innerWidth - frameWidth - 32);
  var availableHeight = Math.max(1, window.innerHeight - frameHeight - 32);
  return Math.min(
    1,
    availableWidth / boardMap.offsetWidth,
    availableHeight / boardMap.offsetHeight,
  );
}

// Stosuje aktualne powiększenie i przesunięcie kamery planszy.
function updateBoardCamera(boardMap) {
  boardMap.classList.toggle("room-backgrounds-visible", boardZoom >= 1.2);
  if (boardZoom === 1 && boardCameraX === 0 && boardCameraY === 0) {
    boardMap.style.removeProperty("transform");
    return;
  }
  boardMap.style.transform =
    "translate(" +
    boardCameraX +
    "px, " +
    boardCameraY +
    "px) scale(" +
    boardZoom +
    ")";
}

// Odczytuje punkt odniesienia transformacji mapy planszy.
function getBoardTransformOrigin(boardMap) {
  var values = getComputedStyle(boardMap).transformOrigin.split(" ");
  return { x: parseFloat(values[0]), y: parseFloat(values[1]) };
}

// Podłącza przybliżanie planszy kółkiem myszy i obsługę zmiany rozmiaru okna.
function initializeBoardZoom() {
  var board = document.querySelector(".board");
  var boardMap = board && board.querySelector(".board-map");
  if (!board || !boardMap) return;

  board.addEventListener(
    "wheel",
    // Zmienia skalę planszy kółkiem myszy i centruje widok na pionku.
    function (event) {
      if (isPlayerMoving) {
        event.preventDefault();
        return;
      }
      if (!board.querySelector(".player-token-current")) return;
      if (
        event.target.closest(
          ".overlay, .class-popup, .confirmation-overlay, .custom-modal, .fp-modal, .wait-modal, .diploma-content",
        )
      )
        return;

      event.preventDefault();

      var minZoom = getMinBoardZoom(board, boardMap);
      var nextZoom = Math.max(
        minZoom,
        Math.min(3, boardZoom * Math.exp(-event.deltaY * 0.001)),
      );
      if (nextZoom === boardZoom) return;

      if (nextZoom <= minZoom) {
        boardZoom = minZoom;
        boardCameraX = 0;
        boardCameraY = 0;
      } else if (nextZoom <= 1) {
        boardZoom = nextZoom;
        boardCameraX = 0;
        boardCameraY = 0;
      } else {
        var token = board.querySelector(".player-token-current");
        if (token) {
          var tokenRect = token.getBoundingClientRect();
          var mapRect = boardMap.getBoundingClientRect();
          var currentTransform = new DOMMatrix(
            getComputedStyle(boardMap).transform,
          );
          var transformOrigin = getBoardTransformOrigin(boardMap);
          var viewportCenterX = window.innerWidth / 2;
          var viewportCenterY = window.innerHeight / 2;
          var tokenOffsetX =
            (tokenRect.left + tokenRect.width / 2 - mapRect.left) /
            currentTransform.a;
          var tokenOffsetY =
            (tokenRect.top + tokenRect.height / 2 - mapRect.top) /
            currentTransform.d;
          var mapOriginX =
            mapRect.left -
            currentTransform.m41 -
            (1 - currentTransform.a) * transformOrigin.x;
          var mapOriginY =
            mapRect.top -
            currentTransform.m42 -
            (1 - currentTransform.d) * transformOrigin.y;

          boardZoom = nextZoom;
          boardCameraX =
            viewportCenterX -
            mapOriginX -
            tokenOffsetX * boardZoom -
            (1 - boardZoom) * transformOrigin.x;
          boardCameraY =
            viewportCenterY -
            mapOriginY -
            tokenOffsetY * boardZoom -
            (1 - boardZoom) * transformOrigin.y;
        } else {
          boardZoom = nextZoom;
        }
      }

      updateBoardCamera(boardMap);
    },
    { passive: false },
  );

  // Dostosowuje minimalną skalę i położenie planszy po zmianie rozmiaru okna.
  window.addEventListener("resize", function () {
    if (boardZoom === 1 && boardCameraX === 0 && boardCameraY === 0) return;
    var minZoom = getMinBoardZoom(board, boardMap);
    if (boardZoom <= minZoom) {
      boardZoom = minZoom;
      boardCameraX = 0;
      boardCameraY = 0;
    }
    updateBoardCamera(boardMap);
  });
}

// Rozmieszcza pionki graczy na polach według aktualnego stanu gry.
function placeTokens() {
  if (isPlayerMoving) return;
  // Usuwa stary pionek przed odtworzeniem wszystkich pionków.
  document.querySelectorAll(".player-token").forEach(function (t) {
    t.remove();
  });
  if (!gameState) return;
  // Tworzy i umieszcza pionek dla kolejnego gracza.
  gameState.players.forEach(function (p, i) {
    var selector = typeof p.pos === "string" ? "." + p.pos : ".c" + p.pos;
    var cell = document.querySelector(selector);
    if (!cell) return;

    var token = document.createElement("div");
    token.className = "player-token player-token-" + (i + 1);

    var isCurrentUser = isMultiplayer ? p.id === myPlayerId : p.id === 0;
    if (isCurrentUser) token.classList.add("player-token-current");
    var avatarState = p.avatar || (isCurrentUser ? currentUserAvatar : null);
    if (avatarState) {
      renderAvatarLayers(token, avatarState);
    } else if (!isMultiplayer && p.id === 1) {
      var img = document.createElement("img");
      img.src = "img/komputer.png";
      img.alt = p.name || "Komputer";
      img.title = p.name || "Komputer";
      token.appendChild(img);
    }

    cell.appendChild(token);
  });
}

// Aktualizuje panele graczy, ich statystyki i dostępność rzutu kostką.
function updateGamePanel() {
  if (!gameState) return;
  var diceButton = document.getElementById("dice-btn");
  if (diceButton) {
    diceButton.disabled =
      gameState.gameOver ||
      gameState.rolled ||
      (isMultiplayer ? gameState.turn !== myPlayerId : gameState.turn !== 0);
  }

  // Aktualizuje panel, awatar i statystyki kolejnego gracza.
  gameState.players.forEach(function (player, index) {
    var panel = document.getElementById("gp-p" + (index + 1));
    if (panel) panel.style.display = "flex";
    var badge = document.querySelector("#gp-p" + (index + 1) + " .pp-dot");
    var isCurrentUser = isMultiplayer
      ? player.id === myPlayerId
      : player.id === 0;
    if (!badge) return;

    var avatarState =
      player.avatar || (isCurrentUser ? currentUserAvatar : null);
    if (avatarState) {
      if (!badge.classList.contains("avatar-container")) {
        renderAvatarLayers(badge, avatarState);
      } else {
        renderAvatar(avatarState, badge);
      }
      badge.style.background = "transparent";
    } else {
      badge.classList.remove("avatar-container");
      badge.replaceChildren();
      badge.style.background = isMultiplayer
        ? ["#e74c3c", "#4488d6", "#31a36b", "#e5ac28"][index]
        : "";
    }
    renderStatBar("gp-p" + (index + 1) + "-stat", player, _prevStats[index]);
    var playerName = document.getElementById("gp-p" + (index + 1) + "-name");
    if (playerName) {
      playerName.querySelector(".pp-player-name").textContent = player.name;
      playerName.querySelector(".pp-player-class").textContent =
        player.klass;
    }
    if (panel)
      panel.classList.toggle(
        "gp-active",
        gameState.turn === index && !gameState.gameOver,
      );
    _prevStats[index] = {
      hp: player.hp,
      wisdom: player.wisdom,
      luck: player.luck,
      crystals: player.crystals,
      coins: player.coins,
    };
  });
  for (var index = gameState.players.length; index < 4; index++) {
    var unusedPanel = document.getElementById("gp-p" + (index + 1));
    if (unusedPanel) unusedPanel.style.display = "none";
  }
}

// Wyświetla statystyki gracza i oznacza ich zmiany względem poprzedniego stanu.
function renderStatBar(id, player, prev) {
  var el = document.getElementById(id);
  if (!el) return;

  var hpMax = 5;
  var hearts = "";
  for (var i = 0; i < hpMax; i++) {
    hearts += i < player.hp ? "♥" : "♡";
  }
  if (player.hp > hpMax) hearts += "+" + (player.hp - hpMax);

  var hpFlash = prev && prev.hp !== player.hp ? " s-flash" : "";
  var wisFlash = prev && prev.wisdom !== player.wisdom ? " s-flash" : "";
  var lukFlash = prev && prev.luck !== player.luck ? " s-flash" : "";
  var cryFlash = prev && prev.crystals !== player.crystals ? " s-flash" : "";
  var coiFlash = prev && prev.coins !== player.coins ? " s-flash" : "";

  var hpDelta =
    prev && prev.hp !== player.hp ? getDelta(prev.hp, player.hp) : "";
  var wisDelta =
    prev && prev.wisdom !== player.wisdom
      ? getDelta(prev.wisdom, player.wisdom)
      : "";
  var lukDelta =
    prev && prev.luck !== player.luck ? getDelta(prev.luck, player.luck) : "";
  var cryDelta =
    prev && prev.crystals !== player.crystals
      ? getDelta(prev.crystals, player.crystals)
      : "";
  var coiDelta =
    prev && prev.coins !== player.coins
      ? getDelta(prev.coins, player.coins)
      : "";

  var prepaidInd = player.tempCzesnePaid
    ? '    <span title="Opłata czesnych">🎫</span>'
    : "";
  var shortenInd = player.hasShortenCard
    ? '    <span title="Karta skrócenia praktyk">📋</span>'
    : "";
  var hintsInd =
    player.hints > 0 ? '    <span title="Podpowiedź">💡</span>' : "";

  el.innerHTML =
    '<span class="s-hp' +
    hpFlash +
    '">' +
    hearts +
    hpDelta +
    "</span>" +
    '<div class="pp-stat-primary">' +
    '<span class="s-wis' +
    wisFlash +
    '">' +
    "🧠 " +
    player.wisdom +
    wisDelta +
    "</span>" +
    '<span class="s-luk' +
    lukFlash +
    '">' +
    "⭐ " +
    player.luck +
    lukDelta +
    "</span>" +
    '<span class="s-coi' +
    coiFlash +
    '">' +
    "🪙 " +
    player.coins +
    coiDelta +
    prepaidInd +
    shortenInd +
    hintsInd +
    "</span>" +
    "</div>" +
    '<span class="s-cry' +
    cryFlash +
    '">' +
    "💎 Kryształy: " +
    player.crystals +
    " / " +
    getCrystalGoal(player.pos) +
    cryDelta +
    "</span>";
}

// Tworzy znacznik HTML pokazujący zmianę wartości statystyki.
function getDelta(oldVal, newVal) {
  var d = newVal - oldVal;
  if (d === 0) return "";
  return (
    '<span class="s-delta ' +
    (d > 0 ? "s-pos" : "s-neg") +
    '">' +
    (d > 0 ? "+" : "") +
    d +
    "</span>"
  );
}

// Wyświetla komunikat w panelu gry.
function showMsg(text) {
  var el = document.getElementById("gp-msg");
  if (el) el.textContent = text;
}

initializeBoardZoom();

var chatMessagesById = new Map();

// Dodaje poprawne wiadomości historii czatu i odświeża ich widok.
function addChatHistory(messages) {
  if (!Array.isArray(messages)) return;

  // Dodaje wiadomość do historii, jeśli zawiera wymagane pola.
  messages.forEach(function (message) {
    if (
      message &&
      Number.isInteger(message.id) &&
      typeof message.username === "string" &&
      typeof message.content === "string"
    ) {
      chatMessagesById.set(message.id, message);
    }
  });

  renderChatMessages();
}

// Dodaje pojedynczą poprawną wiadomość czatu i odświeża jego widok.
function addChatMessage(message) {
  if (
    !message ||
    !Number.isInteger(message.id) ||
    typeof message.username !== "string" ||
    typeof message.content !== "string"
  ) {
    return;
  }

  chatMessagesById.set(message.id, message);
  renderChatMessages();
}

// Wyświetla ostatnie 50 wiadomości czatu w kolejności identyfikatorów.
function renderChatMessages() {
  var container = document.getElementById("chat-messages");
  if (!container) return;

  var messages = Array.from(chatMessagesById.values())
    // Sortuje wiadomości według identyfikatora.
    .sort(function (a, b) {
      return a.id - b.id;
    })
    .slice(-50);

  chatMessagesById.clear();
  // Zachowuje w pamięci wyłącznie wiadomości wybrane do wyświetlenia.
  messages.forEach(function (message) {
    chatMessagesById.set(message.id, message);
  });

  container.textContent = "";

  // Tworzy element widoku dla każdej wiadomości.
  messages.forEach(function (message) {
    var item = document.createElement("div");
    item.className = "game-chat-message";

    var meta = document.createElement("div");
    meta.className = "game-chat-message-meta";

    var username = document.createElement("strong");
    username.textContent = message.username;

    var time = document.createElement("time");
    var date = new Date(message.created_at);
    time.textContent = Number.isNaN(date.getTime())
      ? ""
      : date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    var content = document.createElement("p");
    content.className = "game-chat-message-content";
    content.textContent = message.content;

    meta.appendChild(username);
    meta.appendChild(time);
    item.appendChild(meta);
    item.appendChild(content);
    container.appendChild(item);
  });

  container.scrollTop = container.scrollHeight;
}

// Podłącza formularz czatu po załadowaniu strony.
document.addEventListener("DOMContentLoaded", function () {
  var form = document.getElementById("game-chat-form");
  var input = document.getElementById("chat-input");
  var status = document.getElementById("chat-status");

  if (!form || !input || !status) return;

  // Wysyła niepustą wiadomość przez aktywne połączenie gry.
  form.addEventListener("submit", function (event) {
    event.preventDefault();

    var content = input.value.trim();

    if (!content) return;

    if (!isMultiplayer || !ws || ws.readyState !== WebSocket.OPEN) {
      status.textContent = "Brak połączenia z grą.";
      return;
    }

    ws.send(
      JSON.stringify({
        type: "chat_send",
        content: content,
      }),
    );

    input.value = "";
    status.textContent = "";
  });
});
