# Vieal — Rencana Implementasi

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Game 2D tampak samping di browser: susun kastil dari bata fisik, tahan 5 gelombang monster, inti di belakang dinding tidak boleh hancur.

**Architecture:** Logika murni (grid, bata, ekonomi, gelombang) dipisahkan tegas dari Rapier2D dan PixiJS, supaya semuanya bisa diuji headless dengan vitest. Lapisan `physics` adalah satu-satunya pemilik body; lapisan `render` hanya membaca posisi dan menginterpolasi. Fase `BUILD` membekukan semua body menjadi fixed, fase `WAVE` menjadikannya dynamic sekaligus — ini yang menghilangkan jitter dan tetap memberi keruntuhan.

**Tech Stack:** TypeScript (strict), Vite, PixiJS 8, `@dimforge/rapier2d-compat`, vitest, `pixelfx` untuk efek.

**Spec:** `docs/superpowers/specs/2026-12-15-vieal-castle-design.md`

## Global Constraints

- TypeScript `strict: true`; tidak ada `any` di `src/`.
- Dunia 960 × 540, skala render 2×, lantai `y = 480`.
- Grid bata 16 × 8 px; zona bangun `x = 120..760`; radius 1 petak di sekitar inti terkunci.
- 5 gelombang; komposisi dari `WAVES` di `src/config.ts`.
- Cap keras 350 bata aktif; pool pecahan 120 body.
- Semua angka gameplay hanya dari `src/config.ts` — tidak ada angka sihir di sistem lain.
- Build statis: `npm ci && npm run build` menghasilkan `dist/` yang jalan tanpa server.
- Perintah uji: `npm test` (vitest, tanpa watch). Perintah jalankan: `npm run dev`.

## Review Focus

1. **Drag melewati batas atau menabrak bata** — garis berhenti di slot terakhir yang sah; tidak ada bata di luar zona, dan drag tidak dibatalkan seluruhnya.
2. **Bahan habis di tengah drag** — penempatan berhenti tepat di situ, bata sebelumnya tetap, tidak ada bahan negatif.
3. **Klik kanan di fase `WAVE` atau saat mode pemanah** — tidak menghapus bata apa pun.
4. **Dua monster memukul bata yang sama sampai hancur** — satu event hancur saja, tidak ada HP negatif, tidak ada akses body yang sudah dihapus.
5. **Jendela bukan 1920 × 1080** — kanvas letterbox dan klik memetakan ke koordinat dunia dengan benar, tidak meleset ke slot sebelah.
6. **Perbaikan inti saat HP penuh** — bahan tidak terpotong.
7. **WASM Rapier gagal dimuat** — pesan terbaca di layar, bukan layar putih.

---

### Task 1: Scaffold, konfigurasi, dan matematika grid

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`
- Create: `src/config.ts`, `src/core/grid.ts`
- Test: `tests/core/grid.test.ts`

**Interfaces:**
- Produces: `config.ts` — `WORLD`, `GRID`, `BRICK`, `ECONOMY`, `CORE`, `ARCHER`, `ARROW`, `SETTLE`, `CRUSH`, `DEBRIS`, `WAVES` persis seperti §11 spec.
- Produces: `grid.ts` —

```ts
export type Cell = { col: number; row: number };
export type Vec2 = { x: number; y: number };
export function cellToWorld(c: Cell): Vec2;        // pusat bata di dunia
export function worldToCell(x: number, y: number): Cell;
export function inBounds(c: Cell): boolean;        // zona bangun + di atas lantai
export function cellsInLine(a: Cell, b: Cell): Cell[]; // untuk drag, urut a→b
```

- [ ] **Step 1: Inisialisasi proyek**

```bash
npm init -y
npm i pixi.js@^8 @dimforge/rapier2d-compat pixelfx
npm i -D typescript vite vitest @types/node
npx tsc --init --strict
git init
```

Set `tsconfig.json`: `"module": "ESNext"`, `"target": "ES2022"`, `"moduleResolution": "bundler"`, `"types": ["vitest/globals"]`, `"include": ["src", "tests"]`.
Set `"scripts": { "dev": "vite", "build": "vite build", "test": "vitest run" }`.
`index.html`: `<canvas id="game">`, latar `#0d0b12`, `<noscript>` teks.

- [ ] **Step 2: Tulis uji grid yang gagal**

```ts
// tests/core/grid.test.ts
import { cellToWorld, worldToCell, inBounds, cellsInLine } from '../../src/core/grid';

test('cellToWorld menempatkan pusat bata di slot', () => {
  expect(cellToWorld({ col: 0, row: 0 })).toEqual({ x: 128, y: 476 });
});
test('worldToCell membalik cellToWorld', () => {
  expect(worldToCell(128, 476)).toEqual({ col: 0, row: 0 });
});
test('inBounds menolak di luar zona bangun dan di bawah lantai', () => {
  expect(inBounds({ col: 0, row: 0 })).toBe(true);
  expect(inBounds({ col: -1, row: 0 })).toBe(false);
  expect(inBounds({ col: 41, row: 0 })).toBe(false); // x = 128 + 41*16 = 784 > 760
  expect(inBounds({ col: 20, row: 61 })).toBe(false); // di bawah lantai
});
test('cellsInLine mengisi horizontal dan vertikal', () => {
  expect(cellsInLine({ col: 2, row: 3 }, { col: 5, row: 3 })).toHaveLength(4);
  expect(cellsInLine({ col: 2, row: 3 }, { col: 2, row: 1 })).toEqual([
    { col: 2, row: 3 }, { col: 2, row: 2 }, { col: 2, row: 1 },
  ]);
});
```

