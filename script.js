/* =========================================================
   HIRONO RUN - Endless Runner
   Makin lama bertahan, makin cepat larinya hingga 5x (lihat speed.js).
   10 stage dengan background & cuaca berbeda, berganti otomatis.
   Satu game loop (requestAnimationFrame + delta time).
   Status permainan: "menu" | "playing" | "paused" | "dying" | "over"
   ========================================================= */

"use strict";

/* ---------------- KONFIGURASI ---------------- */
const CONFIG = {
  VIEW_H: 600,              // tinggi dunia (unit logis); lebar menyesuaikan layar
  GROUND_H: 90,             // tinggi tanah dari bawah
  GRAVITY: 2800,            // px/detik²
  JUMP_VELOCITY: 980,       // kecepatan awal lompat
  MIN_JUMP_VY: 560,         // batas kecepatan naik saat tombol dilepas lebih awal
  COYOTE_TIME: 0.08,        // masih boleh lompat sesaat setelah lepas dari tanah
  JUMP_BUFFER: 0.12,        // tekan sebelum mendarat tetap terhitung
  START_SPEED: HironoSpeed.SPEED.START, // px/detik (aturan kecepatan ada di speed.js)
  MAX_SPEED: HironoSpeed.SPEED.MAX,
  PX_PER_METER: 12,         // konversi jarak ke skor (meter)
  STAGE_SECONDS: 25,        // background berganti tiap 25 detik bertahan (10 stage ≈ sampai kecepatan 5x)
  STAGE_FADE: 3,            // lama transisi antar background (detik)
  BG_PARALLAX: 0.04,        // seberapa cepat gambar latar bergeser (kecil = pelan, tidak bikin pusing)
  DINO_W: 88,
  DINO_X: 110,
  BOX: 60,
  DOUBLE_JUMP_VELOCITY: 900,
  MAGNET_RANGE: 260,        // jarak tarik upgrade magnet (px)
  INVULN_TIME: 1.3,         // detik kebal setelah terkena rintangan
  JUMP_SNAP: 0.4,           // di kecepatan maks, lompatan 40% lebih cepat (tinggi sama) agar tetap bisa dimainkan
  LOOKAHEAD: 0.3,           // rintangan muncul (dengan tanda "!") ~0,3 detik sebelum masuk layar
};

// Rintangan udara: Phantom terbang
const PHANTOM = {
  W: 220, H: 213,           // ukuran gambar di layar
  LOW_Y: 340,               // terbang rendah: harus DILOMPATI
  HIGH_Y: 180,              // terbang tinggi: JANGAN lompat, lewat di bawahnya
  BOB: 8,                   // naik-turun saat mengepak
  FLY: 50,                  // sedikit lebih cepat dari tanah (px/detik)
  FROM_METERS: 120,         // mulai muncul setelah 120 m
  HIGH_FROM_METERS: 350,    // versi terbang tinggi mulai setelah 350 m
};
const PHANTOM_SEQ = [0, 1, 2, 3, 4, 3, 2, 1]; // urutan frame kepakan sayap (naik-turun)

// weather: efek cuaca per stage -> "rain" | "petals" | "snow" | "fireflies" | "leaves" | "dust"
const STAGES = [
  { name: "Kertas Hirono",  bg: 0, sky: ["#efe3c8", "#d9c49b"], tint: "rgba(0,0,0,0)",        ground: "#7d5d3e", groundTop: "#c9a676", lines: "#4a3320", weather: "dust" },
  { name: "Taman Sakura",   bg: 1, sky: ["#e9b8d6", "#9fc46a"], tint: "rgba(40,10,30,0.06)", ground: "#5a3d24", groundTop: "#6fae3c", lines: "#ffffff", weather: "petals" },
  { name: "Gang Grafiti",   bg: 2, sky: ["#9aa0a6", "#6b6560"], tint: "rgba(20,20,30,0.10)", ground: "#45413e", groundTop: "#8a8580", lines: "#ffffff", weather: "dust" },
  { name: "Jalan Hujan",    bg: 3, sky: ["#2c333b", "#4a525c"], tint: "rgba(10,20,35,0.22)", ground: "#22272e", groundTop: "#4f5862", lines: "#dfe8ff", weather: "rain" },
  { name: "Senja di Danau", bg: 4, sky: ["#ff9a4d", "#5b3a55"], tint: "rgba(60,20,0,0.10)",  ground: "#4a3121", groundTop: "#5d8f33", lines: "#ffe2a8", weather: "fireflies" },
  { name: "Taman Semanggi", bg: 5, sky: ["#b9d39a", "#7fa05e"], tint: "rgba(0,0,0,0)",        ground: "#3f5a2a", groundTop: "#8fc25b", lines: "#ffffff", weather: "leaves" },
  { name: "Desa Salju",     bg: 6, sky: ["#8fa6bf", "#c9d6e6"], tint: "rgba(20,40,80,0.10)", ground: "#7b8796", groundTop: "#f2f6fb", lines: "#ffffff", weather: "snow" },
  { name: "Malam Berbintang", bg: 7, sky: ["#1b2a5a", "#2e4a8a"], tint: "rgba(10,15,40,0.12)", ground: "#1e2440", groundTop: "#3d5a9e", lines: "#ffe27a", weather: "fireflies" },
  { name: "Lembah Pegunungan", bg: 8, sky: ["#9fd0f5", "#d8ecff"], tint: "rgba(0,0,0,0)", ground: "#4a5e2c", groundTop: "#7fbf4a", lines: "#ffffff", weather: "petals" },
  { name: "Kota Grafiti", bg: 9, sky: ["#7cc6f0", "#bfe3f7"], tint: "rgba(0,0,0,0.04)", ground: "#2e2f33", groundTop: "#5a5c62", lines: "#ffffff", weather: "dust" },
];

/* ---------------- ELEMEN DOM ---------------- */
const $ = (id) => document.getElementById(id);
const canvas = $("canvas");
const ctx = canvas.getContext("2d");
const ui = {
  hud: $("hud"), score: $("score"), coin: $("coin"), hudBest: $("hud-best"),
  coinPill: document.querySelector(".coin-pill"),
  menu: $("menu"), menuBest: $("menu-best"), pause: $("pause"), over: $("game-over"),
  finalScore: $("final_score"), finalCoin: $("final_coin"), finalBest: $("final_best"),
  hearts: $("hearts"),
  speed: $("speed"), speedLevel: $("speed-level"), speedFill: $("speed-fill"), speedPill: $("speed-pill"),
  speedToast: $("speed-toast"), finalTime: $("final_time"), finalLevel: $("final_level"), finalStage: $("final_stage"),
  newRecord: $("new-record"), banner: $("stage-banner"), wallet: $("wallet"), shopMsg: $("shop-msg"),
  muteBtn: $("mute-btn"), pauseBtn: $("pause-btn"),
};

/* ---------------- ASET GAMBAR ---------------- */
const loadImage = (src) => Object.assign(new Image(), { src });
const range = (n) => Array.from({ length: n }, (_, i) => i + 1);
const IMG = {
  bgs: range(10).map((i) => loadImage(`images/background/bg-desert${i}.jpeg`)), // 1 gambar per stage
  coin: loadImage("images/coin/coin.png"),          // 5 frame @16x16
  box: loadImage("images/obstacle/redbox.png"),
  phantom: range(5).map((i) => loadImage(`images/obstacle/phantom${i}.png`)), // 5 frame kepakan sayap
  explode: loadImage("images/effect/explode.png"),  // 12 frame @128x128
  run: range(4).map((i) => loadImage(`images/hirono/run${i}.png`)), // Hirono Prison
};
const ready = (img) => img.complete && img.naturalWidth > 0;

/* ---------------- SKIN HIRONO (bisa dibeli) ----------------
   Skin "Prison" = animasi lari asli (run1-4). Skin lain juga punya 4 pose lari sendiri dengan skala & posisi
   yang sama seperti run1-4, jadi gerakan, lompat & hitbox tetap sama persis.
   Mau tambah skin? Taruh skin-<id>-1.png ... -4.png di images/hirono/ lalu tambah 1 baris di sini. */
const SKINS = [
  { id: "prison",        name: "Prison",        price: 0 },
  { id: "prison-friend", name: "Prison Friend", price: 500 },
  { id: "barista",       name: "Barista",       price: 1000 },
  { id: "basis",         name: "Basis",         price: 1500 },
  { id: "pilot",         name: "Pilot",         price: 2000 },
  { id: "pria-dingin",   name: "Pria Dingin",   price: 2500 },
  { id: "catty-boy",     name: "Catty Boy",     price: 3000 },
  { id: "hantu",         name: "Hantu Merah",   price: 3500, ghost: true }, // tidak berlari: MELAYANG seperti hantu
];
// tiap skin (selain Prison) punya 4 pose lari: images/hirono/skin-<id>-1.png ... -4.png
SKINS.forEach((k) => { if (k.id !== "prison") k.frames = range(4).map((i) => loadImage(`images/hirono/skin-${k.id}-${i}.png`)); });
const SKIN_RENAMED = { tahanan: "prison-friend", kupluk: "basis", headphone: "pria-dingin", kucing: "catty-boy" }; // nama lama -> baru
const Skin = {
  owned: new Set(JSON.parse(localStorage.getItem("hirono_skins") || '["prison"]').map((id) => SKIN_RENAMED[id] || id)),
  id: SKIN_RENAMED[localStorage.getItem("hirono_skin")] || localStorage.getItem("hirono_skin") || "prison",
  get: () => SKINS.find((k) => k.id === Skin.id) || SKINS[0],
  save() { localStorage.setItem("hirono_skins", JSON.stringify([...Skin.owned])); localStorage.setItem("hirono_skin", Skin.id); },
};
if (!SKINS.some((k) => k.id === Skin.id) || !Skin.owned.has(Skin.id)) Skin.id = "prison";
let shopTab = "upg"; // tab toko yang sedang dibuka: "upg" | "skin"

