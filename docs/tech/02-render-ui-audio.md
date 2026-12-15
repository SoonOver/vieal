# Vieal — Spec 02: Render, UI, Audio

**Tanggal:** 2026-12-16
**Berlaku untuk:** `src/render/*`, `src/ui/*`, `src/audio/*`, `src/i18n.ts`
**Mengikat bila berbeda dengan:** PRD §9–§11. Ukuran sprite dan palet mengikuti
`docs/art/art-direction.md`.

---

## 1. `render/app.ts` — inisialisasi

### 1.1 Parameter Pixi

```ts
const app = new Application();
await app.init({
  canvas,                              // <canvas id="game">
  width: 1920, height: 1080,           // 960 × 540 × WORLD.scale
  backgroundColor: 0x0d0b12,
  antialias: false,
  autoDensity: true,                   // CSS size mengikuti width/height
  resolution: Math.min(window.devicePixelRatio, 2),
  roundPixels: true,
  powerPreference: 'high-performance',
});
app.stage.scale.set(WORLD.scale);       // 2
app.ticker.stop();                      // loop kita yang memanggil render()
```

`resolution` dibatasi 2: pada layar 3× (beberapa laptop), kanvas 1920 × 1080
dengan resolusi 3 menjadi 5760 × 3240 buffer dan menjatuhkan fps tanpa
perbedaan visual.

### 1.2 Layer dan urutan

```ts
interface Layers {
  sky: Container;      // z 0  gradien + bulan + bintang
  far: Container;      // z 1  gunung, reruntuhan
  mid: Container;      // z 2  bukit, pohon
  fog: Container;      // z 3  band kabut
  ground: Container;   // z 4  lantai + dekorasi
  bricks: Container;   // z 5  bata + puing
  actors: Container;   // z 6  monster, pemanah, raja, panah
  fx: Container;       // z 7  partikel, angka damage
  ui: Container;       // z 8  HUD, toolbar, layar
}
```

`sorted=false` di semua container; urutan anak ditentukan oleh layer, bukan
`zIndex`. `zIndex` per anak dilarang karena memaksa pengurutan ulang setiap
frame.

### 1.3 Resize dan letterbox

```
function layout(): void {
  const w = window.innerWidth, h = window.innerHeight;
  const s = Math.min(w / 1920, h / 1080);
  canvas.style.width  = `${Math.round(1920 * s)}px`;
  canvas.style.height = `${Math.round(1080 * s)}px`;
  canvas.style.left   = `${Math.round((w - 1920 * s) / 2)}px`;
  canvas.style.top    = `${Math.round((h - 1080 * s) / 2)}px`;
}
```

- `canvas` adalah `position: absolute` di dalam `body` berlatar `#0d0b12`.
- Padding hitam di sekitar kanvas **bukan** bagian kanvas; klik di sana tidak
  menghasilkan apa pun karena listener dipasang pada `canvas`, bukan `window`.
- `resize` di-*debounce* 100 ms, tetapi `layout()` tetap dipanggil segera pada
  event pertama agar tidak ada frame dengan ukuran salah.
- Diasumsikan `getBoundingClientRect()` dipakai di `screenToWorld`, sehingga
  posisi CSS di atas otomatis benar.

### 1.4 Render per frame

```
render(alpha, dt):
  for brick: sprite.x = round(lerp(prev.x, cur.x, alpha))
             sprite.y = round(lerp(prev.y, cur.y, alpha))
             sprite.rotation = lerp(prev.angle, cur.angle, alpha)
  monster, archer, arrow, particle, text: idem
  app.render()
```

- **Render hanya jika `ticks` berubah atau ada animasi UI.** Game statis di
  fase `BUILD` tidak perlu 60 render per detik; hemat baterai dan fps.
  Pengecualian: kursor hantu dan pulsa tutorial selalu butuh render.
- `alpha` dihitung di `Loop`, bukan di sini.

---

## 2. Tekstur prosedural saat boot