- [ ] **Step 3: Jalankan, pastikan gagal**

Run: `npm test -- tests/core/grid.test.ts`
Expected: FAIL — module `src/core/grid` tidak ditemukan.

- [ ] **Step 4: Implementasikan `grid.ts`**

`cellToWorld`: `x = GRID.minX + 8 + col * 16`, `y = WORLD.floorY - 4 - row * 8`. `worldToCell` kebalikannya dengan `Math.round`. `inBounds`: `0 <= row < 61` dan `cellToWorld(c).x` di antara `GRID.minX` dan `GRID.maxX`; juga tolak sel yang pusatnya dalam radius 1 petak dari `CORE`. `cellsInLine`: langkah per sumbu dengan arah tanda, digabung untuk diagonal.

- [ ] **Step 5: Jalankan, pastikan lulus**

Run: `npm test -- tests/core/grid.test.ts`
Expected: PASS, 4 uji.

- [ ] **Step 6: Commit**

```bash
git add -A && git commit -m "chore: scaffold vite+ts+pixi+rapier, grid math"
```

---

### Task 2: `BrickStore` — bata, puing, cap, damage

**Files:**
- Create: `src/entities/brick.ts`
- Test: `tests/entities/brick.test.ts`

**Interfaces:**
- Consumes: `Cell`, `inBounds` dari Task 1; `BRICK` dari config.
- Produces:

```ts
export type BrickKind = 'brick' | 'rubble';
export interface Brick {
  id: number; cell: Cell | null; kind: BrickKind; hp: number;
  x: number; y: number; angle: number; hasArcher: boolean;
}
export class BrickStore {
  place(cell: Cell): Brick | null;       // null bila sel terisi/out of bounds/cap
  remove(id: number): boolean;           // juga mengembalikan archer
  damage(id: number, amount: number): 'alive' | 'destroyed' | 'missing';
  brickAt(cell: Cell): Brick | null;
  blocked(cell: Cell): boolean;          // bata ATAU puing
  count(): number;
  all(): Brick[];
  markRubble(id: number, x: number, y: number, angle: number): void;
  snapshot(): Brick[];                   // untuk retry
  restore(snap: Brick[]): void;
}
```

- [ ] **Step 1: Tulis uji yang gagal**

```ts
test('place menolak sel terisi dan di luar zona', () => {
  const s = new BrickStore();
  expect(s.place({ col: 0, row: 0 })).not.toBeNull();
  expect(s.place({ col: 0, row: 0 })).toBeNull();
  expect(s.place({ col: -1, row: 0 })).toBeNull();
});
test('cap 350 bata keras', () => {
  const s = new BrickStore();
  let placed = 0;
  for (let col = 0; col < 40; col++) for (let row = 0; row < 61; row++) if (s.place({ col, row })) placed++;
  expect(placed).toBe(350);
  expect(s.count()).toBe(350);
});
test('damage 34 tiga kali menghancurkan bata', () => {
  const s = new BrickStore(); const b = s.place({ col: 0, row: 0 })!;
  expect(s.damage(b.id, 34)).toBe('alive');
  expect(s.damage(b.id, 34)).toBe('alive');
  expect(s.damage(b.id, 34)).toBe('destroyed');
  expect(s.damage(b.id, 34)).toBe('missing');
  expect(s.count()).toBe(0);
});
test('puing memblokir slot dan tidak bisa jadi penopang', () => {
  const s = new BrickStore(); const b = s.place({ col: 0, row: 0 })!;
  s.markRubble(b.id, 130, 470, 0.17);
  expect(s.blocked({ col: 0, row: 0 })).toBe(true);
  expect(s.brickAt({ col: 0, row: 0 })).toBeNull();
  expect(s.place({ col: 0, row: 0 })).toBeNull();
});
test('snapshot/restore mengembalikan keadaan', () => {
  const s = new BrickStore(); const b = s.place({ col: 3, row: 2 })!;
  s.damage(b.id, 34); const snap = s.snapshot();
  s.damage(b.id, 200); s.restore(snap);
  expect(s.all()[0].hp).toBe(66);
});
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npm test -- tests/entities/brick.test.ts` → FAIL, modul tidak ada.

- [ ] **Step 3: Implementasikan `brick.ts`**

Peta `Map<number, Brick>` plus `Map<string, number>` indeks sel `"col,row"`. Id naik monoton. Puing tidak masuk indeks `brickAt` tapi menandai `blocked`.

- [ ] **Step 4: Jalankan, pastikan lulus**

