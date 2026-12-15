# Vieal — Kastil Bata Fisika 2D

Tanggal: 2026-12-15
Status: menunggu persetujuan

## 1. Kenapa game ini ada

Ini demo yang harus bisa dibuka orang lain lewat satu link dan langsung
mengerti dalam tiga layar. Ide intinya satu: **bata individual yang benar-benar
punya massa**. Kastil bukan satu sprite dengan HP — kastil adalah tumpukan bata
yang bisa diruntuhkan, dan cara kamu menyusunnya menentukan apakah ia bertahan.

Karena targetnya dipamerkan, bukan dimainkan sendiri, kesenangan yang
diperjuangkan adalah kesenangan **menonton dan mencoba**: penonton melihat bata
berhamburan, lalu ingin menyusun sendiri.

## 2. Tujuan

- Dinding dibangun dari bata satu per satu, di grid, tapi setiap bata adalah
  rigid body dengan massa dan gesekan.
- Monster datang bergelombang, memukul bata, dan dinding runtuh secara fisik:
  bata lepas, jatuh, menimpa monster, menimpa bata lain.
- Pemain menaruh pemanah di atas bata, dan boleh melepas panah manual.
- Raja/inti berdiri di belakang dinding. Inti hancur = kalah. Semua gelombang
  habis = menang.
- Terbuka di browser desktop, 60 fps, tanpa install.

## 3. Bukan tujuan

- Multiplayer, akun, leaderboard online.
- Save/progresi antar sesi. Satu run selesai, mulai lagi dari awal.
- Mobile/touch sebagai target utama (desktop dulu; sentuh menyusul kalau murah).
- Cerita, dialog, kampanye multi-level.
- Editor level eksternal atau mod.

## 4. Anti-tujuan

Pekerjaan ini gagal kalau salah satu dari ini terjadi, walau secara teknis
"jalan":

- Dinding bergetar atau bata saling tenggelam saat diam. Itu membunuh ilusi
  seluruh game.
- Bata tidak bisa runtuh, atau runtuh tanpa konsekuensi — dinding terasa
  seperti gambar.
- Pemain baru butuh lebih dari 30 detik untuk tahu apa yang harus dilakukan.
- Frame drop di bawah 45 fps saat 300 bata dan 30 monster aktif.

## 5. Batasan

- Browser desktop (Chrome/Firefox terbaru), WebGL.
- TypeScript + Vite, build statis yang bisa di-host di GitHub Pages/Netlify.
- Determinasi penting: build harus jalan hanya dengan `npm ci && npm run build`.
- Anggaran performa: ≤ 350 rigid body bata aktif, ≤ 40 monster, 60 fps target.

## 6. Pendekatan yang dipertimbangkan

**A. PixiJS 8 + Rapier2D (WASM) + Vite — dipilih.**
Rapier punya solver tumpukan yang stabil dan deterministik, binding TypeScript
resmi, dan bisa dijalankan headless untuk uji. Pixi hanya menggambar, jadi
pemisahan render/fisika bersih dan build kecil. Biayanya: menyambung sendiri
sinkronisasi body → sprite, dan init WASM async.

**B. Phaser 3 + Matter.js — ditolak.**
Paling cepat sampai playable, tapi Matter lemah pada tumpukan tinggi; bata
saling tenggelam dan bergetar diam-diam. Itu persis anti-tujuan pertama.

**C. Unity → WebGL — ditolak.**
Fisika terbaik, tapi ukuran build besar untuk dibuka lewat link dan iterasi
lambat. Bertentangan dengan tujuan "dipamerkan".

**D. Native (LÖVE/raylib) — ditolak.**
Tidak bisa dibagikan sebagai link.

## 7. Desain

### 7.1 Alur state

```
BOOT → MENU → BUILD ⇄ WAVE → RESULT → MENU
                ↑        │
                └────────┘  (setelah gelombang selesai, kembali ke BUILD)
```

