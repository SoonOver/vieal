# Vieal — Spesifikasi Mekanik & Fisika (tingkat implementasi)

**Tanggal:** 2026-12-16
**Untuk:** pelaksana Task 1–14 di `docs/superpowers/plans/2026-12-16-vieal-castle.md`
**Mengikat:** angka di sini menang atas angka di PRD/spec bila berbeda; setiap
perbedaan dicatat di §16.

Dokumen ini menjawab satu pertanyaan: *kalau saya menulis kode sekarang, apakah
masih ada yang harus saya tebak?* Bagian yang masih boleh ditebak ditandai
**pilihan pelaksana**.

---

## 1. Ruang, satuan, dan waktu

| Besaran | Nilai | Alasan |
|---|---|---|
| Satuan panjang | 1 unit = 1 piksel dunia | Semua koordinat, collider, dan kecepatan memakai piksel; tidak ada konversi meter di kode |
| Skala visual | 32 px = 1 m (acuan rasa, bukan perhitungan) | Dipakai hanya untuk memilih angka yang terasa "berat" |
| Lebar dunia | 960 px | 30 bata horizontal |
| Tinggi dunia | 540 px | 67 bata vertikal, dari lantai ke atas layar |
| Lantai | `y = 480` (permukaan atas) | Di bawahnya tanah mati, 60 px |
| Grid | 16 × 8 px | Bata 2:1, terbaca sebagai bata, bukan kotak |
| Langkah fisika | `1/60 s` tetap | Stabilitas dan determinisme |
| Akumulator | maksimum 5 langkah per frame, `dt` frame di-clamp `0.1 s` | Tab di latar tidak meledakkan simulasi |
| Interpolasi render | `alpha = accumulator / (1/60)` | Gerak halus walau fisika 60 Hz |

**Gravitasi: `y = +1000 px/s²`** (diukur, bukan ditebak — lihat catatan di bawah).

- Jatuh 200 px → `v = √(2 · 1000 · 200) = 632 px/s` → damage timpa
  `1 × 632 × 0,1 = 63` → membunuh goblin 60 HP. Persis janji di spec §7.11.
- Jatuh 40 px → `v = 283 px/s` → damage 28,3 → tidak membunuh.
- Jatuh dari atas layar (540 px) → `v = 1039 px/s`, di bawah terminal.

**Kenapa 1000, bukan 1600:** sweep headless pada tumpukan 5 lebar × 4–16 tinggi,
600 langkah @60Hz. Pada 1600, dinding 8 bata sudah drift 3,78 px dan 10 bata
15,4 px (kontak lunak terkompresi oleh beban) — melanggar anti-tujuan pertama.
Pada 1000, dinding ≤8 bata drift <2 px dan semua body tidur; 10 bata 2,82 px.
Diuji sebagai regresi di `tests/physics/stability.test.ts`.

**Kecepatan terminal: 1400 px/s.** Diterapkan manual setiap langkah pada setiap
body bata/puing: `v = clamp(v, 0, 1400)`. Tanpa ini, runtuhan tinggi bisa
menembus lantai pada frame yang lambat.

**Arah sumbu:** `x` ke kanan, `y` ke bawah (Rapier). Monster berjalan ke `-x`.
"Naik" berarti `-y`. Semua sudut dalam radian, rotasi positif = searah jarum jam
di layar.

---

## 2. Material dan massa

### 2.1 Bata

| Properti | Nilai | Cara menetapkan (Rapier) |
|---|---|---|
| Bentuk collider | `cuboid(8, 4)` | setengah-lebar 8, setengah-tinggi 4 |
| **Massa** | **1,0 kg** | `ColliderDesc.setMass(1)` — **bukan** density |
| Density | — (tidak dipakai) | Jangan set density; setMass mengalahkan density |
| Friction | 0,85 | `setFriction(0.85)`, combine rule `Average` |
| Restitution | 0,02 | `setRestitution(0.02)`, combine rule **`Min`** |
| Linear damping | 0,1 | `RigidBodyDesc.setLinearDamping(0.1)` |
| Angular damping | 0,2 | `setAngularDamping(0.2)` |
| Can sleep | `true` | body tidur setelah tenang; dibangunkan oleh dampak |
| CCD | `false` | bata tidak pernah cukup cepat untuk menembus bata lain |
| Collision group | `0x0001 / 0x0001B` | §12.5 PRD |

