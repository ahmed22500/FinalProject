(function () {
  /**
   * SETTINGS PAGE STORAGE
   * - We keep profile data locally for now (localStorage)
   * - Later, when you have backend, replace `saveProfile()` / `loadProfile()`
   *   to call your API and persist per-user on the server.
   */
  var STORAGE_KEY = 'nutri_user_profile';

  // ====== DOM helpers ======
  function byId(id) {
    return document.getElementById(id);
  }

  function setText(id, text) {
    var el = byId(id);
    if (el) el.textContent = text;
  }

  function safeNumber(v) {
    var n = parseFloat(v);
    return Number.isFinite(n) ? n : null;
  }

  // ====== Calorie math (same approach as Track Calories) ======
  function bmrMifflin(weightKg, heightCm, age, gender) {
    var s = gender === 'male' ? 5 : -161;
    return 10 * weightKg + 6.25 * heightCm - 5 * age + s;
  }

  function goalTargetCalories(tdee, goal) {
    if (goal === 'lose') return Math.round(tdee - 500);
    if (goal === 'gain') return Math.round(tdee + 300);
    return Math.round(tdee);
  }

  function computeCalories(profile, weightKg) {
    if (!profile) return null;
    if (!weightKg) return null;
    if (!profile.heightCm || !profile.age || !profile.gender || !profile.activity) return null;
    var bmr = bmrMifflin(weightKg, profile.heightCm, profile.age, profile.gender);
    var tdee = bmr * profile.activity;
    return {
      tdee: Math.round(tdee),
      target: goalTargetCalories(tdee, profile.goal || 'maintain')
    };
  }

  function inferGoalWeight(profile) {
    if (!profile) return null;
    var explicit = safeNumber(profile.goalWeightKg);
    if (explicit != null) return explicit;

    var base = safeNumber(profile.currentWeightKg);
    if (base == null) base = safeNumber(profile.startWeightKg);
    if (base == null) return null;

    if (profile.goal === 'lose') return Math.max(20, Math.round((base - 5) * 10) / 10);
    if (profile.goal === 'gain') return Math.round((base + 5) * 10) / 10;
    return base;
  }

  // ====== Storage ======
  function loadProfile() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }

  function loadCalcProfileFallback() {
    // If the user already used Track Calories, reuse its saved profile as defaults.
    try {
      var raw = localStorage.getItem('nutri_profile');
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }

  function saveProfile(p) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
      try {
        var sessionRaw = localStorage.getItem('nutri_auth_session');
        var usersRaw = localStorage.getItem('nutri_auth_users');
        if (sessionRaw && usersRaw) {
          var session = JSON.parse(sessionRaw);
          var users = JSON.parse(usersRaw);
          var email = String(session.email || '').trim().toLowerCase();
          var idx = Array.isArray(users)
            ? users.findIndex(function (u) {
                return String((u && u.email) || '').trim().toLowerCase() === email;
              })
            : -1;
          if (idx >= 0) {
            users[idx].profile = Object.assign({}, users[idx].profile || {}, p);
            localStorage.setItem('nutri_auth_users', JSON.stringify(users));
          }
        }
      } catch (e) {}
      return true;
    } catch (e) {
      return false;
    }
  }

  // ====== Avatar handling ======
  function setAvatar(src) {
    var img = byId('profile-avatar');
    if (!img) return;
    img.src = src || '../assest/images/Nutricion-icon.png';
  }

  function fileToDataUrl(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        resolve(String(reader.result || ''));
      };
      reader.onerror = function () {
        reject(new Error('Could not read image'));
      };
      reader.readAsDataURL(file);
    });
  }

  // ====== UI update ======
  function fillForm(p) {
    byId('profile-name').value = p.name || '';
    byId('profile-email').value = p.email || '';
    byId('profile-age').value = p.age != null ? String(p.age) : '';
    byId('profile-gender').value = p.gender || '';
    byId('profile-height').value = p.heightCm != null ? String(p.heightCm) : '';
    byId('profile-weight').value = p.currentWeightKg != null ? String(p.currentWeightKg) : '';
    byId('profile-activity').value = p.activity != null ? String(p.activity) : '1.2';
    byId('profile-goal').value = p.goal || 'maintain';

    byId('weight-start').value = p.startWeightKg != null ? String(p.startWeightKg) : '';
    byId('weight-current').value = p.currentWeightKg != null ? String(p.currentWeightKg) : '';
    byId('weight-goal').value = p.goalWeightKg != null ? String(p.goalWeightKg) : '';
  }

  function updatePreview(p) {
    setText('profile-name-preview', p.name || 'Your name');
    setText('profile-email-preview', p.email || 'your@email.com');
    setText('profile-age-preview', 'Age: ' + (p.age != null ? p.age : '—'));
    setText('profile-gender-preview', 'Gender: ' + (p.gender ? p.gender : '—'));
    setText('profile-height-preview', 'Height: ' + (p.heightCm != null ? p.heightCm + ' cm' : '—'));
    setAvatar(p.avatarDataUrl || '');
  }

  function updateCalories(p) {
    function put(prefix, cals) {
      setText('kcal-' + prefix + '-tdee', cals ? cals.tdee + ' kcal' : '—');
      setText('kcal-' + prefix + '-target', cals ? cals.target + ' kcal' : '—');
    }

    var goalWeight = inferGoalWeight(p);
    put('start', computeCalories(p, p.startWeightKg));
    put('current', computeCalories(p, p.currentWeightKg));
    put('goal', computeCalories(p, goalWeight));
  }

  function readFromForm(existing) {
    var p = Object.assign({}, existing || {});

    p.name = (byId('profile-name').value || '').trim();
    p.email = (byId('profile-email').value || '').trim();
    p.age = safeNumber(byId('profile-age').value);
    p.gender = byId('profile-gender').value || '';
    p.heightCm = safeNumber(byId('profile-height').value);
    var profileWeight = safeNumber(byId('profile-weight').value);
    p.activity = safeNumber(byId('profile-activity').value) || 1.2;
    p.goal = byId('profile-goal').value || 'maintain';

    p.startWeightKg = safeNumber(byId('weight-start').value);
    p.currentWeightKg = profileWeight != null ? profileWeight : safeNumber(byId('weight-current').value);
    p.goalWeightKg = safeNumber(byId('weight-goal').value);
    p.weightKg = p.currentWeightKg != null ? p.currentWeightKg : p.startWeightKg;

    p.updatedAt = new Date().toISOString();
    return p;
  }

  function showSaved() {
    var el = byId('profile-saved');
    if (!el) return;
    el.style.display = 'block';
    setTimeout(function () {
      el.style.display = 'none';
    }, 1200);
  }

  // ====== Boot ======
  var base = loadProfile();
  var fallback = loadCalcProfileFallback();

  // Build initial profile with sensible defaults.
  var profile = base || {
    name: '',
    email: '',
    age: fallback && fallback.age != null ? fallback.age : null,
    gender: (fallback && fallback.gender) || '',
    heightCm: fallback && fallback.heightCm != null ? fallback.heightCm : null,
    activity: fallback && fallback.activity != null ? fallback.activity : 1.2,
    goal: (fallback && fallback.goal) || 'maintain',
    // If there is no saved settings profile yet, use calculator values as a starting point.
    startWeightKg:
      fallback && fallback.startWeightKg != null
        ? fallback.startWeightKg
        : fallback && fallback.weightKg != null
        ? fallback.weightKg
        : null,
    currentWeightKg:
      fallback && fallback.currentWeightKg != null
        ? fallback.currentWeightKg
        : fallback && fallback.weightKg != null
        ? fallback.weightKg
        : null,
    goalWeightKg:
      fallback && fallback.goalWeightKg != null
        ? fallback.goalWeightKg
        : inferGoalWeight({
            goal: (fallback && fallback.goal) || 'maintain',
            currentWeightKg: fallback && fallback.weightKg != null ? fallback.weightKg : null,
            startWeightKg: fallback && fallback.weightKg != null ? fallback.weightKg : null,
            goalWeightKg: null
          }),
    avatarDataUrl: ''
  };

  fillForm(profile);
  updatePreview(profile);
  updateCalories(profile);

  // Live recalculation for the weight cards
  ['weight-start', 'weight-current', 'weight-goal', 'profile-age', 'profile-gender', 'profile-height', 'profile-activity', 'profile-goal'].forEach(
    function (id) {
      var el = byId(id);
      if (!el) return;
      el.addEventListener('input', function () {
        profile = readFromForm(profile);
        updatePreview(profile);
        updateCalories(profile);
      });
      el.addEventListener('change', function () {
        profile = readFromForm(profile);
        updatePreview(profile);
        updateCalories(profile);
      });
    }
  );

  var profileWeightEl = byId('profile-weight');
  var currentWeightEl = byId('weight-current');
  function syncCurrentWeightFromProfile() {
    if (!profileWeightEl || !currentWeightEl) return;
    currentWeightEl.value = profileWeightEl.value || '';
    profile = readFromForm(profile);
    updatePreview(profile);
    updateCalories(profile);
  }
  if (profileWeightEl) {
    profileWeightEl.addEventListener('input', syncCurrentWeightFromProfile);
    profileWeightEl.addEventListener('change', syncCurrentWeightFromProfile);
  }

  // Avatar upload
  var photoInput = byId('profile-photo');
  if (photoInput) {
    photoInput.addEventListener('change', async function () {
      var file = photoInput.files && photoInput.files[0];
      if (!file) return;
      try {
        var dataUrl = await fileToDataUrl(file);
        profile.avatarDataUrl = dataUrl;
        updatePreview(profile);
      } catch (e) {}
    });
  }

  // Save
  var form = byId('profile-form');
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      profile = readFromForm(profile);
      if (saveProfile(profile)) {
        updatePreview(profile);
        updateCalories(profile);
        showSaved();
      }
    });
  }

  function showPasswordNote(text, ok) {
    var note = byId('password-note');
    if (!note) return;
    note.textContent = text;
    note.style.display = 'block';
    note.style.color = ok ? '#0e904f' : '#a6273f';
  }

  var passwordForm = byId('password-form');
  if (passwordForm) {
    passwordForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var currentPassword = (byId('current-password').value || '').trim();
      var newPassword = (byId('new-password').value || '').trim();
      if (!currentPassword || !newPassword) {
        showPasswordNote('Please fill both password fields.', false);
        return;
      }
      if (newPassword.length < 6) {
        showPasswordNote('New password must be at least 6 characters.', false);
        return;
      }

      try {
        var session = JSON.parse(localStorage.getItem('nutri_auth_session') || 'null');
        var users = JSON.parse(localStorage.getItem('nutri_auth_users') || '[]');
        var email = session && session.email ? String(session.email).trim().toLowerCase() : '';
        var idx = Array.isArray(users)
          ? users.findIndex(function (u) {
              return String((u && u.email) || '').trim().toLowerCase() === email;
            })
          : -1;
        if (idx < 0) {
          showPasswordNote('Current account not found.', false);
          return;
        }
        if (users[idx].provider === 'google') {
          showPasswordNote('Google accounts do not use local password here.', false);
          return;
        }
        if (users[idx].password !== currentPassword) {
          showPasswordNote('Current password is incorrect.', false);
          return;
        }

        users[idx].password = newPassword;
        users[idx].updatedAt = new Date().toISOString();
        localStorage.setItem('nutri_auth_users', JSON.stringify(users));
        byId('current-password').value = '';
        byId('new-password').value = '';
        showPasswordNote('Password changed successfully.', true);
      } catch (err) {
        showPasswordNote('Could not change password right now.', false);
      }
    });
  }

  var logoutBtn = byId('logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', function () {
      localStorage.removeItem('nutri_auth_session');
      location.href = '../index.html';
    });
  }

  var deleteAccountBtn = byId('delete-account-btn');
  if (deleteAccountBtn) {
    deleteAccountBtn.addEventListener('click', function () {
      var deletePassword = (byId('delete-password').value || '').trim();
      var deleteNote = byId('delete-note');
      function showDeleteNote(text, ok) {
        if (!deleteNote) return;
        deleteNote.textContent = text;
        deleteNote.style.display = 'block';
        deleteNote.style.color = ok ? '#0e904f' : '#a6273f';
        if (!ok) {
          alert(text);
        }
      }

      if (!deletePassword) {
        showDeleteNote('Enter your current password first.', false);
        return;
      }

      var ok = window.confirm('Delete your account permanently? This action cannot be undone.');
      if (!ok) return;
      try {
        var session = JSON.parse(localStorage.getItem('nutri_auth_session') || 'null');
        var users = JSON.parse(localStorage.getItem('nutri_auth_users') || '[]');
        var email = session && session.email ? String(session.email).trim().toLowerCase() : '';
        if (!email) {
          localStorage.removeItem('nutri_auth_session');
          location.href = '../index.html';
          return;
        }

        if (Array.isArray(users)) {
          var existing = users.find(function (u) {
            return String((u && u.email) || '').trim().toLowerCase() === email;
          });
          if (!existing) {
            showDeleteNote('Current account not found.', false);
            return;
          }
          if (existing.provider === 'google') {
            showDeleteNote('Google account: password delete is not available here.', false);
            return;
          }
          if (existing.password !== deletePassword) {
            showDeleteNote('Password is incorrect.', false);
            return;
          }

          users = users.filter(function (u) {
            return String((u && u.email) || '').trim().toLowerCase() !== email;
          });
          localStorage.setItem('nutri_auth_users', JSON.stringify(users));
        }

        // Remove per-user scoped keys and current profile/session snapshots.
        var keysToRemove = [];
        for (var i = 0; i < localStorage.length; i++) {
          var k = localStorage.key(i);
          if (!k) continue;
          if (k.indexOf('__' + email) >= 0) keysToRemove.push(k);
        }
        keysToRemove.forEach(function (k) {
          localStorage.removeItem(k);
        });

        localStorage.removeItem('nutri_auth_session');
        localStorage.removeItem('nutri_user_profile');
        localStorage.removeItem('nutri_profile');
        location.href = '../index.html';
      } catch (e) {
        showDeleteNote('Could not delete account right now.', false);
      }
    });
  }
})();