### 2.1 Rasterisasi mask

```ts
export function textureFromMask(rows: string[], palette: Record<string, string>): Texture
```

- Setiap karakter = 1 piksel. `.` = transparan.
- Dibuat di `OffscreenCanvas` 1× (16 × 16), lalu `Texture.from(canvas)`.
- Diambil dengan `SCALE_MODE.NEAREST`.
- Total tekstur yang dibuat saat boot: 3 bata × 3 kondisi (dibuat saat runtime
  dengan overlay, bukan 9 tekstur) + 3 puing + 3 monster × 14 frame + pemanah
  3 + raja 2 + panah 1 + pecahan 1 + partikel 4 + glyph font (1 atlas).

**Batas:** pembuatan tekstur ≤ 120 ms di mesin pengembang. Kalau lebih,
gabungkan frame monster ke satu atlas 128 × 128 per jenis dan potong dengan
`Rectangle` — jangan membuat 40 tekstur terpisah.

### 2.2 Bata: tekstur dan overlay

Tiga tekstur dasar 16 × 8 (lihat `art-direction.md` §5.3), dipilih per slot:

```
variant = hash(col, row) % 3
```

**Overlay kerusakan** bukan tekstur, melainkan anak `Graphics` per bata yang
digambar sekali lalu di-*cache* sebagai tekstur 16 × 8 (3 versi: retak halus,
retak parah, chip). Saat HP berubah melewati ambang, `sprite.texture` diganti
ke versi ber-overlay. Tidak ada `Graphics` yang digambar ulang per frame.

`hash(col,row)` = `(col * 73856093 ^ row * 19349663) >>> 0` — stabil antar
sesi, jadi dinding yang sama selalu terlihat sama.

### 2.3 Cache teks

Semua teks memakai `BitmapText` dengan font bitmap 5 × 7 (§4). `Text` Pixi
**dilarang**: membuat tekstur per string, memicu GC, dan hasilnya berbeda antar
browser.

---

## 3. Sinkronisasi sprite

### 3.1 Interpolasi

`render/sync.ts` menerima `prev`, `cur`, `alpha` untuk setiap entitas dan
menghasilkan posisi. Aturan:

| Entitas | Posisi | Rotasi | Catatan |
|---|---|---|---|
| Bata (dynamic) | `lerp` lalu `Math.round` | `lerp` | rotasi tidak dibulatkan saat `WAVE` |
| Bata (fixed) | langsung `slot` | 0 | tidak ada interpolasi saat `BUILD` |
| Puing | langsung | langsung | fixed |
| Monster | `lerp` + offset visual `(id % 3) * 2 - 2` | 0 atau 90° saat memanjat | |
| Pemanah | mengikuti bata (langsung) | 0 atau 90° saat jatuh | |
| Panah | `lerp` tanpa pembulatan | mengikuti arah | 8 px/frame terlihat halus |
| Partikel | `lerp` | — | |
| Angka damage | `lerp` | — | |

**Kenapa bata dibulatkan tetapi panah tidak:** bata harus terlihat "menempel"
pada grid dan tidak berkedip satu piksel; panah 500 px/s butuh halus.

### 3.2 Visibilitas

`culling` sederhana per frame: sprite dengan `x < -32 || x > 992 || y < -32 ||
y > 572` di-set `visible = false`. Tidak ada spatial index; 350 sprite terlalu
sedikit untuk itu.

### 3.3 Pool sprite

Dibuat di boot, ukuran = batas entitas + 10%:

| Pool | Ukuran | Perilaku ambil | Perilaku lepas |
|---|---|---|---|
| Bata | 385 | `acquire()` → sprite bebas pertama | `visible=false`, `alpha=1`, `tint=0xffffff` |
| Puing | 165 | idem | idem |
| Monster | 44 | idem | idem |
| Panah | 33 | idem | idem |
| Partikel | 220 | idem | idem |
| Angka | 44 | idem | idem |

