// Panel admin: leaderboard, persetujuan staff, daftar staff, Quiz Manager.
// Dibuka lewat login biasa (akun admin) di #admin, atau lewat kunci host di #host.
window.QuizAdmin = (function () {
  var API = window.QuizAPI, C = window.QUIZ_CONFIG;
  var A = { mode: "token", tab: "board", qe: null, qi: null, dirty: false, imp: null, seeded: true, quizzes: null, pending: 0 };
  var timer = null, F = { quiz: "all", team: "all" }, lastRes = null;
  var TEAMS = [["", "Semua tim"], ["bar", "Bar"], ["floor", "Floor"], ["vip", "VIP Host"]];
  var HEAD = ["quiz_id", "quiz_title", "team", "subtitle", "active", "section", "question", "option_a", "option_b", "option_c", "option_d", "correct", "why"];

  function Q() { return window.QuizApp; }
  function app() { return document.getElementById("app"); }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return Q().esc(s == null ? "" : s); }
  function toast(m, e) { Q().toast(m, e); }
  function slug(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60); }
  function norm(n) { return API.norm(n); }
  function teamName(t) { var m = TEAMS.filter(function (x) { return x[0] === (t || ""); })[0]; return m ? m[1] : "Semua tim"; }
  function opt(v, t, cur) { return '<option value="' + esc(v) + '"' + (v === cur ? " selected" : "") + ">" + esc(t) + "</option>"; }
  function msg(res) {
    var m = { forbidden: "Akses ditolak. Bukan admin atau kunci salah.", connection: "Tidak ada koneksi.", unknown_action: "Backend belum di-update. Deploy Code.gs versi baru.", local_mode: "Mode lokal: fitur ini butuh server.", busy_try_again: "Server sibuk, coba lagi.",
      not_found: "Data tidak ditemukan.", cannot_remove_admin: "Akun admin tidak bisa dihapus.", quiz_title: "Judul quiz wajib diisi.", quiz_questions: "Quiz harus punya 1 sampai 200 soal.", bad_question: "Ada soal yang tidak valid" + (res && res.index ? " (soal ke-" + res.index + ")" : "") + ".", dept_role_required: "Isi nama, department dan posisi." };
    return m[res && res.error] || "Gagal (" + ((res && res.error) || "?") + ").";
  }
  function stop() { clearInterval(timer); var a = app(); if (a) a.classList.remove("host"); }

  /* ---------- buka panel ---------- */
  function askKey(err) {
    var a = app();
    a.innerHTML = Q().topbar("Layar host") + '<div class="card"><h2>Kunci host</h2><label for="hk">Kunci host (HOST_KEY di Apps Script)</label><input type="password" id="hk" autocomplete="off"><div class="error">' + esc(err || "") + '</div><button class="primary" id="go">Buka panel</button></div>';
    var hk = $("hk"); hk.focus();
    var go = function () { if (hk.value) { Q().ls("cq_hostkey", hk.value); open("key"); } };
    $("go").addEventListener("click", go);
    hk.addEventListener("keydown", function (e) { if (e.key === "Enter") go(); });
  }
  async function open(mode) {
    stop(); A.mode = mode;
    var a = app(); a.innerHTML = '<div class="loading">Memuat panel...</div>';
    if (mode === "key") {
      var k = Q().ls("cq_hostkey") || "";
      if (!k && !API.local) return askKey();
      API.key = k;
      if (!API.local) { var t = await API.get("listStaff"); if (t.error === "forbidden") { Q().ls("cq_hostkey", null); API.key = ""; return askKey("Kunci salah."); } }
    } else {
      API.key = "";
      var me = await API.get("getMyQuizResults", { name: Q().uname() });
      if (me.error === "auth") { location.hash = ""; return; }
      if (!me.profile || !me.profile.admin) { toast("Akun ini bukan admin.", true); location.hash = ""; return; }
      A.pending = me.pending || 0;
    }
    await Q().loadData();
    shell(); renderTab();
  }

  function shell() {
    var key = A.mode === "key";
    app().innerHTML = Q().topbar(key ? "Panel admin (kunci host)" : "Panel admin", '<button id="ax">' + (key ? "Keluar" : "Kembali") + '</button>') +
      '<div class="tabs" id="tabs"></div><div id="ab"></div>';
    $("ax").addEventListener("click", function () {
      if (A.qe && A.dirty && !confirm("Perubahan quiz belum disimpan. Tetap keluar?")) return;
      A.qe = null; A.dirty = false; stop();
      if (key) { Q().ls("cq_hostkey", null); API.key = ""; }
      location.hash = "";
    });
    $("tabs").addEventListener("click", function (e) {
      var b = e.target.closest("[data-tab]"); if (!b) return;
      if (A.qe && A.dirty && A.tab === "quiz" && b.getAttribute("data-tab") !== "quiz" && !confirm("Perubahan quiz belum disimpan. Pindah tab?")) return;
      A.tab = b.getAttribute("data-tab"); renderTab();
    });
  }
  function tabs() {
    var T = [["board", "Leaderboard"], ["approve", "Persetujuan" + (A.pending ? " (" + A.pending + ")" : "")], ["staff", "Staff"], ["quiz", "Quiz"]];
    $("tabs").innerHTML = T.map(function (t) { return '<button data-tab="' + t[0] + '" class="' + (A.tab === t[0] ? "on" : "") + '">' + esc(t[1]) + "</button>"; }).join("");
  }
  function renderTab() {
    clearInterval(timer); app().classList.toggle("host", A.tab === "board");
    tabs();
    var el = $("ab"); el.onclick = null; el.oninput = null; el.onchange = null;
    el.innerHTML = '<div class="loading"><span class="spinner dark"></span>Memuat...</div>';
    if (A.tab === "board") tabBoard(); else if (A.tab === "approve") tabApprove(); else if (A.tab === "staff") tabStaff(); else tabQuiz();
  }
  function fail(el, res) { el.innerHTML = '<div class="card"><div class="error" style="margin:0">' + esc(msg(res)) + "</div></div>"; }

  /* ---------- leaderboard ---------- */
  function teamOf(name) { var k = norm(name), m = (Q().S.staff || []).filter(function (x) { return norm(x.name) === k; })[0]; return m ? m.team : null; }
  function rank(results) {
    var best = {};
    results.forEach(function (r) {
      if (F.quiz !== "all" && r.quizId !== F.quiz) return;
      if (F.team !== "all" && teamOf(r.name) !== F.team) return;
      var k = norm(r.name), q = best[k] = best[k] || { name: r.name, per: {} }, b = q.per[r.quizId];
      if (!b || r.score > b.score || (r.score === b.score && r.points > b.points)) q.per[r.quizId] = r;
    });
    return Object.keys(best).map(function (k) {
      var p = best[k].per, ids = Object.keys(p), n = ids.length;
      var sc = Math.round(ids.reduce(function (a, i) { return a + p[i].score; }, 0) / n);
      return { name: best[k].name, score: sc, points: ids.reduce(function (a, i) { return a + (p[i].points || 0); }, 0), seconds: ids.reduce(function (a, i) { return a + (p[i].seconds || 0); }, 0), n: n, one: n === 1 ? p[ids[0]] : null };
    }).sort(function (a, b) { return b.score - a.score || b.points - a.points || a.seconds - b.seconds; });
  }
  function tabBoard() {
    var el = $("ab"), S = Q().S;
    var qs = '<option value="all"' + (F.quiz === "all" ? " selected" : "") + '>Semua quiz (rata-rata)</option>' + S.quizzes.map(function (q) { return opt(q.id, q.title, F.quiz); }).join("");
    el.innerHTML = '<div class="filters"><label>Quiz<select id="fq">' + qs + '</select></label><label>Tim<select id="ft">' + [["all", "Semua tim"], ["bar", "Bar"], ["floor", "Floor"], ["vip", "VIP Host"]].map(function (t) { return opt(t[0], t[1], F.team); }).join("") + '</select></label></div><div id="hb"></div>';
    $("fq").addEventListener("change", function (e) { F.quiz = e.target.value; drawBoard(); });
    $("ft").addEventListener("change", function (e) { F.team = e.target.value; drawBoard(); });
    async function tick() {
      var res = await API.get("getAllQuizResults");
      if (res.error) { if (!lastRes) fail($("hb") || el, res); return; }
      lastRes = res.results || []; if ($("hb")) drawBoard();
    }
    tick(); timer = setInterval(function () { if (A.tab === "board") tick(); }, C.HOST_REFRESH_SECONDS * 1000);
  }
  function drawBoard() {
    var hb = $("hb"); if (!hb) return;
    var rows = rank(lastRes || []), h = "";
    if (!rows.length) h += '<div class="card center muted">Belum ada yang selesai untuk filter ini. Leaderboard muncul otomatis.</div>';
    else {
      var col = ["var(--gold)", "var(--ivory)", "#8a6a45"], hs = [190, 230, 150], order = [1, 0, 2];
      h += '<div class="muted center" style="margin-bottom:6px">' + rows.length + ' selesai</div><div class="pod">';
      order.forEach(function (ix, pos) { var r = rows[ix]; if (!r) return; h += '<div style="height:' + hs[pos] + 'px;background:' + col[ix] + '"><div class="m">' + (ix + 1) + '</div><div class="n">' + esc(r.name) + '</div><div class="v">' + r.score + '</div></div>'; });
      h += '</div><div class="card"><table class="lb">';
      rows.forEach(function (r, i) { h += '<tr><td class="r">' + (i + 1) + '</td><td>' + esc(r.name) + '</td><td class="s">' + (r.one ? r.one.correct + "/" + r.one.total : r.n + " quiz") + (r.score >= C.PASS_MARK ? " \u2713" : "") + '</td><td class="p">' + r.score + '</td></tr>'; });
      h += '</table></div>';
    }
    hb.innerHTML = h;
  }

  /* ---------- persetujuan ---------- */
  async function tabApprove() {
    var el = $("ab"), res = await API.get("listStaff");
    if (res.error) return fail(el, res);
    var P = res.staff.filter(function (s) { return s.status === "pending"; });
    A.pending = P.length; tabs();
    var h = '<div class="card"><h2>Menunggu persetujuan</h2>';
    if (!P.length) h += '<div class="chart-empty">Tidak ada pendaftaran baru.</div>';
    P.forEach(function (s) {
      h += '<div class="ap" data-n="' + esc(s.name) + '"><div class="t">' + esc(s.name) + '</div><div class="s">' + esc(s.role) + ' \u00B7 ' + esc(s.dept) + ' \u00B7 daftar ' + esc(s.created) + '</div>' +
        '<label class="inl">Tim quiz<select class="fs" data-f="team">' + TEAMS.map(function (t) { return opt(t[0], t[1], s.team); }).join("") + '</select></label>' +
        '<div class="btns"><button class="mini ok" data-act="approve">Setujui</button><button class="mini bad" data-act="reject">Tolak</button></div></div>';
    });
    el.innerHTML = h + "</div>";
    el.onclick = async function (e) {
      var b = e.target.closest("[data-act]"); if (!b) return;
      var box = b.closest(".ap"), name = box.getAttribute("data-n"), team = box.querySelector("select").value;
      if (b.getAttribute("data-act") === "reject" && !confirm("Tolak pendaftaran " + name + "?")) return;
      b.disabled = true;
      var r = await API.post(b.getAttribute("data-act") === "approve" ? "approveStaff" : "rejectStaff", { name: name, team: team });
      if (!r.ok) { b.disabled = false; return toast(msg(r), true); }
      toast(b.getAttribute("data-act") === "approve" ? name + " disetujui." : name + " ditolak."); await Q().loadData(); tabApprove();
    };
  }

  /* ---------- staff ---------- */
  var SF = { q: "", edit: null, list: [] };
  async function tabStaff() {
    var el = $("ab"), res = await API.get("listStaff");
    if (res.error) return fail(el, res);
    SF.list = res.staff; A.pending = res.staff.filter(function (s) { return s.status === "pending"; }).length; tabs();
    drawStaff();
    el.onclick = async function (e) {
      var b = e.target.closest("[data-act]"); if (!b) return;
      var act = b.getAttribute("data-act"), name = b.getAttribute("data-n");
      if (act === "add") { SF.edit = { isNew: true, name: "", dept: "", role: "", team: "" }; return drawStaff(); }
      if (act === "edit") { var s = SF.list.filter(function (x) { return x.name === name; })[0]; SF.edit = { isNew: false, name: s.name, dept: s.dept, role: s.role, team: s.team }; return drawStaff(); }
      if (act === "cancel") { SF.edit = null; return drawStaff(); }
      if (act === "save") {
        var E = SF.edit, nm = $("sn").value.replace(/\s+/g, " ").trim(), d = $("sd").value, r = $("sp").value, t = $("st").value;
        if (nm.length < 2 || !d || !r) return toast("Isi nama, department dan posisi.", true);
        var res2 = await API.post("upsertStaff", { name: E.isNew ? nm : E.name, dept: d, role: r, team: t });
        if (!res2.ok) return toast(msg(res2), true);
        toast(E.isNew ? "Staff ditambahkan." : "Staff diperbarui."); SF.edit = null; await Q().loadData(); return tabStaff();
      }
      if (act === "reset") { if (!confirm("Reset PIN untuk " + name + "?")) return; var r3 = await API.post("resetPin", { name: name }); return toast(r3.ok ? "PIN " + name + " di-reset. Dia membuat PIN baru saat masuk." : msg(r3), !r3.ok); }
      if (act === "approve") { var r4 = await API.post("approveStaff", { name: name }); if (!r4.ok) return toast(msg(r4), true); toast(name + " disetujui."); await Q().loadData(); return tabStaff(); }
      if (act === "del") { if (!confirm("Hapus " + name + " dari daftar staff? PIN-nya ikut dihapus. Nilai lama tetap tersimpan.")) return; var r5 = await API.post("removeStaff", { name: name }); if (!r5.ok) return toast(msg(r5), true); toast(name + " dihapus."); await Q().loadData(); return tabStaff(); }
    };
    el.oninput = function (e) { if (e.target.id === "sq") { SF.q = e.target.value; drawStaffList(); } };
    el.onchange = function (e) {
      if (e.target.id === "sd") { var D = deptOf(e.target.value); SF.edit.dept = e.target.value; $("sp").innerHTML = posOptions(D, ""); $("st").value = D ? D.team : ""; }
    };
  }
  function deptOf(id) { return ((Q().S.org && Q().S.org.departments) || []).filter(function (d) { return d.id === id; })[0]; }
  function posOptions(D, cur) {
    var ps = D ? D.positions.slice() : []; if (cur && ps.indexOf(cur) < 0) ps.unshift(cur);
    return '<option value="">Pilih posisi</option>' + ps.map(function (p) { return opt(p, p, cur); }).join("");
  }
  function drawStaff() {
    var el = $("ab"), E = SF.edit, D = ((Q().S.org && Q().S.org.departments) || []), h = "";
    if (E) {
      var cur = deptOf(E.dept);
      h += '<div class="card"><h2>' + (E.isNew ? "Tambah staff" : "Edit staff") + '</h2><label for="sn">Nama</label><input type="text" id="sn" maxlength="40" value="' + esc(E.name) + '"' + (E.isNew ? "" : " disabled") + '>' +
        '<label for="sd">Department</label><select class="fs" id="sd"><option value="">Pilih department</option>' + D.map(function (d) { return opt(d.id, d.id, E.dept); }).join("") + '</select>' +
        '<label for="sp">Posisi</label><select class="fs" id="sp">' + posOptions(cur, E.role) + '</select>' +
        '<label for="st">Tim quiz</label><select class="fs" id="st">' + TEAMS.map(function (t) { return opt(t[0], t[1], E.team); }).join("") + '</select>' +
        '<div class="btns"><button class="mini ok" data-act="save">Simpan</button><button class="mini" data-act="cancel">Batal</button></div></div>';
    } else h += '<button class="primary" data-act="add" style="margin-bottom:14px">+ Tambah staff</button>';
    h += '<div class="card"><h2>Daftar staff (' + SF.list.length + ')</h2><input type="text" id="sq" placeholder="Cari nama atau posisi" value="' + esc(SF.q) + '"><div id="sl"></div></div>';
    el.innerHTML = h; drawStaffList();
  }
  function drawStaffList() {
    var q = norm(SF.q), h = "";
    var L = SF.list.filter(function (s) { return !q || norm(s.name + " " + s.role + " " + s.dept).indexOf(q) >= 0; });
    var pill = { active: ["pass", "Aktif"], pending: ["none", "Menunggu"], rejected: ["fail", "Ditolak"] };
    L.forEach(function (s) {
      var p = pill[s.status] || ["none", s.status];
      h += '<div class="ap"><div class="row2"><div><div class="t">' + esc(s.name) + (s.admin ? ' <span class="tag">Admin</span>' : "") + '</div><div class="s">' + esc(s.role) + ' \u00B7 ' + esc(s.dept) + ' \u00B7 ' + esc(teamName(s.team)) + ' \u00B7 PIN ' + (s.hasPin ? "ada" : "belum") + '</div></div><span class="pill ' + p[0] + '">' + p[1] + '</span></div>' +
        '<div class="btns">' + (s.status !== "active" ? '<button class="mini ok" data-act="approve" data-n="' + esc(s.name) + '">Setujui</button>' : "") +
        '<button class="mini" data-act="edit" data-n="' + esc(s.name) + '">Edit</button>' + (s.hasPin ? '<button class="mini" data-act="reset" data-n="' + esc(s.name) + '">Reset PIN</button>' : "") +
        (s.admin ? "" : '<button class="mini bad" data-act="del" data-n="' + esc(s.name) + '">Hapus</button>') + '</div></div>';
    });
    $("sl").innerHTML = h || '<div class="chart-empty">Tidak ada yang cocok.</div>';
  }

  /* ---------- CSV / JSON ---------- */
  function csvParse(text) {
    text = String(text).replace(/^\ufeff/, "");
    var first = text.split(/\r?\n/)[0] || "", d = (first.split(";").length > first.split(",").length) ? ";" : ",";
    var rows = [], row = [], cur = "", q = false, i = 0, ch;
    for (; i < text.length; i++) {
      ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
      else if (ch === '"') q = true;
      else if (ch === d) { row.push(cur); cur = ""; }
      else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cur); cur = ""; rows.push(row); row = []; }
      else cur += ch;
    }
    if (cur !== "" || row.length) { row.push(cur); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (c) { return String(c).trim() !== ""; }); });
  }
  function csvOut(rows) { return rows.map(function (r) { return r.map(function (c) { c = String(c == null ? "" : c); return /[",;\r\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(","); }).join("\r\n"); }
  function quizzesToRows(list) {
    var out = [HEAD];
    list.forEach(function (q) {
      q.questions.forEach(function (x) {
        out.push([q.id, q.title, q.team || "", q.subtitle || "", q.active === false ? "no" : "yes", x.section || "", x.q, x.options[0] || "", x.options[1] || "", x.options[2] || "", x.options[3] || "", "ABCD"[x.answer], x.why || ""]);
      });
    });
    return out;
  }
  function rowsToQuizzes(rows) {
    var errs = [], map = {}, order = [];
    if (rows.length < 2) return { quizzes: [], errs: ["File kosong atau tidak ada baris soal."] };
    var H = rows[0].map(function (h) { return String(h).trim().toLowerCase().replace(/[\s-]+/g, "_"); });
    function col(n) { return H.indexOf(n); }
    ["question", "option_a", "option_b", "correct"].forEach(function (n) { if (col(n) < 0) errs.push('Kolom "' + n + '" tidak ada. Pakai template dari tombol Template CSV.'); });
    if (col("quiz_title") < 0 && col("quiz_id") < 0) errs.push('Kolom "quiz_title" atau "quiz_id" tidak ada.');
    if (errs.length) return { quizzes: [], errs: errs };
    function g(r, n) { var i = col(n); return i < 0 ? "" : String(r[i] == null ? "" : r[i]).trim(); }
    for (var i = 1; i < rows.length; i++) {
      var r = rows[i], title = g(r, "quiz_title"), id = slug(g(r, "quiz_id") || title);
      if (!id) { errs.push("Baris " + (i + 1) + ": quiz_id / quiz_title kosong."); continue; }
      var cv = g(r, "correct").toUpperCase(), ans = "ABCD".indexOf(cv); if (ans < 0 && /^[1-4]$/.test(cv)) ans = Number(cv) - 1;
      var opts = ["option_a", "option_b", "option_c", "option_d"].map(function (n) { return g(r, n); });
      while (opts.length && !opts[opts.length - 1]) opts.pop();
      var qz = map[id];
      if (!qz) { qz = map[id] = { id: id, title: title || g(r, "quiz_id"), team: g(r, "team").toLowerCase(), subtitle: g(r, "subtitle"), active: !/^(no|false|0|draft)$/i.test(g(r, "active")), questions: [] }; order.push(id); }
      qz.questions.push({ id: "", section: g(r, "section"), q: g(r, "question"), options: opts, answer: ans, why: g(r, "why"), _row: i + 1 });
    }
    return { quizzes: order.map(function (k) { return map[k]; }), errs: errs };
  }
  function validateQuiz(q) {
    var e = [];
    if (!String(q.title || "").trim()) e.push("Judul quiz kosong.");
    if (!q.questions || !q.questions.length) e.push("Quiz belum punya soal.");
    if (q.team && ["bar", "floor", "vip"].indexOf(q.team) < 0) e.push('Team "' + q.team + '" tidak dikenal (pakai bar, floor, vip, atau kosong).');
    (q.questions || []).forEach(function (x, i) {
      var w = (x._row ? "Baris " + x._row : "Soal " + (i + 1)) + " (" + q.title + "): ";
      if (!String(x.q || "").trim()) e.push(w + "teks soal kosong.");
      else if (!x.options || x.options.length < 2 || x.options.some(function (o) { return !String(o).trim(); })) e.push(w + "butuh minimal 2 pilihan tanpa celah (A, B, lalu C, D).");
      else if (!(x.answer >= 0 && x.answer < x.options.length)) e.push(w + "kolom correct harus A-D dan menunjuk pilihan yang ada.");
    });
    return e;
  }
  function download(name, text, mime, bom) {
    var b = new Blob([(bom ? "\ufeff" : "") + text], { type: mime + ";charset=utf-8" }), a = document.createElement("a");
    a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 600);
  }
  function plain(q) { return { id: q.id, team: q.team || "", title: q.title, subtitle: q.subtitle || "", date: q.date || "", active: q.active !== false, questions: q.questions.map(function (x) { return { id: x.id, section: x.section, q: x.q, options: x.options, answer: x.answer, why: x.why }; }) }; }
  function templateRows() {
    return [HEAD,
      ["contoh-minggu-depan", "Contoh Quiz Minggu Depan", "", "Isi subjudul di sini", "yes", "Spirits", "Apa nama house pour tequila kita?", "Olmeca Altos Plata", "Don Julio Blanco", "Patron Reposado", "La Pina", "A", "Penjelasan singkat jawaban benar."],
      ["contoh-minggu-depan", "Contoh Quiz Minggu Depan", "", "Isi subjudul di sini", "yes", "Service", "Salam untuk tamu pria?", "Bossku", "Mas", "Pak", "", "A", "Tamu pria disapa Bossku, tamu wanita My lady."]];
  }

  /* ---------- quiz manager ---------- */
  async function tabQuiz() {
    var el = $("ab");
    if (A.qe) return renderEditor();
    var res = await API.get("getQuizzes");
    if (res.error) return fail(el, res);
    A.quizzes = res.quizzes || []; A.seeded = !!res.seeded;
    drawQuizList();
    el.onclick = quizClick; el.oninput = null; el.onchange = quizFile;
  }
  function drawQuizList() {
    var el = $("ab"), S = Q().S, h = "";
    h += '<div class="card"><h2>Quiz Manager</h2><div class="btns"><button class="mini ok" data-act="new">+ Quiz baru</button><button class="mini" data-act="import">Import file</button><button class="mini" data-act="tpl">Template CSV</button><button class="mini" data-act="expall-csv">Export semua CSV</button><button class="mini" data-act="expall-json">Export semua JSON</button></div>' +
      '<input type="file" id="imf" accept=".csv,.json,.txt" style="display:none"><div class="muted" style="margin-top:10px">Import menimpa quiz dengan id yang sama dan menambah quiz baru. Quiz berstatus Draft tidak terlihat oleh staff.</div></div>';
    if (!A.seeded && !API.local && (S.fallbackQuizzes || []).length) {
      var n = S.fallbackQuizzes.reduce(function (a, q) { return a + q.questions.length; }, 0);
      h += '<div class="card admin-card"><h2>Soal belum ada di server</h2><div class="muted" style="margin-bottom:12px">Staff masih memakai soal bawaan dari file. Kirim ' + S.fallbackQuizzes.length + ' quiz (' + n + ' soal) ke server supaya bisa kamu edit dari sini.</div><button class="primary" data-act="seed">Kirim soal bawaan ke server</button></div>';
    }
    if (A.imp) h += impCard();
    h += '<div class="card"><h2>Quiz di server (' + A.quizzes.length + ')</h2>';
    if (!A.quizzes.length) h += '<div class="chart-empty">Belum ada quiz di server.</div>';
    A.quizzes.forEach(function (q) {
      h += '<div class="ap"><div class="row2"><div><div class="t">' + esc(q.title) + '</div><div class="s">' + esc(teamName(q.team)) + ' \u00B7 ' + q.questions.length + ' soal \u00B7 ' + esc(q.id) + '</div></div><span class="pill ' + (q.active === false ? "none" : "pass") + '">' + (q.active === false ? "Draft" : "Aktif") + '</span></div>' +
        '<div class="btns"><button class="mini ok" data-act="play" data-id="' + esc(q.id) + '">Tes</button><button class="mini" data-act="edit" data-id="' + esc(q.id) + '">Edit</button><button class="mini" data-act="csv" data-id="' + esc(q.id) + '">CSV</button><button class="mini" data-act="json" data-id="' + esc(q.id) + '">JSON</button><button class="mini bad" data-act="del" data-id="' + esc(q.id) + '">Hapus</button></div></div>';
    });
    el.innerHTML = h + "</div>";
  }
  function impCard() {
    var I = A.imp, h = '<div class="card"><h2>Pratinjau import</h2>';
    if (I.errs.length) { h += '<div class="error" style="margin:0 0 8px">Perbaiki file lalu import lagi:</div><ul class="errs">' + I.errs.slice(0, 12).map(function (e) { return "<li>" + esc(e) + "</li>"; }).join("") + (I.errs.length > 12 ? "<li>... dan " + (I.errs.length - 12) + " lainnya</li>" : "") + "</ul>"; }
    else {
      var exist = {}; (A.quizzes || []).forEach(function (q) { exist[q.id] = 1; });
      h += I.quizzes.map(function (q) { return '<div class="hist"><div><div style="font-weight:600">' + esc(q.title) + '</div><div class="muted">' + q.questions.length + ' soal \u00B7 ' + esc(teamName(q.team)) + '</div></div><span class="pill ' + (exist[slug(q.id)] ? "fail" : "pass") + '">' + (exist[slug(q.id)] ? "Menimpa" : "Baru") + "</span></div>"; }).join("");
    }
    return h + '<div class="btns" style="margin-top:12px">' + (I.errs.length ? "" : '<button class="mini ok" data-act="impgo">Import sekarang</button>') + '<button class="mini" data-act="impcancel">Batal</button></div></div>';
  }
  function findQ(id) { return (A.quizzes || []).filter(function (q) { return q.id === id; })[0]; }
  async function quizClick(e) {
    var b = e.target.closest("[data-act]"); if (!b) return;
    var act = b.getAttribute("data-act"), id = b.getAttribute("data-id"), q = id ? findQ(id) : null;
    if (act === "new") { A.qe = { isNew: true, id: "", title: "", subtitle: "", team: "", active: false, questions: [] }; A.qi = null; A.dirty = false; return renderEditor(); }
    if (act === "edit") { A.qe = JSON.parse(JSON.stringify(plain(q))); A.qe.isNew = false; A.qi = null; A.dirty = false; return renderEditor(); }
    if (act === "play") return playQuiz(plain(q));
    if (act === "csv") return download("quiz-" + q.id + ".csv", csvOut(quizzesToRows([q])), "text/csv", true);
    if (act === "json") return download("quiz-" + q.id + ".json", JSON.stringify({ quizzes: [plain(q)] }, null, 1), "application/json");
    if (act === "expall-csv") return download("cangga-semua-quiz.csv", csvOut(quizzesToRows(A.quizzes)), "text/csv", true);
    if (act === "expall-json") return download("cangga-semua-quiz.json", JSON.stringify({ quizzes: A.quizzes.map(plain) }, null, 1), "application/json");
    if (act === "tpl") return download("template-quiz-cangga.csv", csvOut(templateRows()), "text/csv", true);
    if (act === "import") return $("imf").click();
    if (act === "impcancel") { A.imp = null; return drawQuizList(); }
    if (act === "impgo") return doImport(A.imp.quizzes.map(plain), b);
    if (act === "seed") return doImport(Q().S.fallbackQuizzes.map(plain), b);
    if (act === "del") {
      if (!confirm('Hapus quiz "' + q.title + '" beserta semua soalnya? Nilai yang sudah tersimpan tidak ikut terhapus.')) return;
      var r = await API.post("deleteQuiz", { id: id }); if (!r.ok) return toast(msg(r), true);
      toast("Quiz dihapus."); await Q().loadData(); tabQuiz();
    }
  }
  async function doImport(list, btn) {
    if (btn) btn.disabled = true;
    var r = await API.post("importQuizzes", { quizzes: list });
    if (btn) btn.disabled = false;
    if (!r.ok) return toast(msg(r) + (r.quiz ? " (quiz ke-" + r.quiz + ")" : ""), true);
    A.imp = null; toast(r.count + " quiz tersimpan."); await Q().loadData(); tabQuiz();
  }
  function quizFile(e) {
    if (e.target.id !== "imf" || !e.target.files.length) return;
    var f = e.target.files[0], rd = new FileReader();
    rd.onload = function () {
      var text = String(rd.result || ""), out;
      try {
        if (/^\s*[\[{]/.test(text)) {
          var j = JSON.parse(text), arr = Array.isArray(j) ? j : (j.quizzes || (j.questions ? [j] : []));
          out = { quizzes: arr.map(function (q) { return { id: slug(q.id || q.title), title: q.title, team: q.team || "", subtitle: q.subtitle || "", date: q.date || "", active: q.active !== false, questions: (q.questions || []).map(function (x) { return { id: x.id || "", section: x.section || "", q: x.q, options: x.options || [], answer: Number(x.answer), why: x.why || "" }; }) }; }), errs: [] };
          if (!out.quizzes.length) out.errs.push("Tidak ada quiz di file JSON.");
        } else out = rowsToQuizzes(csvParse(text));
      } catch (err) { out = { quizzes: [], errs: ["File tidak bisa dibaca: " + err.message] }; }
      out.quizzes.forEach(function (q) { validateQuiz(q).forEach(function (m) { out.errs.push(m); }); });
      A.imp = out; e.target.value = ""; drawQuizList();
    };
    rd.readAsText(f, "utf-8");
  }
  function playQuiz(q) {
    if (!q.questions.length) return toast("Quiz belum punya soal.", true);
    Q().startQuiz(null, q, { test: true, onExit: function () { shell(); A.tab = "quiz"; renderTab(); } });
  }

  /* ---------- editor quiz ---------- */
  function renderEditor() {
    var el = $("ab"), E = A.qe;
    el.onclick = editorClick; el.oninput = editorInput; el.onchange = editorInput;
    if (A.qi !== null) return renderQForm();
    var sections = {}; E.questions.forEach(function (x) { sections[x.section || "-"] = (sections[x.section || "-"] || 0) + 1; });
    var h = '<div class="card"><h2>' + (E.isNew ? "Quiz baru" : "Edit quiz") + '</h2>' +
      '<label for="mt">Judul</label><input type="text" id="mt" data-f="title" maxlength="80" value="' + esc(E.title) + '">' +
      '<label for="ms">Subjudul</label><input type="text" id="ms" data-f="subtitle" maxlength="100" value="' + esc(E.subtitle) + '">' +
      '<div class="filters"><label>Tim<select data-f="team" class="fs">' + TEAMS.map(function (t) { return opt(t[0], t[1], E.team); }).join("") + '</select></label><label>Status<select data-f="active" class="fs">' + opt("yes", "Aktif (staff bisa main)", E.active ? "yes" : "no") + opt("no", "Draft (disembunyikan)", E.active ? "yes" : "no") + '</select></label></div></div>';
    h += '<div class="card"><h2>Soal (' + E.questions.length + ')</h2><button class="mini ok" data-act="qadd">+ Tambah soal</button>';
    E.questions.forEach(function (x, i) {
      h += '<div class="qrow"><div class="qn">' + (i + 1) + '</div><div class="qt"><div>' + esc(x.q) + '</div><div class="s">' + esc(x.section || "-") + ' \u00B7 benar: ' + esc("ABCD"[x.answer] + ". " + (x.options[x.answer] || "")) + '</div></div>' +
        '<div class="qb"><button class="mini" data-act="qup" data-i="' + i + '"' + (i === 0 ? " disabled" : "") + '>\u2191</button><button class="mini" data-act="qdn" data-i="' + i + '"' + (i === E.questions.length - 1 ? " disabled" : "") + '>\u2193</button><button class="mini" data-act="qed" data-i="' + i + '">Edit</button><button class="mini bad" data-act="qdel" data-i="' + i + '">Hapus</button></div></div>';
    });
    h += '</div><div class="card"><div class="btns"><button class="mini ok" data-act="qsave">Simpan ke server</button><button class="mini" data-act="qtest">Tes quiz ini</button><button class="mini" data-act="qcsv">Export CSV</button><button class="mini" data-act="qclose">Tutup</button></div><div class="muted" id="qmsg" style="margin-top:10px">' + (A.dirty ? "Ada perubahan yang belum disimpan." : "") + '</div></div>';
    el.innerHTML = h;
  }
  function editorInput(e) {
    var f = e.target.getAttribute && e.target.getAttribute("data-f"); if (!f || A.qi !== null) return;
    var E = A.qe; E[f] = f === "active" ? e.target.value === "yes" : e.target.value; A.dirty = true;
    var m = $("qmsg"); if (m) m.textContent = "Ada perubahan yang belum disimpan.";
  }
  async function editorClick(e) {
    var b = e.target.closest("[data-act]"); if (!b) return;
    var act = b.getAttribute("data-act"), i = Number(b.getAttribute("data-i")), E = A.qe, Qs = E.questions;
    if (act === "qadd") { A.qi = -1; return renderEditor(); }
    if (act === "qed") { A.qi = i; return renderEditor(); }
    if (act === "qup" && i > 0) { var t = Qs[i - 1]; Qs[i - 1] = Qs[i]; Qs[i] = t; A.dirty = true; return renderEditor(); }
    if (act === "qdn" && i < Qs.length - 1) { var t2 = Qs[i + 1]; Qs[i + 1] = Qs[i]; Qs[i] = t2; A.dirty = true; return renderEditor(); }
    if (act === "qdel") { if (!confirm("Hapus soal " + (i + 1) + "?")) return; Qs.splice(i, 1); A.dirty = true; return renderEditor(); }
    if (act === "qclose") { if (A.dirty && !confirm("Perubahan belum disimpan. Tutup tanpa menyimpan?")) return; A.qe = null; A.dirty = false; return tabQuiz(); }
    if (act === "qtest") { var errs = validateQuiz(E); if (errs.length) return toast(errs[0], true); return playQuiz(plain(E)); }
    if (act === "qcsv") { var q = plain(E); q.id = q.id || slug(q.title) || "quiz"; return download("quiz-" + q.id + ".csv", csvOut(quizzesToRows([q])), "text/csv", true); }
    if (act === "qsave") {
      var er = validateQuiz(E); if (er.length) return toast(er[0], true);
      var body = plain(E), id = E.isNew ? slug(E.title) : E.id;
      if (!id) return toast("Judul belum valid.", true);
      if (E.isNew && findQ(id)) return toast('Sudah ada quiz dengan id "' + id + '". Ganti judulnya.', true);
      body.id = id; b.disabled = true;
      var r = await API.post("saveQuiz", { quiz: body }); b.disabled = false;
      if (!r.ok) return toast(msg(r), true);
      A.dirty = false; E.isNew = false; E.id = r.id || id; toast("Quiz tersimpan."); await Q().loadData();
      var res = await API.get("getQuizzes"); if (!res.error) { A.quizzes = res.quizzes || []; A.seeded = true; }
      var m = $("qmsg"); if (m) m.textContent = "Tersimpan ke server.";
    }
  }
  function renderQForm() {
    var el = $("ab"), E = A.qe, isNew = A.qi < 0, x = isNew ? { section: "", q: "", options: ["", "", "", ""], answer: 0, why: "" } : E.questions[A.qi];
    var secs = {}; E.questions.forEach(function (y) { if (y.section) secs[y.section] = 1; });
    var h = '<div class="card"><h2>' + (isNew ? "Soal baru" : "Edit soal " + (A.qi + 1)) + '</h2>' +
      '<label for="qs">Bagian (kategori). Isi "What If" supaya soal ini tidak dinilai</label><input type="text" id="qs" maxlength="40" list="secs" value="' + esc(x.section) + '"><datalist id="secs">' + Object.keys(secs).map(function (s) { return '<option value="' + esc(s) + '">'; }).join("") + '</datalist>' +
      '<label for="qq">Pertanyaan</label><textarea class="fs" id="qq" rows="3" maxlength="300">' + esc(x.q) + '</textarea>' +
      '<label>Pilihan jawaban (pilih bulatan di samping jawaban yang benar. Kosongkan C dan D kalau cuma 2 pilihan)</label>';
    for (var k = 0; k < 4; k++) h += '<div class="orow"><input type="radio" name="ca" value="' + k + '"' + (x.answer === k ? " checked" : "") + '><span class="ol">' + "ABCD"[k] + '</span><input type="text" class="on" maxlength="140" value="' + esc(x.options[k] || "") + '"></div>';
    h += '<label for="qw" style="margin-top:12px">Penjelasan (muncul setelah menjawab)</label><textarea class="fs" id="qw" rows="2" maxlength="300">' + esc(x.why) + '</textarea>' +
      '<div class="error" id="qe"></div><div class="btns"><button class="mini ok" data-act="qfsave">Simpan soal</button><button class="mini" data-act="qfcancel">Batal</button></div></div>';
    el.innerHTML = h;
    el.onclick = function (e) {
      var b = e.target.closest("[data-act]"); if (!b) return;
      if (b.getAttribute("data-act") === "qfcancel") { A.qi = null; return renderEditor(); }
      if (b.getAttribute("data-act") !== "qfsave") return;
      var ons = Array.prototype.map.call(el.querySelectorAll(".on"), function (i) { return i.value.replace(/\s+/g, " ").trim(); }), ans = Number((el.querySelector('input[name=ca]:checked') || {}).value || 0);
      var text = $("qq").value.replace(/\s+/g, " ").trim(), er = $("qe");
      while (ons.length && !ons[ons.length - 1]) ons.pop();
      if (!text) return void (er.textContent = "Pertanyaan kosong.");
      if (ons.length < 2 || ons.some(function (o) { return !o; })) return void (er.textContent = "Minimal 2 pilihan, diisi berurutan dari A.");
      if (ans >= ons.length) return void (er.textContent = "Jawaban benar menunjuk pilihan yang kosong.");
      var nq = { id: isNew ? "" : x.id, section: $("qs").value.replace(/\s+/g, " ").trim(), q: text, options: ons, answer: ans, why: $("qw").value.replace(/\s+/g, " ").trim() };
      if (isNew) E.questions.push(nq); else E.questions[A.qi] = nq;
      A.dirty = true; A.qi = null; renderEditor();
    };
    el.oninput = null; el.onchange = null;
  }

  return { open: open, stop: stop };
})();