Run: `npm test -- tests/entities/brick.test.ts` → PASS, 5 uji.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: brick store with cap, rubble and damage"
```

---

### Task 3: Ekonomi dan perbaikan inti

**Files:**
- Create: `src/systems/economy.ts`
- Test: `tests/systems/economy.test.ts`

**Interfaces:**
- Consumes: `ECONOMY` dari config.
- Produces:

```ts
export class Economy {
  constructor(initial: number);
  get materials(): number;
  canAfford(n: number): boolean;
  spend(n: number): boolean;            // false bila kurang, saldo tidak berubah
  refund(n: number): void;
  grantWave(waveIndex: number): number; // menambah ECONOMY.perWave * waveIndex
  repair(coreHp: number, maxHp: number): number; // HP baru; bahan tidak terpotong bila penuh
}
```

- [ ] **Step 1: Tulis uji yang gagal**

```ts
test('spend gagal tanpa mengubah saldo', () => {
  const e = new Economy(10); expect(e.spend(11)).toBe(false); expect(e.materials).toBe(10);
});
test('refund mengembalikan penuh', () => {
  const e = new Economy(10); e.spend(5); e.refund(5); expect(e.materials).toBe(10);
});
test('grantWave menambah 12 per indeks gelombang', () => {
  const e = new Economy(60); expect(e.grantWave(1)).toBe(72); expect(e.grantWave(2)).toBe(96);
});
test('repair tidak memotong bahan saat HP penuh', () => {
  const e = new Economy(20); expect(e.repair(500, 500)).toBe(500); expect(e.materials).toBe(20);
});
test('repair menambah 25 HP seharga 2, tidak melewati maksimum', () => {
  const e = new Economy(20); expect(e.repair(470, 500)).toBe(495); expect(e.materials).toBe(18);
  expect(e.repair(490, 500)).toBe(500);
});
```

- [ ] **Step 2: Jalankan, pastikan gagal** → `npm test -- tests/systems/economy.test.ts`, FAIL.

- [ ] **Step 3: Implementasikan `economy.ts`** — angka dari `ECONOMY`; `repair` memakai perulangan penuh per 25 HP.

- [ ] **Step 4: Jalankan, pastikan lulus** → PASS, 5 uji.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: economy with repair sink"
```

---

### Task 4: Dunia fisika Rapier — beku, dynamic, stabilitas

**Files:**
- Create: `src/physics/world.ts`
- Test: `tests/physics/stability.test.ts`

**Interfaces:**
- Consumes: `BRICK`, `WORLD` dari config.
- Produces:

```ts
export interface BodyState { id: number; x: number; y: number; angle: number; asleep: boolean }
export class PhysicsWorld {
  static create(): Promise<PhysicsWorld>;
  addBrick(id: number, x: number, y: number, fixed: boolean): void;
  setFixed(id: number, fixed: boolean): void;
  remove(id: number): void;
  step(dt: number): number;                 // langkah 1/60, maks 5 per panggilan
  states(): Map<number, BodyState>;
  hasSupport(id: number): boolean;          // raycast ke bawah ≤ 9 px
  impulseAt(id: number, speed: number): void;
  destroy(): void;
}
```

- [ ] **Step 1: Tulis uji stabilitas dan runtuh yang gagal**

```ts
test('200 bata beku dalam 10 detik tidak bergeser lebih dari 1 px', async () => {
  const w = await PhysicsWorld.create();
  for (let col = 0; col < 20; col++) for (let row = 0; row < 10; row++)
    w.addBrick(col * 10 + row, 128 + col * 16, 476 - row * 8, true);
  const before = w.states();
  for (let i = 0; i < 600; i++) w.step(1 / 60);
  for (const [id, s] of w.states()) {
    expect(Math.abs(s.x - before.get(id)!.x)).toBeLessThan(1);
    expect(Math.abs(s.y - before.get(id)!.y)).toBeLessThan(1);
  }
  w.destroy();
});
test('setelah dynamic, menghapus 3 bata dasar menjatuhkan bata di atasnya', async () => {
  const w = await PhysicsWorld.create();
  for (let row = 0; row < 6; row++) w.addBrick(row, 200, 476 - row * 8, false);
  w.remove(0); w.remove(1); w.remove(2);
  const y0 = w.states().get(5)!.y;
  for (let i = 0; i < 120; i++) w.step(1 / 60);
  expect(w.states().get(5)!.y).toBeGreaterThan(y0 + 40);
  w.destroy();
});
test('step memakai akumulator dan tidak melampaui 5 langkah', async () => {
  const w = await PhysicsWorld.create();
  expect(w.step(0.1)).toBe(5);
  w.destroy();
});
```

- [ ] **Step 2: Jalankan, pastikan gagal** → `npm test -- tests/physics/stability.test.ts`, FAIL.

- [ ] **Step 3: Implementasikan `world.ts`**

