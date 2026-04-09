(function () {
  var USERS_KEY = "nutri_auth_users";
  var SESSION_KEY = "nutri_auth_session";
  var PROFILE_KEY = "nutri_user_profile";
  var CALC_PROFILE_KEY = "nutri_profile";

  function readJson(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }

  function writeJson(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function normalizeEmail(email) {
    return String(email || "").trim().toLowerCase();
  }

  function getUsers() {
    return readJson(USERS_KEY, []);
  }

  function saveUsers(users) {
    writeJson(USERS_KEY, users);
  }

  function getSession() {
    return readJson(SESSION_KEY, null);
  }

  function setSession(session) {
    writeJson(SESSION_KEY, session);
  }

  function clearSession() {
    localStorage.removeItem(SESSION_KEY);
  }

  function syncProfileFromSession() {
    var session = getSession();
    if (!session || !session.email) return;
    var users = getUsers();
    var user = users.find(function (u) {
      return normalizeEmail(u.email) === normalizeEmail(session.email);
    });
    if (user && user.profile) {
      writeJson(PROFILE_KEY, user.profile);
      writeJson(CALC_PROFILE_KEY, user.profile);
    }
  }

  function getCurrentUserEmail() {
    var s = getSession();
    return s && s.email ? normalizeEmail(s.email) : "";
  }

  function scopedKey(baseKey) {
    var email = getCurrentUserEmail();
    if (!email) return baseKey;
    return baseKey + "__" + email;
  }

  function upsertUser(nextUser) {
    var users = getUsers();
    var email = normalizeEmail(nextUser.email);
    var index = users.findIndex(function (u) {
      return normalizeEmail(u.email) === email;
    });
    if (index >= 0) users[index] = nextUser;
    else users.push(nextUser);
    saveUsers(users);
  }

  function setupProtectedPages() {
    var isLanding = /\/index\.html$/i.test(location.pathname) || /project - Copy\/?$/i.test(location.pathname.replace(/\\/g, "/"));
    if (isLanding) return;

    var session = getSession();
    if (!session) {
      location.replace("../index.html");
      return;
    }

    syncProfileFromSession();

    document.querySelectorAll("[data-auth-logout]").forEach(function (link) {
      link.addEventListener("click", function (e) {
        e.preventDefault();
        clearSession();
        location.href = "../index.html";
      });
    });
  }

  function setupLandingPage() {
    var modal = document.getElementById("auth-modal");
    if (!modal) return;

    var signupForm = document.getElementById("signup-form");
    var loginForm = document.getElementById("login-form");
    var forgotForm = document.getElementById("forgot-form");
    var authMessage = document.getElementById("auth-message");
    var googleBtn = document.getElementById("google-signup-btn");
    var showForgotBtn = document.getElementById("show-forgot-btn");
    var backToLoginBtn = document.getElementById("back-to-login-btn");

    function openModal(mode) {
      modal.classList.add("is-open");
      modal.setAttribute("aria-hidden", "false");
      document.body.classList.add("auth-open");
      setMode(mode || "signup");
    }

    function closeModal() {
      modal.classList.remove("is-open");
      modal.setAttribute("aria-hidden", "true");
      document.body.classList.remove("auth-open");
    }

    function showMessage(text, ok) {
      if (!authMessage) return;
      authMessage.textContent = text;
      authMessage.style.display = "block";
      authMessage.classList.toggle("is-error", !ok);
      authMessage.classList.toggle("is-success", !!ok);
    }

    function clearMessage() {
      if (!authMessage) return;
      authMessage.style.display = "none";
      authMessage.textContent = "";
      authMessage.classList.remove("is-error", "is-success");
    }

    function setMode(mode) {
      var signupActive = mode !== "login";
      document.querySelectorAll("[data-auth-tab]").forEach(function (btn) {
        btn.classList.toggle("is-active", btn.getAttribute("data-auth-tab") === (signupActive ? "signup" : "login"));
      });
      signupForm.classList.toggle("auth-form--hidden", !signupActive);
      loginForm.classList.toggle("auth-form--hidden", signupActive);
      if (forgotForm) forgotForm.classList.add("auth-form--hidden");
      clearMessage();
    }

    function setForgotMode() {
      document.querySelectorAll("[data-auth-tab]").forEach(function (btn) {
        btn.classList.remove("is-active");
      });
      signupForm.classList.add("auth-form--hidden");
      loginForm.classList.add("auth-form--hidden");
      if (forgotForm) forgotForm.classList.remove("auth-form--hidden");
      clearMessage();
    }

    function completeLogin(user, provider) {
      setSession({
        email: user.email,
        name: user.profile && user.profile.name ? user.profile.name : "",
        provider: provider || user.provider || "local",
        loggedInAt: new Date().toISOString()
      });
      if (user.profile) writeJson(PROFILE_KEY, user.profile);
      if (user.profile) writeJson(CALC_PROFILE_KEY, user.profile);
      location.href = "./pages/home.html";
    }

    document.querySelectorAll(".js-open-auth").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        openModal(btn.getAttribute("data-auth-mode") || "signup");
      });
    });

    document.querySelectorAll("[data-auth-close]").forEach(function (btn) {
      btn.addEventListener("click", closeModal);
    });

    document.querySelectorAll("[data-auth-tab]").forEach(function (tab) {
      tab.addEventListener("click", function () {
        setMode(tab.getAttribute("data-auth-tab"));
      });
    });

    window.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeModal();
    });

    signupForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = document.getElementById("signup-name").value.trim();
      var email = normalizeEmail(document.getElementById("signup-email").value);
      var password = document.getElementById("signup-password").value;
      var age = Number(document.getElementById("signup-age").value);
      var gender = document.getElementById("signup-gender").value;
      var heightCm = Number(document.getElementById("signup-height").value);
      var weightKg = Number(document.getElementById("signup-weight").value);
      var goalWeightKg = Number(document.getElementById("signup-goal-weight").value);
      var activity = Number(document.getElementById("signup-activity").value);
      var goal = document.getElementById("signup-goal").value;

      if (!name || !email || !password) {
        showMessage("Please fill all required fields.", false);
        return;
      }
      if (password.length < 6) {
        showMessage("Password must be at least 6 characters.", false);
        return;
      }

      var users = getUsers();
      var exists = users.some(function (u) {
        return normalizeEmail(u.email) === email;
      });
      if (exists) {
        showMessage("Email already exists. Please login.", false);
        setMode("login");
        return;
      }

      var user = {
        email: email,
        password: password,
        provider: "local",
        createdAt: new Date().toISOString(),
        profile: {
          name: name,
          email: email,
          age: Number.isFinite(age) ? age : null,
          gender: gender || "",
          heightCm: Number.isFinite(heightCm) ? heightCm : null,
          weightKg: Number.isFinite(weightKg) ? weightKg : null,
          activity: Number.isFinite(activity) ? activity : 1.2,
          goal: goal || "maintain",
          startWeightKg: Number.isFinite(weightKg) ? weightKg : null,
          currentWeightKg: Number.isFinite(weightKg) ? weightKg : null,
          goalWeightKg: Number.isFinite(goalWeightKg) ? goalWeightKg : null,
          avatarDataUrl: ""
        }
      };

      users.push(user);
      saveUsers(users);
      showMessage("Account created successfully.", true);
      completeLogin(user, "local");
    });

    loginForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var email = normalizeEmail(document.getElementById("login-email").value);
      var password = document.getElementById("login-password").value;
      var users = getUsers();
      var user = users.find(function (u) {
        return normalizeEmail(u.email) === email;
      });

      if (!user) {
        showMessage("Account not found. Please sign up first.", false);
        return;
      }
      if (user.provider === "google") {
        showMessage("This account uses Google. Click Continue with Google.", false);
        return;
      }
      if (user.password !== password) {
        showMessage("Wrong password.", false);
        return;
      }

      completeLogin(user, "local");
    });

    if (showForgotBtn) {
      showForgotBtn.addEventListener("click", function () {
        setForgotMode();
      });
    }

    if (backToLoginBtn) {
      backToLoginBtn.addEventListener("click", function () {
        setMode("login");
      });
    }

    if (forgotForm) {
      forgotForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var email = normalizeEmail(document.getElementById("forgot-email").value);
        var newPassword = document.getElementById("forgot-password").value;
        if (!email || !newPassword) {
          showMessage("Please enter email and new password.", false);
          return;
        }
        if (newPassword.length < 6) {
          showMessage("Password must be at least 6 characters.", false);
          return;
        }

        var users = getUsers();
        var index = users.findIndex(function (u) {
          return normalizeEmail(u.email) === email;
        });
        if (index < 0) {
          showMessage("Account not found for this email.", false);
          return;
        }
        if (users[index].provider === "google") {
          showMessage("This account uses Google sign-in.", false);
          return;
        }

        users[index].password = newPassword;
        users[index].updatedAt = new Date().toISOString();
        saveUsers(users);
        showMessage("Password updated. You can login now.", true);
        setMode("login");
      });
    }

    googleBtn.addEventListener("click", function () {
      var email = normalizeEmail(window.prompt("Google email:"));
      if (!email) return;

      var displayName = String(window.prompt("Display name:") || "").trim();
      if (!displayName) {
        showMessage("Please provide display name.", false);
        return;
      }

      var users = getUsers();
      var existing = users.find(function (u) {
        return normalizeEmail(u.email) === email;
      });

      if (existing && existing.provider !== "google") {
        showMessage("This email already exists with password login.", false);
        return;
      }

      var user = existing || {
        email: email,
        password: "",
        provider: "google",
        createdAt: new Date().toISOString(),
        profile: {
          name: displayName,
          email: email,
          age: null,
          gender: "",
          heightCm: null,
          activity: 1.2,
          goal: "maintain",
          startWeightKg: null,
          currentWeightKg: null,
          goalWeightKg: null,
          avatarDataUrl: ""
        }
      };

      if (!existing) {
        users.push(user);
        saveUsers(users);
      } else {
        existing.profile.name = existing.profile.name || displayName;
        upsertUser(existing);
        user = existing;
      }

      completeLogin(user, "google");
    });

    // Keep auth closed initially; user opens it from header/CTA buttons.
  }

  setupProtectedPages();
  setupLandingPage();

  window.NutriAuth = {
    getSession: getSession,
    getCurrentUserEmail: getCurrentUserEmail,
    scopedKey: scopedKey
  };
})();
