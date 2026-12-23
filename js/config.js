// Satu-satunya file yang perlu diubah untuk pindah backend / aturan.
window.QUIZ_CONFIG = {
  // URL Web App Apps Script yang kamu deploy dari backend/Code.gs (lihat README).
  // Kosong = mode lokal: nilai hanya tersimpan di HP itu sendiri.
  API_URL: "https://script.google.com/macros/s/AKfycbyp8xbIlKGs6UfyoFfKp_79pO5uhKfQJyJffUITwabHHJdDhJR5HdRznvJ9jyoRzhFM/exec",
  PASS_MARK: 80,              // nilai minimal lulus (%)
  SECONDS_PER_QUESTION: 20,
  HOST_REFRESH_SECONDS: 5
};