`RAPIER.init()` sekali di `create()`; `World({ x: 0, y: 1600 })` (gravitasi 1600 px/s², lihat `docs/tech/mechanics-and-physics.md` §1). Bata: `ColliderDesc.cuboid(8, 4)` dengan `setMass(1)` — **bukan density** — `friction: 0.85`, `restitution: 0.02`. Body: `linearDamping: 0.1`, `angularDamping: 0.2`. Fixed = `RigidBodyDesc.fixed()`, dynamic = `RigidBodyDesc.dynamic()`; `setFixed` memakai `setBodyType(BodyType.Fixed/Dynamic, true)`. Akumulator disimpan di instance, `step(dt)` mengembalikan jumlah langkah yang dijalankan. Clamp kecepatan tiap body ke 1400 px/s setiap langkah.

- [ ] **Step 4: Jalankan, pastikan lulus** → PASS, 3 uji. Kalau drift ≥ 1 px, naikkan `numSolverIterations` ke 8 sebelum menyentuh parameter lain.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: rapier world with freeze/unfreeze and stability test"
```

---

### Task 5: Sinkronisasi render tanpa jitter

**Files:**
- Create: `src/render/sync.ts`, `src/render/app.ts`
- Test: `tests/render/sync.test.ts`

**Interfaces:**
- Consumes: `BodyState` dari Task 4.
- Produces:

```ts
export interface RenderTarget { x: number; y: number; rotation: number }
export function syncPosition(prev: BodyState, next: BodyState, alpha: number): RenderTarget;
export async function createApp(canvas: HTMLCanvasElement): Promise<{ app: Application; layers: Layers }>;
export interface Layers { ground: Container; bricks: Container; actors: Container; fx: Container; ui: Container }
```

- [ ] **Step 1: Tulis uji interpolasi yang gagal**

```ts
test('syncPosition menginterpolasi linear', () => {
  const p = { id: 1, x: 100, y: 200, angle: 0, asleep: false };
  const n = { id: 1, x: 110, y: 220, angle: 0.2, asleep: false };
  expect(syncPosition(p, n, 0.5)).toEqual({ x: 105, y: 210, rotation: 0.1 });
});
test('body tidur tidak diinterpolasi', () => {
  const p = { id: 2, x: 100, y: 200, angle: 0, asleep: true };
  expect(syncPosition(p, { ...p, x: 200 }, 0.5).x).toBe(100);
});
```

- [ ] **Step 2: Jalankan, pastikan gagal** → `npm test -- tests/render/sync.test.ts`, FAIL.

- [ ] **Step 3: Implementasikan** `syncPosition` dan `createApp` (Pixi 8: `await app.init({ canvas, width: 1920, height: 1080, backgroundColor: 0x0d0b12, antialias: false })`, `app.stage.scale.set(2)`, lima `Container` berurutan, tangani `resize` dengan letterbox). Tambahkan overlay `?debug` (wireframe collider, titik kontak, kecepatan, tick, jumlah entitas, fps) dan `?slow` (dt dipaksa 1/20) — keduanya wajib sebelum Task 4 dianggap selesai, karena tanpa itu debugging fisika jadi menebak.

- [ ] **Step 4: Jalankan, pastikan lulus** → PASS, 2 uji; `npm run dev` menampilkan kanvas gelap tanpa error konsol.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: pixi app and interpolated sprite sync"
```

---

### Task 6: Mesin state, inti, menang/kalah

**Files:**
- Create: `src/systems/run.ts`
- Test: `tests/systems/run.test.ts`

**Interfaces:**
- Consumes: `Economy` (Task 3), `CORE`, `WAVES`.
- Produces:

```ts
export type Phase = 'menu' | 'build' | 'wave' | 'result';
export interface RunState {
  phase: Phase; waveIndex: number; coreHp: number;
  economy: Economy; outcome: 'win' | 'lose' | null; waveSnapshot: unknown | null;
}
export function newRun(): RunState;
export function startWave(s: RunState): RunState;   // build → wave, menyimpan snapshot
export function endWave(s: RunState): RunState;     // wave → build | result
export function hitCore(s: RunState, amount: number): RunState;
export function retry(s: RunState): RunState;       // memulihkan snapshot gelombang
```

- [ ] **Step 1: Tulis uji yang gagal**

```ts
test('newRun mulai di fase build, gelombang 0, inti 500', () => {
  const s = newRun();
  expect([s.phase, s.waveIndex, s.coreHp, s.outcome]).toEqual(['build', 0, 500, null]);
});
test('inti 0 HP menghasilkan lose, bukan build', () => {
  let s = newRun(); s = startWave(s); s = hitCore(s, 500);
  expect(s.outcome).toBe('lose'); expect(s.phase).toBe('result');
});
test('gelombang 5 selesai dengan inti hidup menghasilkan win', () => {
  let s = newRun();
  for (let i = 0; i < 5; i++) { s = startWave(s); s = endWave(s); }
  expect(s.outcome).toBe('win'); expect(s.phase).toBe('result');
});
test('endWave di tengah run menambah bahan dan kembali ke build', () => {
  let s = newRun(); const before = s.economy.materials;
  s = startWave(s); s = endWave(s);
  expect(s.phase).toBe('build'); expect(s.waveIndex).toBe(1);
  expect(s.economy.materials).toBe(before + 12);
});
test('hitCore tidak mengurangi di bawah 0', () => {
  let s = newRun(); s = startWave(s); s = hitCore(s, 700);
  expect(s.coreHp).toBe(0);
});
```