- `BUILD`: waktu tak terbatas, tanpa tekanan. Pemain menyusun bata, menaruh
  pemanah, lalu menekan **Mulai Gelombang**.
- `WAVE`: fisika penuh menyala, monster masuk dari kanan, pemain hanya bisa
  melepas panah manual.
- `RESULT`: menang/kalah, tombol mulai ulang.

### 7.2 Bata dan fisika

- Ukuran bata: 16 × 8 px di ruang dunia (dunia 960 × 540, skala render 2×),
  grid 16 × 8. Bata hanya bisa ditaruh di slot grid dengan kelipatan itu.
- Setiap bata: satu rigid body cuboid, **massa 1 kg (di-set eksplisit,
  bukan dari density)**, density tidak dipakai, friction 0.85, restitution
  0.02, linear damping 0.1, angular damping 0.2.
- Gravitasi dunia `{ x: 0, y: 1000 }` px/s²; kecepatan terminal 1400 px/s.
  Dipilih dari pengukuran headless (bukan tebakan): pada 1600 dinding ≥8 bata
  terkompresi 4–23 px; pada 1000 dinding ≤8 bata drift <2 px dan tidur.
  Jatuh 200 px menghasilkan 632 px/s × faktor timpa 0,1 = 63 damage, cukup
  membunuh goblin 60 HP.
- Rincian solver, prosedur beku, rumus damage, dan kasus tepi ada di
  `docs/tech/mechanics-and-physics.md` — dokumen itu mengikat bila berbeda.
- **Kunci stabilitas — mode beku:** selama `BUILD`, semua body bata
  diperlakukan sebagai *fixed*. Pemain bisa menyusun 200 bata tanpa satu pun
  bergeser, dan tidak ada jitter. Saat `WAVE` dimulai, semua bata dikonversi
  menjadi *dynamic* dalam satu langkah, mengikuti urutan deterministik.
  Kembali ke `BUILD` setelah gelombang: body dibekukan lagi pada posisi
  terakhirnya. Bata yang masih dalam toleransi 3° dan 3 px dari slot grid
  di-*snap* kembali ke slot itu (tetap bata; rotasi 0). Bata di luar toleransi
  menjadi **puing**: menetap di tempatnya, menempati slot grid yang
  tumpang-tindih dengannya, dan hanya bisa dibongkar manual (lihat 7.13).
- Bata melayang (tidak punya penopang) diizinkan saat `BUILD`, tapi pada
  `WAVE` pertama ia jatuh. Ini konsekuensi yang adil dan langsung terbaca.
- Fixed timestep 1/60 dengan akumulator, maksimum 5 langkah per frame.
  Body tidur (sleep) aktif untuk bata yang diam, dibangunkan oleh dampak.
- CCD aktif hanya untuk monster perusak (damage besar), bukan untuk semua.

### 7.3 Bata sebagai entitas

| Properti | Nilai awal |
|---|---|
| HP | 100 |
| Damage per pukulan goblin | 34 (3 pukulan) |
| Damage per pukulan perusak | 100 (1 pukulan) |
| Ambang hancur | HP ≤ 0 → jadi 4 pecahan, body dihapus |
| Pecahan | rigid body kecil, tidak punya HP, memudar 2 detik, dari pool |

Bata yang runtuh karena jatuh **tidak** otomatis hancur. Hanya jatuh dari
ketinggian > 240 px atau tertimpa beban besar yang mengurangi HP (damage =
(fallDistance − 240) × 0.25). Ini membuat pemain takut pada keruntuhan, bukan
pada angka.

### 7.4 Ekonomi dan fase bangun

- Bahan awal run: 60.
- Menyelesaikan gelombang ke-n menambah **12 × n** bahan (gelombang 1 → +12,
  gelombang 2 → +24, …). Total yang bisa dibelanjakan sepanjang run: 180.
- 1 bata = 1 bahan. Pemanah = 15 bahan. Menghapus bata mengembalikan bahan
  penuh (tanpa penalti, karena fase ini memang untuk eksperimen).