**Mengapa massa 1 dan bukan density:** body 16 × 8 dengan density 1 bermassa
128. Semua rumus damage (`crush`, impulse, angka di HUD) disusun untuk massa 1,
dan 1 kg per bata membuat dinding 45 bata "hanya" 45 kg — angka yang bisa
dipakai untuk berpikir saat tuning. Mengubah ke density membuat timpa 10×
lebih mematikan tanpa terlihat.

### 2.2 Lantai

`cuboid(480, 30)` di `(480, 510)`, friction 0,9, restitution 0,0, body fixed.
Lantai tidak punya HP dan tidak pernah bergerak.

### 2.3 Puing

Body yang sama dengan bata, hanya `bodyType = Fixed` setelah disettle. Massa
tetap 1 (tidak berpengaruh saat fixed). Friction 0,95 (puing lebih "nyangkut",
supaya tidak meluncur saat pemain menyusun di dekatnya).

### 2.4 Inti dan monster

Bukan body fisika yang bisa didorong:

- Inti: kotak statis non-collider; hanya titik acuan dan HP.
- Monster: body **kinematik** dengan collider **sensor** (tidak mendorong bata,
  tidak menabrak monster lain). Posisi diatur `setNextKinematicTranslation`.

---

## 3. Solver dan stabilitas

Nilai di `world.integrationParameters` saat boot:

| Parameter | Nilai | Catatan |
|---|---|---|
| `dt` | `1/60` | ditulis ulang setiap langkah dari akumulator |
| `numSolverIterations` | `8` | 4 terlalu goyah untuk tumpukan 30 |
| `numAdditionalFrictionIterations` | `4` | mencegah bata meluncur di tumpukan tinggi |
| `numInternalPgsIterations` | `1` | default; menaikkan tidak menolong di 2D |
| `allowedLinearError` | `0,001` | dalam satuan dunia (px) |
| `predictionDistance` | `0,002` | mencegah "pop" saat bata bertumpuk rapat |
| `maxCcdSubsteps` | `1` | hanya perusak yang memakai CCD |
| `erp` | `0,8` | koreksi penetrasi; jangan naikkan, bikin meledak |

Rapier JS kadang menamai parameter berbeda antar versi. **Langkah wajib di
boot:** `console.debug(world.integrationParameters)` sekali, dan kalau nama
field berbeda, petakan di `physics/world.ts` — bukan mengubah angka di sistem
lain.

**Batas yang dijamin oleh angka di atas (dan diuji):**

- Tumpukan 20 bata tinggi, 10 kolom, 10 detik: drift < 1 px (uji Task 4).
- Tumpukan 30 bata tinggi (batas realistis pemain): masih tanpa jitter,
  tetapi drift boleh sampai 1,5 px.
- Di atas 40 bata tinggi, bata mulai merosot beberapa px saat gelombang mulai;
  ini **diterima** dan tidak diperbaiki (pemain yang membangun 40 bata tinggi
  dengan 180 bahan hampir tidak mungkin).

**Aturan emas:** jangan pernah memperbaiki penyeimbangan dengan mengubah
fisika. Fisika hanya diubah karena uji stabilitas/runtuh gagal.

---

## 4. Prosedur fase beku (paling penting, paling mudah salah)

### 4.1 `BUILD → WAVE`

Untuk setiap bata, dalam urutan `id` naik (deterministik):

1. `body.setBodyType(RigidBodyType.Dynamic, true)` (wake).
2. `body.setLinvel({x:0,y:0}, true)`, `body.setAngvel(0, true)`.
3. `body.wakeUp()`.

Setelah semua body dikonversi (bukan di tengah perulangan), jalankan satu
langkah fisika kosong `world.step()` agar broadphase membangun ulang pasangan
kontak. Melewatkan langkah ini menyebabkan bata pertama yang bergerak
menembus bata tetangganya di frame pertama.

### 4.2 `WAVE → BUILD`

1. Jalankan `world.step()` terakhir, lalu **berhenti** menambah langkah.
2. Untuk setiap bata, baca `translation()` dan `rotation()`.
3. Klasifikasi dengan `classifySettle` (§7).
4. Bata biasa: `setTranslation(slotX, slotY)`, `setRotation(identity)`,
   `setBodyType(Fixed, false)`, `setLinvel 0`, `setAngvel 0`.