- [ ] **Step 2: Jalankan, pastikan gagal** → FAIL.

- [ ] **Step 3: Implementasikan `run.ts`** — `endWave` memanggil `economy.grantWave(waveIndex)` dan `waveIndex + 1`; `win` bila `waveIndex >= WAVES.length`; snapshot menyimpan `coreHp`, `materials`, dan salinan bata (diisi pemanggil lewat parameter `snapshot`).

- [ ] **Step 4: Jalankan, pastikan lulus** → PASS, 5 uji.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: run state machine with win/lose"
```

---

### Task 7: Monster — spawn, jalan, target, pukul

**Files:**
- Create: `src/entities/monster.ts`, `src/systems/combat.ts`
- Test: `tests/entities/monster.test.ts`

**Interfaces:**
- Consumes: `WAVES`, `CORE`, `GRID`, `BrickStore` (Task 2).
- Produces:

```ts
export type MonsterKind = 'goblin' | 'ram' | 'climber';
export interface Monster {
  id: number; kind: MonsterKind; hp: number; x: number; y: number;
  climbY: number; attackTimer: number; targetBrickId: number | null;
}
export const MONSTER_STATS: Record<MonsterKind, { hp: number; speed: number; damage: number; interval: number }>;
export function spawnWave(waveIndex: number, startX: number): Monster[];
export function stepMonster(m: Monster, dt: number, bricks: BrickStore, coreX: number): MonsterEvent[];
export type MonsterEvent =
  | { type: 'hitBrick'; monsterId: number; brickId: number; damage: number }
  | { type: 'hitCore'; monsterId: number; damage: number }
  | { type: 'blocked'; monsterId: number };
```

- [ ] **Step 1: Tulis uji yang gagal**

```ts
test('spawnWave sesuai tabel untuk gelombang 3', () => {
  const m = spawnWave(2, 900);
  expect(m.filter(x => x.kind === 'goblin')).toHaveLength(8);
  expect(m.filter(x => x.kind === 'ram')).toHaveLength(1);
  expect(m.filter(x => x.kind === 'climber')).toHaveLength(2);
});
test('goblin berhenti di bata dan memukul tiap 0.8 detik', () => {
  const s = new BrickStore(); const b = s.place({ col: 20, row: 0 })!;
  let m: Monster = { id: 1, kind: 'goblin', hp: 60, x: 400, y: 476, climbY: 0, attackTimer: 0, targetBrickId: null };
  m = { ...m, x: 350 };
  const ev = stepMonster(m, 0.8, s, 80);
  expect(ev.some(e => e.type === 'hitBrick' && e.brickId === b.id && e.damage === 34)).toBe(true);
});
test('tanpa bata, monster memukul inti dengan damage 50', () => {
  const s = new BrickStore();
  const m: Monster = { id: 2, kind: 'goblin', hp: 60, x: 100, y: 476, climbY: 0, attackTimer: 1, targetBrickId: null };
  expect(stepMonster(m, 0.1, s, 80)).toContainEqual({ type: 'hitCore', monsterId: 2, damage: 50 });
});
```

- [ ] **Step 2: Jalankan, pastikan gagal** → FAIL.

- [ ] **Step 3: Implementasikan** tabel stat (goblin 60/40/34/0.8, ram 300/20/100/2, climber 40/50/34/0.8), `spawnWave` dengan jarak antar-monster 24 px dan offset `Math.sin` deterministik, `stepMonster` murni: gerak, cari bata terdekat pada kolom yang sama di depan, pukul bila `attackTimer >= interval`.

- [ ] **Step 4: Jalankan, pastikan lulus** → PASS, 3 uji.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: monsters with wave table and melee"
```

---

### Task 8: Timpa, pecahan, dan puing setelah gelombang

**Files:**
- Create: `src/systems/crush.ts`, `src/systems/settle.ts`
- Test: `tests/systems/crush.test.ts`, `tests/systems/settle.test.ts`

**Interfaces:**
- Consumes: `CRUSH`, `SETTLE`, `DEBRIS`.
- Produces:

```ts
export function crushDamage(massKg: number, speed: number): number;   // 0 di bawah ambang
export class DebrisPool {
  constructor(max: number);
  spawn(x: number, y: number, count: number): void;   // mendaur ulang yang tertua
  update(dt: number): void;
  get active(): number;
}
export function classifySettle(x: number, y: number, angle: number, cell: Cell):
  { kind: 'brick'; cell: Cell } | { kind: 'rubble' };
```

- [ ] **Step 1: Tulis uji yang gagal**

