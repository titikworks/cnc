(function () {
  var C = window.QUIZ_CONFIG, API = window.QuizAPI;
  var app = document.getElementById("app");
  var SH = ["\u25B2", "\u25C6", "\u25CF", "\u25A0"];
  var S = { user: null, quizzes: [], results: [], play: null };
  var tmr = null;
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  function toast(msg, err) { var t = document.getElementById("toast"); t.textContent = msg; t.className = "toast show" + (err ? " error" : ""); clearTimeout(toast._t); toast._t = setTimeout(function () { t.className = "toast"; }, 3200); }
  function dshort(iso) { var d = new Date(iso); return isNaN(d) ? "-" : d.getDate() + " " + MONTHS[d.getMonth()]; }
  function dlong(iso) { var d = new Date(iso); return isNaN(d) ? "-" : d.getDate() + " " + MONTHS[d.getMonth()] + " " + d.getFullYear(); }
  function uid() { return "r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function topbar(sub, btn) {
    return '<div class="topbar"><div class="brand"><img class="logo" src="assets/cangga-wordmark-ivory.svg" alt="Cangga"><div class="sub">' + esc(sub) + '</div></div>' + (btn || "") + '</div>';
  }

  /* ---------------- pilih nama ---------------- */
  function roster() { return (S.staff || []).map(function (x) { return x.name; }); }
  function staffOf(n) { var k = QuizAPI.norm(n); return (S.staff || []).filter(function (x) { return QuizAPI.norm(x.name) === k; })[0] || null; }
  function renderLogin(typed, msg) {
    var R = roster(), free = typed || !R.length;
    app.innerHTML = topbar("Product Knowledge Quiz") +
      '<div class="hero"><img class="sun" src="assets/cangga-sun-gold.svg" alt=""><h1>Siapa kamu?</h1><p>Ketik namamu, lalu pilih</p></div>' + (msg ? '<div class="pending">' + esc(msg) + '</div>' : "") +
      '<div class="card"><h2>Nama</h2><label for="nm">' + (free ? "Ketik nama lengkap kamu" : "Ketik untuk mencari namamu") + '</label>' +
      '<input type="text" id="nm" autocomplete="off" maxlength="40"><div id="sug"></div>' +
      (free ? '<button class="primary" id="go" disabled>Lanjut</button>' : "") +
      (!free ? '<button class="secondary" id="own">Namaku tidak ada di daftar</button>' : (R.length ? '<button class="secondary" id="list">Kembali ke daftar nama</button>' : "")) +
      '</div>' + (QuizAPI.local ? '<div class="pending">Mode lokal: nilai hanya tersimpan di HP ini, belum ke server.</div>' : "");
    var nm = document.getElementById("nm"), sug = document.getElementById("sug"), go = document.getElementById("go");
    nm.focus();
    function pickName(n) { renderPin(n); }
    nm.addEventListener("input", function () {
      var v = QuizAPI.norm(nm.value);
      if (go) go.disabled = v.length < 2;
      if (free) return;
      var m = v ? R.filter(function (n) { return QuizAPI.norm(n).indexOf(v) !== -1; }).slice(0, 6) : [];
      sug.innerHTML = m.map(function (n) { var st = staffOf(n); return '<div class="quiz-row" data-n="' + esc(n) + '"><div><div class="t">' + esc(n) + '</div><div class="s">' + esc(st ? st.role : "") + '</div></div></div>'; }).join("");
      Array.prototype.forEach.call(sug.querySelectorAll(".quiz-row"), function (el) { el.addEventListener("click", function () { pickName(el.getAttribute("data-n")); }); });
    });
    if (go) {
      var run = function () { var v = nm.value.replace(/\s+/g, " ").trim(); if (v.length >= 2) pickName(v); };
      go.addEventListener("click", run); nm.addEventListener("keydown", function (e) { if (e.key === "Enter") run(); });
    }
    var own = document.getElementById("own"); if (own) own.addEventListener("click", function () { renderLogin(true); });
    var ls2 = document.getElementById("list"); if (ls2) ls2.addEventListener("click", function () { renderLogin(false); });
  }
  /* ---------------- PIN ---------------- */
  function renderPin(typedName) {
    var st = staffOf(typedName), name = st ? st.name : typedName, role = st ? st.role : "Belum ada di daftar staff";
    app.innerHTML = topbar("Product Knowledge Quiz") +
      '<div class="card center"><div class="muted">Posisi</div><div class="who-role">' + esc(role) + '</div><div class="muted" style="margin-top:12px">Nama</div><div class="who-name">' + esc(name) + '</div></div>' +
      '<div class="card" id="pc"><div class="loading"><span class="spinner dark"></span>Memeriksa...</div></div>' +
      '<button class="secondary" id="back">Bukan saya, kembali</button>';
    document.getElementById("back").addEventListener("click", function () { renderLogin(); });
    var pc = document.getElementById("pc");
    function done(res) {
      ls("cq_token", res.token); ls("cq_name", name);
      S.user = { name: name, role: st ? st.role : "", team: st ? st.team : null };
      goHome();
    }
    function err(el, res) {
      var m = "Ada masalah. Coba lagi.";
      if (res.error === "wrong_pin") m = "PIN salah. Sisa percobaan: " + res.left + ".";
      else if (res.error === "locked") m = "Terlalu banyak salah. Coba lagi dalam " + res.minutes + " menit, atau minta OM reset PIN.";
      else if (res.error === "connection") m = "Tidak ada koneksi. Coba lagi.";
      else if (res.error === "unknown_action") m = "Backend belum di-update. Hubungi OM.";
      else if (res.error === "bad_pin") m = "PIN harus 4 angka.";
      el.textContent = m;
    }
    function numeric(el) { el.addEventListener("input", function () { el.value = el.value.replace(/\D/g, "").slice(0, 4); }); }
    function formLogin() {
      pc.innerHTML = '<h2>Masukkan PIN</h2><label for="pin">PIN 4 angka kamu</label><input class="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" id="pin"><div class="error" id="er"></div><button class="primary" id="ok" disabled>Masuk</button><div class="muted center" style="margin-top:12px">Lupa PIN? Minta OM reset.</div>';
      var pin = document.getElementById("pin"), ok = document.getElementById("ok"), er = document.getElementById("er"), busy = false;
      pin.focus(); numeric(pin);
      async function go() {
        if (busy || pin.value.length !== 4) return; busy = true; ok.disabled = true; er.textContent = "";
        var res = await API.post("loginPin", { name: name, pin: pin.value });
        if (res.ok && res.token) return done(res);
        err(er, res); pin.value = ""; busy = false; pin.focus();
      }
      pin.addEventListener("input", function () { ok.disabled = pin.value.length !== 4; if (pin.value.length === 4) go(); });
      ok.addEventListener("click", go);
    }
    function formCreate() {
      pc.innerHTML = '<h2>Buat PIN kamu</h2><div class="muted" style="margin-bottom:12px">Ini pertama kali kamu masuk. Pilih 4 angka yang mudah kamu ingat. Jangan dibagikan ke siapa pun.</div><label for="p1">PIN baru</label><input class="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" id="p1"><label for="p2">Ulangi PIN</label><input class="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" id="p2"><div class="error" id="er"></div><button class="primary" id="ok" disabled>Simpan PIN dan masuk</button>';
      var p1 = document.getElementById("p1"), p2 = document.getElementById("p2"), ok = document.getElementById("ok"), er = document.getElementById("er");
      p1.focus(); numeric(p1); numeric(p2);
      p1.addEventListener("input", function () { if (p1.value.length === 4) p2.focus(); });
      function chk() { ok.disabled = !(p1.value.length === 4 && p2.value.length === 4); er.textContent = ""; }
      p1.addEventListener("input", chk); p2.addEventListener("input", chk);
      ok.addEventListener("click", async function () {
        if (p1.value !== p2.value) { er.textContent = "Dua PIN tidak sama. Ulangi."; p2.value = ""; ok.disabled = true; return; }
        ok.disabled = true; er.textContent = "";
        var res = await API.post("setPin", { name: name, pin: p1.value });
        if (res.ok && res.token) return done(res);
        if (res.error === "exists") { formLogin(); return; }
        err(er, res); ok.disabled = false;
      });
    }
    (async function start() {
      var res = await API.get("pinStatus", { name: name });
      if (res.error === "connection") { pc.innerHTML = '<div class="error">Tidak ada koneksi.</div><button class="secondary" id="rt">Coba lagi</button>'; document.getElementById("rt").addEventListener("click", start); return; }
      if (res.error) { pc.innerHTML = '<div class="error">Backend belum di-update. Hubungi OM.</div>'; return; }
      if (res.exists) formLogin(); else formCreate();
    })();
  }
  function logout() { S.user = null; S.results = []; ls("cq_name", null); ls("cq_token", null); renderLogin(); }

  /* ---------------- home ---------------- */
  async function goHome() {
    app.innerHTML = topbar(S.user.name, '<button id="lo">Ganti nama</button>') + '<div class="loading">Memuat nilai...</div>';
    document.getElementById("lo").addEventListener("click", logout);
    await flushPending();
    var res = await API.get("getMyQuizResults", { name: S.user.name });
    if (res.error === "auth") { S.user = null; ls("cq_name", null); ls("cq_token", null); return renderLogin(false, "Sesi habis. Masuk lagi dengan PIN kamu."); }
    var backendMissing = res.error === "unknown_action" || res.error === "Unknown action";
    S.results = (res.results || []).slice().sort(function (a, b) { return new Date(a.takenAt) - new Date(b.takenAt); });
    renderHome(res.error && res.error !== "connection" ? (backendMissing ? "Backend belum di-update untuk quiz." : "") : (res.error ? "Tidak bisa memuat riwayat (koneksi)." : ""));
  }
  function renderHome(warn) {
    var R = S.results, pend = pending().length;
    var avg = R.length ? Math.round(R.reduce(function (a, r) { return a + r.score; }, 0) / R.length) : null;
    var best = R.length ? Math.max.apply(null, R.map(function (r) { return r.score; })) : null;
    var last = R.length ? R[R.length - 1].score : null;
    var now = new Date(), mk = now.getFullYear() + "-" + now.getMonth();
    var mr = R.filter(function (r) { var d = new Date(r.takenAt); return d.getFullYear() + "-" + d.getMonth() === mk; });
    var mavg = mr.length ? Math.round(mr.reduce(function (a, r) { return a + r.score; }, 0) / mr.length) : null;
    var h = topbar(S.user.name + (S.user.role ? " \u00B7 " + S.user.role : ""), '<button id="lo">Keluar</button>');
    if (warn) h += '<div class="pending">' + esc(warn) + '</div>';
    if (pend) h += '<div class="pending">' + pend + ' hasil belum tersimpan ke server. <a href="#" id="retry">Simpan sekarang</a></div>';
    h += '<div class="stats"><div class="stat"><b>' + (last === null ? "-" : last) + '</b><span>Terakhir</span></div><div class="stat"><b>' + (avg === null ? "-" : avg) + '</b><span>Rata-rata</span></div><div class="stat"><b>' + (best === null ? "-" : best) + '</b><span>Terbaik</span></div><div class="stat"><b>' + (mavg === null ? "-" : mavg) + '</b><span>Bulan ini</span></div></div>';
    h += '<div class="card"><h2>Quiz tersedia</h2>';
    var me = staffOf(S.user.name), myTeam = me && me.team;
    S.quizzes.filter(function (q) { return !q.team || !myTeam || q.team === myTeam; }).forEach(function (q) {
      var mine = R.filter(function (r) { return r.quizId === q.id; }), l = mine.length ? mine[mine.length - 1] : null;
      var pill = l ? '<span class="pill ' + (l.score >= C.PASS_MARK ? "pass" : "fail") + '">' + l.score + '</span>' : '<span class="pill none">Belum</span>';
      h += '<div class="quiz-row" data-id="' + esc(q.id) + '"><div><div class="t">' + esc(q.title) + '</div><div class="s">' + esc(q.subtitle || "") + ' \u00B7 ' + q.questions.length + ' soal</div></div>' + pill + '</div>';
    });
    h += '</div><div class="card"><h2>Perkembangan nilai</h2>';
    if (R.length) h += '<div class="chart-wrap">' + window.lineChart(R.map(function (r) { return { label: dshort(r.takenAt), value: r.score }; }), C.PASS_MARK) + '</div>' + (R.length < 2 ? '<div class="muted center" style="margin-top:6px">Grafik tumbuh setelah quiz kedua.</div>' : "");
    else h += '<div class="chart-empty">Belum ada nilai. Ikuti quiz pertama kamu.</div>';
    h += '</div>';
    if (R.length) {
      h += '<div class="card"><h2>Riwayat</h2>';
      R.slice().reverse().slice(0, 15).forEach(function (r) {
        h += '<div class="hist"><div><div style="font-weight:600">' + esc(r.quizTitle) + '</div><div class="muted">' + dlong(r.takenAt) + ' \u00B7 ' + r.correct + '/' + r.total + ' benar</div></div><b style="color:' + (r.score >= C.PASS_MARK ? "var(--ok)" : "var(--bad)") + '">' + r.score + '</b></div>';
      });
      h += '</div>';
    }
    app.innerHTML = h;
    document.getElementById("lo").addEventListener("click", logout);
    var rt = document.getElementById("retry");
    if (rt) rt.addEventListener("click", async function (e) { e.preventDefault(); await flushPending(); goHome(); });
    Array.prototype.forEach.call(app.querySelectorAll(".quiz-row"), function (el) { el.addEventListener("click", function () { startQuiz(el.getAttribute("data-id")); }); });
  }

  /* ---------------- save (dengan antrean kalau gagal) ---------------- */
  function pending() { try { return JSON.parse(ls("cq_pending") || "[]"); } catch (e) { return []; } }
  function setPending(a) { ls("cq_pending", JSON.stringify(a)); }
  async function save(payload) {
    var res = await API.post("submitQuizResult", payload);
    if (res && res.ok) return true;
    var p = pending(); if (!p.some(function (x) { return x.clientId === payload.clientId; })) { p.push(payload); setPending(p); }
    return false;
  }
  async function flushPending() {
    var p = pending(), keep = [];
    for (var i = 0; i < p.length; i++) {
      var res = await API.post("submitQuizResult", p[i]);
      if (!(res && res.ok)) keep.push(p[i]);
    }
    setPending(keep);
  }

  /* ---------------- play ---------------- */
  function startQuiz(id) {
    var q = S.quizzes.filter(function (x) { return x.id === id; })[0]; if (!q) return;
    S.play = { quiz: q, i: 0, pts: 0, right: 0, streak: 0, wrong: [], t0: Date.now(), order: q.questions.map(function (_, i) { return i; }) };
    countdown(3);
  }
  function countdown(n) {
    if (n === 0) return showQ();
    app.innerHTML = '<div class="count"><p>Siap-siap, ' + esc(S.user.name.split(" ")[0]) + '</p><h1>' + n + '</h1></div>';
    setTimeout(function () { countdown(n - 1); }, 800);
  }
  function showQ() {
    var P = S.play, q = P.quiz.questions[P.order[P.i]], T = C.SECONDS_PER_QUESTION;
    var opts = shuffle(q.options.map(function (t, k) { return { t: t, c: k === q.answer }; }));
    P.cur = { q: q, opts: opts, done: false, t: Date.now() };
    var h = '<div class="top"><span>' + (P.i + 1) + ' / ' + P.order.length + '</span><span>' + (P.streak > 1 ? "\uD83D\uDD25 " + P.streak + " streak \u00B7 " : "") + '<b>' + P.pts + '</b> poin</span></div>' +
      '<div class="pbar"><i style="width:' + (P.i / P.order.length * 100) + '%"></i></div><div class="tbar"><i id="tb"></i></div>' +
      '<div class="top"><span class="sec">' + esc(q.section) + '</span><span id="tl">' + T + '</span></div><div class="q">' + esc(q.q) + '</div><div class="opts">';
    opts.forEach(function (o, k) { h += '<button class="opt c' + k + '" data-k="' + k + '"><span class="k">' + SH[k] + '</span><span>' + esc(o.t) + '</span></button>'; });
    app.innerHTML = h + '</div><div id="fb"></div>'; window.scrollTo(0, 0);
    Array.prototype.forEach.call(app.querySelectorAll(".opt"), function (b) { b.addEventListener("click", function () { pick(+b.getAttribute("data-k")); }); });
    clearInterval(tmr);
    tmr = setInterval(function () {
      var left = Math.max(0, T - (Date.now() - P.cur.t) / 1000), tb = document.getElementById("tb"), tl = document.getElementById("tl");
      if (!tb) return clearInterval(tmr);
      tb.style.width = (left / T * 100) + "%"; tl.textContent = Math.ceil(left);
      if (left <= 0) pick(-1);
    }, 100);
  }
  function pick(k) {
    var P = S.play, c = P && P.cur; if (!c || c.done) return; c.done = true; clearInterval(tmr);
    var T = C.SECONDS_PER_QUESTION, el = Math.min(T, (Date.now() - c.t) / 1000), ok = k >= 0 && c.opts[k].c, gain = 0;
    if (ok) { gain = Math.round(1000 * (1 - (el / T) / 2)); P.streak++; if (P.streak >= 3) gain += 100; P.pts += gain; P.right++; }
    else { P.streak = 0; P.wrong.push({ q: c.q, mine: k < 0 ? "(tidak menjawab, waktu habis)" : c.opts[k].t }); }
    Array.prototype.forEach.call(app.querySelectorAll(".opt"), function (b, j) {
      b.disabled = true;
      if (c.opts[j].c) b.classList.add("right"); else { b.classList.add("dim"); if (j === k) b.classList.add("pickbad"); }
    });
    var last = P.i === P.order.length - 1;
    document.getElementById("fb").innerHTML = '<div class="res"><div class="big ' + (ok ? "ok" : "bad") + '">' + (k < 0 ? "Waktu habis!" : ok ? "Benar!" : "Belum tepat") + '</div><div class="pts">' + (ok ? "+" + gain + " poin" + (P.streak >= 3 ? " (bonus streak)" : "") : "+0 poin") + '</div><div class="why">' + esc(c.q.why) + '</div></div><button class="primary" id="nx" style="margin-top:12px">' + (last ? "Lihat hasil" : "Soal berikutnya") + '</button>';
    var nx = document.getElementById("nx"); nx.addEventListener("click", function () { P.i++; if (P.i >= P.order.length) finish(); else showQ(); }); nx.focus();
  }

  /* ---------------- hasil ---------------- */
  async function finish() {
    var P = S.play, n = P.order.length, score = Math.round(P.right / n * 100), pass = score >= C.PASS_MARK;
    var payload = { name: S.user.name, clientId: uid(), quizId: P.quiz.id, quizTitle: P.quiz.title, score: score, correct: P.right, total: n, points: P.pts, seconds: Math.round((Date.now() - P.t0) / 1000) };
    var h = topbar(S.user.name) + '<div class="card center"><div class="muted">Nilai kamu</div><div class="score">' + score + '</div><span class="pill ' + (pass ? "pass" : "fail") + '">' + (pass ? "LULUS" : "BELUM LULUS (min " + C.PASS_MARK + ")") + '</span>' +
      '<div class="muted" style="margin-top:10px">' + P.right + ' dari ' + n + ' benar \u00B7 ' + P.pts + ' poin</div><div id="saved" class="muted" style="margin-top:10px"><span class="spinner dark"></span>Menyimpan nilai...</div></div>';
    if (P.wrong.length) {
      h += '<div class="card"><h2>Yang perlu diulang</h2>';
      P.wrong.forEach(function (w) { h += '<div class="rev"><div class="qq">' + esc(w.q.q) + '</div><div class="y">Jawabanmu: ' + esc(w.mine) + '</div><div class="a">Benar: ' + esc(w.q.options[w.q.answer]) + '</div><div class="w">' + esc(w.q.why) + '</div></div>'; });
      h += '</div>';
    }
    h += '<button class="primary" id="home">Kembali ke nilai saya</button>';
    app.innerHTML = h; window.scrollTo(0, 0);
    document.getElementById("home").addEventListener("click", goHome);
    var ok = await save(payload), el = document.getElementById("saved");
    if (!el) return;
    if (ok === true) el.innerHTML = '<span style="color:var(--ok);font-weight:700">\u2713 Nilai tersimpan</span>';
    else el.innerHTML = '<span style="color:var(--gold)">Belum tersimpan (koneksi). Akan dicoba lagi otomatis saat kamu buka halaman nilai.</span>';
  }

  /* ---------------- boot ---------------- */
  function route() {
    clearInterval(tmr);
    if (location.hash === "#host") return window.QuizHost(app, S, esc, topbar);
    var n = ls("cq_name"), t = ls("cq_token");
    if (n && t) { var st = staffOf(n); S.user = { name: n, role: st ? st.role : "", team: st ? st.team : null }; return goHome(); }
    renderLogin();
  }
  window.addEventListener("hashchange", route);
  async function boot() {
    try { var r = await fetch("data/quizzes.json", { cache: "no-store" }); S.quizzes = (await r.json()).quizzes; } catch (e) { app.innerHTML = '<div class="loading">Gagal memuat soal.</div>'; return; }
    try { var r2 = await fetch("data/staff.json", { cache: "no-store" }); S.staff = (await r2.json()).staff || []; } catch (e) { S.staff = []; }
    route();
  }
  boot();
})();