- Sisa bahan terbawa ke gelombang berikutnya.
- Alasan ada ekonomi: tanpa biaya, jawaban optimal selalu "isi seluruh layar
  dengan bata", dan tidak ada keputusan yang dibuat pemain.

### 7.5 Kontrol

| Aksi | Input |
|---|---|
| Taruh bata | Klik kiri pada slot kosong |
| Taruh deretan bata | Drag kiri (mengisi setiap slot yang dilewati) |
| Hapus bata | Klik kanan, atau tahan Shift + klik kiri |
| Taruh pemanah | Tekan `2` (mode pemanah), klik pada bata kosong |
| Lepas panah | Klik kiri saat `WAVE` |
| Mulai gelombang | Spasi atau tombol |
| Batal mode | `Esc` / klik kanan |
| Perbaiki inti | Klik inti saat `BUILD` (2 bahan per 25 HP) |

Preview hantu mengikuti kursor: hijau = bisa ditaruh, merah = bentrok grid atau
bahan habis.

### 7.6 Monster

| Jenis | HP | Kecepatan | Perilaku |
|---|---|---|---|
| Goblin | 60 | 40 px/s | Jalan ke kiri, berhenti di rintangan pertama, memukul tiap 0.8 s |
| Perusak | 300 | 20 px/s | Sama, damage 100, CCD aktif, memukul tiap 2 s |
| Pemanjat | 40 | 50 px/s | Mencari tepi dinding, memanjat 60 px/s, memukul bata teratas |

Target monster: bata pertama yang menghalangi jalur ke inti. Kalau tidak ada
bata, langsung ke inti. Monster tidak bisa memukul bata yang tidak menyentuhnya.

Gelombang: 5 gelombang. Komposisi (goblin, perusak, pemanjat): (3,0,0),
(5,1,0), (8,1,2), (10,2,3), (14,3,4). Angka ini tuning awal, bukan janji.

### 7.7 Pemanah dan panah manual

- Pemanah duduk di atas bata (menempel, mengikuti posisi bata; ikut jatuh kalau
  batanya hancur, lalu mati saat menyentuh tanah).
- Jangkauan 180 px, damage 12 per panah, interval 1.1 s, hanya menembak monster
  yang terlihat (tidak menembus bata sendiri).
- Panah manual: cooldown 0.35 s, damage 10, kecepatan 500 px/s, sedikit
  gravitasi. Ini jalur *skill expression* dan alasan pemain tetap sibuk saat
  `WAVE`.

### 7.8 Raja/inti

- 32 × 48 px di belakang dinding, di x tetap.
- HP 500. Kena pukulan monster = −50 per pukulan.
- HP **terbawa** antar gelombang. Di fase `BUILD`, klik inti membuka perbaikan:
  2 bahan untuk 25 HP, maksimum sampai 500.
- Kalah saat HP 0: freeze frame 80 ms, getar layar, layar `RESULT`.

### 7.9 Kamera, rasa, dan efek

- Kamera tetap, dunia 960 × 540, skala 2× (jendela 1920 × 1080 di layar besar,
  letterbox di layar kecil).
- Getar layar: 4 px selama 0.12 s saat perusak memukul, 8 px saat inti kena.
- Debu + 4 pecahan pada setiap bata hancur; efek impact dari `pixelfx` dipakai
  apa adanya untuk pukulan dan panah.
- Angka damage kecil melayang naik (pool, maksimum 40 sekaligus).

### 7.10 Struktur kode

```
src/
  core/      loop, state machine, input, seed
  physics/   world Rapier, sinkronisasi, konstanta material
  entities/  brick, monster, archer, arrow, core, debris
  systems/   waves, economy, combat, damage, tutorial
  render/    layer Pixi, sprite sync, kamera, getar
  ui/        HUD, tutorial, menu, hasil
  assets/    atlas, tile bata, sprite monster
tests/
  physics/   harness headless: 200 bata, 10 detik, drift < 1 px
  systems/   gelombang, ekonomi, damage (vitest)
```