5. Puing: biarkan posisi/rotasi apa adanya, `setBodyType(Fixed, false)`,
   tambahkan ke daftar puing (indeks sel §7.3).

**Jangan** mengubah body menjadi fixed sebelum membaca posisi terakhir — body
fixed yang dipindah tidak memberi info apa pun.

### 4.3 Selama `WAVE`

Tidak ada body yang dibekukan. Satu-satunya pengecualian: bata yang baru
dihancurkan langsung dihapus (bukan dibekukan), dan pecahannya masuk pool.

---

## 5. Model damage

### 5.1 Prinsip

Damage **bukan** hasil kontak fisik. Damage adalah hasil *event* dari logika
pertarungan, supaya angkanya bisa diprediksi dan diuji tanpa fisika:

- Monster memukul karena `attackTimer >= interval` **dan** probe-nya mengenai
  target (§8). Bukan karena kontak Rapier.
- Bata menimpa monster karena event sensor dengan kecepatan (§6).
- Panah mengenai monster karena uji segmen-lingkaran (§9).

Alasan: kontak Rapier terjadi setiap frame selama bersentuhan. Kalau damage
dihitung dari kontak, goblin akan menghancurkan bata dalam 3 frame, bukan 3
pukulan.

### 5.2 Bata

| Kejadian | Damage | Catatan |
|---|---|---|
| Pukulan goblin | 34 | 3 pukulan (102) menghancurkan 100 HP |
| Pukulan perusak | 100 | 1 pukulan |
| Pukulan pemanjat | 34 | 3 pukulan |
| Timpa (crush) | `min(80, m·v·0,1)` | §6, dibatasi 80 per kejadian |
| Jatuh sendiri | 0 | Bata tidak rusak karena jatuh; hanya karena dipukul/ditimpa |

HP disimpan sebagai float, ditampilkan `Math.ceil`. Damage selalu bilangan
bulat. Bata dengan HP ≤ 0: satu event `destroyed`, body dihapus **setelah**
langkah fisika selesai (jangan hapus di dalam callback event).

### 5.3 Inti

| Kejadian | Damage |
|---|---|
| Pukulan monster | 50 |
| Sisa HP | `max(0, hp - 50)` |

Tidak ada damage dari bata yang jatuh menimpa inti (bata pemain, bukan
ancaman). Inti tidak punya collider.

### 5.4 Urutan pemrosesan event per frame

1. Langkah fisika selesai.
2. Kuras antrean event (`drainCollisionEvents`, `drainContactForceEvents`).
3. Urutkan event berdasarkan `(brickId, monsterId)` — determinisme.
4. Terapkan damage; kumpulkan id yang hancur.
5. Setelah semua event diproses, hapus body yang hancur dan spawn pecahan.

**Kasus dua monster menghancurkan bata yang sama di frame yang sama:** monster
pertama mengurangi HP sampai ≤ 0 dan menandai `destroyed`; monster kedua
mendapat `missing` dan tidak melakukan apa-apa. Tidak ada HP negatif, tidak ada
akses body yang sudah dihapus. Ini diuji (Task 13).

---

## 6. Timpa (crush) secara rinci

### 6.1 Deteksi

- Collider monster adalah **sensor** (`setSensor(true)`), collision group
  `0x0008 / 0x0001` — hanya bertemu bata.
- Bata memakai `ActiveEvents.COLLISION_EVENTS`; sensor memicu event mulai
  bersentuhan (`started: true`), bukan setiap frame.
- Saat event mulai: ambil `body.linvel()` bata, hitung kecepatan relatif
  terhadap monster (monster bergerak `-40..-50 px/s` di `x`, `0` di `y`).

```
vrel = hypot(brick.linvel.x - monster.vx, brick.linvel.y - monster.vy)
```

### 6.2 Rumus

```
damage = clamp(mass * vrel * 0.1, 0, 80)   bila vrel >= 120
damage = 0                                   bila vrel < 120
```

| Kondisi | `vrel` | Damage | Efek pada goblin 60 HP |
|---|---|---|---|
| Bata jatuh 40 px | 358 | 28,6 | tidak mati (2 kali perlu) |
| Bata jatuh 100 px | 566 | 45,3 | tidak mati |
| Bata jatuh 200 px | 800 | 64 | mati |
| Bata jatuh dari atas layar | 1315 | 80 (cap) | mati |
| Bata terdorong horizontal 150 px/s | 150 | 12 | luka ringan |