Implementasi: array tetap + `freeIndex` stack. Tidak ada `splice` di hot path.

---

## 4. UI

### 4.1 Konstanta tata letak (dunia, skala 1 = 1 px sprite)

```ts
UI = {
  hudX: 12, hudY: 12, hudW: 500, hudH: 34,
  hudBg: 0x0d0b12, hudBgAlpha: 0.55, hudBorder: 0x1b1626,
  row1Y: 18, row2Y: 30,                 // baseline teks (skala 2)
  colBahanLabel: 20, colBahanValue: 92,
  colBataLabel: 132, colBataValue: 192,
  colCoreBar: 292, coreBarY: 18, coreBarW: 144, coreBarH: 8,
  colCoreValue: 448, colWave: 20,
  toolbarX: 12, toolbarY: 492, buttonW: 112, buttonH: 44, buttonGap: 8,
  startX: 696, startY: 492, startW: 240, startH: 40,
}
```

**Semua teks UI memakai skala 2** (glyph 10 px + spasi 2 px = 12 px per
karakter). Alasannya aritmetis: pada jendela 1280 × 720 kanvas diskalakan
0,667×, sehingga font skala 1 (7 px dunia) menjadi 4,7 px layar dan tidak
terbaca. Pada skala 2 menjadi 9,3 px layar — masih di bawah 12 px yang ideal,
tetapi terbaca, dan pada 1920 × 1080 menjadi 14 px. Hanya judul yang memakai
skala 3–4.

### 4.2 HUD

Dua baris. Semua teks `BitmapText` skala 2, warna `light`:

| Elemen | Posisi | Teks | Warna nilai |
|---|---|---|---|
| Label bahan | (20, 18) | `BAHAN` | `bone` |
| Nilai bahan | (92, 18) | `63` | `gold` |
| Label bata | (132, 18) | `BATA` | `bone` |
| Nilai bata | (192, 18) | `218/350` | `light`; `blood` bila 350/350 |
| Bar inti | (292, 18) 144 × 8 | latar `ink`, isi `blood` bila < 50%, `gold` bila ≥ 50% | — |
| Nilai inti | (448, 18) | `400` | `light` |
| Gelombang | (20, 30) | `GELOMBANG 3/5` | `bone` |

Lebar teks dihitung: glyph skala 2 = 10 px + 2 px spasi = 12 px per karakter.
`BAHAN` = 60 px → berakhir 80, nilai di 92 memberi jarak 12 px.
`218/350` = 84 px → 192..276, bar dimulai 292.

Bar inti: `fill = round((hp / 500) * 144)` px; minimal 1 px bila HP > 0; 0 bila
HP 0.

**Keadaan khusus:**

| Keadaan | Efek |
|---|---|
| Bahan habis (spend gagal) | nilai bahan `blood` selama 150 ms, berkedip 2× |
| Cap bata tercapai | nilai bata `blood` berkedip 1× dan toasts `BATAS 350` di tengah atas selama 1 s |
| Inti < 50% | bar `blood`, tepi layar diberi vignette `blood` alfa 0.12 berdenyut 1 Hz |
| Gelombang datang | banner `GELOMBANG 3 — 8 GOblin…` (lihat §4.6) |

### 4.3 Toolbar

Dua tombol, masing-masing 112 × 44 di `y = 492`, `x = 12` dan `x = 132`:

```
├──────────────────┬────────────────────┐
│ [▭] BATA       1 │ [➶] PEMANAH     2  │
│  1               │  15                │
└──────────────────┴────────────────────┘
```

- Ikon 16 × 16 di `(+8, +6)`.
- Nama skala 1 di `(+28, +8)`; petunjuk tombol skala 1 rata kanan di `(+96, +8)`.
- Harga skala 2 di `(+28, +24)`, warna `gold`.
- Keadaan: `idle` (latar `ink` alfa 0.5), `hover` (alfa 0.7), `active` (garis
  luar 2 px `gold`, latar alfa 0.8), `disabled` (teks `stone`, harga tersembunyi).
