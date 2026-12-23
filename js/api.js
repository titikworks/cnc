// Panggilan ke backend Apps Script. Tanpa API_URL: mode lokal (disimpan di browser).
(function () {
  var C = window.QUIZ_CONFIG;
  var LOCAL = !C.API_URL;
  var KEY = "cq_local_results";

  function store(v) {
    try { if (v === undefined) return JSON.parse(localStorage.getItem(KEY) || "[]"); localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { return []; }
  }
  function norm(n) { return String(n || "").toLowerCase().replace(/\s+/g, " ").trim(); }

  function tok() { try { return localStorage.getItem("cq_token") || ""; } catch (e) { return ""; } }
  function lh(s) { var h = 5381; s = String(s); for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return String(h); }
  function pins(v) { try { if (v === undefined) return JSON.parse(localStorage.getItem("cq_local_pins") || "{}"); localStorage.setItem("cq_local_pins", JSON.stringify(v)); } catch (e) { return {}; } }

  // aksi yang membawa token login (dan kunci host kalau layar #host dibuka dengan kunci)
  var AUTH = ["getMyQuizResults", "submitQuizResult", "getQuizzes", "getAllQuizResults", "listStaff", "approveStaff", "rejectStaff", "upsertStaff", "removeStaff", "resetPin", "saveQuiz", "importQuizzes", "deleteQuiz"];
  var api = { key: "" };

  async function get(action, params) {
    params = Object.assign({}, params || {});
    if (AUTH.indexOf(action) >= 0) { params.token = tok(); if (api.key) params.key = api.key; }
    if (LOCAL) return localGet(action, params);
    try {
      var res = await fetch(C.API_URL + "?" + new URLSearchParams(Object.assign({ action: action }, params || {})).toString());
      return await res.json();
    } catch (e) { return { error: "connection" }; }
  }
  async function post(action, payload) {
    if (AUTH.indexOf(action) >= 0) { payload = Object.assign({}, payload, { token: tok() }); if (api.key) payload.key = payload.key || api.key; }
    if (LOCAL) return localPost(action, payload);
    try {
      // tanpa header Content-Type supaya tidak kena CORS preflight (Apps Script tidak bisa menjawabnya)
      var res = await fetch(C.API_URL, { method: "POST", body: JSON.stringify({ action: action, payload: payload }) });
      return await res.json();
    } catch (e) { return { error: "connection" }; }
  }

  function localGet(action, p) {
    if (action === "getMyQuizResults") return Promise.resolve({ results: store().filter(function (r) { return norm(r.name) === norm(p.name); }) });
    if (action === "getAllQuizResults") return Promise.resolve({ results: store() });
    if (action === "pinStatus") return Promise.resolve({ exists: !!pins()[norm(p.name)] });
    return Promise.resolve({ error: "unknown_action" });
  }
  function localPost(action, payload) {
    if (action === "submitQuizResult") {
      var all = store();
      if (!all.some(function (r) { return r.clientId === payload.clientId; })) { all.push(Object.assign({}, payload, { takenAt: new Date().toISOString() })); store(all); }
      return Promise.resolve({ ok: true });
    }
    // PIN di mode lokal hanya untuk uji coba di satu HP (tidak aman).
    if (action === "setPin") {
      var P = pins(), k = norm(payload.name);
      if (P[k]) return Promise.resolve({ error: "exists" });
      if (!/^\d{4}$/.test(String(payload.pin))) return Promise.resolve({ error: "bad_pin" });
      P[k] = lh(payload.pin); pins(P); return Promise.resolve({ ok: true, token: "local" });
    }
    if (action === "loginPin") {
      var Q = pins(), k2 = norm(payload.name);
      if (Q[k2] !== lh(payload.pin)) return Promise.resolve({ error: "wrong_pin", left: 4 });
      return Promise.resolve({ ok: true, token: "local" });
    }
    if (action === "register") return Promise.resolve({ error: "local_mode" });
    if (action === "resetPin") { var R = pins(); delete R[norm(payload.name)]; pins(R); return Promise.resolve({ ok: true }); }
    return Promise.resolve({ error: "unknown_action" });
  }

  api.get = get; api.post = post; api.local = LOCAL; api.norm = norm;
  window.QuizAPI = api;
})();