### 7.11 Uji yang harus ada sebelum dianggap selesai

1. **Uji stabilitas:** 200 bata ditumpuk 20 × 10, disimulasikan 10 detik, drift
   maksimum < 1 px dan tidak ada body tertidur yang melayang.
2. **Uji runtuh:** hapus 3 bata penyangga di dasar, ≥ 40% bata di atasnya
   bergerak turun.
3. **Uji ekonomi:** urutan taruh/hapus mengembalikan bahan ke nilai awal.
4. **Uji gelombang:** gelombang 5 berakhir dengan menang bila inti hidup.
5. **Uji performa:** 350 bata + 40 monster, 60 fps di mesin pengembang.
6. **Uji puing:** bata miring 10° setelah gelombang menjadi puing dan
   memblokir slotnya; bata 2°/1 px di-snap kembali jadi bata biasa.
7. **Uji timpa:** bata bermassa standar jatuh 200 px ke goblin 60 HP
   membunuhnya; jatuh 40 px tidak.

### 7.12 Aturan yang ditetapkan setelah review

Delapan hal yang tadinya ambigu; satu diputuskan pemilik, tujuh diputuskan
sebagai keputusan pembangun yang bisa dikoreksi.

**Puing (diputuskan pemilik).** Bata yang roboh dan tidak sejajar grid tetap
menjadi puing fisik di tempatnya. Puing menempati slot grid yang
tumpang-tindih, tidak bisa dipakai sebagai penopang untuk penempatan baru,
dan hanya hilang lewat klik kanan (tanpa refund) atau hancur karena damage.
Bata yang masih hampir sejajar (3° / 3 px) di-snap balik ke slot dan tetap
bata biasa.

**Akhir gelombang.** Gelombang selesai saat monster terakhir mati. Tidak ada
timer dan tidak ada despawn; setiap bata bisa dihancurkan, jadi keadaan macet
tidak mungkin permanen — monster yang terhalang selalu punya target untuk
dipukul. Menang dihitung setelah gelombang 5 selesai dengan inti hidup.

**Bata menimpa monster.** Ya, itu mekanik, bukan hiasan. Monster adalah aktor
kinematik (bukan body dynamic) yang menerima damage dari impact bila bata
menghantamnya dengan kecepatan relatif ≥ 120 px/s; damage = massa bata ×
kecepatan × 0,1. Monster tidak menabrak-tubruk satu sama lain; mereka
menumpuk secara visual dengan offset kecil.

**Panah manual.** Sama seperti panah pemanah: menembus bata sendiri dan puing
(collision group `friendlyFire` dimatikan), hanya mengenai monster dan tanah.
Alasannya, senjata pemain adalah jalur *skill*; membuatnya terhalang dinding
sendiri mengubah UX membidik dan menuntut pemain berdiri di parapet.

**Zona bangun.** Lantai dari x = 120 sampai x = 760, tinggi bebas sampai atas
layar. Radius 1 petak di sekitar inti terkunci. Monster muncul di x > 800 dan
berjalan ke kiri. Semua di luar itu tidak bisa ditaruh.

**HP inti.** Terbawa antar gelombang, bisa diperbaiki dengan bahan (7.8).
Ini satu-satunya sink bahan selain pemanah.

**Batas bata.** Batas keras 350 bata aktif, ditampilkan di HUD sebagai
`bata 218/350`. Bahan yang tidak terpakai tetap tersimpan; kalau cap penuh,
penempatan ditolak dengan preview merah (bukan bahan hangus). Pecahan punya
pool terpisah, maksimum 120 body, yang tertua didaur ulang — supaya
keruntuhan besar tidak menjatuhkan fps.

**Determinisme.** Hanya untuk uji fisika dan reproduksi bug: fixed timestep,
tanpa RNG di gameplay. Komposisi gelombang adalah tabel tetap. Kalau nanti
diinginkan variasi, RNG ber-seed dimasukkan lewat `core/seed` — belum sekarang.

