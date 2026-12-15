# Vieal — Spec 01: Core, Konfigurasi, Loop, Input, Ekonomi

**Tanggal:** 2026-12-16
**Berlaku untuk:** `src/config.ts`, `src/core/*`, `src/systems/economy.ts`
**Dokumen mengikat:** fisika & damage di `docs/tech/mechanics-and-physics.md`
menang atas dokumen ini bila berbeda.

---

## 1. Aturan dependensi (ditegakkan lewat review, bukan tooling)

| Modul | Boleh mengimpor | Dilarang mengimpor |
|---|---|---|
| `config.ts` | — | apa pun |
| `core/grid.ts` | `config` | DOM, Pixi, Rapier |
| `core/run.ts` | `config`, `systems/economy` | DOM, Pixi, Rapier |
| `core/input.ts` | `config`, `core/grid` | Pixi, Rapier, sistem lain |
| `core/loop.ts` | `config` | DOM langsung (menerima callback) |
| `systems/*` | `config`, `core/grid`, `entities/*` | Pixi, DOM |
| `entities/*` | `config`, `core/grid`, `systems/*` | Pixi, DOM |
| `physics/*` | `config`, `entities/brick` (tipe) | Pixi, DOM |
| `render/*` | semua | — |
| `ui/*` | semua | — |
| `main.ts` | semua | — |

Konsekuensi: `npm test` bisa menjalankan seluruh logika tanpa browser. Satu
impor Pixi di `entities/` membatalkan 60 uji sekaligus, jadi ini aturan S1.

---

## 2. `src/config.ts` — daftar lengkap

```ts
export const TICK = 1 / 60;              // detik per langkah fisika
export const MAX_STEPS = 5;              // per frame
export const MAX_FRAME_DT = 0.1;         // detik

export const WORLD = {
  width: 960, height: 540, scale: 2,
  floorY: 480, groundBottom: 540,
  gravityY: 1000, terminalV: 1400,
} as const;

export const GRID = {
  w: 16, h: 8, minX: 120, maxX: 760,
  cols: 40, rows: 60,                    // 0..39, 0..59
  coreKeepOutCols: 2,                    // col 0..1 terlarang
} as const;

export const BRICK = {
  hp: 100, mass: 1, cap: 350,
  friction: 0.85, restitution: 0.02,
  linDamp: 0.1, angDamp: 0.2,
  rubbleFriction: 0.95, rubbleCap: 150,
} as const;

export const ECONOMY = {
  start: 60, perWave: 12,
  brickCost: 1, archerCost: 15,
  repairCost: 2, repairAmount: 25,
} as const;

export const CORE = {
  x: 80, y: 480, w: 32, h: 48,
  hp: 500, hit: 50,
} as const;

export const ARCHER = {
  range: 180, damage: 12, interval: 1.1, arrowSpeed: 380,
} as const;

export const ARROW = {
  speed: 500, damage: 10, cooldown: 0.35,
  gravity: 300, radius: 6, life: 2, maxSubstep: 6,
} as const;

export const SETTLE  = { maxAngleDeg: 3, maxOffsetPx: 3 } as const;
export const CRUSH   = { minSpeed: 120, factor: 0.1, cap: 80, cooldown: 0.25 } as const;
export const DEBRIS  = { pool: 120, life: 2 } as const;

export const MONSTERS = {
  goblin:  { hp: 60,  speed: 40, damage: 34,  interval: 0.8, w: 16, h: 16 },
  ram:     { hp: 300, speed: 20, damage: 100, interval: 2.0, w: 32, h: 24 },
  climber: { hp: 40,  speed: 50, damage: 34,  interval: 0.8, w: 16, h: 16 },
} as const;

export const SPAWN_X = 900;
export const WAVE_GAP = { goblin: 2.5, ram: 6.0, climber: 4.0 } as const;
export const WAVE_FIRST = { goblin: 0, ram: 8, climber: 12 } as const;

export const WAVES = [
  { goblin: 3,  ram: 0, climber: 0 },
  { goblin: 5,  ram: 1, climber: 0 },
  { goblin: 8,  ram: 1, climber: 2 },
  { goblin: 10, ram: 2, climber: 3 },
  { goblin: 14, ram: 3, climber: 4 },
] as const;

export const FX = {
  shakeGoblin: 2, shakeRam: 4, shakeCore: 8, shakeTime: 0.12,
  damageRise: 24, damageLife: 0.6, maxDamageNumbers: 40,
  maxParticles: 200, maxArrows: 30,
  waveBannerTime: 2.0, loseFreeze: 0.08,
} as const;

export const UI = {
  hudX: 12, hudY: 12, hudW: 420, hudH: 20,
  toolbarY: 506, toolbarX: 12, buttonW: 72, buttonH: 28,
  startX: 756, startY: 500, startW: 192, startH: 32,
} as const;
```