- Tidak ada animasi transisi; perubahan langsung pada frame berikutnya.
- Tombol dinonaktifkan saat `phase !== 'build'`; toolbar tetap terlihat saat
  `WAVE` supaya tata letak tidak melompat.

### 4.4 Tombol Mulai Gelombang

- Rect 240 × 40 di `(696, 492)`. Label `MULAI GELOMBANG` skala 2 di tengah.
- `disabled` (abu) sampai pemain menaruh bata pertama.
- Saat `phase === 'wave'`: berubah menjadi label `GELOMBANG 3` tanpa tombol,
  latar transparan. Tidak ada tombol yang bisa ditekan saat gelombang.
- Tepi kanan `936` = `WORLD.width - 24`.

### 4.5 Layar

**Menu** (`phase === 'menu'`)

| Elemen | Posisi | Detail |
|---|---|---|
| Judul `VIEAL` | tengah (480), y 150 | font skala 4 (28 px tinggi), warna `light`, bayangan 2 px `ink` di `+2,+2` |
| Tagline | (480, 200) | `BATA PUNYA MASSA` skala 2, `bone` |
| Tombol utama | (350, 270, 260, 48) | `BANGUN KASTIL` skala 2, `active` di hover |
| Versi | (480, 520) | `v1.0` skala 1, `stone` |
| Animasi | di belakang judul | bata 16 × 8 jatuh dari `y = -20` ke `y = 120`, rotasi 15°, berulang tiap 2,4 s; goblin 16 × 16 di `y = 128` berkedip hit saat tertimpa |

**Tutorial** (`phase === 'tutorial'`, hanya bila `vieal.tutorialSeen !== '1'`)

| Elemen | Posisi |
|---|---|
| Panel | (200, 140, 560, 260), latar `ink` alfa 0.92, garis 1 px `stone` |
| Baris 1 | (480, 170) `SUSUN BATA.` skala 3, di tengah |
| Baris 2 | (480, 205) `BATA PUNYA MASSA.` skala 2, di tengah |
| Baris 3 | (480, 228) `DINDING YANG RUNTUH TIDAK KEMBALI.` skala 2, di tengah |
| Ikon | tiga ikon 16 × 16 di (400, 268), (480, 268), (560, 268): bata, pemanah, panah; label skala 1 di bawah masing-masing (y 290) |
| Tombol | (380, 320, 200, 44) `MENGERTI` skala 2 |

**Hasil** (`phase === 'result'`)

| Elemen | Posisi |
|---|---|
| Judul | (480, 160) `MENANG` / `KALAH`, skala 3, `gold` / `blood`, di tengah |
| Statistik 1 | (480, 220) `GELOMBANG 4/5` skala 2 |
| Statistik 2 | (480, 240) `BATA TERSISA 37` skala 2 |
| Statistik 3 | (480, 260) `MONSTER MATI 41` skala 2 |
| Tombol utama | (360, 300, 240, 44) `COBA LAGI` (kalah) / `MAIN LAGI` (menang) skala 2 |
| Tombol kedua | (380, 360, 200, 40) `BANGUN BEBAS` skala 2 |

Semua label di tengah: `x = 480 - textWidth / 2`, dihitung sekali saat teks
dibuat, bukan per frame.

### 4.6 Banner gelombang

- Teks di (480, 80), skala 2, `light`, muncul 2 s sebelum spawn pertama.
- Isi: `GELOMBANG 3 — 8 GOBLIN, 1 PERUSAK, 2 PEMANJAT`.
- Bila nama monster lebih dari 3 jenis, pakai bentuk `8 GOBLIN + 1 PERUSAK`.
- Muncul dengan `alpha 0 → 1` dalam 150 ms, hilang dalam 300 ms.
- Tidak memblokir klik.

### 4.7 Kursor dan ghost

