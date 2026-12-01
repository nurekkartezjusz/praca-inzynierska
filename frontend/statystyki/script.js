const API_URL = "/api";

// Konfiguracja kolorów awatara
const colors = {
  wlosy: ["czarne", "blond", "braz"],
  koszulka: ["czarna", "czerwona", "niebieska", "zielona", "biala", "rozowa"],
  spodnie: ["czarne", "biale", "szare", "niebieskie"],
};

// Pobierz statystyki gier; w razie błędu zostają wartości domyślne
const CLASS_NAMES = {
  sportowiec: "Sportowiec",
  leniuch: "Leniuch",
  madrala: "Madrala",
};

async function loadStats(token) {
  try {
    const response = await fetch(`${API_URL}/stats`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) return;
    const stats = await response.json();
    const setText = (id, value) => {
      document.getElementById(id).textContent = value;
    };
    setText("games-played", stats.games_played);
    setText("games-won", stats.games_won);
    setText("games-lost", stats.games_lost);
    setText("win-rate", `${stats.win_rate}%`);
    setText("engineer-titles", stats.engineer_titles);
    setText("bachelor-titles", stats.bachelor_titles);
    setText("favorite-class", CLASS_NAMES[stats.favorite_class] || "-");
  } catch (error) {
    console.error("Błąd pobierania statystyk:", error);
  }
}