**Aturan:** tidak ada literal angka gameplay di luar file ini. Yang boleh
literal: `0`, `1`, `-1`, `2` untuk pembagian, dan angka di dalam uji.
Pelanggaran dianggap S2 pada review.

---

## 3. `core/grid.ts`

### 3.1 Tipe

```ts
export type Cell = { readonly col: number; readonly row: number };
export type Vec2 = { x: number; y: number };
```

### 3.2 Rumus (harus identik di semua tempat)

```
cellToWorld(c):
  x = GRID.minX + GRID.w / 2 + c.col * GRID.w        // 128 + 16*col
  y = WORLD.floorY - GRID.h / 2 - c.row * GRID.h     // 476 - 8*row

worldToCell(x, y):
  col = Math.round((x - GRID.minX - GRID.w / 2) / GRID.w)
  row = Math.round((WORLD.floorY - GRID.h / 2 - y) / GRID.h)
```

`Math.round` (bukan `floor`): slot terasa "lengket" ke bata yang paling dekat
dengan kursor, dan selisih setengah sel tidak menimbulkan rasa meleset.

### 3.3 `inBounds(c): boolean`

```
col >= 0 && col < GRID.cols
row >= 0 && row < GRID.rows
col >= GRID.coreKeepOutCols            // radius 1 petak inti = kolom 0..1
cellToWorld(c).x <= GRID.maxX
```

`cellToWorld` untuk `col = 39` = `128 + 624 = 752 ≤ 760` → valid.
`col = 40` = `768 > 760` → tidak valid. `row = 59` → `y = 4` (di atas layar,
masih boleh, bata terlihat separuh). `row = 60` → `y = -4` → tidak valid.

### 3.4 `cellsInLine(a, b): Cell[]`

Selalu ortogonal, tidak pernah diagonal:

```
if (a.col !== b.col && a.row !== b.row) {
  // langkah horizontal dulu, lalu vertikal
  return [...steps(a, {col: b.col, row: a.row}),
          ...steps({col: b.col, row: a.row}, b).slice(1)];
}
return steps(a, b);
```

`steps` inklusif di kedua ujung, arah dari `a`. Panjang maksimum 100 sel
(40 + 60); tidak ada batas tambahan karena `planDrag` memotong lebih awal.

### 3.5 Uji wajib (5)

| Nama | Assertion |
|---|---|
| cellToWorld slot 0,0 | `{x:128, y:476}` |
| roundtrip 100 slot | `worldToCell(cellToWorld(c)) === c` |
| inBounds batas | `col -1` false, `col 39` true, `col 40` false, `row 60` false, `col 1` false (inti) |
| cellsInLine horizontal | panjang `|Δcol|+1` |
| cellsInLine diagonal | 6 sel untuk (2,3)→(4,1) |

---

## 4. `core/loop.ts`

### 4.1 Antarmuka

```ts
export interface LoopHooks {
  fixedUpdate(tick: number): void;      // dipanggil 0..5 kali per frame
  render(alpha: number, dt: number): void;
  onVisibility(hidden: boolean): void;
}
export class Loop {
  constructor(hooks: LoopHooks, now?: () => number);
  start(): void;
  stop(): void;
  get ticks(): number;
}
```

### 4.2 Algoritma

```
last = now()
acc = 0
frame(t):
  raw = (t - last) / 1000
  last = t
  dt = min(raw, MAX_FRAME_DT)
  acc += dt
  steps = 0
  while (acc >= TICK && steps < MAX_STEPS):
    hooks.fixedUpdate(ticks++)
    acc -= TICK
    steps++
  if (steps === MAX_STEPS) acc = 0        // buang sisa, jangan menumpuk
  hooks.render(acc / TICK, dt)
  requestAnimationFrame(frame)
```