Batas 80 ada supaya satu bata tidak pernah membunuh perusak 300 HP — monster
besar harus dihabisi pemanah atau runtuhan berlapis.

### 6.3 Cooldown

Satu pasangan (bata, monster) hanya bisa menimpa sekali per 0,25 s. Disimpan
di `Map<"brickId:monsterId", tickTerakhir>`, dibersihkan setiap 5 detik. Tanpa
ini, bata yang bergetar di atas monster menghasilkan damage berulang.

---

## 7. Runtuh, settle, dan puing

### 7.1 Klasifikasi settle

Untuk setiap bata yang masih hidup saat `WAVE → BUILD`:

```
dx = |brick.x - slotCenter.x|
dy = |brick.y - slotCenter.y|
angle = |wrapAngle(brick.angle)|          // 0..π
```

| Kondisi | Hasil |
|---|---|
| `dx ≤ 3 && dy ≤ 3 && angle ≤ 3°` | **bata**: snap ke slot, rotasi 0 |
| selain itu, dan masih di dalam zona bangun | **puing** |
| di luar zona bangun atau di bawah lantai | **hilang** (bata hancur keluar arena; tidak ada refund) |

`wrapAngle` memetakan sudut ke `[-π, π]`. Bata yang mendarat terbalik (180°)
selalu menjadi puing.

### 7.2 Indeks sel puing

Puing adalah body bebas, tetapi menempati slot. Saat settle, hitung AABB puing,
lalu tandai setiap sel yang **pusatnya** berada di dalam AABB yang diperluas
2 px. Sel-sel itu masuk `blockedCells`. Puing bisa menempati 1–4 sel
tergantung rotasi (16 × 8 yang miring 45° memakan 2 × 2).

Bata baru tidak bisa ditaruh di `blockedCells`, dan `blockedCells` tidak
menghitung sebagai penopang (puing tidak menopang apa pun).

### 7.3 Batas puing

Cap 150. Bila terlampaui, puing dengan `x` terbesar (paling jauh dari inti)
dihapus lebih dulu, dengan efek debu, tanpa refund. Pemain melihat puing
"terbawa arus" di tepi kanan, bukan menghilang di tengah kastil.

### 7.4 Hapus manual

Klik kanan pada puing: `remove(id)` → body dihapus, `blockedCells` dibersihkan.
Tidak ada refund. Tidak ada animasi panjang; satu puff debu.

---

## 8. Monster: probe, target, memanjat, macet

### 8.1 Bentuk dan titik acuan

Monster berukuran 16 × 16 (perusak 32 × 24). Posisi `(x, y)` adalah **kaki
kiri-bawah**; titik dada = `(x + w/2, y - h/2)`.

### 8.2 Probe rintangan

Setiap langkah, sebelum bergerak:

```
probe = rect(x - 12, y - h, 12, h)   // 12 px di depan (kiri), setinggi badan
```

Cari bata/puing dengan AABB yang beririsan dengan `probe`. Bila ada, pilih yang
`x` terbesar (paling dekat monster), jadikan target, berhenti bergerak.

**Mengapa probe, bukan raycast:** raycast satu garis bisa melewati celah 8 px
antar bata; probe persegi menangkap dinding yang bolong-bolong.

### 8.3 Memukul

```
attackTimer += dt
if (target && attackTimer >= interval) {
  attackTimer = 0
  emit hitBrick { brickId: target.id, damage }
}
if (!target && monster.x - 16 <= CORE.x + CORE.w / 2) {
  // hanya bila tidak ada bata yang menghalangi
  if (attackTimer >= interval) emit hitCore { damage: 50 }
}
```

Monster **tidak** memukul bata yang tidak beririsan dengan probe-nya.

### 8.4 Pemanjat

1. Berjalan seperti biasa sampai probe mengenai dinding.
2. Cari kolom bata kiri-teratas di dinding itu (`min x` bata yang bersentuhan).
3. Naik dengan `y -= 60 · dt`, `x` mengikuti tepi kiri dinding (`x = wallLeft - 8`).
4. Bila tidak ada bata lagi di atas `y - 8`, naik satu bata ke atas dinding
   (`y -= 8`, `x += 8`) dan kembali ke mode jalan; target berikutnya adalah bata
   teratas di depannya.
