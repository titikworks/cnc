/**
 * Cangga Quiz - backend sederhana (Google Sheet + Apps Script).
 * Berdiri sendiri: tidak butuh data HR atau login. Staff dikenali dari NAMA.
 *
 * Pasang: lihat README.md bagian "Backend".
 */

var HOST_KEY = "GANTI-DENGAN-KUNCI-RAHASIA-KAMU"; // dipakai layar host (#host) untuk membaca semua nilai
var SHEET_NAME = "QuizResults";
var HEADERS = ["Timestamp", "Month", "Name", "NameKey", "QuizId", "QuizTitle", "Score", "Correct", "Total", "Points", "Seconds", "ClientId"];

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function nameKey_(n) { return String(n || "").toLowerCase().replace(/\s+/g, " ").trim(); }

function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) { sh = ss.insertSheet(SHEET_NAME); sh.appendRow(HEADERS); sh.setFrozenRows(1); }
  return sh;
}

function rows_() {
  var sh = sheet_(), last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, HEADERS.length).getValues().map(function (r) {
    return { takenAt: new Date(r[0]).toISOString(), month: r[1], name: r[2], nameKey: r[3], quizId: r[4], quizTitle: r[5],
             score: r[6], correct: r[7], total: r[8], points: r[9], seconds: r[10], clientId: r[11] };
  });
}

function doGet(e) {
  var p = e.parameter || {};
  if (p.action === "getMyQuizResults") {
    var k = nameKey_(p.name);
    if (!k) return json_({ error: "name_required" });
    return json_({ results: rows_().filter(function (r) { return r.nameKey === k; }) });
  }
  if (p.action === "getAllQuizResults") {
    if (!p.key || p.key !== HOST_KEY) return json_({ error: "forbidden" });
    return json_({ results: rows_() });
  }
  return json_({ error: "unknown_action" });
}

function doPost(e) {
  var body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return json_({ error: "bad_request" }); }
  if (body.action !== "submitQuizResult") return json_({ error: "unknown_action" });
  var p = body.payload || {};

  var name = String(p.name || "").replace(/\s+/g, " ").trim().slice(0, 40);
  var score = Number(p.score), correct = Number(p.correct), total = Number(p.total);
  if (name.length < 2 || !p.clientId || !p.quizId) return json_({ error: "invalid_result" });
  if (!(score >= 0 && score <= 100) || !(total > 0 && total <= 200) || !(correct >= 0 && correct <= total)) return json_({ error: "invalid_result" });

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return json_({ error: "busy_try_again" });
  try {
    var sh = sheet_(), last = sh.getLastRow();
    if (last > 1) { // kirim ulang dengan clientId yang sama tidak menggandakan baris
      var ids = sh.getRange(2, HEADERS.indexOf("ClientId") + 1, last - 1, 1).getValues();
      for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(p.clientId)) return json_({ ok: true, duplicate: true });
    }
    var now = new Date();
    sh.appendRow([now, Utilities.formatDate(now, "Asia/Makassar", "yyyy-MM"), name, nameKey_(name), p.quizId, String(p.quizTitle || "").slice(0, 80),
      Math.round(score), correct, total, Math.round(Number(p.points) || 0), Math.round(Number(p.seconds) || 0), String(p.clientId).slice(0, 40)]);
    return json_({ ok: true });
  } finally { lock.releaseLock(); }
}

/**
 * UNTUK APPRAISAL NANTI: rata-rata nilai quiz satu orang di satu bulan ("2026-12").
 * Pakai nilai TERBAIK per quiz di bulan itu. Dipanggil dari kode appraisal kamu kelak.
 */
function quizMonthlyAverage_(name, monthKey) {
  var k = nameKey_(name), best = {};
  rows_().forEach(function (r) {
    if (r.nameKey !== k || r.month !== monthKey) return;
    if (best[r.quizId] === undefined || r.score > best[r.quizId]) best[r.quizId] = r.score;
  });
  var ids = Object.keys(best);
  if (!ids.length) return { average: null, quizzes: 0 };
  return { average: Math.round(ids.reduce(function (a, q) { return a + best[q]; }, 0) / ids.length), quizzes: ids.length };
}