// Renderuj awatar na podstawie state
function renderAvatar(avatarState) {
  const parts = ["skora", "usta", "oczy", "wlosy", "koszulka", "spodnie"];

  parts.forEach((part) => {
    const img = document.getElementById(part);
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
}

// Pobierz dane użytkownika
async function loadUserData() {
  const token = localStorage.getItem("access_token");

  if (!token) {
    // Brak tokenu - przekieruj do logowania
    window.location.href = "../logowanie/index.html";
    return;
  }

  try {
    const response = await fetch(`${API_URL}/me`, {
      headers: { Authorization: `Bearer ${token}` },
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
        window.location.href = "../wybor awatara/index.html?new=true";
        return;
      }

      // Wyświetl nickname
      document.getElementById("username").textContent = userData.username;

      loadStats(token);

      // Renderuj awatar
      if (userData.avatar) {
        const avatarState = JSON.parse(userData.avatar);
        renderAvatar(avatarState);
      } else {
        // Domyślny awatar jeśli użytkownik go nie stworzył
        const defaultAvatar = {
          skora: 1,
          usta: 1,
          oczy: 1,
          wlosy: 1,
          wlosyColorIndex: 0,
          koszulka: 1,
          koszulkaColorIndex: 0,
          spodnie: 1,
          spodnieColorIndex: 0,
        };
        renderAvatar(defaultAvatar);
      }
    } else {
      // Token nieważny - przekieruj do logowania
      localStorage.removeItem("access_token");
      localStorage.removeItem("user_email");
      window.location.href = "../logowanie/index.html";
    }
  } catch (error) {
    console.error("Błąd pobierania danych użytkownika:", error);
    document.getElementById("username").textContent = "Błąd";
  }
}

// Załaduj dane przy starcie
loadUserData();

let currentEditMode = null;

function switchProfileTab(tabName, focusTab = false) {
  document.querySelectorAll(".profile-tab").forEach((tab) => {
    const isSelected = tab.dataset.profileTab === tabName;
    tab.setAttribute("aria-selected", String(isSelected));
    tab.tabIndex = isSelected ? 0 : -1;
    if (isSelected && focusTab) tab.focus();
  });

  document.querySelectorAll(".profile-tab-panel").forEach((panel) => {
    const isActive = panel.id === `${tabName}-panel`;
    panel.classList.toggle("is-active", isActive);
    panel.setAttribute("aria-hidden", String(!isActive));
    if (isActive) {
      panel.removeAttribute("inert");
    } else {
      panel.setAttribute("inert", "");
    }
  });
}

function handleProfileTabKeydown(event) {
  const tabs = Array.from(document.querySelectorAll(".profile-tab"));
  const currentIndex = tabs.indexOf(event.currentTarget);
  let nextIndex;

  if (event.key === "ArrowRight") {
    nextIndex = (currentIndex + 1) % tabs.length;
  } else if (event.key === "ArrowLeft") {
    nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
  } else if (event.key === "Home") {
    nextIndex = 0;
  } else if (event.key === "End") {
    nextIndex = tabs.length - 1;
  } else {
    return;
  }

  event.preventDefault();
  switchProfileTab(tabs[nextIndex].dataset.profileTab, true);
}

// Pokaż sekcję edycji
function showEditSection(mode) {
  currentEditMode = mode;
  document.querySelector(".edycja-profilu").classList.add("is-editing");

  const formTitles = {
    username: "Zmień nazwę użytkownika",
    email: "Zmień adres e-mail",
    password: "Zmień hasło użytkownika",
  };
  document.getElementById("profile-form-title").textContent = formTitles[mode];

  // Pokaż formularz
  document.getElementById("profile-form").style.display = "flex";

  // Ukryj wszystkie pola
  document.getElementById("username-group").style.display = "none";
  document.getElementById("email-group").style.display = "none";
  document.getElementById("password-group").style.display = "none";

  // Wyczyść pola
  document.getElementById("edit-username").value = "";
  document.getElementById("edit-email").value = "";
  document.getElementById("new-password").value = "";
  document.getElementById("current-password").value = "";

  // Pokaż odpowiednie pole
  if (mode === "username") {
    document.getElementById("username-group").style.display = "flex";
  } else if (mode === "email") {
    document.getElementById("email-group").style.display = "flex";
  } else if (mode === "password") {
    document.getElementById("password-group").style.display = "flex";
  }

  // Ukryj komunikaty
  document.getElementById("profile-error").style.display = "none";
  document.getElementById("profile-success").style.display = "none";
}

// Anuluj edycję
function cancelEdit() {
  currentEditMode = null;
  document.querySelector(".edycja-profilu").classList.remove("is-editing");

  // Ukryj formularz
  document.getElementById("profile-form").style.display = "none";

  // Wyczyść pola
  document.getElementById("profile-form").reset();

  // Ukryj komunikaty
  document.getElementById("profile-error").style.display = "none";
  document.getElementById("profile-success").style.display = "none";
}

// Aktualizuj profil
async function updateProfile(event) {
  event.preventDefault();

  const token = localStorage.getItem("access_token");
  const errorDiv = document.getElementById("profile-error");
  const successDiv = document.getElementById("profile-success");
  const loader = document.getElementById("profile-loader");

  // Ukryj poprzednie komunikaty
  errorDiv.style.display = "none";
  successDiv.style.display = "none";

  // Pokaż loader
  loader.style.display = "block";

  const username = document.getElementById("edit-username").value.trim();
  const email = document.getElementById("edit-email").value.trim();
  const currentPassword = document.getElementById("current-password").value;
  const newPassword = document.getElementById("new-password").value;

  // Walidacja - sprawdź czy wypełniono odpowiednie pole
  if (currentEditMode === "username" && !username) {
    errorDiv.textContent = "Wpisz nową nazwę użytkownika";
    errorDiv.style.display = "block";
    return;
  }

  if (currentEditMode === "email" && !email) {
    errorDiv.textContent = "Wpisz nowy adres email";
    errorDiv.style.display = "block";
    return;
  }

  if (currentEditMode === "password" && !newPassword) {
    errorDiv.textContent = "Wpisz nowe hasło";
    errorDiv.style.display = "block";
    return;
  }

  // Wymagane obecne hasło
  if (!currentPassword) {
    errorDiv.textContent = "Podaj obecne hasło aby dokonać zmian";
    errorDiv.style.display = "block";
    return;
  }

  try {
    const updateData = {
      current_password: currentPassword,
    };

    // Dodaj tylko zmieniane pole
    if (currentEditMode === "username" && username) {
      updateData.username = username;
    } else if (currentEditMode === "email" && email) {
      updateData.email = email;
    } else if (currentEditMode === "password" && newPassword) {
      updateData.new_password = newPassword;
    }

    const response = await fetch(`${API_URL}/profile`, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(updateData),
    });

    // Sprawdź czy odpowiedź ma treść przed parsowaniem JSON
    let data;
    const contentType = response.headers.get("content-type");
    if (contentType && contentType.includes("application/json")) {
      const text = await response.text();
      if (text) {
        data = JSON.parse(text);
      } else {
        data = {};
      }
    } else {
      data = {};
    }

    if (response.ok) {
      showSuccess("Profil zaktualizowany pomyślnie!");

      // Odśwież dane użytkownika
      loadUserData();

      // Wróć do opcji wyboru po 2 sekundach
      setTimeout(() => {
        cancelEdit();
      }, 2000);
    } else {
      errorDiv.textContent = data.detail || "Błąd aktualizacji profilu";
      errorDiv.style.display = "block";
    }
  } catch (error) {
    errorDiv.textContent = "Błąd połączenia z serwerem";
    errorDiv.style.display = "block";
  } finally {
    // Ukryj loader
    loader.style.display = "none";
  }
}

// Funkcje modala usuwania konta
function showDeleteModal() {
  document.getElementById("delete-modal").style.display = "flex";
  document.getElementById("delete-password").value = "";
  document.getElementById("delete-error").style.display = "none";
}

function hideDeleteModal() {
  document.getElementById("delete-modal").style.display = "none";
}

// Zamknij modal po kliknięciu poza nim
document.getElementById("delete-modal").addEventListener("click", function (e) {
  if (e.target === this) {
    hideDeleteModal();
  }
});

async function deleteAccount() {
  const password = document.getElementById("delete-password").value;
  const errorDiv = document.getElementById("delete-error");
  const loader = document.getElementById("delete-loader");

  // Reset błędu
  errorDiv.style.display = "none";
  errorDiv.textContent = "";

  if (!password) {
    errorDiv.textContent = "Podaj hasło aby potwierdzić";
    errorDiv.style.display = "block";
    return;
  }

  // Pokaż loader
  loader.style.display = "block";

  try {
    const token = localStorage.getItem("access_token");
    const response = await fetch(`${API_URL}/account`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ password: password }),
    });

    // Sprawdź czy odpowiedź ma treść przed parsowaniem JSON
    let data;
    const contentType = response.headers.get("content-type");
    if (contentType && contentType.includes("application/json")) {
      const text = await response.text();
      if (text) {
        data = JSON.parse(text);
      } else {
        data = {};
      }
    } else {
      data = {};
    }

    if (response.ok) {
      showSuccess("Konto zostało usunięte. Do zobaczenia!");

      // Wyczyść localStorage
      localStorage.removeItem("access_token");
      localStorage.removeItem("user_email");

      // Przekieruj do strony głównej po 2 sekundach
      setTimeout(() => {
        window.location.href = "../index.html";
      }, 2000);
    } else {
      errorDiv.textContent = data.detail || "Błąd usuwania konta";
      errorDiv.style.display = "block";
    }
  } catch (error) {
    errorDiv.textContent = "Błąd połączenia z serwerem";
    errorDiv.style.display = "block";
  } finally {
    loader.style.display = "none";
  }
}