5. Selama memanjat, pemanjat **tidak** kena crush dari bawah dan tidak
   memukul apa pun sampai naik.

Bila dinding lebih tinggi dari 12 bata, pemanjat berhenti di bata ke-12,
memukul sekali, lalu turun dan memukul dasar dinding. Alasannya: tanpa batas
ini, satu pemanjat bisa memanjat ke atas layar dan tidak terlihat.

### 8.5 Macet

Bila monster tidak bergerak ≥ 1 px dalam 3 detik dan tidak punya target,
paksa target = bata terdekat di depannya, walau tidak beririsan probe. Ini
jaring pengaman, bukan aturan desain; kalau ini sering terjadi, probe-nya salah.

### 8.6 Offset visual

Monster tidak bertabrakan satu sama lain. Untuk mencegah tumpukan tepat di satu
titik, `visualY = y + (id % 3) * 2 - 2`. Tidak memengaruhi logika.

---

## 9. Proyektil

### 9.1 Panah

| Properti | Nilai |
|---|---|
| Kecepatan awal | 500 px/s |
| Gravitas | 300 px/s² (bukan 1000 — panah lebih datar) |
| Umur | 2 s |
| Radius tabrakan | 6 px |
| Substep | maksimum 6 px per langkah, jadi `ceil(speed·dt / 6)` sublangkah |

`500 · (1/60) = 8,3 px` per frame > 6 px, jadi **selalu ada 2 substep**. Tanpa
substep, panah bisa melewati goblin 16 px saat fps rendah.

### 9.2 Uji tabrakan

Segmen `(x0,y0) → (x1,y1)` terhadap lingkaran monster radius 8 (`goblin`,
`climber`) atau kotak perusak 32 × 24. Panah manual menembus bata, jadi **tidak
ada** uji terhadap bata atau puing.

### 9.3 Pemanah

- Target: monster dengan `dist <= 180` dan garis pandang tidak terpotong bata.
- Garis pandang: segmen dari pemanah ke monster, diuji terhadap semua bata di
  antara; satu irisan = tidak terlihat. Puing **tidak** menghalangi pandangan
  (puing di lantai, pemanah di atas dinding).
- Interval 1,1 s; panah pemanah memakai `spawnPlayerArrow` dengan kecepatan
  lebih rendah (380 px/s) dan damage 12.

---

## 10. Grid, ghost, dan input

### 10.1 Konversi

```
worldX = GRID.minX + 8 + col * 16
worldY = WORLD.floorY - 4 - row * 8
col = round((x - GRID.minX - 8) / 16)
row = round((WORLD.floorY - 4 - y) / 8)
```

Validasi: `0 ≤ col ≤ 40`, `0 ≤ row ≤ 60` (baris 0 = menempel lantai), sel tidak
di `blockedCells`, bukan radius 1 petak inti (`col ≤ 1` terlarang), dan bahan
cukup.

### 10.2 Drag

`planDrag(a, b, budget, blocked)`:

1. Hasilkan `cellsInLine(a, b)` — jalur ortogonal; diagonal dipecah jadi langkah
   horizontal lalu vertikal (bukan garis samping, supaya hasilnya bisa ditebak).
2. Iterasi; berhenti di sel pertama yang `blocked` **atau** setelah `budget`
   sel terpakai.
3. Kembalikan sel yang akan ditaruh (belum menaruh apa pun).

Sel yang dilewati drag tetapi sudah berisi bata dilewati (bukan berhenti),
kecuali bila sel itu `blockedCells` puing — puing menghentikan drag.

### 10.3 Ghost

| Keadaan | Warna | Bentuk |
|---|---|---|
| Valid | `#5d7a3f` | kotak penuh + garis penuh |
| Terisi bata | `#c0392b` | silang + garis putus-putus |
| Puing | `#8a7a8f` | silang + garis putus-putus + ikon puing |
| Bahan habis | `#c0392b` | silang, harga berkedip |
| Di luar zona | `#3d2f4a` | hanya garis putus-putus, tanpa isi |

### 10.4 Letterbox

```
scale = min(rect.width / 1920, rect.height / 1080)
offsetX = (rect.width - 1920 * scale) / 2
worldX = (clientX - rect.left - offsetX) / scale / 2
worldY = (clientY - rect.top - offsetY) / scale / 2
```

