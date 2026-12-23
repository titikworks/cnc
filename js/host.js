// Layar host: leaderboard live untuk diproyeksikan. Buka index.html#host
window.QuizHost = function (app, S, esc, topbar) {
  var C = window.QUIZ_CONFIG, KEYNAME = "cq_hostkey", timer = null;
  app.classList.add("host");
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function stop() { clearInterval(timer); app.classList.remove("host"); window.removeEventListener("hashchange", stop); }
  window.addEventListener("hashchange", stop);

  function askKey(err) {
    app.innerHTML = topbar("Layar host") + '<div class="card"><h2>Kunci host</h2><label for="hk">Kunci host (HOST_KEY di Apps Script)</label><input type="password" id="hk" autocomplete="off"><div class="error">' + esc(err || "") + '</div><button class="primary" id="go">Buka leaderboard</button></div>';
    var hk = document.getElementById("hk"); hk.focus();
    var go = function () { if (hk.value) { ls(KEYNAME, hk.value); run(); } };
    document.getElementById("go").addEventListener("click", go);
    hk.addEventListener("keydown", function (e) { if (e.key === "Enter") go(); });
  }

  var F = { quiz: "all", team: "all" }, lastRes = null;
  var TEAMS = [["all", "Semua tim"], ["bar", "Bar"], ["floor", "Floor"], ["vip", "VIP Host"]];
  function teamOf(name) { var k = QuizAPI.norm(name), m = (S.staff || []).filter(function (x) { return QuizAPI.norm(x.name) === k; })[0]; return m ? m.team : null; }

  // Satu logika untuk semua filter: nilai terbaik per orang per quiz; "Semua quiz" = rata-rata nilai terbaik per quiz yang diikuti.
  function rank(results) {
    var best = {};
    results.forEach(function (r) {
      if (F.quiz !== "all" && r.quizId !== F.quiz) return;
      if (F.team !== "all" && teamOf(r.name) !== F.team) return;
      var k = QuizAPI.norm(r.name), q = best[k] = best[k] || { name: r.name, per: {} }, b = q.per[r.quizId];
      if (!b || r.score > b.score || (r.score === b.score && r.points > b.points)) q.per[r.quizId] = r;
    });
    return Object.keys(best).map(function (k) {
      var p = best[k].per, ids = Object.keys(p), n = ids.length;
      var sc = Math.round(ids.reduce(function (a, i) { return a + p[i].score; }, 0) / n);
      return { name: best[k].name, score: sc, points: ids.reduce(function (a, i) { return a + (p[i].points || 0); }, 0),
               seconds: ids.reduce(function (a, i) { return a + (p[i].seconds || 0); }, 0), n: n, one: n === 1 ? p[ids[0]] : null };
    }).sort(function (a, b) { return b.score - a.score || b.points - a.points || a.seconds - b.seconds; });
  }

  function opt(v, t, cur) { return '<option value="' + esc(v) + '"' + (v === cur ? " selected" : "") + ">" + esc(t) + "</option>"; }
  function shell() {
    var qs = '<option value="all"' + (F.quiz === "all" ? " selected" : "") + '>Semua quiz (rata-rata)</option>' + S.quizzes.map(function (q) { return opt(q.id, q.title, F.quiz); }).join("");
    app.innerHTML = topbar("Layar host", '<button id="x">Keluar</button>') +
      '<div class="filters"><label>Quiz<select id="fq">' + qs + '</select></label><label>Tim<select id="ft">' + TEAMS.map(function (t) { return opt(t[0], t[1], F.team); }).join("") + '</select></label></div><div id="hb"></div><div class="card" id="rp"><h2>Reset PIN staff</h2><div class="muted" style="margin-bottom:10px">Dipakai kalau ada yang lupa PIN. Setelah reset, orangnya membuat PIN baru saat masuk.</div><div class="filters"><label>Nama<select id="rn">' + (S.staff || []).map(function (x) { return opt(x.name, x.name + " (" + x.role + ")", ""); }).join("") + '</select></label></div><button class="secondary" id="rb">Reset PIN</button><div class="muted center" id="rm" style="margin-top:8px"></div></div>';
    document.getElementById("x").addEventListener("click", function () { ls(KEYNAME, ""); stop(); location.hash = ""; });
    document.getElementById("rb").addEventListener("click", async function () {
      var n = document.getElementById("rn").value, m = document.getElementById("rm");
      if (!n || !confirm("Reset PIN untuk " + n + "?")) return;
      var res = await QuizAPI.post("resetPin", { name: n, key: ls(KEYNAME) || "" });
      m.textContent = res.ok ? (res.existed === false ? n + " belum punya PIN." : "PIN " + n + " sudah di-reset.") : "Gagal reset (" + (res.error || "?") + ").";
    });
    document.getElementById("fq").addEventListener("change", function (e) { F.quiz = e.target.value; draw(); });
    document.getElementById("ft").addEventListener("change", function (e) { F.team = e.target.value; draw(); });
  }

  function draw() {
    var rows = rank(lastRes || []), h = "";
    if (!rows.length) h += '<div class="card center muted">Belum ada yang selesai untuk filter ini. Leaderboard muncul otomatis.</div>';
    else {
      var col = ["var(--gold)", "var(--ivory)", "#8a6a45"], hs = [190, 230, 150], order = [1, 0, 2];
      h += '<div class="muted center" style="margin-bottom:6px">' + rows.length + ' selesai</div><div class="pod">';
      order.forEach(function (ix, pos) { var r = rows[ix]; if (!r) return; h += '<div style="height:' + hs[pos] + 'px;background:' + col[ix] + '"><div class="m">' + (ix + 1) + '</div><div class="n">' + esc(r.name) + '</div><div class="v">' + r.score + '</div></div>'; });
      h += '</div><div class="card"><table class="lb">';
      rows.forEach(function (r, i) {
        var det = r.one ? r.one.correct + "/" + r.one.total : r.n + " quiz";
        h += '<tr><td class="r">' + (i + 1) + '</td><td>' + esc(r.name) + '</td><td class="s">' + det + (r.score >= C.PASS_MARK ? " \u2713" : "") + '</td><td class="p">' + r.score + '</td></tr>';
      });
      h += '</table></div>';
    }
    document.getElementById("hb").innerHTML = h;
  }

  async function run() {
    async function tick() {
      var res = await QuizAPI.get("getAllQuizResults", { key: ls(KEYNAME) || "" });
      if (res.error === "forbidden") { clearInterval(timer); return askKey("Kunci salah."); }
      if (res.error) return;
      lastRes = res.results || []; if (!document.getElementById("hb")) shell(); draw();
    }
    app.innerHTML = topbar("Layar host") + '<div class="loading">Memuat...</div>';
    await tick(); clearInterval(timer); timer = setInterval(tick, C.HOST_REFRESH_SECONDS * 1000);
  }

  if (QuizAPI.local || ls(KEYNAME)) run(); else askKey();
};
