const eyeIcons = document.querySelectorAll(".eye-icon");

eyeIcons.forEach((icon) => {
  icon.addEventListener("click", () => {
    const input = icon.parentElement.querySelector(".password-input");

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
  .getElementById("login-btn")
  .addEventListener("click", async function () {
    const email = document.getElementById("email").value;
    const password = document.getElementById("password").value;
    const errorDiv = document.getElementById("error-message");
    const loader = document.getElementById("loader");
    const button = document.getElementById("login-btn");

    // Resetuj błąd
    errorDiv.style.display = "none";
    errorDiv.textContent = "";

    // Pokaż loader
    loader.style.display = "block";
    button.disabled = true;
    button.style.opacity = "0.6";

    // Walidacja
    if (!email || !password) {
      errorDiv.textContent = "Proszę wypełnić wszystkie pola";
      errorDiv.style.display = "block";
      loader.style.display = "none";
      button.disabled = false;
      button.style.opacity = "1";
      return;
    }

    try {
      const response = await fetch(`${API_URL}/login`, {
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
        // Zapisz token do localStorage
        localStorage.setItem("access_token", data.access_token);
        localStorage.setItem("user_email", email);

        // Przekieruj do strony głównej
        window.location.href = "../index.html";
      } else {
        let errorMsg = "Błąd logowania";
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
      // Ukryj loader i przywróć przycisk
      loader.style.display = "none";
      button.disabled = false;
      button.style.opacity = "1";
    }
  });

// Pozwól na logowanie przyciskiem Enter
document.getElementById("password").addEventListener("keypress", function (e) {
  if (e.key === "Enter") {
    document.getElementById("login-btn").click();
  }
});

document.getElementById('register-btn').addEventListener('click', () => {
    window.location.href = '../rejestracja/index.html';
});