- Ghost adalah sprite bata dengan `alpha 0.5`, bukan `Graphics` yang digambar
  ulang. Warnanya ditint, bukan tekstur baru.
- Kursor sistem disembunyikan di atas kanvas (`cursor: none`); digambar
  penanda 5 × 5 `light` 1 px. Ini mencegah kursor OS menutupi slot.
- Saat `WAVE`, penanda berubah menjadi bidik (silang 7 × 7 `bone`).

### 4.8 Tooltip

- Muncul setelah kursor diam 400 ms di atas puing.
- Kotak 120 × 16 di `(cursor.x + 8, cursor.y - 20)`, latar `ink` alfa 0.9.
- Teks `KLIK KANAN UNTUK BONGKAR` skala 1 (26 karakter = 156 px → kotak 164 px;
  koreksi lebar ke 164).
- Tidak ada tooltip lain di game.

### 4.9 Hit-test UI

Semua tombol punya daftar rect di ruang dunia:

```ts
export interface ButtonRect { id: ButtonId; x: number; y: number; w: number; h: number }
export function hitTest(p: Vec2, phase: Phase): ButtonId | null;
```

Urutan uji: tombol layar aktif → toolbar → tombol mulai → inti → kanvas.
Tombol layar menangkap klik; klik tidak menembus ke kanvas. Ini yang mencegah
"klik Coba Lagi juga menaruh bata di belakangnya".

### 4.10 i18n

`src/i18n.ts` memuat dua objek dengan kunci identik:

```ts
export const STRINGS = {
  id: {
    menu_start: 'BANGUN KASTIL', menu_tagline: 'BATA PUNYA MASSA',
    tutorial_1: 'SUSUN BATA.', tutorial_2: 'BATA PUNYA MASSA.',
    tutorial_3: 'DINDING YANG RUNTUH TIDAK KEMBALI.',
    btn_ok: 'MENGERTI', btn_start: 'MULAI GELOMBANG', btn_retry: 'COBA LAGI',
    btn_again: 'MAIN LAGI', btn_free: 'BANGUN BEBAS',
    hud_materials: 'BAHAN', hud_bricks: 'BATA', hud_wave: 'GEL',
    win: 'MENANG', lose: 'KALAH',
    stat_wave: 'GELOMBANG', stat_bricks: 'BATA TERSISA', stat_kills: 'MONSTER MATI',
    cap_reached: 'BATAS 350', tooltip_rubble: 'KLIK KANAN UNTUK BONGKAR',
    wave_incoming: 'GELOMBANG', phase_build: 'MEMBANGUN', phase_wave: 'BERTAHAN',
    err_wasm: 'GAGAL MEMUAT MESIN FISIKA.', err_reload: 'MUAT ULANG',
    invalid_filled: 'TERISI', invalid_out: 'DI LUAR ZONA',
    invalid_funds: 'BAHAN HABIS', invalid_cap: 'BATAS 350',
  },
  en: { /* kunci sama, teks Inggris */ },
} as const;
```

- `t(key, lang)` mengembalikan string; kunci yang tidak ada mengembalikan
  `???key???` (terlihat saat uji, bukan crash).
- Bahasa disimpan di `localStorage["vieal.lang"]`, default `id`.
- Uji: himpunan kunci `id` harus sama dengan `en` (gagal bila beda satu).

---

## 5. Efek

### 5.1 Getar layar

```ts
class Shake {
  constructor(maxOffset: number);
  trigger(amount: number, seconds: number): void;
  offset(dt: number): { x: number; y: number };
}
```

- Amplitudo `a` meluruh linear: `a = amount * (left / duration)`.
- Offset `x = round(sin(t * 55) * a)`, `y = round(cos(t * 73) * a * 0.7)`.
  Frekuensi berbeda supaya terlihat acak tetapi deterministik.
- `t` bertambah `dt` setiap panggilan; amunisi di-reset oleh `trigger` terakhir.
- Berlaku pada `world` container (semua layer), bukan pada kanvas CSS.
- `reducedMotion` → `trigger` menjadi no-op.