**Detail yang mudah salah:**

- `acc -= TICK` (bukan `acc = 0`) supaya sisa waktu tidak hilang dan gerak
  tidak tersendat pada 60 Hz yang tidak persis.
- Saat `steps === MAX_STEPS`, sisa akumulator **dibuang**. Tanpa ini, setelah
  tab kembali, sisa waktu terus menumpuk dan game berjalan cepat selama
  beberapa detik.
- `now` disuntikkan agar uji bisa memberi waktu palsu.
- `document.visibilitychange`: panggil `onVisibility(true)` dan **jangan**
  sentuh `last`. Saat kembali, `raw` akan besar, `dt` di-clamp, dan sisa
  dibuang. Tidak ada lompatan.
- Frame pertama setelah `start()`: `last` diisi saat itu juga, bukan 0.

### 4.3 Urutan di dalam `fixedUpdate` game (bukan di Loop)

```
1. drainCommands()            // maksimum 1 per frame, sisanya tetap di antrean
2. stepRun()                  // fase, inti, menang/kalah
3. stepMonsters()             // murni; hasilkan MonsterEvent[]
4. applyEvents()              // damage, kematian bata, damage inti
5. physics.step(TICK)
6. drainPhysicsEvents()       // crush, sensor
7. applyEvents()              // crush damage
8. removeDead()               // hapus body setelah semua event
9. if (fase berakhir) settle()
10. spawnDue()                // gelombang
```

Alasan `removeDead` di akhir: menghapus body di tengah iterasi event
menyebabkan akses ke body yang sudah tidak ada (crash S1 yang pernah umum di
Rapier).

---

## 5. `core/run.ts`

### 5.1 Tipe

```ts
export type Phase = 'menu' | 'build' | 'wave' | 'result';
export type Outcome = 'win' | 'lose' | null;

export interface RunState {
  phase: Phase;
  waveIndex: number;        // 0..4; 5 = semua selesai
  coreHp: number;
  economy: Economy;
  outcome: Outcome;
  snapshot: Snapshot | null;
}

export interface Snapshot {
  waveIndex: number;
  coreHp: number;
  materials: number;
  bricks: Brick[];
}
```

### 5.2 Tabel transisi (satu-satunya sumber kebenaran)

| Dari | Kejadian | Ke | Efek samping |
|---|---|---|---|
| `menu` | `start` | `build` | `waveIndex=0`, `coreHp=500`, `economy=60`, bata kosong |
| `build` | `startWave` | `wave` | snapshot dibuat, `waveIndex` tidak berubah |
| `wave` | monster terakhir mati & `coreHp > 0` | `build` atau `result` | `economy.grantWave(waveIndex+1)`; `waveIndex++`; bila `waveIndex === 5` → `result`/`win` |
| `wave` | `coreHp <= 0` | `result` | `outcome='lose'`, freeze 80 ms sebelum layar |
| `result` | `retry` | `build` | restore snapshot, hapus semua body, `outcome=null` |
| `result` | `again` | `build` | reset penuh seperti `start` |
| `result` | `freeBuild` | `build` | `economy=Infinity` khusus, tanpa gelombang |
| `build`/`wave` | `?` | — | tidak ada transisi lain |

**Aturan prioritas:** bila pada frame yang sama monster terakhir mati **dan**
inti mencapai 0, hasilnya **kalah**. Diuji (kasus 26).

### 5.3 Snapshot

Diambil di `startWave`, sebelum monster pertama:

```ts
snapshot = { waveIndex, coreHp, materials, bricks: brickStore.snapshot() };
```

`retry`: urutan yang benar dan tidak boleh ditukar:

1. `physics.clearAll()` (hapus semua body bata)
2. `brickStore.restore(snapshot.bricks)`
3. buat ulang body untuk setiap bata (`fixed: true`)
4. `economy.materials = snapshot.materials`
5. `coreHp = snapshot.coreHp`, `outcome = null`, `phase = 'build'`

Kalau urutan dibalik, bata lama akan membuat body ganda di slot yang sama.

### 5.4 Uji wajib (6)