/* ---------------- TOKO UPGRADE ----------------
   Koin tiap permainan masuk dompet, lalu dipakai membeli upgrade.
   Awal permainan: 1 nyawa & tanpa lompat ganda.
   - price berupa daftar = harga naik tiap pembelian (Darah: 250, 500, 750, 1000 -> maks 5 nyawa)
   - games = upgrade sementara, berlaku untuk sekian permainan lalu harus beli lagi:
       Magnet  : aktif terus selama 3 permainan
       Perisai : 1 perisai untuk 3 permainan (hilang begitu terpakai) */
const UPGRADES = [
  { id: "life",   icon: "❤️", name: "Darah +1",     price: [250, 500, 750, 1000], max: 4, desc: "Nyawa awal +1 (maks 5)" },
  { id: "djump",  icon: "🦘", name: "Lompat Ganda", price: 500, max: 1, desc: "Lompat lagi di udara" },
  { id: "magnet", icon: "🧲", name: "Magnet",       price: 250,  games: 3, desc: "Koin tertarik sendiri, 3 permainan" },
  { id: "shield", icon: "🛡️", name: "Perisai",      price: 375,  games: 3, desc: "Tahan 1 tabrakan, berlaku 3 permainan" },
  { id: "coin2",  icon: "💰", name: "Koin x2",      price: 1000, max: 1, desc: "Nilai koin dobel di semua mode" },
];
const priceOf = (u) => [].concat(u.price)[Math.min(Shop.has(u.id), [].concat(u.price).length - 1)];
const Shop = {
  wallet: +localStorage.getItem("hirono_wallet") || 0,
  lv: JSON.parse(localStorage.getItem("hirono_upgrades") || "{}"),
  has: (id) => Shop.lv[id] || 0,
  save() { localStorage.setItem("hirono_wallet", Shop.wallet); localStorage.setItem("hirono_upgrades", JSON.stringify(Shop.lv)); },
};

/* ---------------- SUARA (Web Audio, tanpa file) ----------------
   File audio asli (folder audio/) tidak ada di proyek, jadi efek
   suara dibuat langsung dengan Web Audio API. */
const Sound = {
  ctx: null,
  muted: localStorage.getItem("dino_muted") === "1",
  init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!this.ctx && AC) this.ctx = new AC();
    if (this.ctx?.state === "suspended") this.ctx.resume();
  },
  // satu nada: osilator -> gain (meluruh) -> speaker
  tone(freq, dur, type = "square", vol = 0.12, slideTo = null, delay = 0) {
    if (this.muted || !this.ctx) return;
    Music.duck();
    const ac = this.ctx, t = ac.currentTime + delay, osc = ac.createOscillator(), gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  },
  // derau (ledakan): buffer acak -> lowpass -> gain
  noise(dur, vol = 0.3) {
    if (this.muted || !this.ctx) return;
    Music.duck();
    const ac = this.ctx, buf = ac.createBuffer(1, Math.floor(ac.sampleRate * dur), ac.sampleRate);
    buf.getChannelData(0).forEach((_, i, d) => { d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2; });
    const src = Object.assign(ac.createBufferSource(), { buffer: buf });
    const filter = Object.assign(ac.createBiquadFilter(), { type: "lowpass" }); filter.frequency.value = 900;
    const gain = ac.createGain(); gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start();
  },
  jump() { this.tone(320, 0.16, "square", 0.08, 640); },
  coin() { this.tone(988, 0.07, "square", 0.07); this.tone(1319, 0.14, "square", 0.07, null, 0.06); },
  explode() { this.noise(0.7, 0.45); this.tone(120, 0.5, "sawtooth", 0.12, 40); },
  // Desingan gaib untuk Phantom: hembusan angin yang menyapu turun + dengung hantu bergetar
  phantom() {
    if (this.muted || !this.ctx) return;
    const ac = this.ctx, t = ac.currentTime, dur = 0.9;
    // 1) whoosh: noise lewat bandpass yang frekuensinya disapu tinggi -> rendah
    const buf = ac.createBuffer(1, Math.floor(ac.sampleRate * dur), ac.sampleRate);
    buf.getChannelData(0).forEach((_, i, d) => { d[i] = Math.random() * 2 - 1; });
    const src = Object.assign(ac.createBufferSource(), { buffer: buf });
    const bp = ac.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 3.5;
    bp.frequency.setValueAtTime(3200, t);
    bp.frequency.exponentialRampToValueAtTime(380, t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp).connect(g).connect(ac.destination);
    src.start(t); src.stop(t + dur);
    // 2) suara hantu: dua sinus sedikit sumbang, bervibrato, meluncur turun
    [660, 668].forEach((f) => {
      const o = ac.createOscillator(); o.type = "sine";
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 0.45, t + 1.1);
      const lfo = ac.createOscillator(); lfo.frequency.value = 7;
      const lg = ac.createGain(); lg.gain.value = 18;
      lfo.connect(lg).connect(o.frequency);
      const og = ac.createGain();
      og.gain.setValueAtTime(0.0001, t);
      og.gain.exponentialRampToValueAtTime(0.06, t + 0.12);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
      o.connect(og).connect(ac.destination);
      o.start(t); lfo.start(t); o.stop(t + 1.15); lfo.stop(t + 1.15);
    });
    // 3) kilau tinggi kecil di awal
    this.tone(1760, 0.25, "sine", 0.03, 2640);
  },
  lose() { [523, 392, 330, 262].forEach((f, i) => this.tone(f, 0.22, "triangle", 0.1, null, 0.55 + i * 0.18)); },
  stage() { [523, 659, 784].forEach((f, i) => this.tone(f, 0.12, "square", 0.06, null, i * 0.09)); },
  shield() { this.noise(0.25, 0.25); this.tone(1100, 0.3, "sine", 0.09, 260); },
  speedUp() { this.tone(300, 0.35, "sawtooth", 0.06, 1200); [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.1, "square", 0.05, null, 0.12 + i * 0.07)); },
};

/* ---------------- MUSIK: 2 lagu, menyala terus ----------------
   Musik mulai begitu pemain pertama kali klik / tekan tombol (aturan browser), lalu TIDAK berhenti:
   tetap jalan di menu, saat jeda & game over. Satu lagu selesai -> lagu berikutnya (bergantian).
   Hanya berhenti saat tab disembunyikan atau suara dimatikan (M).
   Meredup sesaat saat ada suara efek & sedikit makin cepat mengikuti kecepatan Hirono. */
const Music = {
  cfg: { files: ["music/hirono-theme.mp3", "music/hirono-theme-2.mp3"], volume: 0.3, duck: 0.6, duckRelease: 0.35, tempoWithSpeed: 0.08, fadeIn: 0.8 },
  audio: null, idx: 0, duckV: 1, fadeV: 1, fadeRate: 0,
  _apply() { if (this.audio) this.audio.volume = Sound.muted ? 0 : clamp(this.cfg.volume * this.duckV * this.fadeV, 0, 1); },
  play() {
    if (!this.audio) {
      this.audio = Object.assign(new Audio(this.cfg.files[this.idx]), { preservesPitch: true, preload: "auto" });
      this.audio.addEventListener("ended", () => this.next());               // lagu habis -> lagu berikutnya
      this.audio.addEventListener("error", () => setTimeout(() => this.next(), 500)); // file gagal dimuat -> coba lagu lain
    }
    if (this.audio.paused) { this.fadeV = 0; this.fadeRate = 1 / this.cfg.fadeIn; }
    this._apply();
    this.audio.play()?.catch(() => {}); // belum boleh bunyi (belum ada klik): dicoba lagi saat klik berikutnya
  },
  next() {
    if (!this.audio) return;
    this.idx = (this.idx + 1) % this.cfg.files.length;
    this.audio.src = this.cfg.files[this.idx];
    this.audio.play()?.catch(() => {});
  },
  pause() { this.audio?.pause(); },
  duck() { this.duckV = Math.min(this.duckV, this.cfg.duck); },
  update(dt) {
    if (!this.audio) return;
    if (this.duckV < 1) this.duckV = Math.min(1, this.duckV + dt * (1 - this.cfg.duck) / this.cfg.duckRelease);
    if (this.fadeRate) { this.fadeV = clamp(this.fadeV + this.fadeRate * dt, 0, 1); if (this.fadeV >= 1) this.fadeRate = 0; }
    // tempo ikut kecepatan saat bermain; di menu/jeda/game over kembali normal pelan-pelan
    const target = game.state === "playing" ? 1 + this.cfg.tempoWithSpeed * HironoSpeed.speedRatio(game.speed) : 1;
    this.audio.playbackRate += (target - this.audio.playbackRate) * Math.min(1, dt * 3);
    this._apply();
  },
};
// Mulai musik pada interaksi pertama, dan pastikan tetap menyala setiap kali pemain klik / tekan tombol
["pointerdown", "keydown", "touchstart"].forEach((ev) => window.addEventListener(ev, () => {
  if (!document.hidden && (!Music.audio || Music.audio.paused)) Music.play();
}, { passive: true }));
// Tab disembunyikan: musik berhenti; tab dibuka lagi: musik lanjut
document.addEventListener("visibilitychange", () => { if (document.hidden) Music.pause(); else if (Music.audio) Music.play(); });

/* ---------------- STATE ---------------- */
let W = 1000;                 // lebar dunia (dihitung dari rasio layar)
const H = CONFIG.VIEW_H;
const GROUND_Y = H - CONFIG.GROUND_H;
let scale = 1;

/* ---------------- MODE KESULITAN (EASY / NORMAL / HARD / EXTREME) ----------------
   Kecepatan awal & batas tiap mode diatur di speed.js. Skor terbaik disimpan per mode. */
