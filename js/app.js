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
  function uname() { return (S.user && S.user.name) || "Admin"; }
  function renderLogin(msg) {
    var R = roster();
    app.innerHTML = topbar("Product Knowledge Quiz") +
      '<div class="hero"><img class="sun" src="assets/cangga-sun-gold.svg" alt=""><h1>Siapa kamu?</h1><p>Ketik namamu, lalu pilih</p></div>' + (msg ? '<div class="pending">' + esc(msg) + '</div>' : "") +
      '<div class="card"><h2>Nama</h2><label for="nm">Ketik untuk mencari namamu</label>' +
      '<input type="text" id="nm" autocomplete="off" maxlength="40"><div id="sug"></div>' +
      '<button class="secondary" id="own">Namaku tidak ada di daftar</button></div>' +
      '<div class="card learn-card"><h2>Belajar</h2><div class="muted" style="margin-bottom:12px">Alur service dari pintu sampai pulang, latihan skenario dan drill. Tanpa login.</div><button class="primary" id="lrn">Simulasi Service</button></div>' +
      (QuizAPI.local ? '<div class="pending">Mode lokal: nilai hanya tersimpan di HP ini, belum ke server.</div>' : "");
    var nm = document.getElementById("nm"), sug = document.getElementById("sug");
    nm.focus();
    nm.addEventListener("input", function () {
      var v = QuizAPI.norm(nm.value);
      var m = v ? R.filter(function (n) { return QuizAPI.norm(n).indexOf(v) !== -1; }).slice(0, 6) : [];
      sug.innerHTML = m.map(function (n) { var st = staffOf(n); return '<div class="quiz-row" data-n="' + esc(n) + '"><div><div class="t">' + esc(n) + '</div><div class="s">' + esc(st ? st.role : "") + '</div></div></div>'; }).join("") +
        (v && !m.length ? '<div class="muted" style="margin-bottom:10px">Tidak ketemu. Kalau kamu staff baru, tekan tombol di bawah untuk daftar.</div>' : "");
      Array.prototype.forEach.call(sug.querySelectorAll(".quiz-row"), function (el) { el.addEventListener("click", function () { renderPin(el.getAttribute("data-n")); }); });
    });
    document.getElementById("own").addEventListener("click", function () { renderRegister(nm.value); });
    document.getElementById("lrn").addEventListener("click", function () { location.hash = "#belajar"; });
  }
  /* ---------------- daftar staff baru ---------------- */
  function numeric(el) { el.addEventListener("input", function () { el.value = el.value.replace(/\D/g, "").slice(0, 4); }); }
  function renderRegister(prefill) {
    var D = (S.org && S.org.departments) || [];
    app.innerHTML = topbar("Daftar staff baru") +
      '<div class="card"><h2>Data kamu</h2><div class="muted" style="margin-bottom:12px">Setelah mengirim, tunggu persetujuan OM. Kalau sudah disetujui, kamu bisa masuk dengan nama dan PIN ini.</div>' +
      '<label for="rn">Nama lengkap</label><input type="text" id="rn" maxlength="40" autocomplete="off" value="' + esc(String(prefill || "").trim()) + '">' +
      '<label for="rd">Department</label><select class="fs" id="rd"><option value="">Pilih department</option>' + D.map(function (d) { return '<option value="' + esc(d.id) + '">' + esc(d.id) + '</option>'; }).join("") + '</select>' +
      '<label for="rp">Posisi</label><select class="fs" id="rp" disabled><option value="">Pilih department dulu</option></select>' +
      '<label for="p1">Buat PIN (4 angka)</label><input class="pin" type="password" inputmode="numeric" maxlength="4" autocomplete="off" id="p1">' +
      '<label for="p2">Ulangi PIN</label><input class="pin" type="password" inputmode="numeric" maxlength="4" autocomplete="off" id="p2">' +
      '<div class="error" id="er"></div><button class="primary" id="ok">Kirim pendaftaran</button></div><button class="secondary" id="back">Kembali</button>';
    var rn = document.getElementById("rn"), rd = document.getElementById("rd"), rp = document.getElementById("rp"), p1 = document.getElementById("p1"), p2 = document.getElementById("p2"), er = document.getElementById("er"), ok = document.getElementById("ok");
    numeric(p1); numeric(p2);
    document.getElementById("back").addEventListener("click", function () { renderLogin(); });
    rd.addEventListener("change", function () {
      var d = D.filter(function (x) { return x.id === rd.value; })[0];
      rp.disabled = !d; rp.innerHTML = d ? '<option value="">Pilih posisi</option>' + d.positions.map(function (p) { return '<option>' + esc(p) + '</option>'; }).join("") : '<option value="">Pilih department dulu</option>';
    });
    ok.addEventListener("click", async function () {
      var name = rn.value.replace(/\s+/g, " ").trim(), d = D.filter(function (x) { return x.id === rd.value; })[0];
      if (name.length < 2) return void (er.textContent = "Isi nama lengkap.");
      if (!d) return void (er.textContent = "Pilih department.");
      if (!rp.value) return void (er.textContent = "Pilih posisi.");
      if (p1.value.length !== 4) return void (er.textContent = "PIN harus 4 angka.");
      if (p1.value !== p2.value) { p2.value = ""; return void (er.textContent = "Dua PIN tidak sama."); }
      ok.disabled = true; er.textContent = "";
      var res = await API.post("register", { name: name, dept: d.id, role: rp.value, team: d.team, pin: p1.value });
      if (res.ok) {
        app.innerHTML = topbar("Pendaftaran terkirim") + '<div class="card center"><div class="who-role">Menunggu persetujuan</div><div class="who-name">' + esc(name) + '</div><div class="muted" style="margin-top:12px">OM akan memeriksa dan menyetujui pendaftaran kamu. Setelah itu masuk dengan nama dan PIN yang barusan kamu buat.</div></div><button class="primary" id="ret">Kembali ke awal</button>';
        document.getElementById("ret").addEventListener("click", function () { renderLogin(); });
        return;
      }
      ok.disabled = false;
      var m = { name_taken: "Nama itu sudah terdaftar. Kembali dan cari namamu di daftar.", local_mode: "Mode lokal: pendaftaran butuh server.", connection: "Tidak ada koneksi. Coba lagi.", too_many_pending: "Antrean pendaftaran penuh. Hubungi OM.", unknown_action: "Backend belum di-update. Hubungi OM." };
      er.textContent = m[res.error] || "Ada masalah. Coba lagi.";
    });
  }
  /* ---------------- PIN ---------------- */
  function renderPin(typedName) {
    var st = staffOf(typedName), name = st ? st.name : typedName, role = st ? st.role : "";
    app.innerHTML = topbar("Product Knowledge Quiz") +
      '<div class="card center"><div class="muted">Posisi</div><div class="who-role" id="wr">' + esc(role || "-") + '</div><div class="muted" style="margin-top:12px">Nama</div><div class="who-name">' + esc(name) + '</div></div>' +
      '<div class="card" id="pc"><div class="loading"><span class="spinner dark"></span>Memeriksa...</div></div>' +
      '<button class="secondary" id="back">Bukan saya, kembali</button>';
    document.getElementById("back").addEventListener("click", function () { renderLogin(); });
    var pc = document.getElementById("pc");
    function done(res) {
      ls("cq_token", res.token); ls("cq_name", name);
      var pf = res.profile || st || {};
      S.user = { name: pf.name || name, role: pf.role || "", team: pf.team || null, admin: !!pf.admin };
      goHome();
    }
    function err(el, res) {
      var m = "Ada masalah. Coba lagi.";
      if (res.error === "wrong_pin") m = "PIN salah. Sisa percobaan: " + res.left + ".";
      else if (res.error === "locked") m = "Terlalu banyak salah. Coba lagi dalam " + res.minutes + " menit, atau minta OM reset PIN.";
      else if (res.error === "connection") m = "Tidak ada koneksi. Coba lagi.";
      else if (res.error === "unknown_action") m = "Backend belum di-update. Hubungi OM.";
      else if (res.error === "bad_pin") m = "PIN harus 4 angka.";
      else if (res.error === "need_key") m = "Kunci admin salah atau belum diisi di Apps Script (HOST_KEY).";
      else if (res.error === "not_in_roster") m = "Nama ini belum terdaftar. Kembali dan daftar sebagai staff baru.";
      el.textContent = m;
    }
    function notice(title, text) { pc.innerHTML = '<h2>' + esc(title) + '</h2><div class="muted">' + esc(text) + '</div>'; }
    function formLogin() {
      pc.innerHTML = '<h2>Masukkan PIN</h2><label for="pin">PIN 4 angka kamu</label><input class="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" id="pin"><div class="error" id="er"></div><button class="primary" id="ok" disabled>Masuk</button><div class="muted center" style="margin-top:12px">Lupa PIN? Minta OM reset.</div>';
      var pin = document.getElementById("pin"), ok = document.getElementById("ok"), er = document.getElementById("er"), busy = false;
      pin.focus(); numeric(pin);
      async function go() {
        if (busy || pin.value.length !== 4) return; busy = true; ok.disabled = true; er.textContent = "";
        var res = await API.post("loginPin", { name: name, pin: pin.value });
        if (res.ok && res.token) return done(res);
        if (res.error === "pending") return notice("Menunggu persetujuan", "Pendaftaran kamu belum disetujui OM. Coba lagi nanti.");
        if (res.error === "rejected") return notice("Pendaftaran tidak disetujui", "Hubungi OM.");
        err(er, res); pin.value = ""; busy = false; pin.focus();
      }
      pin.addEventListener("input", function () { ok.disabled = pin.value.length !== 4; if (pin.value.length === 4) go(); });
      ok.addEventListener("click", go);
    }
    function formCreate(needKey) {
      pc.innerHTML = '<h2>Buat PIN kamu</h2><div class="muted" style="margin-bottom:12px">Ini pertama kali kamu masuk. Pilih 4 angka yang mudah kamu ingat. Jangan dibagikan ke siapa pun.</div><label for="p1">PIN baru</label><input class="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" id="p1"><label for="p2">Ulangi PIN</label><input class="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" id="p2">' +
        (needKey ? '<label for="ak">Kunci admin (HOST_KEY)</label><input type="password" id="ak" autocomplete="off">' : "") +
        '<div class="error" id="er"></div><button class="primary" id="ok" disabled>Simpan PIN dan masuk</button>';
      var p1 = document.getElementById("p1"), p2 = document.getElementById("p2"), ok = document.getElementById("ok"), er = document.getElementById("er"), ak = document.getElementById("ak");
      p1.focus(); numeric(p1); numeric(p2);
      p1.addEventListener("input", function () { if (p1.value.length === 4) p2.focus(); });
      function chk() { ok.disabled = !(p1.value.length === 4 && p2.value.length === 4); er.textContent = ""; }
      p1.addEventListener("input", chk); p2.addEventListener("input", chk);
      ok.addEventListener("click", async function () {
        if (p1.value !== p2.value) { er.textContent = "Dua PIN tidak sama. Ulangi."; p2.value = ""; ok.disabled = true; return; }
        ok.disabled = true; er.textContent = "";
        var res = await API.post("setPin", { name: name, pin: p1.value, key: ak ? ak.value : "" });
        if (res.ok && res.token) return done(res);
        if (res.error === "exists") { formLogin(); return; }
        err(er, res); ok.disabled = false;
      });
    }
    (async function start() {
      var res = await API.get("pinStatus", { name: name });
      if (res.error === "connection") { pc.innerHTML = '<div class="error">Tidak ada koneksi.</div><button class="secondary" id="rt">Coba lagi</button>'; document.getElementById("rt").addEventListener("click", start); return; }
      if (res.error) { pc.innerHTML = '<div class="error">Backend belum di-update. Hubungi OM.</div>'; return; }
      if (res.profile && res.profile.role) document.getElementById("wr").textContent = res.profile.role;
      if (res.status === "pending") return notice("Menunggu persetujuan", "Pendaftaran kamu belum disetujui OM. Coba lagi nanti.");
      if (res.status === "rejected") return notice("Pendaftaran tidak disetujui", "Hubungi OM.");
      if (res.status === "unknown") return notice("Nama belum terdaftar", "Kembali, lalu tekan Namaku tidak ada di daftar.");
      if (res.exists) formLogin(); else formCreate(res.needKey);
    })();
  }
  function logout() { S.user = null; S.results = []; ls("cq_name", null); ls("cq_token", null); location.hash = ""; renderLogin(); }

  /* ---------------- data dari server (soal dan staff) ---------------- */
  async function loadData() {
    var out = await Promise.all([API.get("getQuizzes"), API.get("getStaff")]);
    var q = out[0], st = out[1];
    S.serverSeeded = !!(q && q.seeded);
    if (q && q.quizzes && (q.quizzes.length || q.seeded)) S.quizzes = q.quizzes; // server berisi soal: itu yang dipakai
    else S.quizzes = S.fallbackQuizzes;
    if (st && st.staff && st.staff.length) S.staff = st.staff; else S.staff = S.fallbackStaff;
  }

  /* ---------------- home ---------------- */
  async function goHome() {
    app.innerHTML = topbar(S.user.name, '<button id="lo">Ganti nama</button>') + '<div class="loading">Memuat nilai...</div>';
    document.getElementById("lo").addEventListener("click", logout);
    await flushPending();
    var both = await Promise.all([API.get("getMyQuizResults", { name: S.user.name }), loadData()]);
    var res = both[0];
    if (res.error === "auth") { S.user = null; ls("cq_name", null); ls("cq_token", null); return renderLogin("Sesi habis. Masuk lagi dengan PIN kamu."); }
    var backendMissing = res.error === "unknown_action" || res.error === "Unknown action";
    if (res.profile) S.user = { name: res.profile.name, role: res.profile.role, team: res.profile.team || null, admin: !!res.profile.admin };
    S.pendingCount = res.pending || 0;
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
    h += '<div class="card learn-card"><h2>Belajar</h2><div class="muted" style="margin-bottom:12px">Simulasi Service: alur tamu, skenario dan drill per posisi.</div><button class="primary" id="lrn">Buka Simulasi Service</button></div>';
    if (S.user.admin) h += '<div class="card admin-card"><h2>Menu admin</h2><div class="muted" style="margin-bottom:12px">Leaderboard, persetujuan staff, daftar staff dan Quiz Manager.</div><button class="primary" id="adm">Buka panel admin' + (S.pendingCount ? ' \u00B7 ' + S.pendingCount + ' menunggu' : "") + '</button></div>';
    h += '<div class="stats"><div class="stat"><b>' + (last === null ? "-" : last) + '</b><span>Terakhir</span></div><div class="stat"><b>' + (avg === null ? "-" : avg) + '</b><span>Rata-rata</span></div><div class="stat"><b>' + (best === null ? "-" : best) + '</b><span>Terbaik</span></div><div class="stat"><b>' + (mavg === null ? "-" : mavg) + '</b><span>Bulan ini</span></div></div>';
    h += '<div class="card"><h2>Quiz tersedia</h2>';
    var myTeam = S.user.team, shown = 0;
    S.quizzes.filter(function (q) { return q.active !== false && (!q.team || !myTeam || q.team === myTeam); }).forEach(function (q) {
      shown++;
      var mine = R.filter(function (r) { return r.quizId === q.id; }), l = mine.length ? mine[mine.length - 1] : null;
      var pill = l ? '<span class="pill ' + (l.score >= C.PASS_MARK ? "pass" : "fail") + '">' + l.score + '</span>' : '<span class="pill none">Belum</span>';
      h += '<div class="quiz-row" data-id="' + esc(q.id) + '"><div><div class="t">' + esc(q.title) + '</div><div class="s">' + esc(q.subtitle || "") + ' \u00B7 ' + q.questions.length + ' soal</div></div>' + pill + '</div>';
    });
    if (!shown) h += '<div class="chart-empty">Belum ada quiz untuk kamu.</div>';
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
    document.getElementById("lrn").addEventListener("click", function () { location.hash = "#belajar"; });
    var ad = document.getElementById("adm"); if (ad) ad.addEventListener("click", function () { location.hash = "#admin"; });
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
  function unscored(q) { return /^what[\s-]?if$/i.test(String(q.section || "").trim()); } // bagian "What If" = latihan, tidak dinilai
  function scoredCount(quiz) { var n = 0; quiz.questions.forEach(function (x) { if (!unscored(x)) n++; }); return Math.max(1, n); }
  function startQuiz(id, quizObj, opts) {
    var q = quizObj || S.quizzes.filter(function (x) { return x.id === id; })[0]; if (!q || !q.questions.length) return;
    S.play = { quiz: q, i: 0, pts: 0, right: 0, streak: 0, wrong: [], t0: Date.now(), order: q.questions.map(function (_, i) { return i; }), test: !!(opts && opts.test), onExit: opts && opts.onExit, hist: [] };
    countdown(3);
  }
  function countdown(n) {
    if (n === 0) return showQ();
    app.innerHTML = '<div class="count"><p>Siap-siap, ' + esc(uname().split(" ")[0]) + '</p><h1>' + n + '</h1></div>';
    setTimeout(function () { countdown(n - 1); }, 800);
  }
  function showQ() {
    var P = S.play, q = P.quiz.questions[P.order[P.i]], T = C.SECONDS_PER_QUESTION, TIMED = C.TIMED === true;
    var opts = shuffle(q.options.map(function (t, k) { return { t: t, c: k === q.answer }; }));
    P.cur = { q: q, opts: opts, done: false, t: Date.now() };
    var h = '<div class="top"><span>' + (P.i > 0 ? '<button class="mini bk" id="bk">\u2190 Sebelumnya</button> ' : "") + (P.i + 1) + ' / ' + P.order.length + '</span><span>' + (P.streak > 1 ? "\uD83D\uDD25 " + P.streak + " streak \u00B7 " : "") + '<b>' + P.pts + '</b> poin</span></div>' +
      '<div class="pbar"><i style="width:' + (P.i / P.order.length * 100) + '%"></i></div>' + (TIMED ? '<div class="tbar"><i id="tb"></i></div>' : "") +
      '<div class="top"><span class="sec">' + esc(q.section) + (unscored(q) ? ' \u00B7 tidak dinilai' : '') + '</span>' + (TIMED ? '<span id="tl">' + T + '</span>' : "") + '</div><div class="q">' + esc(q.q) + '</div><div class="opts">';
    opts.forEach(function (o, k) { h += '<button class="opt c' + k + '" data-k="' + k + '"><span class="k">' + SH[k] + '</span><span>' + esc(o.t) + '</span></button>'; });
    app.innerHTML = h + '</div><div id="fb"></div>'; window.scrollTo(0, 0);
    Array.prototype.forEach.call(app.querySelectorAll(".opt"), function (b) { b.addEventListener("click", function () { pick(+b.getAttribute("data-k")); }); });
    var bk = document.getElementById("bk"); if (bk) bk.addEventListener("click", function () { reviewPrev(P.i - 1); });
    clearInterval(tmr);
    if (!TIMED) return; // tanpa batas waktu: jawab sepelan yang dibutuhkan
    tmr = setInterval(function () {
      var left = Math.max(0, T - (Date.now() - P.cur.t) / 1000), tb = document.getElementById("tb"), tl = document.getElementById("tl");
      if (!tb) return clearInterval(tmr);
      tb.style.width = (left / T * 100) + "%"; tl.textContent = Math.ceil(left);
      if (left <= 0) pick(-1);
    }, 100);
  }
  function pick(k) {
    var P = S.play, c = P && P.cur; if (!c || c.done) return; c.done = true; clearInterval(tmr);
    var T = C.SECONDS_PER_QUESTION, TIMED = C.TIMED === true, el = Math.min(T, (Date.now() - c.t) / 1000), ok = k >= 0 && c.opts[k].c, gain = 0;
    var nsc = unscored(c.q);
    if (nsc) { /* What If: tanpa poin, tanpa streak, tidak masuk daftar ulang */ }
    else if (ok) { gain = TIMED ? Math.round(1000 * (1 - (el / T) / 2)) : 1000; P.streak++; if (P.streak >= 3) gain += 100; P.pts += gain; P.right++; }
    else { P.streak = 0; P.wrong.push({ q: c.q, mine: k < 0 ? "(tidak menjawab, waktu habis)" : c.opts[k].t }); }
    Array.prototype.forEach.call(app.querySelectorAll(".opt"), function (b, j) {
      b.disabled = true;
      if (c.opts[j].c) b.classList.add("right"); else { b.classList.add("dim"); if (j === k) b.classList.add("pickbad"); }
    });
    P.hist[P.i] = { q: c.q, opts: c.opts, k: k, ok: ok, nsc: nsc };
    var last = P.i === P.order.length - 1;
    document.getElementById("fb").innerHTML = '<div class="res"><div class="big ' + (ok ? "ok" : "bad") + '">' + (k < 0 ? "Waktu habis!" : nsc ? (ok ? "Tepat!" : "Lihat jawaban terbaik") : ok ? "Benar!" : "Belum tepat") + '</div><div class="pts">' + (nsc ? "Soal What If: tidak dinilai" : ok ? "+" + gain + " poin" + (P.streak >= 3 ? " (bonus streak)" : "") : "+0 poin") + '</div><div class="why">' + esc(c.q.why) + '</div></div><button class="primary" id="nx" style="margin-top:12px">' + (last ? "Lihat hasil" : "Soal berikutnya") + '</button>' + (P.i > 0 ? '<button class="secondary" id="pv">\u2190 Soal sebelumnya</button>' : "");
    var pv = document.getElementById("pv"); if (pv) pv.addEventListener("click", function () { reviewPrev(P.i - 1); });
    var nx = document.getElementById("nx"); nx.addEventListener("click", function () { P.i++; if (P.i >= P.order.length) finish(); else showQ(); }); nx.focus();
  }

  /* ---------------- lihat soal sebelumnya (hanya baca) ---------------- */
  function reviewPrev(idx) {
    var P = S.play, H = P && P.hist[idx]; if (!H) return;
    var ov = document.getElementById("rv");
    if (!ov) { ov = document.createElement("div"); ov.id = "rv"; ov.className = "rv"; document.body.appendChild(ov); }
    var maxI = P.i - 1;
    var h = '<div class="rvin"><div class="top"><span>Soal ' + (idx + 1) + ' dari ' + P.order.length + ' (hanya lihat)</span><button class="mini" id="rvx">Tutup</button></div>' +
      '<div class="sec">' + esc(H.q.section) + '</div><div class="q" style="min-height:0">' + esc(H.q.q) + '</div>';
    H.opts.forEach(function (o, j) {
      var cls = o.c ? " right" : (j === H.k ? " wrongpick" : "");
      h += '<div class="rvopt' + cls + '"><span class="k">' + SH[j] + '</span><span>' + esc(o.t) + '</span>' + (j === H.k ? '<em>jawabanmu</em>' : "") + '</div>';
    });
    if (H.k < 0) h += '<div class="muted">Kamu tidak menjawab soal ini.</div>';
    h += '<div class="res"><div class="big ' + (H.ok ? "ok" : "bad") + '">' + (H.nsc ? (H.ok ? "Tepat (tidak dinilai)" : "Tidak dinilai") : H.ok ? "Benar" : "Belum tepat") + '</div><div class="why">' + esc(H.q.why) + '</div></div>' +
      '<div class="btns"><button class="mini" id="rvp"' + (idx <= 0 ? " disabled" : "") + '>\u2190 Sebelumnya</button><button class="mini" id="rvn"' + (idx >= maxI ? " disabled" : "") + '>Berikutnya \u2192</button></div>' +
      '<button class="primary" id="rvb" style="margin-top:14px">Kembali ke soal ' + (P.i + 1) + '</button></div>';
    ov.innerHTML = h; ov.scrollTop = 0;
    function close() { ov.remove(); }
    document.getElementById("rvx").addEventListener("click", close);
    document.getElementById("rvb").addEventListener("click", close);
    document.getElementById("rvp").addEventListener("click", function () { reviewPrev(idx - 1); });
    document.getElementById("rvn").addEventListener("click", function () { reviewPrev(idx + 1); });
  }

  /* ---------------- hasil ---------------- */
  async function finish() {
    var ov0 = document.getElementById("rv"); if (ov0) ov0.remove();
    var P = S.play, n = scoredCount(P.quiz), score = Math.round(P.right / n * 100), pass = score >= C.PASS_MARK;
    var payload = { name: uname(), clientId: uid(), quizId: P.quiz.id, quizTitle: P.quiz.title, score: score, correct: P.right, total: n, points: P.pts, seconds: Math.round((Date.now() - P.t0) / 1000) };
    var h = topbar(P.test ? "Mode tes (tidak disimpan)" : uname()) + '<div class="card center"><div class="muted">Nilai kamu</div><div class="score">' + score + '</div><span class="pill ' + (pass ? "pass" : "fail") + '">' + (pass ? "LULUS" : "BELUM LULUS (min " + C.PASS_MARK + ")") + '</span>' +
      '<div class="muted" style="margin-top:10px">' + P.right + ' dari ' + n + ' benar \u00B7 ' + P.pts + ' poin</div><div id="saved" class="muted" style="margin-top:10px">' + (P.test ? "Mode tes: nilai ini tidak disimpan." : '<span class="spinner dark"></span>Menyimpan nilai...') + '</div></div>';
    if (P.wrong.length) {
      h += '<div class="card"><h2>Yang perlu diulang</h2>';
      P.wrong.forEach(function (w) { h += '<div class="rev"><div class="qq">' + esc(w.q.q) + '</div><div class="y">Jawabanmu: ' + esc(w.mine) + '</div><div class="a">Benar: ' + esc(w.q.options[w.q.answer]) + '</div><div class="w">' + esc(w.q.why) + '</div></div>'; });
      h += '</div>';
    }
    h += '<button class="primary" id="home">' + (P.test ? "Kembali ke editor" : "Kembali ke nilai saya") + '</button>';
    app.innerHTML = h; window.scrollTo(0, 0);
    document.getElementById("home").addEventListener("click", function () { if (P.test && P.onExit) P.onExit(); else goHome(); });
    if (P.test) return;
    var ok = await save(payload), el = document.getElementById("saved");
    if (!el) return;
    if (ok === true) el.innerHTML = '<span style="color:var(--ok);font-weight:700">\u2713 Nilai tersimpan</span>';
    else el.innerHTML = '<span style="color:var(--gold)">Belum tersimpan (koneksi). Akan dicoba lagi otomatis saat kamu buka halaman nilai.</span>';
  }

  /* ---------------- boot ---------------- */
  window.QuizApp = { S: S, esc: esc, toast: toast, topbar: topbar, startQuiz: startQuiz, goHome: goHome, loadData: loadData, uname: uname, ls: ls, dlong: dlong };
  function route() {
    clearInterval(tmr);
    if (window.QuizAdmin) window.QuizAdmin.stop();
    var n = ls("cq_name"), t = ls("cq_token");
    if (/^#belajar/.test(location.hash)) return window.QuizLearn.open(location.hash.replace(/^#belajar\/?/, ""));
    if (location.hash === "#host") return window.QuizAdmin.open("key");
    if (n && t) {
      var st = staffOf(n); S.user = S.user || { name: n, role: st ? st.role : "", team: st ? st.team : null };
      if (location.hash === "#admin") return window.QuizAdmin.open("token");
      return goHome();
    }
    renderLogin();
  }
  window.addEventListener("hashchange", route);
  async function boot() {
    try { var r = await fetch("data/quizzes.json", { cache: "no-store" }); S.fallbackQuizzes = (await r.json()).quizzes; } catch (e) { S.fallbackQuizzes = []; }
    try { var r2 = await fetch("data/staff.json", { cache: "no-store" }); S.fallbackStaff = (await r2.json()).staff || []; } catch (e) { S.fallbackStaff = []; }
    try { var r3 = await fetch("data/org.json", { cache: "no-store" }); S.org = await r3.json(); } catch (e) { S.org = { departments: [] }; }
    S.quizzes = S.fallbackQuizzes; S.staff = S.fallbackStaff;
    await loadData();
    if (!S.quizzes.length && !S.fallbackQuizzes.length) { app.innerHTML = '<div class="loading">Gagal memuat soal.</div>'; return; }
    route();
  }
  boot();
})();
