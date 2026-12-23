// Panggilan ke backend Apps Script. Tanpa API_URL: mode lokal (disimpan di browser).
(function () {
  var C = window.QUIZ_CONFIG;
  var LOCAL = !C.API_URL;
  var KEY = "cq_local_results";

  function store(v) {
    try { if (v === undefined) return JSON.parse(localStorage.getItem(KEY) || "[]"); localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { return []; }
  }
  function norm(n) { return String(n || "").toLowerCase().replace(/\s+/g, " ").trim(); }

  async function get(action, params) {
    if (LOCAL) return localGet(action, params || {});
    try {
      var res = await fetch(C.API_URL + "?" + new URLSearchParams(Object.assign({ action: action }, params || {})).toString());
      return await res.json();
    } catch (e) { return { error: "connection" }; }
  }
  async function post(action, payload) {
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
    return Promise.resolve({ error: "unknown_action" });
  }
  function localPost(action, payload) {
    if (action === "submitQuizResult") {
      var all = store();
      if (!all.some(function (r) { return r.clientId === payload.clientId; })) { all.push(Object.assign({}, payload, { takenAt: new Date().toISOString() })); store(all); }
      return Promise.resolve({ ok: true });
    }
    return Promise.resolve({ error: "unknown_action" });
  }

  window.QuizAPI = { get: get, post: post, local: LOCAL, norm: norm };
})();