| Kejadian | Amount | Durasi |
|---|---|---|
| Goblin memukul bata | 2 | 0.12 |
| Perusak memukul bata | 4 | 0.12 |
| Inti kena | 8 | 0.12 |
| Bata hancur (rimbun) | 1 per 3 bata hancur dalam 100 ms, maks 3 | 0.08 |

### 5.2 Partikel

Satu emitter per kejadian, tanpa sistem partikel generik:

| Kejadian | Jumlah | Kecepatan | Sudut | Gravitasi | Umur | Warna |
|---|---|---|---|---|---|---|
| Bata retak (ambang 70/40) | 3 | 30–50 px/s | 360° | 200 | 0.45 s | `dust` |
| Bata hancur | 6 | 40–90 | 360° | 300 | 0.6 s | `brick-light` / `dust` |
| Pukulan monster mengenai bata | 4 | 20–40 | ke kiri (180° ± 40°) | 150 | 0.3 s | `stone` |
| Panah mengenai monster | 4 | 40–70 | berlawanan arah panah ± 30° | 0 | 0.25 s | `gold` |
| Monster mati | 6 | 30–60 | 360° | 250 | 0.5 s | `moss` |
| Inti kena | 8 | 50–90 | 270° ± 45° | 300 | 0.6 s | `blood` |
| Timpa (crush) | 10 | 30–70 | 360° | 200 | 0.5 s | `dust` |
| Hapus bata / bongkar puing | 4 | 20–40 | 360° | 150 | 0.3 s | `dust` |

- Ukuran partikel: 1 px (60%), 2 px (40%). Tidak ada tekstur selain kotak.
- Partikel memakai pool 220; bila penuh, partikel tertua didaur ulang tanpa
  animasi.
- `reducedMotion` → jumlah dibagi 2 (dibulatkan ke atas), gravitasi tetap.
- Partikel tidak berinteraksi dengan fisika.

### 5.3 Angka damage

- Hanya untuk: damage ke monster (panah, timpa) dan damage ke inti.
  Damage monster ke bata **tidak** ditampilkan (terlalu ramai: 14 goblin ×
  0,8 s).
- Teks `BitmapText` skala 1, warna `gold` untuk monster, `blood` untuk inti.
- Muncul di `(target.x, target.y - 8)`, naik `24 px/s`, alfa 1 → 0 mulai
  0,3 s, hilang 0,6 s.
- Maksimum 40 aktif; yang tertua dihapus.
- `reducedMotion` → naik `12 px/s`, alfa tetap.

### 5.4 Freeze frame kalah

- Saat HP inti 0: `Loop` berhenti memanggil `fixedUpdate` selama 80 ms
  (diukur dengan waktu nyata), render tetap jalan, lalu `phase = 'result'`.
- Selama freeze, satu frame putih penuh (`Graphics` 960 × 540, `white`, alfa
  0.35) ditampilkan selama 40 ms. Ini satu-satunya kilatan di game.
- Setelah 80 ms, layar hasil muncul dengan `alpha 0 → 1` dalam 200 ms.

---

## 6. Audio

### 6.1 Graf

```
AudioContext (dibuat lazy)
  └─ master GainNode 0.25 (−12 dBFS)
       ├─ sfx bus GainNode 1.0
       │    └─ voice (OscillatorNode | BufferSource) → filter → gain(envelope)
       └─ (tidak ada musik)
```

- `AudioContext` dibuat pada `pointerdown` pertama, lalu `resume()`.
  Sebelum itu `playSfx` langsung kembali.
- Tidak ada `compressor` atau `limiter`.
- Maksimum 8 voice bersamaan. Voice ke-9 diabaikan (bukan dihentikan).
- Cooldown per nama SFX 40 ms, mencegah 14 goblin memukul bersamaan menjadi
  ledakan suara.
- `muted` dicek sebelum membuat node apa pun.