function toggleNavigation(forceOpen) {
  const toggle = document.querySelector(".nav-toggle");
  const menu = document.getElementById("mobile-navigation");
  const backdrop = document.querySelector(".nav-backdrop");
  const isOpen = forceOpen ?? toggle.getAttribute("aria-expanded") !== "true";
  toggle.setAttribute("aria-expanded", String(isOpen));
  toggle.setAttribute("aria-label", isOpen ? "Zamknij menu" : "Otwórz menu");
  menu.setAttribute("aria-hidden", String(!isOpen));
  menu.classList.toggle("is-open", isOpen);
  backdrop.classList.toggle("is-open", isOpen);
  document.body.classList.toggle("nav-open", isOpen);
  if (isOpen) menu.querySelector("a").focus();
  else if (menu.contains(document.activeElement)) toggle.focus();
}

document
  .querySelectorAll("#mobile-navigation .nav-links a")
  .forEach(function (link) {
    link.addEventListener("click", function () {
      toggleNavigation(false);
    });
  });
document.addEventListener("keydown", function (event) {
  if (
    event.key === "Escape" &&
    document.querySelector(".nav-toggle").getAttribute("aria-expanded") ===
      "true"
  ) {
    toggleNavigation(false);
  }
});

function logout() {
  localStorage.removeItem("access_token");
  localStorage.removeItem("user_email");
  window.location.href = "/logowanie/";
}

// Obsługa zdarzeń oznaczonych data-* (zamiast inline onclick/onkeydown/onsubmit, które blokuje CSP)
document.addEventListener("click", function (event) {
  const element = event.target.closest("[data-action]");
  if (!element) return;

  const action = element.dataset.action;
  const arg = element.dataset.arg;

  if (action === "navigate") {
    window.location.href = arg;
  } else if (typeof window[action] === "function") {
    if (arg === undefined) window[action]();
    else window[action](arg);
  }
});

document.querySelectorAll("[data-keydown]").forEach(function (element) {
  element.addEventListener("keydown", window[element.dataset.keydown]);
});

document.getElementById("profile-form").addEventListener("submit", updateProfile);

document.querySelector(".nav-backdrop").addEventListener("click", function () {
  toggleNavigation(false);
});