| Nama | Assertion |
|---|---|
| newRun | `phase='build'`, `waveIndex=0`, `coreHp=500`, `materials=60` |
| kalah | `hitCore(500)` → `outcome='lose'`, `phase='result'` |
| menang | 5 × (`startWave` + `endWave`) → `outcome='win'` |
| antara | setelah 1 gelombang, `phase='build'`, `waveIndex=1`, `materials=72` |
| lantai HP | `hitCore(700)` → `coreHp=0` |
| prioritas | mati & 0 HP bersamaan → `lose` |

---

## 6. `core/input.ts`

### 6.1 Tipe dan antarmuka

```ts
export type Mode = 'brick' | 'archer';

export type Command =
  | { type: 'place'; cells: Cell[] }
  | { type: 'remove'; cell: Cell }
  | { type: 'archer'; cell: Cell }
  | { type: 'shoot'; worldX: number; worldY: number }
  | { type: 'repair' }
  | { type: 'startWave' }
  | { type: 'setMode'; mode: Mode }
  | { type: 'toggleMute' }
  | { type: 'toggleMotion' }
  | { type: 'nothing' };

export function commandForKey(key: string, phase: Phase): Command | null;
export function screenToWorld(clientX: number, clientY: number, rect: DOMRect,
                              canvasW: number, canvasH: number): Vec2;
export function planDrag(a: Cell, b: Cell, budget: number,
                         blocked: (c: Cell) => boolean): Cell[];
```

### 6.2 Peta tombol

| Input | Fase `build` | Fase `wave` | Fase lain |
|---|---|---|---|
| Klik kiri slot | `place` (mode bata) / `archer` (mode pemanah) | `shoot` | `nothing` |
| Klik kiri inti | `repair` | `nothing` | `nothing` |
| Klik kanan | `remove` (bata atau puing) | `nothing` | `nothing` |
| `1` | `setMode brick` | `nothing` | `nothing` |
| `2` | `setMode archer` | `nothing` | `nothing` |
| `Space` | `startWave` | `nothing` | `nothing` |
| `Esc` | `setMode brick` | `nothing` | `nothing` |
| `M` | `toggleMute` | `toggleMute` | `toggleMute` |
| `R` | `toggleMotion` | `toggleMotion` | `toggleMotion` |

Keyboard tidak pernah menghasilkan `place` (tidak ada kursor keyboard di v1.0;
ini batas yang disadari, dicatat di backlog).

### 6.3 State machine drag

```
IDLE
 ├─ pointerdown(kiri, slot valid)  → ARMED (simpan cellA, x0, y0)
 │    ├─ pointerup dalam < 4 px    → PLACE satu cell, kembali IDLE
 │    └─ pointermove ≥ 4 px        → DRAGGING
 └─ pointerdown lain              → IDLE

DRAGGING
 ├─ pointermove                    → hitung cellB, preview = planDrag(cellA, cellB)
 └─ pointerup                      → PLACE semua sel di preview, IDLE
```

Ambang 4 px mencegah klik biasa dianggap drag sepanjang satu sel dan menaruh
dua bata.

`setPointerCapture` dipanggil saat `ARMED`; `releasePointerCapture` saat
`pointerup` dan `pointercancel` (keduanya ditangani, kalau tidak drag bisa
tertinggal aktif).

`contextmenu` dicegah di kanvas (`preventDefault`) supaya klik kanan tidak
membuka menu browser dan merusak alur.

### 6.4 `planDrag` (detail, termasuk aturan "lewati" vs "berhenti")

```
out = []
for c of cellsInLine(a, b):
  if (isRubble(c)) break                   // puing menghentikan drag
  if (hasBrick(c)) continue                // bata dilewati, drag lanjut
  if (!inBounds(c)) continue               // luar zona dilewati
  if (out.length >= budget) break          // bahan habis → berhenti
  out.push(c)
```

Perbedaan `break` vs `continue` di sini adalah inti dari dua kasus tepi:
puing (benda fisik) menghentikan; bata dan luar-zona hanya dilewati. Kalau
bata membuat drag berhenti, pemain tidak bisa menambal celah di tengah dinding
— dan itu terasa seperti bug.

### 6.5 `screenToWorld`