### 7.13 Yang diserahkan ke pembangun

- Palet dan gaya pixel art final (batas: 16 px, palet ≤ 32 warna).
- Kurva ekonomi dan komposisi gelombang setelah dimainkan.
- Jumlah pemanah awal dan tuning damage.
- Apakah tutorial berupa overlay teks atau level pertama yang dibimbing.
- Nama dan judul yang tampil di menu.

## 8. Onboarding, rasa gagal, dan pembacaan layar

Demo yang dipamerkan punya tiga puluh detik untuk menjelaskan dirinya. Urutannya:

1. **Layar 1 (menu):** judul, animasi kecil bata jatuh menimpa goblin di
   belakang judul, tombol `Bangun Kastil`. Tidak ada teks lain.
2. **Layar 2 (satu kalimat):** "Susun bata. Bata punya massa. Dinding yang
   runtuh tidak kembali." Tombol `Mengerti`.
3. **Layar 3 (di dalam fase bangun):** tiga panah berdenyut ke slot kosong,
   teks kecil `klik untuk menaruh bata`, dan tombol `Mulai Gelombang` menyala
   setelah bata pertama ditaruh. Panah hilang setelah 3 bata.

Gelombang 1 sengaja hanya 3 goblin tanpa perusak: kegagalan pertama harus
datang dari kesalahan pemain yang bisa dia lihat, bukan dari angka.

**Rasa gagal:** kalah bukan hukuman. Tombol `Coba Lagi` mengulang gelombang
yang sama dengan bahan yang sama seperti saat gelombang itu dimulai (snapshot),
dalam satu klik, tanpa layar tunggu. Menang juga tidak mengunci apa pun: layar
hasil menawarkan `Main Lagi` dan `Bangun Bebas` (fase bangun tanpa gelombang).

**Pembacaan layar:** HUD hanya memuat empat angka — bahan, bata `n/350`, HP inti,
nomor gelombang. Validasi penempatan tidak boleh hanya bergantung pada warna
(hijau/merah): slot tidak valid memakai silang + garis luar, bukan hanya merah,
supaya tetap terbaca oleh buta warna. Angka damage memakai satu ukuran dan satu
warna, bukan variasi.

## 9. Aset dan audio

Rincian sprite, siluet monster, tileset, dan palet final ada di
`docs/art/art-direction.md` — dokumen itu mengikat bila berbeda. Ringkasnya:
bata dan puing digambar sendiri secara prosedural, medan memakai tileset kastil
CC0 16 × 16 (RottingPixels), monster digambar sendiri 16 × 16 dengan acuan
siluet dari paket CC0/CC-BY yang tidak di-commit.

Tidak ada seniman, jadi aset dibuat dengan kode dan pustaka yang sudah ada:

- Bata dan tanah: digambar `PIXI.Graphics` dengan tekstur noise deterministik
  per bata (benih = indeks slot), palet 16 warna. Tidak ada file gambar bata.
- Monster: sprite pixel 16 × 16 dibuat sebagai atlas kecil di
  `src/assets/sprites.ts` (array string + palet), bukan PNG, supaya tidak ada
  langkah build aset.
- Efek: `pixelfx` untuk impact pukulan, panah kena, dan hancurnya bata. Efek
  yang dipakai: `impact_small`, `dust_puff`, `brick_break`.
- Audio: 6 SFX disintesis saat boot lewat WebAudio (`OscillatorNode` +
  noise buffer): taruh bata, hapus bata, panah lepas, pukulan bata, bata hancur,
  inti kena. Tanpa musik. Ada tombol mute di HUD, tersimpan di `localStorage`.
- Tidak ada file biner yang di-commit kecuali yang dihasilkan build.

## 10. Distribusi

- `npm run build` menghasilkan `dist/` statis tanpa server.
- Target host: GitHub Pages lewat workflow `.github/workflows/deploy.yml`
  (build + upload artifact + deploy), base path relatif (`base: './'`) supaya
  jalan di subdirektori.
