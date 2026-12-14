import { firebaseConfig, THRESHOLD as T, PATHS, OFFLINE_AFTER_MS } from "./firebase-config.js";

const $ = (id) => document.getElementById(id);
const DEMO = firebaseConfig.apiKey.startsWith("ISI_");
const MAX_POINTS = 60;
let lastStatus = null;
let lastTs = 0;
let gasBaseline = null;

// ---------- Klasifikasi (sama dengan logika di ESP32-S3) ----------
export function classify(temp, rh) {
  if (temp > T.tempDanger || rh > T.rhDanger) return "BAHAYA";
  if (temp >= T.tempWarn || rh >= T.rhWarn) return "WASPADA";
  return "NORMAL";
}

// ---------- UI dasar ----------
$("tWarn").textContent = T.tempWarn;
$("tDanger").textContent = T.tempDanger;
$("hWarn").textContent = T.rhWarn;
$("hDanger").textContent = T.rhDanger;

const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const fmtTime = (ms) => new Date(ms).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "medium" });

// ---------- Grafik ----------
const baseOpts = {
  responsive: true, maintainAspectRatio: false, animation: false,
  interaction: { mode: "index", intersect: false },
  plugins: { legend: { position: "bottom" } },
  scales: { x: { ticks: { maxTicksLimit: 6 } } }
};
const chartTH = new Chart($("chartTH"), {
  type: "line",
  data: { labels: [], datasets: [
    { label: "Suhu (°C)", data: [], borderColor: "#B4501A", backgroundColor: "#B4501A22", tension: .3, pointRadius: 0, yAxisID: "y" },
    { label: "Kelembapan (%RH)", data: [], borderColor: "#1F6B66", backgroundColor: "#1F6B6622", tension: .3, pointRadius: 0, yAxisID: "y2" }
  ]},
  options: { ...baseOpts, scales: { ...baseOpts.scales,
    y: { position: "left", title: { display: true, text: "°C" } },
    y2: { position: "right", grid: { drawOnChartArea: false }, title: { display: true, text: "%RH" } } } }
});
const chartGas = new Chart($("chartGas"), {
  type: "line",
  data: { labels: [], datasets: [
    { label: "Gas (mV)", data: [], borderColor: "#8A5A9E", backgroundColor: "#8A5A9E22", tension: .3, pointRadius: 0, fill: true }
  ]},
  options: { ...baseOpts, scales: { ...baseOpts.scales, y: { title: { display: true, text: "mV" } } } }
});

function pushPoint(chart, label, ...vals) {
  chart.data.labels.push(label);
  vals.forEach((v, i) => chart.data.datasets[i].data.push(v));
  if (chart.data.labels.length > MAX_POINTS) {
    chart.data.labels.shift();
    chart.data.datasets.forEach((d) => d.data.shift());
  }
  chart.update();
}
const clock = (ms) => new Date(ms).toLocaleTimeString("id-ID");

// ---------- Render data terbaru ----------
function setBar(el, value, min, max, warn, danger) {
  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  el.style.width = pct + "%";
  el.className = value > danger ? "bad" : value >= warn ? "warn" : "";
}

function render(d) {
  const temp = Number(d.suhu), rh = Number(d.kelembapan), gas = Number(d.gas);
  lastTs = d.ts || Date.now();
  const status = d.status || classify(temp, rh);

  $("tempVal").textContent = temp.toFixed(1);
  $("rhVal").textContent = rh.toFixed(1);
  $("gasVal").textContent = Math.round(gas);
  setBar($("tempBar"), temp, 20, 45, T.tempWarn, T.tempDanger);
  setBar($("rhBar"), rh, 40, 100, T.rhWarn, T.rhDanger);

  if (gasBaseline === null) gasBaseline = gas;
  const delta = gas - gasBaseline;
  $("gasBar").style.width = Math.max(4, Math.min(100, (gas / 3300) * 100)) + "%";
  $("gasHint").textContent = `Baseline ${Math.round(gasBaseline)} mV · selisih ${delta >= 0 ? "+" : ""}${Math.round(delta)} mV (informasi tambahan, belum diklasifikasi)`;

  const card = $("statusCard");
  const map = {
    NORMAL:  ["status-ok",   "Suhu dan kelembapan dalam batas aman."],
    WASPADA: ["status-warn", "Mendekati ambang batas. Periksa adonan dan ruang proofing."],
    BAHAYA:  ["status-bad",  "Melewati ambang batas. Segera cek ruang proofing."]
  };
  const [cls, hint] = map[status] || ["status-wait", ""];
  card.className = "status " + cls;
  $("statusText").textContent = status;
  $("statusHint").textContent = hint;
  $("lastUpdate").textContent = fmtTime(lastTs);

  if (lastStatus && lastStatus !== status) onStatusChange(status, temp, rh);
  lastStatus = status;
}