const Mode = { id: localStorage.getItem("hirono_mode") };
if (!HironoSpeed.MODES[Mode.id]) Mode.id = "easy";
HironoSpeed.setMode(Mode.id);
const COIN_MULT = { easy: 1, normal: 2, hard: 3, extreme: 4 }; // nilai 1 koin di tiap mode (Koin x2 menggandakannya lagi)
const coinValue = () => COIN_MULT[Mode.id] * (1 + Shop.has("coin2"));
const bestKey = (id) => (id === "easy" ? "dino_best" : "dino_best_" + id); // EASY memakai kunci lama agar rekor lama tetap ada
const loadBest = (id) => parseInt(localStorage.getItem(bestKey(id)) || "0", 10) || 0;

const game = {
  state: "menu",
  speed: HironoSpeed.speedAt(0),
  distance: 0,          // px
  coins: 0,
  best: loadBest(Mode.id),
  stage: 0,
  stageBlend: 0,        // 0..1 transisi ke stage berikutnya
  prevStage: 0,
  time: 0,
  nextSpawn: 0,         // jarak (px) sampai rintangan berikutnya
  shakeTime: 0,         // detik tersisa kamera masih bergetar
  shakeDur: 1,          // durasi getar (detik)
  shakeMag: 0,          // kekuatan getar (px)
  deathTimer: 0,
  lives: 1, maxLives: 1, shield: 0,
  runTime: 0,           // detik bertahan (dasar perhitungan kecepatan)
  level: 1,             // level kecepatan
  flash: 0,             // kilatan layar saat naik level
  topMult: 1,           // kecepatan tertinggi yang dicapai
};

const dino = {
  x: CONFIG.DINO_X, y: 0, w: CONFIG.DINO_W, h: CONFIG.DINO_W * (389 / 264),
  vy: 0, onGround: true, coyote: 0, buffer: 0, holding: false,
  frame: 0, frameTime: 0, squash: 0, // squash: + = gepeng, - = memanjang
  visible: true,
  jumpsRemaining: 1, maxJumps: 1, invuln: 0,
};

let obstacles = [];
let coins = [];
let particles = [];
let floatTexts = [];
let explosions = [];      // ledakan aktif (bom/kotak yang sudah meledak)
let weather = [];       // partikel cuaca (dipakai ulang oleh semua jenis cuaca)

/* ---------------- UTIL ---------------- */
// Fisika lompat ikut "mengencang" saat makin cepat: tinggi lompatan sama, tapi waktu di udara lebih singkat
function jumpSnap() { return 1 + CONFIG.JUMP_SNAP * HironoSpeed.speedRatioRaw(game.speed); }
function gravity() { const f = jumpSnap(); return CONFIG.GRAVITY * f * f; }
function jumpVel() { return CONFIG.JUMP_VELOCITY * jumpSnap(); }
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const meters = () => Math.floor(game.distance / CONFIG.PX_PER_METER);

function aabb(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// Hitbox dino disesuaikan dengan bagian tubuh yang terlihat (tidak termasuk ruang kosong gambar)
function dinoHitbox() {
  return { x: dino.x + dino.w * 0.22, y: dino.y + dino.h * 0.18, w: dino.w * 0.56, h: dino.h * 0.72 };
}

/* ---------------- RESIZE ---------------- */
function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  scale = canvas.height / H;
  W = Math.max(800, canvas.width / scale);
  if (canvas.width / scale < 800) scale = canvas.width / 800; // layar sangat sempit
  ctx.imageSmoothingEnabled = true;
  initDecor();
}

function initDecor() {
  weather = Array.from({ length: 120 }, () => ({ x: rand(0, W + 60), y: rand(0, GROUND_Y + 40), v: rand(0.6, 1.4), l: rand(10, 20), p: rand(0, Math.PI * 2), s: rand(0.6, 1.4) }));
}

/* ---------------- RESET / START ---------------- */
function resetWorld() {
  const speed = HironoSpeed.speedAt(0); // kecepatan awal sesuai mode
  Object.assign(game, {
    speed, distance: 0, coins: 0, stage: 0, prevStage: 0, stageBlend: 1, time: 0, nextSpawn: 500,
    shakeTime: 0, shakeMag: 0, deathTimer: 0, runTime: 0, level: HironoSpeed.levelAt(0), flash: 0,
    topMult: speed / CONFIG.START_SPEED, phantomSeen: false,
    maxLives: 1 + Shop.has("life"), lives: 1 + Shop.has("life"), shield: 0, magnet: false,
  });
  obstacles = []; coins = []; particles = []; floatTexts = []; explosions = [];
  dino.maxJumps = 1 + Shop.has("djump");
  Object.assign(dino, { jumpsRemaining: dino.maxJumps, invuln: 0, y: GROUND_Y - dino.h, vy: 0, onGround: true, coyote: 0, buffer: 0, holding: false, squash: 0, visible: true, frame: 0 });
  updateHud(true);
  updateHearts();
}

function startGame() {
  Sound.init();
  resetWorld();
  // upgrade sementara: aktif jika masih ada sisa permainan, lalu sisa permainan berkurang 1
  game.magnet = Shop.has("magnet") > 0;
  game.shield = Shop.has("shield") > 0 ? 1 : 0;
  for (const id of ["magnet", "shield"]) if (Shop.has(id)) Shop.lv[id]--;
  Shop.save(); renderShop(); updateHearts();
  setState("playing");
  const m = HironoSpeed.getMode();
  showBanner(`${m.name} · x${m.start}`);
}

function setState(s) {
  game.state = s;
  Music.play(); // musik menyala terus di semua layar (menu, main, jeda, game over)
  ui.menu.classList.toggle("hidden", s !== "menu");
  ui.pause.classList.toggle("hidden", s !== "paused");
  ui.over.classList.toggle("hidden", s !== "over");
  ui.hud.classList.toggle("hidden", s === "menu");
  ui.menuBest.textContent = game.best;
}

function togglePause() {
  if (game.state === "playing" || game.state === "paused") setState(game.state === "playing" ? "paused" : "playing");
}

/* ---------------- INPUT ---------------- */
function pressJump() {
  Sound.init();
  if (game.state !== "playing") return; // menu/game over ditangani tombolnya
  dino.holding = true;
  dino.buffer = CONFIG.JUMP_BUFFER;
}
function releaseJump() {
  dino.holding = false;
  // Lompatan pendek jika tombol dilepas cepat (tetap cukup tinggi untuk melewati 1 kotak)
  const minVy = CONFIG.MIN_JUMP_VY * jumpSnap();
  if (game.state === "playing" && dino.vy < -minVy) dino.vy = -minVy;
}

const JUMP_KEYS = ["Space", "ArrowUp", "KeyW"];
window.addEventListener("keydown", (e) => {
  if (e.target.closest?.(".mode-btn, .upg-btn, .shop-tab, .skin-btn")) return; // tombol memakai fungsi bawaannya (Enter/Spasi = pilih)
  if (game.state === "menu" && /^[1-4]$/.test(e.key)) { selectMode(HironoSpeed.ORDER[Number(e.key) - 1]); return; }
  const inMenu = game.state === "menu" || game.state === "over";
  if (JUMP_KEYS.includes(e.code)) {
    e.preventDefault();
    if (!e.repeat) inMenu ? startGame() : pressJump();
  } else if (e.code === "KeyP" || e.code === "Escape") togglePause();
  else if (e.code === "KeyM") toggleMute();
  else if (e.code === "Enter" && inMenu) startGame();
});
window.addEventListener("keyup", (e) => { if (JUMP_KEYS.includes(e.code)) releaseJump(); });

// Mouse & sentuh (pointer events mencakup keduanya)
canvas.addEventListener("pointerdown", (e) => { e.preventDefault(); pressJump(); });
window.addEventListener("pointerup", releaseJump);
window.addEventListener("pointercancel", releaseJump);

const toMenu = () => { resetWorld(); setState("menu"); };
[["play-btn", startGame], ["retry-button", startGame], ["resume-btn", () => setState("playing")], ["quit-btn", toMenu], ["menu-btn", toMenu]]
  .forEach(([id, fn]) => $(id).addEventListener("click", fn));
ui.pauseBtn.addEventListener("click", (e) => { e.stopPropagation(); togglePause(); });
ui.muteBtn.addEventListener("click", (e) => { e.stopPropagation(); toggleMute(); });

function toggleMute() {
  Sound.muted = !Sound.muted;
  localStorage.setItem("dino_muted", Sound.muted ? "1" : "0");
  ui.muteBtn.textContent = Sound.muted ? "🔇" : "🔊";
  Music._apply();
}
ui.muteBtn.textContent = Sound.muted ? "🔇" : "🔊";

// Jeda otomatis saat tab tidak aktif
document.addEventListener("visibilitychange", () => {
  if (document.hidden && game.state === "playing") setState("paused");
});
window.addEventListener("resize", resize);

/* ---------------- HP: POSISI MIRING ----------------
   Di HP posisi tegak muncul layar "Putar HP-mu" (lihat #rotate-hint di CSS).
   Android: tombol "Putar otomatis" membuka layar penuh & mengunci posisi miring.
   iPhone tidak mengizinkan kunci rotasi dari web, jadi pemain memutar HP sendiri. */
const isTouch = matchMedia("(hover: none) and (pointer: coarse)").matches;
const portraitMQ = matchMedia("(hover: none) and (pointer: coarse) and (orientation: portrait)");
async function goLandscape() {
  if (!isTouch) return;
  try {
    const el = document.documentElement;
    if (!document.fullscreenElement && el.requestFullscreen) await el.requestFullscreen({ navigationUI: "hide" });
    await screen.orientation?.lock?.("landscape");
  } catch { /* tidak didukung (mis. iPhone): pemain memutar HP sendiri */ }
}
$("rotate-btn").addEventListener("click", (e) => { e.stopPropagation(); goLandscape(); });
["play-btn", "retry-button"].forEach((id) => $(id).addEventListener("click", goLandscape)); // mulai main di HP -> layar penuh & miring
// HP diputar ke tegak saat bermain -> jeda otomatis
const onOrient = () => { if (portraitMQ.matches && game.state === "playing") setState("paused"); };
portraitMQ.addEventListener ? portraitMQ.addEventListener("change", onOrient) : portraitMQ.addListener(onOrient);

