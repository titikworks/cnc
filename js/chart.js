// Grafik garis sederhana (SVG, tanpa library). Dipakai untuk riwayat nilai.
window.lineChart = function (points, passMark) {
  // points: [{label, value(0-100)}]
  var W = 640, H = 280, L = 44, R = 20, T = 24, B = 44;
  var iw = W - L - R, ih = H - T - B, n = points.length;
  function x(i) { return n === 1 ? L + iw / 2 : L + (iw * i) / (n - 1); }
  function y(v) { return T + ih - (ih * Math.max(0, Math.min(100, v))) / 100; }
  var s = '<svg style="font-family:Geist,system-ui,sans-serif" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Grafik nilai quiz">';
  [0, 25, 50, 75, 100].forEach(function (g) {
    s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(g) + '" y2="' + y(g) + '" stroke="rgba(190,149,91,.22)" stroke-width="1"/>' +
         '<text x="' + (L - 6) + '" y="' + (y(g) + 4) + '" text-anchor="end" font-size="16" fill="rgba(245,240,230,.6)">' + g + '</text>';
  });
  s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(passMark) + '" y2="' + y(passMark) + '" stroke="#8FBF9A" stroke-width="1.5" stroke-dasharray="5 4"/>' +
       '<text x="' + (W - R) + '" y="' + (y(passMark) - 5) + '" text-anchor="end" font-size="16" fill="#8FBF9A">lulus ' + passMark + '</text>';
  if (n > 1) {
    var d = points.map(function (p, i) { return (i ? "L" : "M") + x(i).toFixed(1) + " " + y(p.value).toFixed(1); }).join(" ");
    s += '<path d="' + d + ' L' + x(n - 1).toFixed(1) + " " + y(0) + " L" + x(0).toFixed(1) + " " + y(0) + ' Z" fill="#BE955B" opacity=".10"/>' +
         '<path d="' + d + '" fill="none" stroke="#BE955B" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>';
  }
  var step = Math.ceil(n / 6);
  points.forEach(function (p, i) {
    var ok = p.value >= passMark;
    s += '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(p.value).toFixed(1) + '" r="5" fill="' + (ok ? "#8FBF9A" : "#E07A5A") + '" stroke="#151515" stroke-width="2"/>';
    if (n <= 8) s += '<text x="' + x(i).toFixed(1) + '" y="' + (y(p.value) - 10) + '" text-anchor="middle" font-size="16" font-weight="700" fill="#F5F0E6">' + p.value + '</text>';
    if (i % step === 0 || i === n - 1) s += '<text x="' + x(i).toFixed(1) + '" y="' + (H - 14) + '" text-anchor="middle" font-size="16" fill="rgba(245,240,230,.6)">' + p.label + '</text>';
  });
  return s + "</svg>";
};
