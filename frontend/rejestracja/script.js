// Skrypt show/hide password
const eyeIcons = document.querySelectorAll(".eye-icon");

eyeIcons.forEach((icon) => {
  icon.addEventListener("click", () => {
    const input = icon.parentElement.querySelector(".password-input");

    if (!input) return;

    if (input.type === "password") {
      input.type = "text";
      icon.src = "img/view.png";
    } else {
      input.type = "password";
      icon.src = "img/hide.png";
    }
  });
});

const API_URL = "/api";

// Walidacja w czasie rzeczywistym
const usernameInput = document.getElementById("username");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const passwordRepeatInput = document.getElementById("password-repeat");

// Walidacja username
usernameInput.addEventListener("input", function () {
  const icon = document.getElementById("username-icon");
  if (this.value.length >= 3) {
    icon.className = "validation-icon valid";
  } else if (this.value.length > 0) {
    icon.className = "validation-icon invalid";
  } else {
    icon.className = "validation-icon";
  }
});

// Walidacja email
emailInput.addEventListener("input", function () {
  const icon = document.getElementById("email-icon");
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (emailRegex.test(this.value)) {
    icon.className = "validation-icon valid";
  } else if (this.value.length > 0) {
    icon.className = "validation-icon invalid";
  } else {
    icon.className = "validation-icon";
  }
});

// Walidacja hasła i siła
passwordInput.addEventListener("input", function () {
  const password = this.value;
  const strengthDiv = document.getElementById("password-strength");
  const strengthFill = document.getElementById("strength-fill");
  const strengthText = document.getElementById("strength-text");
  const requirementsDiv = document.getElementById("password-requirements");

  if (password.length > 0) {
    strengthDiv.classList.add("is-visible");
    requirementsDiv.classList.add("is-visible");

    // Sprawdź wymagania
    const hasLength = password.length >= 6;
    const hasLetter = /[a-zA-Z]/.test(password);
    const hasNumber = /[0-9]/.test(password);

    // Aktualizuj listę wymagań
    document.getElementById("req-length").className = hasLength ? "met" : "";
    document.getElementById("req-letter").className = hasLetter ? "met" : "";
    document.getElementById("req-number").className = hasNumber ? "met" : "";

    // Oblicz siłę hasła
    let strength = 0;
    if (hasLength) strength++;
    if (hasLetter) strength++;
    if (hasNumber) strength++;

    // Ustaw siłę
    strengthFill.className = "strength-fill";
    if (strength === 3) {
      strengthFill.classList.add("strong");
      strengthText.textContent = "Silne hasło";
      strengthText.style.color = "#28a745";
      strengthText.style.fontFamily = "VT323";
      strengthText.style.fontSize = "20px";
      icon.className = "validation-icon valid";
    } else if (strength === 2) {
      strengthFill.classList.add("medium");
      strengthText.textContent = "Średnie hasło";
      strengthText.style.color = "#ffc107";
      strengthText.style.fontFamily = "VT323";
      strengthText.style.fontSize = "20px";
      icon.className = "validation-icon invalid";
    } else {
      strengthFill.classList.add("weak");
      strengthText.textContent = "Słabe hasło";
      strengthText.style.color = "#dc3545";
      strengthText.style.fontFamily = "VT323";
      strengthText.style.fontSize = "20px";
      icon.className = "validation-icon invalid";
    }
  } else {
    strengthDiv.classList.remove("is-visible");
    requirementsDiv.classList.remove("is-visible");
    icon.className = "validation-icon";
  }

  // Waliduj ponownie powtórzone hasło
  if (passwordRepeatInput.value.length > 0) {
    validatePasswordRepeat();
  }
});

// Walidacja powtórzonego hasła
function validatePasswordRepeat() {
  const icon = document.getElementById("password-repeat-icon");
  const password = passwordInput.value;
  const passwordRepeat = passwordRepeatInput.value;

  if (passwordRepeat.length > 0) {
    if (password === passwordRepeat) {
      icon.className = "validation-icon valid";
    } else {
      icon.className = "validation-icon invalid";
    }
  } else {
    icon.className = "validation-icon";
  }
}

passwordRepeatInput.addEventListener("input", validatePasswordRepeat);