/* ---------------- SPAWN ---------------- */
// Jarak aman minimum = jarak yang ditempuh selama waktu satu lompatan penuh + waktu reaksi
function airTime() { return (2 * jumpVel()) / gravity(); }
function spawnX() { return W + 40 + game.speed * CONFIG.LOOKAHEAD; }

// Hitbox rintangan (Phantom: hanya badan & pangkal sayap, ekor tidak dihitung)
function obstacleHitbox(o) {
  if (o.type === "phantom") return { x: o.x + 28, y: o.y + 96, w: 92, h: 50 };
  return { x: o.x + 6, y: o.y + 6, w: o.w - 12, h: o.h - 8 };
}

function spawnPhantom(x) {
  const high = meters() > PHANTOM.HIGH_FROM_METERS && Math.random() < 0.4;
  const baseY = high ? PHANTOM.HIGH_Y : PHANTOM.LOW_Y;
  obstacles.push({ type: "phantom", x, y: baseY, baseY, w: PHANTOM.W, h: PHANTOM.H, phase: rand(0, 6), high });
  if (!game.phantomSeen) {
    game.phantomSeen = true;
    showBanner(high ? "Phantom! Jangan lompat" : "Phantom! Lompati");
  }
  // Koin: di bawah Phantom tinggi (hadiah tetap di tanah) / busur di atas Phantom rendah
  if (Math.random() < 0.5) {
    if (high) for (let i = 0; i < 4; i++) coins.push(makeCoin(x + 10 + i * 46, GROUND_Y - 60));
    else spawnCoins(x + 20, 110, "single");
  }
  const minGap = game.speed * airTime() + 320 + PHANTOM.W;
  game.nextSpawn = rand(minGap, minGap + game.speed * rand(0.4, 1.2));
}

function spawnObstacle() {
  const s = CONFIG.BOX;
  const x = spawnX();
  const level = meters();
  if (level > PHANTOM.FROM_METERS && Math.random() < (level > 500 ? 0.3 : 0.2)) { spawnPhantom(x); return; }
  const roll = Math.random();
  let pattern = "single";
  if (level > 250 && roll < 0.25) pattern = "double";       // dua kotak berdampingan
  else if (level > 600 && roll < 0.42) pattern = "tall";    // dua kotak bertumpuk

  const k = pattern === "tall" ? s * 0.85 : s; // ukuran kotak
  const boxes = { single: [[0, 1]], double: [[0, 1], [s - 2, 1]], tall: [[0, 1], [0, 2]] }[pattern]; // [geser x, tingkat]
  boxes.forEach(([dx, lv]) => obstacles.push({ x: x + dx, y: GROUND_Y - k * lv + (lv - 1) * 2, w: k, h: k }));
  const width = pattern === "double" ? s * 2 : k;

  // Koin: 45% kesempatan muncul
  if (Math.random() < 0.45) spawnCoins(x, width, pattern);

  // Jarak rintangan berikutnya: makin cepat, jarak minimum ikut membesar
  const minGap = game.speed * airTime() + 260 + width;
  const maxGap = minGap + game.speed * rand(0.4, 1.4);
  game.nextSpawn = rand(minGap, maxGap);
}

function spawnCoins(boxX, boxW, pattern) {
  const center = boxX + boxW / 2;
  const t = airTime();
  const span = game.speed * t; // panjang lintasan lompat horizontal
  const peak = (CONFIG.JUMP_VELOCITY ** 2) / (2 * CONFIG.GRAVITY); // tinggi maksimum lompatan
  if (Math.random() < 0.65) // busur 7 koin mengikuti lintasan lompatan di atas rintangan
    for (let i = 0, k; i < 7; i++) { k = i / 6; coins.push(makeCoin(center - span / 2 + k * span, GROUND_Y - (4 * peak * k * (1 - k) * 0.85 + 40) - 50)); }
  else // barisan 5 koin di tanah sebelum rintangan
    for (let i = 0; i < 5; i++) coins.push(makeCoin(boxX - span * 0.6 - 200 - i * 46, GROUND_Y - 60));
}

const makeCoin = (x, y) => ({ x, y, w: 30, h: 30, taken: false, phase: Math.random() * 6 });

/* ---------------- EFEK ---------------- */
function burst(x, y, color, count, speed = 220, life = 0.5, size = 4) {
  for (let i = 0; i < count; i++) {
    const a = rand(0, Math.PI * 2);
    const v = rand(speed * 0.3, speed);
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life, max: life, color, size: rand(size * 0.5, size) });
  }
}
// Efek Phantom: asap/aura mistis ungu-kebiruan + bulu hitam yang melayang & memudar ke atas
function spiritPoof(x, y) {
  for (let i = 0; i < 26; i++) { // gumpalan asap bercahaya
    const a = rand(0, Math.PI * 2), v = rand(20, 110);
    particles.push({ kind: "wisp", x: x + rand(-30, 30), y: y + rand(-20, 20),
      vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.5 - rand(40, 110),
      life: rand(0.8, 1.4), max: 1.4, size: rand(10, 22), grow: rand(18, 34),
      color: ["140,95,230", "95,140,235", "120,80,190"][Math.floor(Math.random() * 3)], scroll: 0.3 });
  }
  for (let i = 0; i < 18; i++) { // percikan cahaya kecil
    const a = rand(0, Math.PI * 2), v = rand(80, 240);
    particles.push({ kind: "spark", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
      life: rand(0.5, 0.9), max: 0.9, size: rand(1.5, 3), color: "220,200,255", scroll: 0.3 });
  }
  for (let i = 0; i < 9; i++) { // bulu hitam
    particles.push({ kind: "feather", x: x + rand(-40, 30), y: y + rand(-25, 20),
      vx: rand(-90, 50), vy: rand(-140, -40), life: rand(1.2, 1.8), max: 1.8,
      size: rand(9, 15), rot: rand(0, Math.PI * 2), spin: rand(-4, 4), sway: rand(0, 6), scroll: 0.3 });
  }
  particles.push({ kind: "ring", x, y, vx: 0, vy: 0, life: 0.55, max: 0.55, size: 20, scroll: 0.3 });
}

function dust(x, y, count = 6) {
  for (let i = 0; i < count; i++) {
    particles.push({ x: x + rand(-10, 10), y, vx: rand(-160, -40), vy: rand(-90, -20), life: 0.45, max: 0.45, color: "dust", size: rand(3, 7), drag: true });
  }
}

/* ---------------- UPDATE ---------------- */
function update(dt) {
  game.time += dt;

  // Partikel & teks tetap bergerak saat dying agar efek terlihat halus
  updateEffects(dt);
  if (game.state === "playing" || game.state === "dying") {
    for (const ex of explosions) ex.t += dt;
    explosions = explosions.filter((ex) => ex.t < 1); // hapus setelah animasi selesai
  }

  if (game.state === "dying") {
    game.deathTimer -= dt;
    if (game.deathTimer <= 0) showGameOver();
    return;
  }
  if (game.state !== "playing") return;

  // Kecepatan: makin lama bertahan, makin cepat (aturan di speed.js)
  game.runTime += dt;
  game.speed = HironoSpeed.speedAt(game.runTime);
  game.topMult = Math.max(game.topMult, game.speed / CONFIG.START_SPEED);
  const newLevel = HironoSpeed.levelAt(game.runTime);
  if (newLevel > game.level) {
    game.level = newLevel;
    game.flash = 1;
    showSpeedToast(game.level);
    Sound.speedUp();
    addShake(newLevel >= HironoSpeed.maxLevel() ? 8 : 4, 0.35);
  }
  game.flash = Math.max(0, game.flash - dt * 2.5);
  const dx = game.speed * dt;
  game.distance += dx;

  // Stage background
  const newStage = Math.floor(game.runTime / CONFIG.STAGE_SECONDS) % STAGES.length;
  if (newStage !== game.stage) {
    game.prevStage = game.stage;
    game.stage = newStage;
    game.stageBlend = 0;
    showBanner(`Stage ${newStage + 1}/${STAGES.length} · ${STAGES[newStage].name}`);
    Sound.stage();
  }
  game.stageBlend = Math.min(1, game.stageBlend + dt / CONFIG.STAGE_FADE);

  updateDino(dt);
  ghostTrail(dt);

  // Rintangan
  game.nextSpawn -= dx;
  if (game.nextSpawn <= 0) spawnObstacle();

  const hb = dinoHitbox();
  for (const ex of explosions) ex.x -= dx;
  dino.invuln = Math.max(0, dino.invuln - dt);
  let hitThisFrame = false;
  for (const o of obstacles) {
    o.x -= dx;
    if (o.type === "phantom") {
      o.x -= PHANTOM.FLY * dt;
      o.y = o.baseY + Math.sin(game.time * 4 + o.phase) * PHANTOM.BOB;
    }
    if (o.exploded) continue; // bom yang sudah meledak tidak bisa kena lagi
    const ob = obstacleHitbox(o);
    if (!hitThisFrame && dino.invuln <= 0 && aabb(hb, ob)) {
      hitThisFrame = true; // satu tabrakan = satu nyawa
      explodeObstacle(o);
      if (game.shield > 0) { breakShield(); continue; } // perisai menahan tabrakan
      if (hurt(o.type === "phantom" ? "phantom" : "box")) return;
    }
  }
  // Bersihkan setelah iterasi selesai (aman, tidak ada objek terlewat)
  obstacles = obstacles.filter((o) => !o.exploded && o.x + o.w > -50);

  // Koin
  const cb = { x: dino.x + dino.w * 0.12, y: dino.y + dino.h * 0.05, w: dino.w * 0.76, h: dino.h * 0.9 }; // area ambil koin lebih ramah
  const magnet = game.magnet, value = coinValue();
  const mx = dino.x + dino.w / 2, my = dino.y + dino.h / 2;
  for (const c of coins) {
    c.x -= dx;
    if (magnet && (c.pull || Math.hypot(mx - c.x, my - c.y) < CONFIG.MAGNET_RANGE)) { // magnet: koin terbang ke Hirono
      c.pull = true; const k = Math.min(1, dt * 9);
      c.x += (mx - c.x - 15) * k; c.y += (my - c.y - 15) * k;
    }
    if (!c.taken && aabb(cb, c)) {
      c.taken = true; // hanya dihitung sekali
      game.coins += value;
      Sound.coin();
      burst(c.x + c.w / 2, c.y + c.h / 2, "#ffd84a", 10, 240, 0.45, 4);
      burst(c.x + c.w / 2, c.y + c.h / 2, "#fff6c2", 5, 150, 0.35, 3);
      floatTexts.push({ x: c.x + c.w / 2, y: c.y, text: "+" + value, life: 0.7 });
      replay(ui.coinPill, "bump");
    }
  }
  coins = coins.filter((c) => !c.taken && c.x + c.w > -50);

  updateHud();
}

