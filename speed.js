/* =========================================================
   ATURAN KECEPATAN HIRONO RUN
   Makin lama bertahan, makin cepat Hirono berlari (dihitung dari WAKTU bertahan).
   Ada 4 MODE yang menentukan kecepatan AWAL dan batas kecepatan:

     mode      mulai   batas   keterangan
     EASY      x1      x3
     NORMAL    x2      x4
     HARD      x4      x7
     EXTREME   x6      x9

   x1.0 = 430 px/detik. Mau ubah angka? Cukup edit tabel MODES di bawah.
   Tiap naik 0.5x = naik 1 level (ada pengumuman). Level terakhir = batas mode.
   ========================================================= */
(function (root) {
  var UNIT = 430; // px/detik untuk x1.0

  var MODES = {
    easy:    { id: "easy",    name: "EASY",    start: 1, max: 3, desc: "Mulai x1, makin lama makin cepat sampai x3" },
    normal:  { id: "normal",  name: "NORMAL",  start: 2, max: 4, desc: "Mulai x2, naik sampai x4" },
    hard:    { id: "hard",    name: "HARD",    start: 4, max: 7, desc: "Mulai x4, naik sampai x7" },
    extreme: { id: "extreme", name: "EXTREME", start: 6, max: 9, desc: "Mulai x6, naik sampai x9. Siap-siap!" },
  };
  var ORDER = ["easy", "normal", "hard", "extreme"];

  var SPEED = {
    START: UNIT,          // satuan x1.0 (px/detik)
    MAX_MULT: 5,          // batas pengali mode aktif (diisi ulang oleh setMode)
    MAX: UNIT * 5,        // batas kecepatan mode aktif (px/detik)
    LINEAR: 6,            // tambahan px/detik setiap detik
    CURVE: 0.03,          // percepatan tambahan (makin lama makin cepat naiknya)
    LEVEL_STEP: 0.5,      // naik level tiap +0.5x
    VISUAL_MAX: UNIT * 5, // skala x1..x5 untuk efek visual, tempo musik & fisika lompat
  };

  var current = "easy";

  function setMode(id) {
    if (MODES[id]) {
      current = id;
      SPEED.MAX_MULT = MODES[id].max;
      SPEED.MAX = UNIT * MODES[id].max;
    }
    return MODES[current];
  }
  function getMode() { return MODES[current]; }

  function speedAt(seconds) {
    var t = Math.max(0, seconds || 0), m = MODES[current];
    return Math.min(UNIT * m.max, UNIT * m.start + SPEED.LINEAR * t + SPEED.CURVE * t * t);
  }

  // Pengali kecepatan (x1.0 .. batas mode)
  function multAt(seconds) { return speedAt(seconds) / UNIT; }

  // Level 1 di x1.0, naik tiap +0.5x
  function levelAt(seconds) {
    return 1 + Math.floor((multAt(seconds) - 1) / SPEED.LEVEL_STEP + 1e-9);
  }

  // Level tertinggi mode aktif (tepat di batas kecepatannya)
  function maxLevel() {
    return 1 + Math.round((MODES[current].max - 1) / SPEED.LEVEL_STEP);
  }

  // 0..1 posisi kecepatan pada skala x1..x5 (untuk efek visual, tempo musik, fisika lompat & bar HUD)
  function speedRatio(speed) {
    return Math.max(0, Math.min(1, (speed - UNIT) / (SPEED.VISUAL_MAX - UNIT)));
  }

  // sama seperti speedRatio tapi TIDAK dibatasi 1 (untuk fisika lompat di kecepatan > x5)
  function speedRatioRaw(speed) { return Math.max(0, (speed - UNIT) / (SPEED.VISUAL_MAX - UNIT)); }

  root.HironoSpeed = {
    speedRatioRaw: speedRatioRaw,
    SPEED: SPEED, MODES: MODES, ORDER: ORDER,
    setMode: setMode, getMode: getMode,
    speedAt: speedAt, multAt: multAt, levelAt: levelAt,
    maxLevel: maxLevel, speedRatio: speedRatio,
  };
})(typeof window !== "undefined" ? window : globalThis);