// Tłumaczenie błędów na polski
function translateError(msg) {
  const translations = {
    "value is not a valid email address": "Nieprawidłowy adres e-mail",
    "Email already registered": "Email już zarejestrowany",
    "Username already taken": "Nazwa użytkownika już zajęta",
    "Invalid email or password": "Nieprawidłowy email lub hasło",
    "There must be something after the @-sign": "Po znaku @ musi być domena",
  };

  for (const [en, pl] of Object.entries(translations)) {
    if (msg.includes(en)) {
      return pl;
    }
  }
  return msg;
}

document
  .getElementById("register-btn")
  .addEventListener("click", async function () {
    const username = document.getElementById("username").value;
    const email = document.getElementById("email").value;
    const password = document.getElementById("password").value;
    const passwordRepeat = document.getElementById("password-repeat").value;
    const regulamin = document.getElementById("regulamin").checked;
    const errorDiv = document.getElementById("error-message");
    const loader = document.getElementById("loader");
    const button = document.getElementById("register-btn");

    // Resetuj błąd
    errorDiv.style.display = "none";
    errorDiv.textContent = "";

    // Pokaż loader
    loader.style.display = "block";
    button.disabled = true;
    button.style.opacity = "0.6";

    // Walidacja podstawowa
    if (!username || !email || !password || !passwordRepeat) {
      errorDiv.textContent = "Proszę wypełnić wszystkie pola";
      errorDiv.style.display = "block";
      loader.style.display = "none";
      button.disabled = false;
      button.style.opacity = "1";
      return;
    }

    if (!regulamin) {
      errorDiv.textContent = "Musisz zaakceptować regulamin";
      errorDiv.style.display = "block";
      loader.style.display = "none";
      button.disabled = false;
      button.style.opacity = "1";
      return;
    }

    try {
      const response = await fetch(`${API_URL}/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          username: username,
          email: email,
          password: password,
        }),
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
        // Rejestracja pomyślna - automatycznie zaloguj użytkownika
        try {
          const loginResponse = await fetch(`${API_URL}/login`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              email: email,
              password: password,
            }),
          });

          // Sprawdź czy odpowiedź ma treść przed parsowaniem JSON
          let loginData;
          const loginContentType = loginResponse.headers.get("content-type");
          if (
            loginContentType &&
            loginContentType.includes("application/json")
          ) {
            const loginText = await loginResponse.text();
            if (loginText) {
              loginData = JSON.parse(loginText);
            } else {
              loginData = {};
            }
          } else {
            loginData = {};
          }

          if (loginResponse.ok && loginData.access_token) {
            // Zapisz token
            localStorage.setItem("access_token", loginData.access_token);
            localStorage.setItem("user_email", email);

            // Przekieruj do kreacji awatara z parametrem dla nowych użytkowników
            showSuccess(
              "Konto utworzone pomyślnie! Stwórz teraz swojego awatara.",
            );
            setTimeout(() => {
              window.location.href = "../wybor awatara/index.html?new=true";
            }, 1500);
          } else {
            // Jeśli automatyczne logowanie się nie powiodło, przekieruj do logowania
            showSuccess("Rejestracja pomyślna! Możesz się teraz zalogować.");
            setTimeout(() => {
              window.location.href = "../logowanie/index.html";
            }, 2000);
          }
        } catch (loginError) {
          // Jeśli błąd logowania, przekieruj do logowania
          showSuccess("Rejestracja pomyślna! Możesz się teraz zalogować.");
          setTimeout(() => {
            window.location.href = "../logowanie/index.html";
          }, 2000);
        }
      } else {
        let errorMsg = "Błąd rejestracji";
        if (typeof data.detail === "string") {
          errorMsg = translateError(data.detail);
        } else if (Array.isArray(data.detail) && data.detail.length > 0) {
          errorMsg = translateError(data.detail[0].msg || data.detail[0]);
        }
        errorDiv.textContent = errorMsg;
        errorDiv.style.display = "block";
      }
    } catch (error) {
      errorDiv.textContent = "Błąd połączenia z serwerem: " + error.message;
      errorDiv.style.display = "block";
    } finally {
      // Ukryj loader
      loader.style.display = "none";
      button.disabled = false;
      button.style.opacity = "1";
    }
  });

// Pozwól na rejestrację przyciskiem Enter
document
  .getElementById("password-repeat")
  .addEventListener("keypress", function (e) {
    if (e.key === "Enter") {
      document.getElementById("register-btn").click();
    }
  });

document.getElementById("login-redirect-btn").addEventListener("click", function () {
  window.location.href = "../logowanie/index.html";
});