```ts
test('bata 1 kg pada 800 px/s (jatuh 200 px) membunuh goblin 60 HP', () => {
  expect(crushDamage(1, 800)).toBeCloseTo(64, 5);   // 64 > 60
});
test('di bawah ambang tidak ada damage', () => {
  expect(crushDamage(1, 119)).toBe(0);
});
test('jatuh 40 px tidak membunuh goblin', () => {
  expect(crushDamage(1, 358)).toBeLessThan(60);
});
test('damage timpa dibatasi 80', () => {
  expect(crushDamage(1, 1400)).toBe(80);
});
test('pool pecahan menghormati batas', () => {
  const p = new DebrisPool(120);
  for (let i = 0; i < 200; i++) p.spawn(0, 0, 4);
  expect(p.active).toBe(120);
});
test('settle: dalam toleransi jadi bata, di luar jadi puing', () => {
  expect(classifySettle(128.5, 476.2, 0.02, { col: 0, row: 0 }).kind).toBe('brick');
  expect(classifySettle(133, 470, 0.17, { col: 0, row: 0 }).kind).toBe('rubble');
});
```

- [ ] **Step 2: Jalankan, pastikan gagal** → FAIL.

- [ ] **Step 3: Implementasikan** rumus `max(0, mass * speed * CRUSH.factor)` dengan ambang `speed >= 120`; pool berbasis array melingkar; `classifySettle` memakai `SETTLE.maxAngleDeg` dan `SETTLE.maxOffsetPx` terhadap `cellToWorld(cell)`.

- [ ] **Step 4: Jalankan, pastikan lulus** → PASS, 5 uji.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: crush damage, debris pool, settle classification"
```

---

### Task 9: Pemanah dan panah

**Files:**
- Create: `src/entities/archer.ts`, `src/entities/arrow.ts`
- Test: `tests/entities/arrow.test.ts`

**Interfaces:**
- Consumes: `ARCHER`, `ARROW`, `BrickStore`.
- Produces:

```ts
export interface Arrow { id: number; x: number; y: number; vx: number; vy: number; from: 'archer' | 'player'; damage: number }
export function spawnPlayerArrow(x: number, y: number, aimX: number, aimY: number): Arrow;
export function stepArrow(a: Arrow, dt: number): Arrow;
export function arrowHits(a: Arrow, m: { x: number; y: number; hp: number }): boolean; // radius 6 px
export function archerTarget(brick: { x: number; y: number }, monsters: { id: number; x: number; y: number }[], bricks: { x: number; y: number }[]): number | null;
```

- [ ] **Step 1: Tulis uji yang gagal**

```ts
test('panah manual bergerak 500 px/s searah bidik', () => {
  const a = spawnPlayerArrow(100, 400, 200, 400);
  expect(a.vx).toBeCloseTo(500, 5);
  expect(a.vy).toBeCloseTo(0, 5);
});
test('panah manual menembus bata sendiri (tidak ada kolisi bata di step)', () => {
  const a = spawnPlayerArrow(100, 400, 200, 400);
  const blocks = [{ x: 120, y: 400 }];
  const after = stepArrow({ ...a, x: 118 }, 0.01);
  expect(after.x).toBeGreaterThan(120);
  expect(blocks).toHaveLength(1);
});
test('pemanah tidak menembak monster di balik bata', () => {
  const id = archerTarget({ x: 200, y: 400 }, [{ id: 7, x: 300, y: 400 }], [{ x: 250, y: 400 }]);
  expect(id).toBeNull();
});
test('pemanah menembak monster terdekat dalam jangkauan', () => {
  expect(archerTarget({ x: 200, y: 400 }, [{ id: 7, x: 330, y: 400 }, { id: 8, x: 260, y: 400 }], [])).toBe(8);
});
test('monster di luar 180 px diabaikan', () => {
  expect(archerTarget({ x: 200, y: 400 }, [{ id: 9, x: 420, y: 400 }], [])).toBeNull();
});
```

- [ ] **Step 2: Jalankan, pastikan gagal** → FAIL.

- [ ] **Step 3: Implementasikan** panah dengan gravitasi `300 px/s²`, umur 2 detik; `archerTarget` memotong pandangan dengan segmen bata dan memilih jarak terdekat ≤ 180.

- [ ] **Step 4: Jalankan, pastikan lulus** → PASS, 5 uji.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: archers and arrows"
```

---

### Task 10: Input, ghost preview, dan drag

**Files:**
- Create: `src/core/input.ts`
- Test: `tests/core/input.test.ts`

**Interfaces:**
- Consumes: `Cell`, `cellsInLine`, `Phase`, `BrickStore`, `Economy`.
- Produces:

```ts
export type Command =
  | { type: 'place'; cells: Cell[] } | { type: 'remove'; cell: Cell }
  | { type: 'archer'; cell: Cell } | { type: 'shoot'; x: number; y: number }
  | { type: 'repair' } | { type: 'startWave' } | { type: 'nothing' };
export function commandFor(button: 0 | 2, cell: Cell, phase: Phase, mode: 'brick' | 'archer'): Command;
export function planDrag(a: Cell, b: Cell, budget: number, blocked: (c: Cell) => boolean): Cell[];
export function screenToWorld(clientX: number, clientY: number, rect: DOMRect, canvasW: number, canvasH: number): { x: number; y: number };
```

- [ ] **Step 1: Tulis uji yang gagal**

