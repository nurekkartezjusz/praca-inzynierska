const API_URL = "/api";
const newPasswordInput = document.getElementById("new-password");

function getPasswordRequirements(password) {
  return {
    hasLength: password.length >= 6,
    hasLetter: /[a-zA-Z]/.test(password),
    hasNumber: /[0-9]/.test(password),
  };
}

function updatePasswordStrength() {
  const password = newPasswordInput.value;
  const strengthDiv = document.getElementById("password-strength");
  const strengthFill = document.getElementById("strength-fill");
  const strengthText = document.getElementById("strength-text");
  const requirementsDiv = document.getElementById("password-requirements");

  if (!password) {
    strengthDiv.classList.remove("is-visible");
    requirementsDiv.classList.remove("is-visible");
    return;
  }

  strengthDiv.classList.add("is-visible");
  requirementsDiv.classList.add("is-visible");

  const requirements = getPasswordRequirements(password);
  document.getElementById("req-length").className = requirements.hasLength
    ? "met"
    : "";
  document.getElementById("req-letter").className = requirements.hasLetter
    ? "met"
    : "";
  document.getElementById("req-number").className = requirements.hasNumber
    ? "met"
    : "";

  const strength = Object.values(requirements).filter(Boolean).length;
  strengthFill.className = "strength-fill";
  if (strength === 3) {
    strengthFill.classList.add("strong");
    strengthText.textContent = "Silne hasło";
    strengthText.style.color = "#28a745";
  } else if (strength === 2) {
    strengthFill.classList.add("medium");
    strengthText.textContent = "Średnie hasło";
    strengthText.style.color = "#ffc107";
  } else {
    strengthFill.classList.add("weak");
    strengthText.textContent = "Słabe hasło";
    strengthText.style.color = "#dc3545";
  }
}

newPasswordInput.addEventListener("input", updatePasswordStrength);

// Krok 1: Żądanie tokenu resetowania
document
  .getElementById("request-token-btn")
  .addEventListener("click", async function () {
    const email = document.getElementById("email").value;
    const errorDiv = document.getElementById("error-message");

    errorDiv.style.display = "none";
    errorDiv.textContent = "";

    if (!email || !email.includes("@")) {
      errorDiv.textContent = "Proszę podać poprawny adres e-mail";
      errorDiv.style.display = "block";
      return;
    }

    try {
      const response = await fetch(`${API_URL}/password-reset-request`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: email }),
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
        // Pokaż krok 2
        document.getElementById("step1").style.display = "none";
        document.getElementById("step2").style.display = "flex";

        // Sprawdź, czy email został wysłany czy to tryb dev
        if (data.email_sent) {
          showSuccess("Kod resetowania został wysłany na Twój email!");
        } else if (data.token) {
          // Tryb deweloperski - pokaż token
          showInfo(
            `Kod resetowania: ${data.token}`,
            "Tryb deweloperski",
            10000,
          );
        }
      } else {
        errorDiv.textContent =
          data.detail || "Błąd podczas żądania resetowania";
        errorDiv.style.display = "block";
      }
    } catch (error) {
      errorDiv.textContent = "Błąd połączenia z serwerem: " + error.message;
      errorDiv.style.display = "block";
    }
  });

// Krok 2: Resetowanie hasła z tokenem
document
  .getElementById("reset-password-btn")
  .addEventListener("click", async function () {
    const email = document.getElementById("email").value;
    const token = document.getElementById("reset-token").value;
    const newPassword = newPasswordInput.value;
    const confirmPassword = document.getElementById("confirm-password").value;
    const errorDiv = document.getElementById("error-message-2");

    errorDiv.style.display = "none";
    errorDiv.textContent = "";

    if (!token || token.length !== 6) {
      errorDiv.textContent = "Proszę podać 6-cyfrowy kod resetowania";
      errorDiv.style.display = "block";
      return;
    }

    const passwordRequirements = getPasswordRequirements(newPassword);
    if (
      !passwordRequirements.hasLength ||
      !passwordRequirements.hasLetter ||
      !passwordRequirements.hasNumber
    ) {
      errorDiv.textContent =
        "Hasło musi mieć co najmniej 6 znaków oraz zawierać literę i cyfrę";
      errorDiv.style.display = "block";
      return;
    }

    if (newPassword !== confirmPassword) {
      errorDiv.textContent = "Hasła się nie zgadzają";
      errorDiv.style.display = "block";
      return;
    }

    try {
      const response = await fetch(`${API_URL}/password-reset`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: email,
          token: token,
          new_password: newPassword,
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
        showSuccess(
          "Hasło zostało zresetowane pomyślnie! Możesz się teraz zalogować.",
        );
        setTimeout(() => {
          window.location.href = "../logowanie/index.html";
        }, 2000);
      } else {
        errorDiv.textContent = data.detail || "Błąd podczas resetowania hasła";
        errorDiv.style.display = "block";
      }
    } catch (error) {
      errorDiv.textContent = "Błąd połączenia z serwerem: " + error.message;
      errorDiv.style.display = "block";
    }
  });

// Przycisk "Wróć"
document.getElementById("back-btn").addEventListener("click", function () {
  document.getElementById("step2").style.display = "none";
  document.getElementById("step1").style.display = "flex";
  document.getElementById("email").value = "";
  document.getElementById("reset-token").value = "";
  newPasswordInput.value = "";
  updatePasswordStrength();
  document.getElementById("confirm-password").value = "";
});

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

document.getElementById("login-redirect-btn").addEventListener("click", () => {
  window.location.href = "../logowanie/index.html";
});