// ---------- Riwayat status + notifikasi browser ----------
function onStatusChange(status, temp, rh) {
  const log = $("log");
  if (log.firstElementChild && !log.firstElementChild.dataset.item) log.innerHTML = "";
  const li = document.createElement("li");
  li.dataset.item = "1";
  const cls = status === "NORMAL" ? "ok" : status === "WASPADA" ? "warn" : "bad";
  li.innerHTML = `<span><span class="pill ${cls}">${status}</span> &nbsp;${temp.toFixed(1)} °C · ${rh.toFixed(1)} %RH</span><span class="hint">${clock(Date.now())}</span>`;
  log.prepend(li);
  while (log.children.length > 8) log.lastChild.remove();

  if (status !== "NORMAL" && "Notification" in window && Notification.permission === "granted") {
    new Notification(`Ruang proofing: ${status}`, { body: `Suhu ${temp.toFixed(1)} °C, kelembapan ${rh.toFixed(1)} %RH` });
  }
}
$("notifBtn").addEventListener("click", async () => {
  if (!("Notification" in window)) return alert("Browser tidak mendukung notifikasi.");
  const p = await Notification.requestPermission();
  $("notifBtn").textContent = p === "granted" ? "Notifikasi aktif" : "Notifikasi ditolak";
});

// ---------- Status koneksi perangkat ----------
function setConn(kind, text) {
  const el = $("conn");
  el.className = "conn conn-" + kind;
  el.textContent = text;
}
setInterval(() => {
  if (!lastTs) return;
  const offline = Date.now() - lastTs > OFFLINE_AFTER_MS;
  setConn(offline ? "off" : "on", offline ? "Perangkat offline" : "Perangkat online");
}, 2000);

// ---------- Sumber data ----------
if (DEMO) {
  $("modeNote").textContent = "MODE DEMO: data simulasi. Isi js/firebase-config.js untuk data asli.";
  let t = 31.5, rh = 80, gas = 1200;
  const tick = (at = Date.now()) => {
    t += (Math.random() - 0.45) * 0.6;
    rh += (Math.random() - 0.5) * 1.2;
    gas += (Math.random() - 0.45) * 40;
    t = Math.max(28, Math.min(38, t));
    rh = Math.max(70, Math.min(95, rh));
    gas = Math.max(900, Math.min(2200, gas));
    const d = { suhu: t, kelembapan: rh, gas, ts: at };
    render(d);
    pushPoint(chartTH, clock(d.ts), +t.toFixed(1), +rh.toFixed(1));
    pushPoint(chartGas, clock(d.ts), Math.round(gas));
  };
  for (let i = 24; i > 0; i--) tick(Date.now() - i * 5000); // isi grafik awal
  tick();
  setInterval(() => tick(), 5000);
} else {
  const { initializeApp } = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js");
  const { getDatabase, ref, onValue, query, limitToLast } =
    await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js");
  const db = getDatabase(initializeApp(firebaseConfig));

  onValue(ref(db, PATHS.latest), (snap) => { if (snap.exists()) render(snap.val()); },
    () => setConn("off", "Gagal membaca database"));

  onValue(query(ref(db, PATHS.history), limitToLast(MAX_POINTS)), (snap) => {
    const rows = Object.values(snap.val() || {}).sort((a, b) => a.ts - b.ts);
    chartTH.data.labels = rows.map((r) => clock(r.ts));
    chartTH.data.datasets[0].data = rows.map((r) => r.suhu);
    chartTH.data.datasets[1].data = rows.map((r) => r.kelembapan);
    chartGas.data.labels = rows.map((r) => clock(r.ts));
    chartGas.data.datasets[0].data = rows.map((r) => r.gas);
    chartTH.update(); chartGas.update();
  });
}