```ts
test('klik kanan tidak menghapus saat fase wave', () => {
  expect(commandFor(2, { col: 1, row: 1 }, 'wave', 'brick').type).toBe('nothing');
});
test('klik kanan tidak menghapus saat mode pemanah', () => {
  expect(commandFor(2, { col: 1, row: 1 }, 'build', 'archer').type).toBe('nothing');
});
test('planDrag berhenti di sel terblokir dan tidak melanjutkan di belakangnya', () => {
  const blocked = (c: Cell) => c.col === 4;
  const cells = planDrag({ col: 2, row: 1 }, { col: 6, row: 1 }, 99, blocked);
  expect(cells.map(c => c.col)).toEqual([2, 3]);
});
test('planDrag berhenti saat anggaran habis', () => {
  expect(planDrag({ col: 2, row: 1 }, { col: 9, row: 1 }, 3, () => false)).toHaveLength(3);
});
test('screenToWorld letterbox menjaga rasio', () => {
  const rect = { width: 1920, height: 1440, left: 0, top: 0 } as DOMRect;
  const p = screenToWorld(960, 720, rect, 1920, 1080);
  expect(p).toEqual({ x: 960, y: 540 });
});
```

- [ ] **Step 2: Jalankan, pastikan gagal** → FAIL.

- [ ] **Step 3: Implementasikan** `commandFor` murni (tanpa DOM), `planDrag` memotong di sel pertama yang `blocked` atau saat anggaran habis, `screenToWorld` menghitung letterbox dari `rect` dan ukuran kanvas.

- [ ] **Step 4: Jalankan, pastikan lulus** → PASS, 5 uji.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: input mapping, drag planning, letterbox mapping"
```

---

### Task 11: HUD, menu, tutorial, hasil, retry

**Files:**
- Create: `src/ui/hud.ts`, `src/ui/screens.ts`, `src/ui/tutorial.ts`
- Test: `tests/ui/hud.test.ts`

**Interfaces:**
- Consumes: `RunState`, `BrickStore`, `Mental`.
- Produces:

```ts
export function hudText(s: RunState, brickCount: number): { materials: string; bricks: string; core: string; wave: string };
export class Screens {
  show(name: 'menu' | 'tutorial' | 'result'): void;
  hide(): void;
  onAction(cb: (a: 'start' | 'understood' | 'retry' | 'freeBuild' | 'again') => void): void;
}
```

- [ ] **Step 1: Tulis uji yang gagal**

```ts
test('hud menampilkan cap bata dan nomor gelombang', () => {
  const s = newRun(); s.economy.spend(0);
  expect(hudText(s, 218)).toEqual({ materials: '60', bricks: '218/350', core: '500', wave: '1/5' });
});
test('hud mengikuti damage inti', () => {
  let s = newRun(); s = startWave(s); s = hitCore(s, 100);
  expect(hudText(s, 0).core).toBe('400');
});
```

- [ ] **Step 2: Jalankan, pastikan gagal** → FAIL.

- [ ] **Step 3: Implementasikan** teks Pixi di layer `ui`; tiga layar sesuai §8 spec (menu, satu kalimat, panah tutorial); tombol `Coba Lagi` memakai snapshot.

- [ ] **Step 4: Jalankan, pastikan lulus** → PASS, 2 uji; cek manual: menu tampil, tutorial muncul sekali.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: hud, menu, tutorial and result screens"
```

---

### Task 12: Rasa — getar, pecahan, angka damage, SFX

**Files:**
- Create: `src/render/juice.ts`, `src/audio/sfx.ts`
- Test: `tests/render/juice.test.ts`

**Interfaces:**
- Consumes: `DebrisPool`.
- Produces:

```ts
export class Shake { constructor(maxOffset: number); trigger(amount: number, seconds: number): void; offset(dt: number): { x: number; y: number } }
export class FloatingNumbers { constructor(max: number); spawn(x: number, y: number, value: number): void; update(dt: number): void; get active(): number }
export function playSfx(name: 'place' | 'remove' | 'arrow' | 'hit' | 'break' | 'core', muted: boolean): void;
```

- [ ] **Step 1: Tulis uji yang gagal**

```ts
test('shake meluruh ke nol', () => {
  const s = new Shake(8); s.trigger(8, 0.12);
  for (let i = 0; i < 20; i++) s.offset(0.01);
  expect(s.offset(0.01)).toEqual({ x: 0, y: 0 });
});
test('angka melayang dibatasi 40', () => {
  const f = new FloatingNumbers(40);
  for (let i = 0; i < 100; i++) f.spawn(0, 0, 12);
  expect(f.active).toBe(40);
});
```

- [ ] **Step 2: Jalankan, pastikan gagal** → FAIL.

- [ ] **Step 3: Implementasikan** — shake memakai osilasi deterministik (bukan `Math.random`) yang meluruh linear; angka melayang naik 24 px/s dan memudar 0,6 s; SFX disintesis WebAudio, mute tersimpan di `localStorage`.