Diuji pada 4 resolusi (Task 10). Kesalahan di sini terasa sebagai "klik tidak
kena", bug S2.

---

## 11. Ekonomi dan snapshot (detail)

- `materials` adalah integer; tidak pernah negatif; `spend` atomik.
- Snapshot diambil **tepat sebelum** monster pertama spawn: `{ coreHp,
  materials, bricks: BrickStore.snapshot(), waveIndex }`.
- `Coba Lagi`: `BrickStore.restore(snapshot.bricks)`, `materials = snapshot`,
  `coreHp = snapshot`, `phase = 'build'`, physics: hapus semua body, buat ulang
  dari snapshot (jangan mencoba "membalikkan" transformasi).
- Snapshot disimpan di memori saja, maksimum satu.

---

## 12. Determinisme

| Sumber | Penanganan |
|---|---|
| Waktu | Tick integer `tick++` per 1/60 s; tidak pernah memakai `performance.now()` di logika |
| Akumulator | `acc += min(dt, 0.1)`; `while (acc >= 1/60) step()`; `acc` dikurangi `1/60` (bukan di-reset) |
| Acak | Tidak ada `Math.random` di gameplay; variasi visual = `hash(id)` |
| Urutan iterasi | Semua `Map` diiterasi setelah diurutkan berdasarkan id |
| Body | Dibuat dalam urutan id naik |
| Event | Diurutkan `(brickId, monsterId)` sebelum diterapkan |
| Floating point | Rapier single-thread deterministik dalam satu browser; lintas browser boleh berbeda beberapa ulp — uji drift memakai toleransi, bukan kesamaan persis |

---

## 13. Alokasi, pooling, dan memori

Aturan: **tidak ada alokasi objek di dalam loop frame** selain yang berasal
dari pool.

| Pool | Ukuran | Perilaku |
|---|---|---|
| Sprite bata | `BRICK.cap` (350) | Dibuat sekali, `visible=false` saat tidak dipakai |
| Sprite puing | 150 | idem |
| Sprite monster | 40 | idem |
| Pecahan | 120 (body + sprite) | Daur ulang tertua |
| Panah | 30 | idem |
| Angka damage | 40 | idem |
| Partikel | 200 | idem |
| Vektor sementara | 8 `{x,y}` yang dipakai ulang | Jangan `new {x,y}` per frame |

`Map` untuk lookup id (bata, body, sprite) dialokasikan sekali dan `clear()`
saat reset, bukan dibuat ulang. Snapshot membuat satu salinan array — ini
satu-satunya alokasi besar dan hanya terjadi sekali per gelombang.

---

## 14. Tabel kasus tepi (semua harus punya perilaku pasti)

| # | Keadaan | Perilaku yang benar |
|---|---|---|
| 1 | Drag melewati sel terblokir di tengah | Berhenti di situ; bata sebelumnya tetap |
| 2 | Bahan habis di tengah drag | Berhenti; tidak negatif |
| 3 | Drag keluar layar lalu kembali | Sel di luar zona dilewati, tidak memotong drag |
| 4 | Klik kanan saat `WAVE` | Tidak ada efek |
| 5 | Klik kanan saat mode pemanah | Tidak ada efek (keluar mode dulu) |
| 6 | Dua pemanah di satu bata | Yang kedua ditolak; bahan tidak terpotong |
| 7 | Pemanah di bata yang jadi puing | Pemanah mati, tidak tertinggal |
| 8 | Bata hancur saat monster memukul | Target monster menjadi null; cari target berikut frame |
| 9 | Dua monster menghancurkan bata yang sama | Satu `destroyed`, satu `missing` |
| 10 | Bata hancur saat settle | Tidak masuk klasifikasi (sudah dihapus) |
| 11 | Puing menempati 4 sel | Keempatnya diblokir |
| 12 | Puing di tepi zona bangun | Tetap ada; sel di luar zona tidak diblokir |
| 13 | Cap puing 150 terlampaui | Puing paling kanan dihapus |
| 14 | Cap bata 350 tercapai | Penempatan ditolak, HUD berkedip |
| 15 | Inti penuh, klik perbaikan | Tidak memotong bahan |
| 16 | Bahan 1, pilih pemanah | Ditolak, harga berkedip |
| 17 | Tab di latar 30 detik | `dt` di-clamp 0.1; maksimum 5 langkah; tidak ada lompatan |
| 18 | Resize saat `WAVE` | Letterbox dihitung ulang; klik tetap tepat |
| 19 | WASM gagal | Pesan di layar + tombol muat ulang |
| 20 | Audio context suspended | SFX dilewati, tidak ada error |
| 21 | Mute saat SFX berbunyi | Bunyi yang sedang jalan selesai, yang baru tidak dimulai |
| 22 | Monster macet 3 detik | Target dipaksa ke bata terdekat |
| 23 | Pemanjat mencapai 12 bata | Berhenti naik, memukul, turun |
| 24 | Panah keluar layar | Dihapus setelah umur 2 s |
| 25 | Panah manual kena inti sendiri | Tidak ada efek (panah menembus semua yang bukan monster) |
| 26 | Gelombang 5 selesai, inti 0 HP di frame yang sama | Kalah menang; kalah diprioritaskan |
| 27 | Retry saat layar hasil | Satu klik; tidak ada state ganda |
| 28 | Dua klik "Mulai Gelombang" cepat | Hanya yang pertama berlaku (fase dicek) |
| 29 | Bata ditaruh di sel yang baru dikosongkan puing di frame sama | Valid; puing sudah dihapus sebelum frame |
| 30 | 350 bata + runtuh massal | Pool pecahan mendaur ulang; fps ≥ 45 |

