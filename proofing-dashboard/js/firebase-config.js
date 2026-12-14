// ============================================================
//  PENGATURAN
//  1. Firebase Console > Project settings > Your apps > Web app
//     salin nilai firebaseConfig ke bawah ini.
//  2. Selama apiKey masih "ISI_...", dashboard berjalan dalam
//     MODE DEMO (data simulasi), jadi bisa dicoba tanpa Firebase.
// ============================================================
export const firebaseConfig = {
  apiKey: "ISI_API_KEY",
  authDomain: "ISI_PROJECT.firebaseapp.com",
  databaseURL: "https://ISI_PROJECT-default-rtdb.firebaseio.com",
  projectId: "ISI_PROJECT",
  appId: "ISI_APP_ID"
};

// Ambang batas (sesuai proposal)
export const THRESHOLD = {
  tempWarn: 33,    // °C, mulai WASPADA
  tempDanger: 35,  // °C, BAHAYA bila lebih dari ini
  rhWarn: 85,      // %RH, "mendekati" 88%
  rhDanger: 88     // %RH, BAHAYA bila lebih dari ini
};

// Path data di Realtime Database
export const PATHS = { latest: "proofing/latest", history: "proofing/history" };

// Data dianggap offline bila lebih lama dari ini (ms). Interval kirim = 5 dtk.
export const OFFLINE_AFTER_MS = 30000;