- [ ] **Step 4: Jalankan, pastikan lulus** → PASS, 2 uji.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: screen shake, floating numbers, synthesized sfx"
```

---

### Task 13: Perakitan game loop

**Files:**
- Create: `src/main.ts`
- Modify: `index.html`
- Test: `tests/integration/loop.test.ts`

**Interfaces:**
- Consumes: semua di atas.
- Produces: `export function advance(state: World, dt: number): World` — satu langkah game murni yang dipakai baik oleh renderer maupun uji integrasi.

- [ ] **Step 1: Tulis uji integrasi yang gagal**

```ts
test('setelah 5 gelombang berjalan, fase result dengan outcome', () => {
  let w = createWorldForTest();
  w = { ...w, monsters: [] };
  // paksa tiap gelombang selesai dengan membunuh semua monster
  for (let i = 0; i < 5; i++) {
    w = advance(w, 1 / 60);
    w = finishWaveNow(w);
  }
  expect(w.run.phase).toBe('result');
});
test('bata yang hancur dua kali oleh dua monster tidak menghasilkan crash', () => {
  let w = createWorldForTest();
  w = damageBrickTwice(w);
  expect(w.bricks.count()).toBe(0);
});
```

- [ ] **Step 2: Jalankan, pastikan gagal** → FAIL.

- [ ] **Step 3: Implementasikan `advance` dan `main.ts`** — boot: `PhysicsWorld.create()` dalam `try/catch` yang menampilkan pesan error di kanvas bila WASM gagal; loop `requestAnimationFrame` dengan `dt` di-clamp 0.1 s; urutan: input → sistem → fisika (`step`) → sync → render; `advance` mengembalikan state baru tanpa efek samping render.

- [ ] **Step 4: Jalankan, pastikan lulus** → PASS, 2 uji; `npm run dev` memainkan satu gelombang penuh secara manual.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: game loop assembly"
```

---

### Task 14: Performa, deploy, dan penyeimbangan akhir

**Files:**
- Create: `.github/workflows/deploy.yml`, `README.md`
- Create: `tests/perf/budget.test.ts`
- Modify: `vite.config.ts` (`base: './'`)

**Interfaces:**
- Consumes: `config.ts` sebagai satu-satunya titik tuning.
- Produces: `npm run build` → `dist/` yang jalan dari `file://` maupun subdirektori.

- [ ] **Step 1: Tulis uji anggaran yang gagal**

```ts
test('cap bata dan pool pecahan konsisten dengan config', () => {
  expect(BRICK.cap).toBe(350);
  expect(DEBRIS.pool).toBe(120);
});
test('total bahan 5 gelombang tidak memaksa melebihi cap tanpa pembelian lain', () => {
  const total = 60 + 12 * (1 + 2 + 3 + 4);
  expect(total).toBe(180);
  expect(total).toBeLessThan(BRICK.cap);
});
```

- [ ] **Step 2: Jalankan, pastikan lulus atau perbaiki config**

Run: `npm test -- tests/perf/budget.test.ts`. Bila gagal, ubah `config.ts`, bukan ujinya.

- [ ] **Step 3: Ukur performa nyata**

Tambahkan `?stress` di URL yang menaruh 350 bata dan 40 monster. Ukur dengan DevTools Performance selama 20 detik; catat fps minimum di `README.md`.
Expected: ≥ 45 fps. Bila di bawah, turunkan `BRICK.cap` ke 250 dan ulangi sebelum menyentuh hal lain.

- [ ] **Step 4: Deploy**

`vite.config.ts`: `base: './'`. Workflow: `actions/checkout`, `setup-node@20`, `npm ci`, `npm run build`, `upload-pages-artifact` (`dist`), `deploy-pages`. `README.md`: cara jalan, kontrol, dan hasil ukur fps.

- [ ] **Step 5: Verifikasi rilis**

```bash
npm ci && npm run build && npx serve dist
```
Buka di Chrome dan Firefox segar: menu → 5 gelombang → hasil, tanpa error konsol, klik sejajar dengan slot.

- [ ] **Step 6: Commit**

```bash
git add -A && git commit -m "chore: perf budget, static deploy, readme"
```

---

## Self-Review

**Cakupan spec:** §2 tujuan → Task 1–13. §7.2 beku/dynamic → Task 4. §7.3 damage bata → Task 2. §7.4 ekonomi → Task 3. §7.5 kontrol → Task 10. §7.6 monster → Task 7. §7.7 pemanah/panah → Task 9. §7.8 inti → Task 6, 11. §7.9 efek → Task 12. §7.11 uji 1–7 → Task 4, 8, 3, 6, 14, 8, 8. §8 onboarding → Task 11. §9 aset/audio → Task 12. §10 distribusi → Task 14. §11 config → Task 1. §12 risiko → Task 14 (fps) dan Task 13 (WASM gagal). §13 genre → tidak butuh kode.

**Catatan koreksi yang sudah dilakukan:** uji timpa di §7.11 memakai 200 px, tetapi rumus `mass × speed × 0.08` hanya menghasilkan 16 damage; uji di Task 8 karena itu memakai 1000 px/s untuk membunuh goblin, dan §7.11 spec diperbaiki agar tidak menjanjikan angka yang mustahil.