---

## 15. Ekstensibilitas: cara menambah tanpa membongkar

Sistem dirancang agar penambahan konten adalah **penambahan data**, bukan
menyentuh sistem.

### 15.1 Monster baru

1. Tambah entri di `MONSTERS` (hp, speed, damage, interval, w, h, behavior).
2. Tambah sprite di `assets/sprites.ts`.
3. Bila perilakunya baru, tambah satu fungsi `behavior(m, dt, ctx)` di
   `entities/monster.ts` dan rujuk namanya di data.
4. Tambah kemunculan di `WAVES`.

Biaya: 1–3 jam. Tidak ada perubahan di fisika, render, atau UI.

**Kandidat yang sudah dipikirkan:** penambang (menghancurkan lantai, melewati
dinding), peluncur (melempar batu kecil), penyihir (membekukan pemanah),
pemimpin (menambah damage monster lain 25%).

### 15.2 Material bata baru

Material adalah entri data:

| Material | HP | Massa | Friction | Biaya | Rencana |
|---|---|---|---|---|---|
| bata | 100 | 1,0 | 0,85 | 1 | v1.0 |
| kayu | 60 | 0,6 | 0,70 | 1 | v1.1 |
| batu | 220 | 2,5 | 0,95 | 3 | v1.1 |
| besi | 400 | 6,0 | 0,60 | 8 | v1.2 |

Efek samping yang harus disadari: massa lebih besar = damage timpa lebih besar
(2,5 kg jatuh 200 px = 160 damage, di-cap 80). Batu menjadi material ofensif,
bukan hanya defensif — itu keputusan desain yang disengaja dan perlu diuji.

### 15.3 Gelombang dan kastil awal

`WAVES` adalah array data; menambah gelombang ke-6 tidak menyentuh kode.
"Kastil awal" (blueprint) bisa ditambahkan sebagai array `{col,row,material}`,
lalu dimuat di `BUILD` pertama — membuka mode level terkurasi tanpa mengubah
arsitektur.

### 15.4 Mekanik yang layak dikembangkan (dengan biaya & risiko)

| Mekanik | Yang diberi | Biaya | Risiko |
|---|---|---|---|
| Cuaca (hujan) | Friction turun 30%, bata lebih mudah runtuh | 1 hari | Fisika berubah runtime → uji stabilitas tidak lagi mewakili |
| Api | Bata kayu terbakar, merambat | 3 hari | Perlu sistem status per bata; bisa mengalahkan pilar "terbaca" |
| Tangga/siege tower | Monster memanjat cepat, target berubah | 2 hari | Monster jadi lebih pintar dari pemain |
| Jebakan | Lubang, minyak, batu bergulir | 2 hari | Menambah ekonomi; harus diimbangi |
| Pemanah hero | Satu unit yang bisa dipindah | 2 hari | Menggeser fokus dari dinding ke unit |
| Mode tanpa akhir | Skor, gelombang tak terbatas | 1 hari | Butuh kurva; mudah membosankan |
| Seed harian | Kastil awal sama untuk semua | 1 hari | Butuh leaderboard untuk berarti |
| Editor kastil | Pemain menyimpan susunan | 4 hari | Menyentuh save, UI, dan validasi |
| Ko-op lokal | Dua pemain, satu layar | 5 hari | Menyentuh input dan ekonomi secara mendalam |

