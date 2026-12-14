# Dashboard Monitoring Ruang Proofing

## Cara pakai di Visual Studio Code
1. Buka folder ini: File > Open Folder.
2. Pasang ekstensi **Live Server**, klik kanan `index.html` > *Open with Live Server*.
   Tanpa konfigurasi, dashboard jalan dalam MODE DEMO (data simulasi).
3. Untuk data asli, isi `js/firebase-config.js` dengan config Firebase Anda.

## Publikasi ke Firebase Hosting
```
npm install -g firebase-tools
firebase login
firebase init        # pilih Hosting + Realtime Database, public directory: .  (jangan overwrite index.html)
firebase deploy
```

## Struktur data (Realtime Database)
- `proofing/latest`  : data terbaru (ditimpa tiap 5 detik)
- `proofing/history` : riwayat (ditambah tiap 5 detik, dipakai untuk grafik)

Contoh isi:
```json
{ "suhu": 32.4, "kelembapan": 84.1, "gas": 1350, "status": "WASPADA", "ts": 1765690000000 }
```
`ts` = waktu dalam milidetik. Dari ESP32-S3 bisa memakai server timestamp `{".sv":"timestamp"}`
atau waktu NTP x 1000.

## Kirim dari ESP32-S3 (HTTPS REST, tanpa library tambahan)
```cpp
// PUT  https://<project>-default-rtdb.firebaseio.com/proofing/latest.json
// POST https://<project>-default-rtdb.firebaseio.com/proofing/history.json
String body = "{\"suhu\":" + String(suhuSMA,1) + ",\"kelembapan\":" + String(rhSMA,1) +
              ",\"gas\":" + String(gasSMA,0) + ",\"status\":\"" + status +
              "\",\"ts\":{\".sv\":\"timestamp\"}}";
```
Kirim nilai hasil SMA, dan status dari klasifikasi di ESP32 (NORMAL / WASPADA / BAHAYA).

## Keamanan
`database.rules.json` di sini membuka tulis untuk memudahkan uji coba. Sebelum dipakai
sungguhan, batasi tulis (misalnya Firebase Auth atau secret/token) agar orang lain tidak bisa menimpa data.

## Mengubah ambang batas
Edit `THRESHOLD` di `js/firebase-config.js`.