### 6.2 Tabel sintesis

| Nama | Sumber | Frekuensi | Filter | Envelope | Durasi | Gain puncak |
|---|---|---|---|---|---|---|
| `place` | square | 220 → 150 Hz linear | — | attack 2 ms, decay eksponensial | 60 ms | 0.25 |
| `remove` | square | 140 → 90 Hz | — | attack 2 ms, decay eksponensial | 80 ms | 0.20 |
| `arrow` | noise | — | bandpass 2000 Hz, Q 1.2 | attack 5 ms, release 40 ms | 100 ms | 0.18 |
| `hit` | noise + sine | sine 90 Hz | noise lowpass 400 Hz | attack 3 ms | 120 ms | 0.30 |
| `break` | noise ×2 + sine | sine 60 Hz | lowpass 800 Hz + highpass 2000 Hz | attack 2 ms | 250 ms | 0.35 |
| `core` | saw + square | saw 110 Hz, square 55 Hz | lowpass 600 Hz | attack 10 ms, release 120 ms | 400 ms | 0.30 |

- Noise: satu buffer 1 detik, 48 kHz, dibuat sekali dengan PRNG xorshift
  ber-seed `0x51ED` (deterministik). Di-*playback* dengan `loop = true` dan
  `playbackRate = 1`.
- Oscillator memakai `setValueAtTime` + `linearRampToValueAtTime`; tidak ada
  `exponentialRamp` ke 0 (tidak diizinkan browser).
- Semua node di-`disconnect()` pada `onended`; tidak ada node yang bocor.
- `playSfx(name, muted)` adalah satu-satunya API publik.

### 6.3 Pemetaan kejadian

| Kejadian | SFX |
|---|---|
| Bata ditaruh | `place` |
| Bata dihapus / puing dibongkar | `remove` |
| Panah pemanah / panah manual lepas | `arrow` |
| Monster memukul bata | `hit` |
| Bata hancur | `break` |
| Inti kena | `core` |
| Menang | `core` (nada naik 2×, gain 0.2) |
| Kalah | `break` + `core` bersamaan |

### 6.4 Aturan mix

- Total puncak teoritis: 8 voice × 0.35 = 2.8 → master 0.25 = 0.70, di bawah
  clipping. Tidak perlu limiter.
- `place` sengaja paling keras karena paling sering dan paling penting
  (feedback penempatan).
- Tidak ada musik di v1.0; bila ditambahkan, bus musik dipisah dengan gain 0.12.

---

## 7. Aksesibilitas (implementasi, bukan niat)

| Fitur | Implementasi |
|---|---|
| Kurangi gerak (`R`) | `shake` no-op; partikel ÷2; angka damage naik 12 px/s; getar layar perusak diganti kilatan tepi 1 px selama 100 ms |
| Mute (`M`) | `muted = true`, `localStorage["vieal.mute"] = "1"` |
| Buta warna | Validasi memakai silang + garis putus-putus; bar inti memakai panjang + angka; monster windup memakai kedip 1 px **dan** pose |
| Kontras | Teks `light` di `bg` = 14.8:1; `bone` di `bg` = 9.1:1; nilai `gold` di `bg` = 8.4:1. Semua ≥ 4.5:1 |
| Ukuran teks | UI memakai skala 2 (14 px dunia = 14 px layar pada 1920×1080, 9,3 px pada 1280×720). Angka damage tetap skala 1 karena bersifat sementara dan ada 40 sekaligus |
| Fokus keyboard | Spasi/1/2/Esc/M/R; tidak ada input teks; tidak ada trap fokus |
| Kilatan | hanya satu kilatan (kalah, 40 ms), di bawah 3 Hz |

Catatan aritmetis yang mendasari skala: pada jendela 1280 × 720 kanvas
diskalakan 0,667×, sehingga font skala 1 (7 px dunia) menjadi 4,7 px layar dan
tidak terbaca. Skala 2 menjadi 9,3 px — masih di bawah 12 px ideal tetapi
terbaca. Pada 1920 × 1080 menjadi 14 px. Semua posisi UI di §4 sudah memakai
skala 2; gambar ASCII di PRD hanya ilustrasi dan tidak boleh dijadikan sumber
angka.