function updateDino(dt) {
  dino.buffer = Math.max(0, dino.buffer - dt);
  dino.coyote = dino.onGround ? CONFIG.COYOTE_TIME : Math.max(0, dino.coyote - dt);

  if (dino.onGround) dino.jumpsRemaining = dino.maxJumps;
  // Lompatan kedua di udara (hanya jika sudah beli Lompat Ganda)
  if (dino.buffer > 0 && dino.coyote <= 0 && !dino.onGround && dino.jumpsRemaining > 0) {
    if (dino.jumpsRemaining === dino.maxJumps) dino.jumpsRemaining--; // jatuh dari tepi: lompatan pertama dianggap terpakai
    if (dino.jumpsRemaining > 0) {
      dino.jumpsRemaining--;
      dino.vy = -CONFIG.DOUBLE_JUMP_VELOCITY * jumpSnap();
      dino.buffer = 0;
      dino.squash = -0.2;
      Sound.tone(480, 0.14, "square", 0.08, 900);
      burst(dino.x + dino.w * 0.45, dino.y + dino.h, "#ffffff", 8, 160, 0.35, 4);
    }
  }
  // Lompat (dengan buffer & coyote time agar terasa responsif)
  if (dino.buffer > 0 && dino.coyote > 0) {
    dino.jumpsRemaining = dino.maxJumps - 1;
    dino.vy = -jumpVel();
    dino.onGround = false;
    dino.coyote = 0;
    dino.buffer = 0;
    dino.squash = -0.18; // memanjang
    Sound.jump();
    if (!Skin.get().ghost) dust(dino.x + dino.w * 0.4, GROUND_Y, 5);
  }

  // Gravitasi (lebih berat saat turun agar tidak "melayang")
  const g = dino.vy > 0 ? gravity() * 1.25 : gravity();
  dino.vy += g * dt;
  dino.y += dino.vy * dt;

  const floor = GROUND_Y - dino.h;
  if (dino.y >= floor) {
    if (!dino.onGround) {
      dino.squash = 0.22; // gepeng saat mendarat
      if (!Skin.get().ghost) dust(dino.x + dino.w * 0.4, GROUND_Y, 8);
    }
    dino.y = floor;
    dino.vy = 0;
    dino.onGround = true;
    dino.jumpsRemaining = dino.maxJumps;
  }

  // Kembalikan squash ke normal secara halus
  dino.squash += (0 - dino.squash) * Math.min(1, dt * 12);

  // Animasi lari: makin cepat lari, makin cepat ganti frame
  if (dino.onGround) {
    dino.frameTime += dt * Math.min(3.6, game.speed / CONFIG.START_SPEED); // kaki ikut makin cepat
    if (dino.frameTime > 0.14) {
      dino.frameTime = 0;
      dino.frame = (dino.frame + 1) % 12;
      if (dino.frame % 2 === 0 && Math.random() < 0.5 && !Skin.get().ghost) dust(dino.x + dino.w * 0.3, GROUND_Y, 1);
    }
  }
}

function updateEffects(dt) {
  for (const p of particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === "wisp") { p.vx *= 1 - 2 * dt; p.vy -= 30 * dt; p.size += p.grow * dt; }      // melayang naik & mengembang
    else if (p.kind === "spark") { p.vx *= 1 - 3 * dt; p.vy *= 1 - 3 * dt; p.vy -= 20 * dt; }
    else if (p.kind === "feather") { p.vx *= 1 - 1.5 * dt; p.vy = p.vy * (1 - 2 * dt) - 25 * dt; p.rot += p.spin * dt; p.x += Math.sin(game.time * 5 + p.sway) * 40 * dt; }
    else if (p.kind === "ring") { p.size += 260 * dt; }
    else p.vy += (p.drag ? 100 : 700) * dt;
    if (game.state === "playing" && (p.drag || p.scroll)) p.x -= game.speed * dt * (p.scroll || 0.3);
  }
  particles = particles.filter((p) => p.life > 0);
  if (particles.length > 300) particles.splice(0, particles.length - 300);
  for (const f of floatTexts) { f.life -= dt; f.y -= 60 * dt; }
  floatTexts = floatTexts.filter((f) => f.life > 0);
  if (game.shakeTime > 0) game.shakeTime = Math.max(0, game.shakeTime - dt);
}

// Kamera bergetar selama `dur` detik (default 1 detik), lalu berhenti.
function addShake(mag, dur = 1) {
  if (dur > game.shakeTime) { game.shakeTime = dur; game.shakeDur = dur; }
  game.shakeMag = Math.max(game.shakeMag, mag);
}

// Kekuatan getar saat ini: penuh di awal, mengecil sampai 0 saat waktu habis.
function shakeAmount() {
  if (game.shakeTime <= 0) return 0;
  return game.shakeMag * (game.shakeTime / game.shakeDur);
}

// Bom/kotak meledak: sprite langsung disembunyikan, hanya efek ledakan yang tampil
function explodeObstacle(o) {
  if (o.exploded) return; // tidak bisa meledak dua kali
  o.exploded = true;
  const hb = obstacleHitbox(o);
  const cx = hb.x + hb.w / 2, cy = hb.y + hb.h / 2;
  if (o.type === "phantom") { // hantu: tidak meledak, tetapi buyar menjadi asap gaib & bulu
    spiritPoof(cx, cy);
    Sound.phantom();
    return;
  }
  explosions.push({ x: cx, y: cy, t: 0 });
  burst(cx, cy, "#ff7a2a", 18, 320, 0.7, 5);
  Sound.explode();
}

// Perisai pecah: rintangan hancur, nyawa aman, kebal sebentar
function breakShield() {
  game.shield--;
  Shop.lv.shield = 0; Shop.save(); // perisai terpakai: sisa permainannya hangus, harus beli lagi
  dino.invuln = 0.9;
  Sound.shield();
  addShake(4, 0.35);
  burst(dino.x + dino.w / 2, dino.y + dino.h / 2, "#8fe6ff", 26, 340, 0.6, 5);
  floatTexts.push({ x: dino.x + dino.w / 2, y: dino.y - 14, text: "PERISAI PECAH!", life: 1 });
  updateHearts();
}

// Kurangi satu nyawa. Mengembalikan true jika game over.
function hurt(cause) {
  game.lives = Math.max(0, game.lives - 1);
  updateHearts();
  if (game.lives <= 0) { die(cause); return true; }
  dino.invuln = CONFIG.INVULN_TIME;
  addShake(cause === "phantom" ? 5 : 8, cause === "phantom" ? 0.6 : 1);
  return false;
}

function die(cause) {
  game.state = "dying";
  game.deathTimer = cause === "phantom" ? 1.4 : 1.1;
  dino.visible = false;
  const cx = dino.x + dino.w / 2, cy = dino.y + dino.h / 2;
  if (cause === "phantom") { // dibawa hantu: Hirono lenyap dalam asap gaib
    addShake(6, 0.6);
    spiritPoof(cx, cy); spiritPoof(cx, cy - 30);
  } else {
    addShake(14, 1);
    explosions.push({ x: cx, y: cy, t: 0 });
    burst(cx, cy, "#ff7a2a", 24, 380, 0.8, 6);
  }
  Sound.lose();
}

function showGameOver() {
  const score = meters();
  const isRecord = score > game.best;
  if (isRecord) {
    game.best = score;
    localStorage.setItem(bestKey(Mode.id), String(score));
  }
  ui.finalScore.textContent = score;
  ui.finalCoin.textContent = game.coins;
  Shop.wallet += game.coins; Shop.save(); renderShop();
  ui.shopMsg.textContent = `+${game.coins} koin masuk dompet. Kumpulkan untuk membeli upgrade!`;
  ui.finalBest.textContent = game.best;
  const fm = $("final-mode"), mm = HironoSpeed.getMode();
  if (fm) { fm.textContent = `MODE ${mm.name} · x${mm.start}`; fm.className = "final-mode m-" + mm.id; }
  ui.finalTime.textContent = formatTime(game.runTime);
  ui.finalLevel.textContent = "x" + game.topMult.toFixed(1);
  ui.finalStage.textContent = Math.min(STAGES.length, Math.floor(game.runTime / CONFIG.STAGE_SECONDS) + 1) + "/" + STAGES.length;
  ui.newRecord.classList.toggle("hidden", !isRecord);
  updateHud(true);
  setState("over");
}