```
s = min(rect.width / 1920, rect.height / 1080)
ox = (rect.width  - 1920 * s) / 2
oy = (rect.height - 1080 * s) / 2
sx = clientX - rect.left - ox
sy = clientY - rect.top  - oy
worldX = sx / s / WORLD.scale
worldY = sy / s / WORLD.scale
```

`devicePixelRatio` **tidak** dipakai di sini: kanvas CSS dan kanvas buffer
diatur terpisah di `render/app.ts`, dan `rect` sudah dalam CSS px.

### 6.6 Uji wajib (7)

| Nama | Assertion |
|---|---|
| klik kanan saat wave | `nothing` |
| klik kanan mode pemanah | `nothing` |
| `planDrag` berhenti di puing | sel setelah puing tidak ada |
| `planDrag` melewati bata | celah setelah bata tetap terisi |
| `planDrag` anggaran | panjang = budget |
| `screenToWorld` 1920×1440 | (960,720) → (960,540) |
| `screenToWorld` letterbox kiri-kanan | (0, 720) pada rect 2400×1080 → x = 0 |

---

## 7. `systems/economy.ts`

### 7.1 Semantik

```ts
export class Economy {
  private m: number;
  constructor(initial: number);
  get materials(): number;
  set materials(v: number);            // dipakai retry; di-clamp ke 0..999
  canAfford(n: number): boolean;       // n >= 0 && m >= n
  spend(n: number): boolean;           // atomik; false → tidak berubah
  refund(n: number): void;             // m += n, clamp 999
  grantWave(waveNumber: number): number; // m += 12 * waveNumber; clamp 999
  repair(coreHp: number, maxHp: number): number;
}
```

### 7.2 Aturan perbaikan (persis)

```
if (coreHp >= maxHp) return coreHp                 // tidak memotong bahan
if (m < ECONOMY.repairCost) return coreHp          // tidak memotong
m -= repairCost
return min(maxHp, coreHp + repairAmount)
```

Klik berulang saat HP 490 → 500 menghabiskan 2 bahan sekali, lalu klik
berikutnya tidak memotong apa pun.

### 7.3 Uji waji b (6)

| Nama | Assertion |
|---|---|
| spend gagal | tetap 10 |
| refund penuh | kembali 10 |
| grantWave | 72, lalu 96 |
| repair penuh | HP 500, bahan tetap |
| repair 470 | HP 495, bahan −2 |
| repair mendekati penuh | 490 → 500, bukan 515 |

---

## 8. Boot dan penanganan error (`main.ts`)

Urutan boot yang wajib:

```
1. baca URL flag: ?debug ?stress ?slow
2. baca localStorage: vieal.mute, vieal.reducedMotion, vieal.tutorialSeen
3. await createApp(canvas)          // Pixi
4. try { await PhysicsWorld.create() } catch { tampilkanError(); return; }
5. muat sprite atlas (procedural, sinkron)
6. siapkan audio (belum resume)
7. loop.start()
```

`tampilkanError()` menaruh teks di tengah kanvas:
`Gagal memuat mesin fisika.` + `Muat ulang` (tombol yang memanggil
`location.reload()`), dan `console.error` pesan asli. Tidak ada layar putih.

`window.addEventListener('error')` dan `'unhandledrejection'` menulis ke
overlay `?debug` (dan ke konsol selalu). Tidak ada penelanan error.

---

## 9. Konstanta waktu (rangkuman silang)

| Hal | Nilai | Sumber |
|---|---|---|
| Langkah fisika | 1/60 s | §2 |
| Maks langkah/frame | 5 | §2 |
| Clamp dt | 0.1 s | §2 |
| Interval pukul goblin/pemanjat | 0.8 s | §2 |
| Interval pukul perusak | 2.0 s | §2 |
| Interval panah pemanah | 1.1 s | §2 |
| Cooldown panah manual | 0.35 s | §2 |
| Cooldown timpa | 0.25 s | §2 |
| Umur panah | 2 s | §2 |
| Umur pecahan | 2 s | §2 |
| Getar | 0.12 s | §2 |
| Angka damage | 0.6 s | §2 |
| Banner gelombang | 2.0 s | §2 |
| Freeze kalah | 0.08 s | §2 |