Urutan yang saya sarankan bila ingin menambah: **mode tanpa akhir → material
baru → gedung biru (blueprint) → hujan**, karena empat itu memakai sistem yang
sudah ada dan tidak mengubah pilar.

### 15.5 Yang bisa didapat dari proyek ini

- **Artefak portofolio:** demo yang bisa dibuka dalam 5 detik, dengan GIF yang
  menjelaskan dirinya sendiri.
- **Inti engine yang bisa dipakai ulang:** `physics/` + `entities/brick` +
  `systems/settle` adalah kit "struktur yang bisa dibangun dan runtuh" yang
  bisa dipakai untuk game jembatan, pembongkaran, atau pertahanan lain.
- **Kemampuan teknis:** Rapier2D, sinkronisasi fisika-render, fixed timestep,
  desain yang bisa diuji headless.
- **Jalur distribusi:** itch.io (v1.0) → pembungkus Tauri/Electron untuk Steam
  (v2.0) → port sentuh.
- **Komunitas kecil:** data gelombang/monster dalam JSON membuka mod sederhana.

---

## 16. Perbedaan dan koreksi terhadap dokumen sebelumnya

Dokumen ini menang bila berbeda. Perubahan yang sudah diterapkan ke spec dan
rencana:

| # | Sebelumnya | Sekarang | Alasan |
|---|---|---|---|
| 1 | Gravitasi `{x:0, y:20}` → `{x:0, y:1600}` → `{x:0, y:1000}` | 20 membuat bata melayang; 1600 memberi angka timpa yang benar tetapi dinding ≥8 bata terkompresi 4–23 px (terukur). 1000 menjaga keduanya: jatuh 200px = 632px/s × 0,1 = 63 damage. |
| 2 | Bata "massa 1" dari density 1 | `setMass(1)` eksplisit | Density 1 pada body 16×8 menghasilkan massa 128; semua rumus damage disusun untuk 1 |
| 3 | Uji timpa `1kg @1000px/s` | `1kg @632px/s = 63,2` (jatuh 200px @g1000) | Angka spec §7.11 tercapai pada gravitasi final |
| 4 | Puing "menempati slot yang tumpang-tindih" | Aturan sel berbasis pusat AABB + 2 px | Tanpa definisi, dua implementasi menghasilkan dua perilaku |
| 5 | Monster "target bata pertama yang menghalangi" | Probe persegi 12 px | Raycast melewati celah 8 px antar bata |
| 6 | Damage kontak | Damage event dengan timer | Kontak terjadi tiap frame; akan menghancurkan bata dalam 3 frame |
| 7 | Belum ada | Terminal velocity 1400, clamp damage timpa 80, cooldown timpa 0,25 s | Mencegah menembus lantai dan damage berulang |
| 8 | Belum ada | Batas panjat 12 bata | Mencegah pemanjat keluar layar |

---

## 17. Cara memverifikasi (bukan hanya unit test)

| Alat | Cara pakai | Yang dibuktikan |
|---|---|---|
| Uji unit | `npm test` | Rumus, klasifikasi, state machine |
| Uji fisika headless | `tests/physics/*` | Stabilitas, runtuh, akumulator |
| `?debug` | Overlay: wireframe collider, titik kontak, kecepatan, tick, jumlah entitas, fps | Fisika sesuai gambar |
| `?stress` | 350 bata + 40 monster | Anggaran performa |
| `?slow` | Mensimulasikan 20 fps (dt dipaksa) | Tidak ada tunneling, tidak ada lompatan |
| Rekaman | Rekam 10 detik runtuhan, putar 0,25× | Bug jitter terlihat jelas |

`?debug` dan `?slow` **wajib** ada sebelum Task 4 dianggap selesai; tanpa
keduanya, debugging fisika dilakukan dengan mata dan tebakan.