/* ---------------- HUD ---------------- */
let lastHud = { s: -1, c: -1, m: "", l: -1 };
function updateHud(force) {
  const s = meters();
  if (force || s !== lastHud.s) { ui.score.textContent = s; lastHud.s = s; }
  if (force || game.coins !== lastHud.c) { ui.coin.textContent = game.coins; lastHud.c = game.coins; }
  ui.hudBest.textContent = Math.max(game.best, s);
  const mult = (game.speed / CONFIG.START_SPEED).toFixed(1);
  if (force || mult !== lastHud.m) { ui.speed.textContent = "x" + mult; lastHud.m = mult; }
  const isMax = game.level >= HironoSpeed.maxLevel();
  if (force || game.level !== lastHud.l) { ui.speedLevel.textContent = isMax ? "MAKS" : "LV " + game.level; lastHud.l = game.level; }
  const r = HironoSpeed.speedRatio(game.speed);
  ui.speedFill.style.width = (r * 100).toFixed(1) + "%";
  ui.speedPill.classList.toggle("hot", r > 0.5);
  ui.speedPill.classList.toggle("max", isMax);
}

function formatTime(sec) {
  const t = Math.floor(sec);
  return Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0");
}

function showSpeedToast(level) {
  const mult = (1 + (level - 1) * HironoSpeed.SPEED.LEVEL_STEP).toFixed(1);
  ui.speedToast.innerHTML = level >= HironoSpeed.maxLevel()
    ? "🔥 KECEPATAN MAKSIMUM! <span>x" + mult + "</span>"
    : "⚡ KECEPATAN NAIK! <span>x" + mult + "</span>";
  replay(ui.speedToast, "show");
  replay(ui.speedPill, "bump");
}
// Ulang animasi CSS: hapus kelas, paksa browser menghitung ulang, pasang lagi
function replay(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }

function updateHearts() {
  ui.hearts.innerHTML = range(game.maxLives).map((i) => `<span class="heart${i <= game.lives ? "" : " lost"}"></span>`).join("")
    + (game.shield > 0 ? '<span class="shield-ico" title="Perisai">🛡️</span>' : "");
}

function showBanner(text) {
  ui.banner.textContent = text;
  replay(ui.banner, "show");
}

/* ---------------- RENDER ---------------- */
// Campur dua warna hex (#rrggbb) sebanyak t (0..1)
function lerpColor(a, b, t) {
  const ch = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return `rgb(${[0, 1, 2].map((i) => Math.round(ch(a, i) + (ch(b, i) - ch(a, i)) * t))})`;
}
function stageColor(key, i) {
  const a = STAGES[game.prevStage][key], b = STAGES[game.stage][key];
  return i === undefined ? lerpColor(a, b, game.stageBlend) : lerpColor(a[i], b[i], game.stageBlend);
}

