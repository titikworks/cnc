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

  function rank(results, quizId) {
    var best = {};
    results.forEach(function (r) {
      if (r.quizId !== quizId) return;
      var k = QuizAPI.norm(r.name), b = best[k];
      if (!b || r.score > b.score || (r.score === b.score && r.points > b.points)) best[k] = r;
    });
    return Object.keys(best).map(function (k) { return best[k]; }).sort(function (a, b) { return b.score - a.score || b.points - a.points || a.seconds - b.seconds; });
  }

  function draw(rows, quiz) {
    var h = topbar(quiz.title + " \u00B7 " + rows.length + " selesai", '<button id="x">Keluar</button>');
    if (!rows.length) h += '<div class="card center muted">Belum ada yang selesai. Leaderboard muncul otomatis.</div>';
    else {
      var col = ["var(--gold)", "var(--teal)", "var(--coral-dark)"], hs = [190, 230, 150], order = [1, 0, 2];
      h += '<div class="pod">';
      order.forEach(function (ix, pos) { var r = rows[ix]; if (!r) return; h += '<div style="height:' + hs[pos] + 'px;background:' + col[ix] + '"><div class="m">' + (ix + 1) + '</div><div class="n">' + esc(r.name) + '</div><div class="v">' + r.score + '</div></div>'; });
      h += '</div><div class="card"><table class="lb">';
      rows.forEach(function (r, i) { h += '<tr><td class="r">' + (i + 1) + '</td><td>' + esc(r.name) + '</td><td class="s">' + r.correct + '/' + r.total + (r.score >= C.PASS_MARK ? " \u2713" : "") + '</td><td class="p">' + r.score + '</td></tr>'; });
      h += '</table></div>';
    }
    app.innerHTML = h;
    document.getElementById("x").addEventListener("click", function () { ls(KEYNAME, ""); stop(); location.hash = ""; });
  }

  async function run() {
    var quiz = S.quizzes[0];
    async function tick() {
      var res = await QuizAPI.get("getAllQuizResults", { key: ls(KEYNAME) || "" });
      if (res.error === "forbidden") { clearInterval(timer); return askKey("Kunci salah."); }
      if (res.error) return;
      draw(rank(res.results || [], quiz.id), quiz);
    }
    app.innerHTML = topbar("Layar host") + '<div class="loading">Memuat...</div>';
    await tick(); clearInterval(timer); timer = setInterval(tick, C.HOST_REFRESH_SECONDS * 1000);
  }

  if (QuizAPI.local || ls(KEYNAME)) run(); else askKey();
};