- Halaman `index.html` memuat kanvas penuh, latar gelap, dan `<noscript>`.
- Rilis dianggap siap dipamerkan bila URL-nya bisa dibuka di Chrome dan Firefox
  segar tanpa error konsol.

## 11. Konfigurasi tuning

Semua angka dari §7 hidup di satu file `src/config.ts` dan tidak ada angka
sihir di sistem lain. Alasannya: seluruh penyeimbangan dilakukan dengan
mengubah file ini dan menjalankan ulang, bukan menyunting lima sistem.

Bentuknya (nilai persis dari §7):

```ts
export const WORLD   = { width: 960, height: 540, scale: 2, floorY: 480 };
export const GRID    = { w: 16, h: 8, minX: 120, maxX: 760 };
export const BRICK   = { hp: 100, cap: 350 };
export const ECONOMY = { start: 60, perWave: 12, brick: 1, archer: 15,
                         repairCost: 2, repairAmount: 25 };
export const CORE    = { x: 80, y: 480, w: 32, h: 48, hp: 500, hit: 50 };
export const ARCHER  = { range: 180, damage: 12, interval: 1.1 };
export const ARROW   = { speed: 500, damage: 10, cooldown: 0.35 };
export const SETTLE  = { maxAngleDeg: 3, maxOffsetPx: 3 };
export const CRUSH   = { minSpeed: 120, factor: 0.1 };
export const DEBRIS  = { pool: 120, life: 2 };
export const WAVES   = [
  { goblin: 3, ram: 0, climber: 0 },
  { goblin: 5, ram: 1, climber: 0 },
  { goblin: 8, ram: 1, climber: 2 },
  { goblin: 10, ram: 2, climber: 3 },
  { goblin: 14, ram: 3, climber: 4 },
];
```

## 12. Risiko dan jalan keluarnya

| Risiko | Kalau terjadi | Jalan keluar |
|---|---|---|
| Fisika tumpukan tetap bergetar | Seluruh ilusi mati | Uji harness lebih dulu (7.11 #1) sebelum sistem lain; naikkan iterasi solver dan kurangi damping |
| 350 bata + 40 monster < 45 fps | Demo patah-patah di laptop pameran | Turunkan cap ke 250, matikan CCD untuk selain perusak, kurangi pecahan |
| Pemain baru tidak paham puing | Bingung kenapa tidak bisa menaruh bata | Puing diberi garis luar berbeda + tooltip saat kursor di atasnya |
| Ekonomi terlalu longgar/ketat | Tidak ada keputusan atau mustahil menang | Semua angka di `config.ts`; satu sesi playtest 10 menit per iterasi |
| WASM Rapier gagal dimuat | Layar putih | `try/catch` di boot, pesan error yang terbaca, bukan diam |

## 13. Posisi genre dan referensi

Genre yang jujur: **physics-based fortress defense** — builder sandbox yang
dipaksa punya konsekuensi oleh fase gelombang. Bukan tower defense ketat
(tidak ada jalur tetap, menara bisa runtuh), bukan sandbox (ada kalah).

- **Rampart (1990)** — dua fase: susun dinding, lalu bertahan. Kerangka kita;
  bedanya bata punya massa. Pitch satu kalimat: *"Rampart, tapi batanya punya massa."*
- **Bridge Constructor / Poly Bridge** — struktur fisik dengan anggaran;
  asal ekonomi bahan.
- **Crush the Castle / Angry Birds** — kebalikannya, di sana pemain yang merobohkan.
- **Kingdom Rush** — konvensi gelombang, pemanah, kurva kesulitan.
- **Castle Story / Besiege** — membangun dari potongan individual.

Tag yang dipakai kalau suatu hari dipasang di itch.io: `tower-defense`,
`physics`, `building`, `castle`, `2d`, `pixel-art`, `singleplayer`,
`short` (satu run 5–10 menit).