function render() {
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  const sh = shakeAmount();
  if (sh > 0) ctx.translate(rand(-sh, sh), rand(-sh, sh));

  const scroll = game.distance;

  // 1. Langit
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, stageColor("sky", 0));
  sky.addColorStop(1, stageColor("sky", 1));
  ctx.fillStyle = sky;
  ctx.fillRect(-20, -20, W + 40, H + 40);

  // 2. Background gambar per stage (parallax lambat, crossfade saat ganti stage)
  drawBg(IMG.bgs[STAGES[game.prevStage].bg], 1, scroll);
  if (game.stage !== game.prevStage) drawBg(IMG.bgs[STAGES[game.stage].bg], game.stageBlend, scroll);
  ctx.globalAlpha = 1 - game.stageBlend;
  ctx.fillStyle = STAGES[game.prevStage].tint; ctx.fillRect(0, 0, W, GROUND_Y);
  ctx.globalAlpha = game.stageBlend;
  ctx.fillStyle = STAGES[game.stage].tint; ctx.fillRect(0, 0, W, GROUND_Y);
  ctx.globalAlpha = 1;
  // Gradasi gelap atas & bawah agar HUD dan karakter lebih menonjol
  const vig = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  vig.addColorStop(0, "rgba(0,0,0,0.35)");
  vig.addColorStop(0.25, "rgba(0,0,0,0)");
  vig.addColorStop(0.8, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(0,0,0,0.28)");
  ctx.fillStyle = vig; ctx.fillRect(0, 0, W, GROUND_Y);

  // 3. Cuaca per stage (crossfade saat ganti stage)
  if (game.stage !== game.prevStage) drawWeather(STAGES[game.prevStage].weather, 1 - game.stageBlend, scroll);
  drawWeather(STAGES[game.stage].weather, game.stage !== game.prevStage ? game.stageBlend : 1, scroll);

  // 4. Garis kecepatan (makin cepat makin banyak & terang)
  drawSpeedLines(scroll);

  // 5. Tanah
  ctx.fillStyle = stageColor("ground");
  ctx.fillRect(-20, GROUND_Y, W + 40, H - GROUND_Y + 20);
  ctx.fillStyle = stageColor("groundTop");
  ctx.fillRect(-20, GROUND_Y, W + 40, 10);
  ctx.fillStyle = "rgba(0,0,0,0.12)";
  const step = 60, gOff = -(scroll % step);
  for (let x = gOff; x < W + step; x += step) {
    ctx.fillRect(x, GROUND_Y + 26, 22, 4);
    ctx.fillRect(x + 30, GROUND_Y + 52, 14, 4);
  }

  // 6. Koin (animasi sprite + mengambang)
  if (ready(IMG.coin)) {
    const frame = Math.floor(game.time * 10) % 5;
    for (const c of coins) {
      const bob = Math.sin(game.time * 5 + c.phase) * 4;
      ctx.save();
      ctx.shadowColor = "rgba(255,210,60,0.8)";
      ctx.shadowBlur = 12;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(IMG.coin, frame * 16, 0, 16, 16, c.x, c.y + bob, c.w, c.h);
      ctx.restore();
    }
  }

  // 7. Rintangan
  for (const o of obstacles) {
    if (o.exploded) continue; // bom yang meledak tidak digambar
    if (o.type === "phantom") { drawPhantom(o); continue; }
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    ctx.beginPath(); ctx.ellipse(o.x + o.w / 2, GROUND_Y + 4, o.w * 0.55, 6, 0, 0, Math.PI * 2); ctx.fill();
    if (ready(IMG.box)) ctx.drawImage(IMG.box, o.x, o.y, o.w, o.h);
    else { ctx.fillStyle = "#e5483b"; ctx.fillRect(o.x, o.y, o.w, o.h); }
  }

  // 7b. Tanda "!" untuk rintangan yang segera masuk layar
  drawIncoming();

  // 8. Dino
  // Kedip saat kebal, tetap terlihat jelas (tidak pernah hilang total)
  if (dino.visible) {
    // Bayangan jejak (afterimage) muncul saat sudah cepat
    const ratio = HironoSpeed.speedRatio(game.speed);
    if (game.state !== "menu" && ratio > 0.3) {
      for (let k = 3; k >= 1; k--) {
        ctx.save();
        ctx.globalAlpha = 0.1 * (4 - k) * ratio;
        ctx.translate(-k * 16 * ratio, 0);
        drawDino(true);
        ctx.restore();
      }
    }
    if (dino.invuln > 0) ctx.globalAlpha = Math.floor(dino.invuln * 12) % 2 ? 0.4 : 1;
    drawDino();
    ctx.globalAlpha = 1;
  }

  // 9. Partikel
  for (const p of particles) {
    const k = clamp(p.life / p.max, 0, 1);
    if (p.kind) { drawSpiritParticle(p, k); continue; }
    ctx.globalAlpha = k;
    ctx.fillStyle = p.color === "dust" ? stageColor("groundTop") : p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 10. Ledakan (sprite 12 frame)
  if (ready(IMG.explode)) {
    for (const ex of explosions) {
      const f = Math.min(11, Math.floor(ex.t * 12));
      const size = 230;
      ctx.drawImage(IMG.explode, f * 128, 0, 128, 128, ex.x - size / 2, ex.y - size / 2 - 20, size, size);
    }
  }

  // 11. Teks melayang "+1"
  ctx.font = "20px Bungee, Impact, sans-serif";
  ctx.textAlign = "center";
  for (const f of floatTexts) {
    ctx.globalAlpha = clamp(f.life / 0.7, 0, 1);
    ctx.fillStyle = "#2b1a12"; ctx.fillText(f.text, f.x + 2, f.y + 2);
    ctx.fillStyle = "#ffd84a"; ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;

  // Kilatan saat naik level kecepatan
  if (game.flash > 0) {
    ctx.globalAlpha = game.flash * 0.35;
    ctx.fillStyle = "#fff3c4";
    ctx.fillRect(-20, -20, W + 40, H + 40);
    ctx.globalAlpha = 1;
  }

  // Debug hitbox: tambahkan ?debug di URL
  if (DEBUG) {
    ctx.strokeStyle = "lime"; const hb = dinoHitbox(); ctx.strokeRect(hb.x, hb.y, hb.w, hb.h);
    ctx.strokeStyle = "red"; for (const o of obstacles) if (!o.exploded) { const b = obstacleHitbox(o); ctx.strokeRect(b.x, b.y, b.w, b.h); }
    ctx.strokeStyle = "yellow"; for (const c of coins) ctx.strokeRect(c.x, c.y, c.w, c.h);
  }
}
const DEBUG = location.search.includes("debug");

function drawDino(ghost = false) {
  // Bayangan (mengecil saat di udara)
  if (!ghost) {
    const airH = GROUND_Y - (dino.y + dino.h);
    const sh = clamp(1 - airH / 250, 0.3, 1);
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.beginPath(); ctx.ellipse(dino.x + dino.w * 0.5, GROUND_Y + 4, dino.w * 0.36 * sh, 7 * sh, 0, 0, Math.PI * 2); ctx.fill();
  }

  const sk = Skin.get();
  if (sk.ghost) { drawGhost(sk, ghost); return; }
  const frame = dino.onGround ? dino.frame % 4 : 0; // pose langkah lebar saat melompat
  const alt = sk.frames && ready(sk.frames[frame]) ? sk.frames[frame] : null; // skin belum termuat -> gambar asli dulu
  const img = alt || IMG.run[frame];
  if (!ready(img)) return;
  const sx = 1 + dino.squash, sy = 1 - dino.squash;
  // skala sama dengan run1-4 (264x389): 1 px gambar skin = 1 px gambar asli
  const w = dino.w * sx * (img.naturalWidth / 264), h = dino.h * sy * (img.naturalHeight / 389);
  ctx.save();
  // naik-turun tubuh (Prison: rendah saat menapak, tinggi saat lewat tengah). Skin lain sudah punya ayunan
  // sendiri di gambarnya & kakinya selalu di dasar gambar, jadi tidak perlu.
  const bob = dino.onGround ? (alt ? 0 : [3, -3][frame % 2]) : 0;
  // turunkan sedikit supaya kaki menapak di jalur tanah, bukan melayang di atasnya
  const sink = dino.onGround ? (alt ? 4 : 5) : 0;
  const lean = dino.onGround ? [0.07, 0.03][frame % 2] : 0; // badan condong ke depan
  ctx.translate(dino.x + dino.w / 2, dino.y + dino.h + bob + sink); // pivot di kaki
  ctx.rotate(lean);
  if (!dino.onGround) ctx.rotate(clamp(dino.vy / 4000, -0.12, 0.15));
  ctx.drawImage(img, -w / 2, -h, w, h);
  ctx.restore();
  if (!ghost && game.shield > 0 && game.state !== "menu") drawShield();
}

/* Skin HANTU MERAH: tidak berlari, melayang di atas tanah.
   - mengapung naik-turun pelan & bergoyang, frame berganti lambat (jubah berkibar)
   - bayangan samar di tanah, tidak ada debu langkah; di belakangnya keluar asap merah
   - hitbox & lompatan sama dengan skin lain (adil), hanya tampilannya yang berbeda */
const GHOST = { HOVER: 16, FLOAT: 7, FLOAT_SPEED: 2.6, SWAY: 0.05, FRAME_SPEED: 5, ALPHA: 0.93 };
function drawGhost(sk, afterimage) {
  const t = game.time, frame = Math.floor(t * GHOST.FRAME_SPEED) % 4;
  const img = ready(sk.frames[frame]) ? sk.frames[frame] : IMG.run[0];
  if (!ready(img)) return;
  const float = Math.sin(t * GHOST.FLOAT_SPEED) * GHOST.FLOAT;
  const lift = GHOST.HOVER + float; // jarak melayang dari tanah
  if (!afterimage) { // bayangan samar, mengecil saat lebih tinggi
    const airH = GROUND_Y - (dino.y + dino.h) + lift;
    const sh = clamp(1 - airH / 250, 0.25, 0.85);
    ctx.fillStyle = "rgba(60,0,10,0.16)";
    ctx.beginPath(); ctx.ellipse(dino.x + dino.w * 0.5, GROUND_Y + 4, dino.w * 0.32 * sh, 6 * sh, 0, 0, Math.PI * 2); ctx.fill();
  }
  const sx = 1 + dino.squash * 0.5, sy = 1 - dino.squash * 0.5;
  const w = dino.w * sx * (img.naturalWidth / 264), h = dino.h * sy * (img.naturalHeight / 389);
  ctx.save();
  ctx.globalAlpha *= GHOST.ALPHA;
  ctx.translate(dino.x + dino.w / 2, dino.y + dino.h - lift);
  ctx.rotate(Math.sin(t * 1.7) * GHOST.SWAY + (dino.onGround ? 0.04 : clamp(dino.vy / 5000, -0.1, 0.12)));
  ctx.drawImage(img, -w / 2, -h, w, h);
  ctx.restore();
  if (!afterimage && game.shield > 0 && game.state !== "menu") drawShield();
}
// Asap merah tipis yang tertinggal di belakang hantu
function ghostTrail(dt) {
  if (!Skin.get().ghost || !dino.visible) return;
  game.ghostT = (game.ghostT || 0) + dt;
  if (game.ghostT < 0.045) return;
  game.ghostT = 0;
  particles.push({ kind: "wisp", x: dino.x + dino.w * rand(0.25, 0.55), y: dino.y + dino.h * rand(0.65, 0.95) - GHOST.HOVER,
    vx: rand(-90, -40), vy: rand(-30, 5), life: rand(0.45, 0.7), max: 0.7, size: rand(5, 9), grow: rand(10, 18),
    color: ["190,40,55", "120,20,35", "230,150,160"][Math.floor(Math.random() * 3)], scroll: 0.3 });
}

// Gelembung perisai di sekeliling Hirono
function drawShield() {
  const cx = dino.x + dino.w / 2, cy = dino.y + dino.h / 2, r = dino.h * 0.62 + Math.sin(game.time * 6) * 2;
  const g = ctx.createRadialGradient(cx, cy, r * 0.55, cx, cy, r);
  g.addColorStop(0, "rgba(79,210,255,0)"); g.addColorStop(0.85, "rgba(79,210,255,0.25)"); g.addColorStop(1, "rgba(200,245,255,0.7)");
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
}

function drawSpiritParticle(p, k) {
  ctx.save();
  if (p.kind === "wisp") {
    // asap berwarna (terlihat di latar terang) + inti bercahaya (terlihat di latar gelap)
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
    g.addColorStop(0, `rgba(${p.color},${0.6 * k})`);
    g.addColorStop(0.55, `rgba(${p.color},${0.3 * k})`);
    g.addColorStop(1, `rgba(${p.color},0)`);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = `rgba(230,215,255,${0.25 * k})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size * 0.35, 0, Math.PI * 2); ctx.fill();
  } else if (p.kind === "spark") {
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = `rgba(${p.color},${k})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  } else if (p.kind === "feather") {
    ctx.globalAlpha = Math.min(1, k * 1.6);
    ctx.translate(p.x, p.y); ctx.rotate(p.rot);
    const s = p.size;
    ctx.fillStyle = "#16121f";
    ctx.beginPath(); // helai bulu: daun runcing
    ctx.moveTo(-s, 0);
    ctx.quadraticCurveTo(-s * 0.2, -s * 0.42, s, 0);
    ctx.quadraticCurveTo(-s * 0.2, s * 0.42, -s, 0);
    ctx.fill();
    ctx.strokeStyle = "rgba(150,120,220,0.7)"; ctx.lineWidth = 1; // tulang bulu berkilau ungu
    ctx.beginPath(); ctx.moveTo(-s * 1.2, 0); ctx.lineTo(s * 0.9, 0); ctx.stroke();
  } else if (p.kind === "ring") {
    ctx.strokeStyle = `rgba(190,160,255,${0.6 * k})`;
    ctx.lineWidth = 6 * k + 1;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, p.size, p.size * 0.7, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

function drawPhantom(o) {
  // Bayangan di tanah (makin tinggi makin kecil & pudar) supaya mudah menilai tingginya
  const sh = o.high ? 0.55 : 0.85;
  ctx.fillStyle = `rgba(0,0,0,${0.16 * sh})`;
  ctx.beginPath(); ctx.ellipse(o.x + 80, GROUND_Y + 4, 70 * sh, 7 * sh, 0, 0, Math.PI * 2); ctx.fill();
  const img = IMG.phantom[PHANTOM_SEQ[Math.floor((game.time * 14 + o.phase) % PHANTOM_SEQ.length)]];
  if (ready(img)) ctx.drawImage(img, o.x, o.y, o.w, o.h);
  else { ctx.fillStyle = "#3b4a8a"; const b = obstacleHitbox(o); ctx.fillRect(b.x, b.y, b.w, b.h); }
}

// Gambar latar dipasang berulang & dicerminkan bergantian agar sambungannya mulus
function drawBg(img, alpha, scroll) {
  if (!img || !ready(img) || alpha <= 0) return;
  const bh = GROUND_Y + 30;
  const bw = bh * (img.naturalWidth / img.naturalHeight);
  const off = -((scroll * CONFIG.BG_PARALLAX) % (bw * 2));
  ctx.globalAlpha = alpha;
  let i = 0;
  for (let x = off; x < W; x += bw, i++) {
    if (i % 2) {
      ctx.save(); ctx.translate(x + bw, 0); ctx.scale(-1, 1);
      ctx.drawImage(img, 0, 0, bw + 1, bh);
      ctx.restore();
    } else ctx.drawImage(img, x, 0, bw + 1, bh);
  }
  ctx.globalAlpha = 1;
}

function drawWeather(type, alpha, scroll) {
  if (!type || alpha <= 0.01) return;
  const t = game.time, wrapW = W + 60, wrapH = GROUND_Y + 40;
  const wx = (x) => ((x % wrapW) + wrapW) % wrapW - 30;
  const wy = (y) => ((y % wrapH) + wrapH) % wrapH - 40;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (type === "rain") {
    ctx.strokeStyle = "rgba(190,210,235,0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const d of weather) {
      const x = wx(d.x - scroll * 0.4 - t * 120), y = wy(d.y + t * 850 * d.v);
      ctx.moveTo(x, y); ctx.lineTo(x - 8, y + d.l);
    }
    ctx.stroke();
  } else if (type === "snow") {
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    for (const d of weather) {
      const x = wx(d.x - scroll * 0.25 + Math.sin(t * 1.5 + d.p) * 20), y = wy(d.y + t * 70 * d.v);
      ctx.beginPath(); ctx.arc(x, y, 2.2 * d.s, 0, Math.PI * 2); ctx.fill();
    }
  } else if (type === "petals" || type === "leaves") {
    ctx.fillStyle = type === "petals" ? "rgba(255,170,210,0.9)" : "rgba(120,190,80,0.85)";
    for (let i = 0; i < weather.length; i += 2) {
      const d = weather[i];
      const x = wx(d.x - scroll * 0.3 - t * 40 + Math.sin(t * 2 + d.p) * 25), y = wy(d.y + t * 60 * d.v);
      ctx.save(); ctx.translate(x, y); ctx.rotate(t * 2 * d.v + d.p);
      ctx.beginPath(); ctx.ellipse(0, 0, 6 * d.s, 3 * d.s, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  } else if (type === "fireflies") {
    for (let i = 0; i < weather.length; i += 3) {
      const d = weather[i];
      const x = wx(d.x - scroll * 0.15 + Math.sin(t * 0.8 + d.p) * 30);
      const y = 200 + ((d.y + Math.cos(t * 0.9 + d.p) * 20) % (GROUND_Y - 220));
      const glow = 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + d.p));
      ctx.globalAlpha = alpha * glow;
      ctx.fillStyle = "rgba(255,225,120,0.25)";
      ctx.beginPath(); ctx.arc(x, y, 8 * d.s, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff2a8";
      ctx.beginPath(); ctx.arc(x, y, 2.2 * d.s, 0, Math.PI * 2); ctx.fill();
    }
  } else if (type === "dust") {
    ctx.fillStyle = "rgba(255,245,220,0.35)";
    for (let i = 0; i < weather.length; i += 3) {
      const d = weather[i];
      const x = wx(d.x - scroll * 0.6 - t * 30), y = wy(d.y + Math.sin(t + d.p) * 15);
      ctx.beginPath(); ctx.arc(x, y, 1.6 * d.s, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

// Segitiga peringatan di tepi kanan untuk rintangan yang belum terlihat
function drawIncoming() {
  if (game.state !== "playing") return;
  const pulse = 0.65 + 0.35 * Math.sin(game.time * 18);
  const shown = new Set();
  for (const o of obstacles) {
    if (o.exploded || o.x <= W - 10) continue;
    const b = obstacleHitbox(o);
    const y = clamp(b.y + b.h / 2, 60, GROUND_Y - 20);
    const key = Math.round(y / 40);
    if (shown.has(key)) continue;
    shown.add(key);
    const x = W - 34;
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.fillStyle = o.type === "phantom" ? (o.high ? "#7fb4ff" : "#ffb347") : "#ff4b3e";
    ctx.beginPath(); ctx.moveTo(x, y - 18); ctx.lineTo(x + 20, y + 14); ctx.lineTo(x - 20, y + 14); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#2b1a12"; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = "#2b1a12";
    ctx.font = "20px Bungee, Impact, sans-serif"; ctx.textAlign = "center";
    ctx.fillText("!", x, y + 11);
    ctx.restore();
  }
}

function drawSpeedLines(scroll) {
  if (game.state === "menu") return;
  const ratio = HironoSpeed.speedRatio(game.speed);
  if (ratio < 0.15) return;
  const n = Math.floor(6 + ratio * 22);
  ctx.fillStyle = STAGES[game.stage].lines || "#ffffff";
  for (let i = 0; i < n; i++) {
    const seed = (i * 9301 + 49297) % 233280 / 233280;
    const len = 80 + seed * 220 * ratio;
    const y = 40 + ((i * 137.5) % (GROUND_Y - 60));
    const span = W + len + 200;
    const x = W + 100 - ((scroll * (1.2 + seed) + seed * span) % span);
    ctx.globalAlpha = (0.12 + 0.28 * seed) * ratio;
    ctx.fillRect(x, y, len, 3);
  }
  ctx.globalAlpha = 1;
}

/* ---------------- GAME LOOP ---------------- */
let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000); // batasi dt agar tidak "lompat" setelah lag
  lastTime = now;
  Music.update(dt);
  if (game.state === "menu") {
    // Latar menu tetap bergerak pelan agar hidup
    game.time += dt;
    game.distance += 120 * dt;
    dino.frameTime += dt;
    if (dino.frameTime > 0.15) { dino.frameTime = 0; dino.frame = (dino.frame + 1) % 12; }
  } else {
    update(dt);
  }
  render();
  requestAnimationFrame(loop);
}

/* ---------------- MULAI ---------------- */
resize();
resetWorld();
setState("menu");
requestAnimationFrame(loop);

/* ---------------- TAMPILAN TOKO UPGRADE ---------------- */
function renderShop() {
  ui.wallet.textContent = Shop.wallet;
  if (shopTab === "skin") renderSkins();
  $("shop-list").innerHTML = UPGRADES.map((u) => {
    const lv = Shop.has(u.id), price = priceOf(u);
    const full = u.games ? lv > 0 : lv >= u.max; // upgrade sementara tidak bisa dibeli selagi masih aktif
    const info = u.games ? (lv ? ` <small>sisa ${lv} game</small>` : "") : u.max > 1 ? ` <small>${lv}/${u.max}</small>` : "";
    const btn = !full ? `<span class="coin-icon"></span> ${price}` : u.games ? "✔ AKTIF" : u.max > 1 ? "✔ MAKS" : "✔ DIMILIKI";
    return `<div class="upg${full ? " owned" : ""}"><span class="upg-ico">${u.icon}</span>
      <span class="upg-txt"><b>${u.name}${info}</b><small>${u.desc}</small></span>
      <button type="button" class="upg-btn${!full && Shop.wallet < price ? " poor" : ""}" data-id="${u.id}" ${full ? "disabled" : ""}>${btn}</button></div>`;
  }).join("");
}
$("shop-list").addEventListener("click", (e) => {
  const b = e.target.closest(".upg-btn"); if (!b) return;
  e.stopPropagation(); b.blur();
  const u = UPGRADES.find((x) => x.id === b.dataset.id), price = priceOf(u);
  if (Shop.wallet < price) { ui.shopMsg.textContent = `Koin kurang ${price - Shop.wallet} lagi untuk ${u.name}!`; return; }
  Shop.wallet -= price; Shop.lv[u.id] = u.games || Shop.has(u.id) + 1; Shop.save();
  Sound.init(); Sound.coin();
  ui.shopMsg.textContent = `${u.name} berhasil dibeli! 🎉` + (u.games ? ` Berlaku ${u.games} permainan.` : "");
  resetWorld(); renderShop(); renderMode();
});
renderShop();

// Hirono di judul menu ikut berlari (memakai skin yang dipilih)
let titleFrame = 0;
setInterval(() => {
  titleFrame = (titleFrame + 1) % 4;
  const sk = Skin.get();
  const el = document.querySelector(".title-hirono");
  el.style.backgroundImage = `url(${(sk.frames || IMG.run)[titleFrame].src})`;
  el.classList.toggle("ghost", !!sk.ghost);
}, 150);

/* ---------------- TOKO SKIN ---------------- */
function renderSkins() {
  $("skin-grid").innerHTML = SKINS.map((k) => {
    const own = Skin.owned.has(k.id), on = Skin.id === k.id;
    const btn = on ? "✔ DIPAKAI" : own ? "PAKAI" : `<span class="coin-icon"></span> ${k.price}`;
    const pic = (k.frames ? k.frames[0] : IMG.run[0]).src;
    return `<div class="skin${on ? " on" : ""}"><img src="${pic}" alt="${k.name}" draggable="false"><b>${k.name}</b>
      <button type="button" class="skin-btn${own ? " own" : ""}${!own && Shop.wallet < k.price ? " poor" : ""}" data-id="${k.id}" ${on ? "disabled" : ""}>${btn}</button></div>`;
  }).join("");
}
function showShopTab(t) {
  shopTab = t;
  document.querySelectorAll(".shop-tab").forEach((b) => b.classList.toggle("on", b.dataset.tab === t));
  $("shop-list").classList.toggle("hidden", t !== "upg");
  $("skin-grid").classList.toggle("hidden", t !== "skin");
  if (t === "skin") renderSkins();
}
document.querySelectorAll(".shop-tab").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); b.blur(); showShopTab(b.dataset.tab); }));
$("skin-grid").addEventListener("click", (e) => {
  const b = e.target.closest(".skin-btn"); if (!b) return;
  e.stopPropagation(); b.blur(); Sound.init();
  const k = SKINS.find((x) => x.id === b.dataset.id);
  if (!Skin.owned.has(k.id)) {
    if (Shop.wallet < k.price) { ui.shopMsg.textContent = `Koin kurang ${k.price - Shop.wallet} lagi untuk skin ${k.name}!`; return; }
    Shop.wallet -= k.price; Shop.save(); Skin.owned.add(k.id);
    ui.shopMsg.textContent = `Skin ${k.name} terbeli & dipakai! 🎉`;
  } else ui.shopMsg.textContent = `Skin ${k.name} dipakai.`;
  Sound.coin();
  Skin.id = k.id; Skin.save();
  renderShop(); renderSkins();
});

/* ---------------- PEMILIH MODE (menu) ---------------- */
function renderMode() {
  const m = HironoSpeed.getMode();
  document.querySelectorAll(".mode-btn").forEach((b) => {
    const on = b.dataset.mode === Mode.id;
    (b.querySelector("em") || b.appendChild(document.createElement("em"))).textContent = `🪙x${COIN_MULT[b.dataset.mode] * (1 + Shop.has("coin2"))}`;
    b.classList.toggle("on", on);
    b.setAttribute("aria-checked", on ? "true" : "false");
  });
  $("mode-desc").textContent = `${m.desc} · Koin x${coinValue()}`;
  Object.assign($("menu-mode-name"), { textContent: m.name, className: "m-" + m.id }).style.color = "var(--c)";
  ui.menuBest.textContent = game.best;
}
function selectMode(id) {
  if (!HironoSpeed.MODES[id]) return;
  Mode.id = id;
  HironoSpeed.setMode(id);
  localStorage.setItem("hirono_mode", id);
  game.best = loadBest(id);
  if (game.state === "menu") game.speed = HironoSpeed.speedAt(0);
  renderMode();
}
document.querySelectorAll(".mode-btn").forEach((b) => b.addEventListener("click", (e) => {
  e.stopPropagation();
  selectMode(b.dataset.mode);
  b.blur(); // supaya Spasi tetap berarti "mulai"
}));
renderMode();