Tombol tetap memenuhi ukuran minimum 44 × 44 px **layar**: 112 × 44 dunia =
224 × 88 pada 2×, dan 149 × 59 pada 1280 × 720.

---

## 8. Anggaran render

| Metrik | Anggaran | Cara ukur |
|---|---|---|
| Draw call | ≤ 12 | `app.renderer.render` dengan `?debug` (Pixi stats) |
| Sprite aktif | ≤ 800 | Hitung pool terpakai |
| Teks aktif | ≤ 60 | HUD 7 + damage 40 + tombol 8 + banner 1 |
| Alokasi per frame | 0 objek baru | DevTools Allocation timeline, 10 detik |
| Waktu render | ≤ 6 ms | `performance.now()` di sekitar `app.render()` |
| Tekstur | ≤ 4 atlas, ≤ 512 × 512 | Boot log |

Bila draw call > 12, penyebab paling mungkin: sprite bata tidak berbagi
tekstur. Semua bata wajib memakai satu tekstur atlas yang sama (3 varian di
dalam satu atlas 64 × 16).

---

## 9. Uji

| Berkas | Uji | Assertion |
|---|---|---|
| `tests/ui/layout.test.ts` | hitTest tombol mulai | klik (800, 520) saat build → `'startWave'` |
| idem | hitTest tidak menembus layar | klik (480, 320) saat result → `'retry'`, bukan `'place'` |
| idem | hitTest toolbar | klik (20, 510) → `'modeBrick'`; (150, 510) → `'modeArcher'`; (120, 510) → `null` (celah) |
| `tests/ui/i18n.test.ts` | paritas kunci | `Object.keys(id).sort() === Object.keys(en).sort()` |
| idem | kunci hilang | `t('nonexistent')` → `'???nonexistent???'` |
| `tests/render/shake.test.ts` | meluruh | 20 × 0,01 s → offset `{0,0}` |
| idem | deterministik | dua instance dengan urutan `trigger` sama → offset sama |
| `tests/render/pool.test.ts` | pool tidak melebihi | 400 `acquire` → 385 sprite, 15 `null` |
| idem | lepas mengembalikan | `release` lalu `acquire` mengembalikan objek yang sama |
| `tests/render/particles.test.ts` | emitter menghormati batas | 30 × `emit(brickBreak)` → aktif ≤ 220 |
| idem | reduced motion | setengah jumlah |
| `tests/render/numbers.test.ts` | batas 40 | 100 spawn → aktif 40 |
| `tests/ui/hud.test.ts` | format | `{materials:'60', bricks:'218/350', core:'500', wave:'1/5'}` |
| idem | bar penuh | `hp 500` → 144 px |
| `tests/ui/hud.test.ts` | warna cap | `bricks 350/350` → nilai `blood` |

---

## 10. Kriteria penerimaan

- [ ] Semua teks di HUD terbaca pada jendela 1280 × 720 (≥ 9 px layar).
- [ ] Klik pada tombol layar tidak menembus ke kanvas.
- [ ] Tidak ada `PIXI.Text` di kode (hanya `BitmapText`).
- [ ] Tidak ada sprite yang memakai skala selain 1 di dalam dunia.
- [ ] Draw call ≤ 12 pada beban 350 bata.
- [ ] Tidak ada alokasi objek baru per frame (diverifikasi dengan DevTools).
- [ ] Getar layar deterministik dan identik pada dua mesin.
- [ ] Mute bertahan setelah reload; audio tidak error saat tab di latar.
- [ ] `R` mematikan getar, memotong partikel, dan memperlambat angka damage.
- [ ] Semua teks berasal dari `i18n.ts`; tidak ada string Indonesia di file lain.
