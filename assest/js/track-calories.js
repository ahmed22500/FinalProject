(function () {
  var ACTIVITY_LABELS = { '1.2': 'Sedentary', '1.375': 'Light', '1.55': 'Moderate', '1.725': 'Active', '1.9': 'Very active' };
  var PROFILE_KEY = (window.NutriAuth && window.NutriAuth.scopedKey('nutri_profile')) || 'nutri_profile';

  var BACKEND_ASSISTANT_URL = '/api/assistant';

  
  var ALLOW_DIRECT_OPENAI_IN_BROWSER = false;

  function bmrMifflin(weightKg, heightCm, age, gender) {
    var s = gender === 'male' ? 5 : -161;
    return 10 * weightKg + 6.25 * heightCm - 5 * age + s;
  }

  function readProfileFromForm() {
    var age = parseInt(document.getElementById('age').value, 10);
    var gender = document.getElementById('gender').value;
    var height = parseFloat(document.getElementById('height').value);
    var weight = parseFloat(document.getElementById('weight').value);
    var act = parseFloat(document.getElementById('activity').value);
    var goal = document.getElementById('goal').value;
    return { age: age, gender: gender, heightCm: height, weightKg: weight, activity: act, goal: goal };
  }

  function setField(id, value) {
    var el = document.getElementById(id);
    if (!el) return;
    if (value == null || value === '') return;
    el.value = String(value);
  }

  function goalTargetCalories(tdee, goal) {
    if (goal === 'lose') return Math.round(tdee - 500);
    if (goal === 'gain') return Math.round(tdee + 300);
    return Math.round(tdee);
  }

  function persistProfile(data) {
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(data));
      localStorage.setItem('nutri_profile', JSON.stringify(data));
      localStorage.setItem('nutri_user_profile', JSON.stringify(data));
      var sessionRaw = localStorage.getItem('nutri_auth_session');
      var usersRaw = localStorage.getItem('nutri_auth_users');
      if (sessionRaw && usersRaw) {
        var session = JSON.parse(sessionRaw);
        var users = JSON.parse(usersRaw);
        var email = String((session && session.email) || '').trim().toLowerCase();
        if (Array.isArray(users) && email) {
          var idx = users.findIndex(function (u) {
            return String((u && u.email) || '').trim().toLowerCase() === email;
          });
          if (idx >= 0) {
            users[idx].profile = Object.assign({}, users[idx].profile || {}, data, {
              email: users[idx].email
            });
            localStorage.setItem('nutri_auth_users', JSON.stringify(users));
          }
        }
      }
    } catch (e) {}
  }

  function loadSavedProfile() {
    try {
      var raw = localStorage.getItem(PROFILE_KEY) || localStorage.getItem('nutri_profile');
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }

  function prefillFromSavedProfile() {
    var p = loadSavedProfile();
    if (!p) return;
    setField('age', p.age);
    setField('gender', p.gender);
    setField('height', p.heightCm);
    setField('weight', p.weightKg);
    setField('activity', p.activity);
    setField('goal', p.goal);
  }

  function getApiKey() {
    try {
      return localStorage.getItem('nutri_openai_key') || '';
    } catch (e) {
      return '';
    }
  }

  document.getElementById('btn-calc').addEventListener('click', function () {
    var f = readProfileFromForm();
    var bmr = bmrMifflin(f.weightKg, f.heightCm, f.age, f.gender);
    var tdee = bmr * f.activity;
    var target = goalTargetCalories(tdee, f.goal);
    document.getElementById('out-bmr').textContent = Math.round(bmr);
    document.getElementById('out-tdee').textContent = Math.round(tdee);
    document.getElementById('out-target').textContent = target;
    var note = '';
    if (f.goal === 'lose') note = '(moderate deficit)';
    else if (f.goal === 'gain') note = '(surplus for growth)';
    else note = '(maintenance)';
    document.getElementById('out-target-note').textContent = note;
    document.getElementById('results').hidden = false;

    var profile = {
      bmr: Math.round(bmr),
      tdee: Math.round(tdee),
      targetCalories: target,
      goal: f.goal,
      weightKg: f.weightKg,
      heightCm: f.heightCm,
      age: f.age,
      gender: f.gender,
      activity: f.activity,
      activityLabel: ACTIVITY_LABELS[String(f.activity)] || 'Custom',
      updatedAt: new Date().toISOString()
    };
    persistProfile(profile);
    appendChat('bot', 'Your numbers are updated. Do you have any chronic conditions, take regular medications, or follow dietary restrictions I should keep in mind?');
  });

  var messagesEl = document.getElementById('chat-messages');
  var inputEl = document.getElementById('chat-input');
  var statusEl = document.getElementById('chat-status');

  function appendChat(role, text) {
    var div = document.createElement('div');
    div.className = 'msg ' + (role === 'user' ? 'user' : 'bot');
    div.textContent = text;
    messagesEl.appendChild(div);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function buildContextBlock() {
    try {
      var p = loadSavedProfile();
      if (!p) return 'No calculation saved yet. Ask the user to fill the form and press Calculate first.';
      return 'Client metrics: BMR ' + p.bmr + ' kcal, TDEE ' + p.tdee + ' kcal, suggested target ' + p.targetCalories + ' kcal, goal ' + p.goal + ', weight ' + p.weightKg + ' kg, height ' + p.heightCm + ' cm, age ' + p.age + ', activity ' + p.activityLabel + '.';
    } catch (e) {
      return 'Profile unavailable.';
    }
  }

  function withTimeout(ms) {
    // Tiny helper for fetch timeouts using AbortController.
    var controller = new AbortController();
    var id = setTimeout(function () {
      controller.abort();
    }, ms);
    return { signal: controller.signal, cancel: function () { clearTimeout(id); } };
  }

  async function postJson(url, payload, extraHeaders) {
    var t = withTimeout(20000);
    try {
      var res = await fetch(url, {
        method: 'POST',
        headers: Object.assign({ 'Content-Type': 'application/json' }, extraHeaders || {}),
        body: JSON.stringify(payload),
        signal: t.signal
      });

      // Try JSON first; if server returns text/html on errors, fall back gracefully.
      var data = null;
      try {
        data = await res.json();
      } catch (e) {}

      if (!res.ok) {
        var msg =
          (data && data.error && data.error.message) ||
          (data && data.message) ||
          ('Request failed (' + res.status + ').');
        var err = new Error(msg);
        err.status = res.status;
        err.data = data;
        throw err;
      }

      return data;
    } finally {
      t.cancel();
    }
  }

  function fallbackReply() {
    var key = getApiKey();
    if (!ALLOW_DIRECT_OPENAI_IN_BROWSER || !key) return null;
    return null;
  }

  async function sendToBackend(userText) {
    // Backend gets structured context; easy to wire to your controllers/services.
    var profile = loadSavedProfile();
    var payload = {
      message: userText,
      context: {
        profile: profile
      }
    };

    // If you have auth, attach it here (JWT, session cookie, etc.)
    // Example:
    // var headers = { Authorization: 'Bearer ' + token };
    var data = await postJson(BACKEND_ASSISTANT_URL, payload, null);

    // Suggested response shape: { reply: "..." }
    return (data && (data.reply || data.message)) || '';
  }

  async function sendDirectToOpenAI(userText) {
    // Dev-only path. Keep secrets on the backend in production.
    var key = getApiKey();
    var system =
      'You are a supportive nutrition and health coach. Use the CONTEXT for numbers. Ask gently about chronic diseases, medications, allergies, pregnancy, or eating disorders when relevant. Never diagnose or replace medical care; encourage professional advice. Keep replies concise and practical.';
    var userPayload = buildContextBlock() + '\n\nUser message: ' + userText;

    var data = await postJson(
      'https://api.openai.com/v1/chat/completions',
      {
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: userPayload }
        ],
        temperature: 0.6,
        max_tokens: 500
      },
      { Authorization: 'Bearer ' + key }
    );

    return (
      data &&
      data.choices &&
      data.choices[0] &&
      data.choices[0].message &&
      data.choices[0].message.content
    ) || '';
  }

  async function sendChat() {
    var text = (inputEl.value || '').trim();
    if (!text) return;
    inputEl.value = '';
    appendChat('user', text);
    statusEl.textContent = 'Thinking…';
    try {
      var reply = '';

      // Preferred path: backend integration.
      // If backend is not available yet, you can temporarily enable direct OpenAI calls.
      try {
        reply = await sendToBackend(text);
      } catch (backendErr) {
        // If backend is down/unwired, optionally fall back to dev-only direct OpenAI.
        if (ALLOW_DIRECT_OPENAI_IN_BROWSER && getApiKey()) {
          reply = await sendDirectToOpenAI(text);
        } else {
          throw backendErr;
        }
      }

      appendChat('bot', reply || 'No reply.');
    } catch (err) {
      var msg = 'Could not reach assistant. ';
      if (err && err.name === 'AbortError') msg += 'Request timed out.';
      else if (err && err.message) msg += err.message;
      else msg += 'Try again.';
      appendChat('bot', msg);
    } finally {
      statusEl.textContent = '';
    }
  }

  document.getElementById('btn-send').addEventListener('click', sendChat);
  inputEl.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') sendChat();
  });

  appendChat(
    'bot',
    'Hi! After you calculate BMR and TDEE, tell me if you have any chronic conditions or dietary needs. I can suggest next steps—' +
      'once the assistant backend is connected.'
  );

  // Make Sign up data appear in Track Calories form automatically.
  prefillFromSavedProfile();
})();
