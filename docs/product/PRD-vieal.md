# PRD — Vieal

**Versi:** 1.0
**Tanggal:** 2026-12-16
**Pemilik produk:** Kastra (single-operator)
**Status:** siap dibangun (desain & rencana sudah disetujui)
**Dokumen terkait:**
`docs/superpowers/specs/2026-12-15-vieal-castle-design.md` (desain teknis),
`docs/superpowers/plans/2026-12-16-vieal-castle.md` (rencana implementasi)

---

## 1. Ringkasan Produk

### 1.1 Satu kalimat

**Vieal** adalah game browser 2D di mana kamu menyusun kastil dari bata yang
benar-benar punya massa, lalu mempertahankannya dari lima gelombang monster
yang merobohkannya bata demi bata.

**Tagline:** *Rampart, tapi batanya punya massa.*

**Pitch 30 detik:** Kamu punya 60 bahan dan tumpukan bata. Susun dinding — bukan
menara, bukan kartu, tapi bata individual yang bisa jatuh dan menimpa. Tekan
Mulai. Goblin memukul, bata lepas, dinding miring, lantai penuh puing. Pemanah
di atas dinding menembak, kamu sendiri melepas panah. Menang, lalu membangun
lagi di atas reruntuhan yang kamu buat sendiri.

### 1.2 Masalah yang dipecahkan

Game bertema kastil dan tower defense sudah sangat banyak, dan hampir semuanya
memperlakukan dinding sebagai **angka**: menara punya HP, dinding punya HP,
tidak ada yang benar-benar runtuh. Akibatnya tidak ada momen "oh, dindingku
jatuh karena aku menyusunnya buruk". Vieal mengambil satu mekanik yang sudah
terbukti menyenangkan (struktur fisik dengan anggaran, seperti Bridge
Constructor) dan menaruhnya di genre yang punya tekanan waktu (gelombang
monster), sehingga setiap keputusan menyusun punya konsekuensi yang terlihat.

### 1.3 Peluang

- Demo pendek (5–10 menit) yang bisa dibuka lewat satu link — cocok untuk
  portofolio, showcase, dan unggahan itch.io.
- Tidak butuh aset berlisensi, tidak butuh server, tidak butuh akun.
- Satu mekanik kuat yang mudah dijelaskan lewat GIF 3 detik (bata runtuh).

### 1.4 Audiens

| Persona | Siapa | Yang dia cari | Yang membuat dia bertahan |
|---|---|---|---|
| **Pemain kasual penasaran** (utama) | 18–35, main game pendek di browser, datang dari tautan | Sesuatu yang langsung bisa dimainkan tanpa baca | Dinding runtuh di 30 detik pertama, tombol coba lagi instan |
| **Penggemar fisika/engineering game** | Suka Bridge Constructor, Poly Bridge, Besiege | Struktur yang bisa dioptimalkan; rasa "aku tahu kenapa ini runtuh" | Stabilitas fisika yang jujur, puing yang menetap |
| **Sesama developer / penyelenggara showcase** | Melihat hasil kerja orang lain | Bukti teknis + polesan | Tanpa bug di konsol, 60 fps, bisa dipahami dalam satu menit |

Bukan audiens: pemain yang mencari kampanye panjang, kompetisi online, atau
cerita.

### 1.5 Platform & distribusi

| Item | Keputusan |
|---|---|
| Platform | Browser desktop: Chrome, Firefox, Safari (2 versi terakhir), Edge |
| Resolusi | Dunia 960 × 540 logis, dirender 2× (1920 × 1080), letterbox di layar lain |
| Distribusi | Build statis di GitHub Pages; halaman itch.io sebagai etalase |
| Instalasi | Tidak ada |
| Akun / server | Tidak ada |
| Mobile | Bukan target rilis 1.0; lihat §20 backlog |

### 1.6 Model bisnis

Gratis. Halaman itch.io dengan opsi *pay what you want* (minimum 0), tombol
donasi. Tidak ada iklan, tidak ada analytics pihak ketiga, tidak ada
pendaftaran. Alasan: produk ini adalah showcase, bukan pendapatan; setiap
gesekan (akun, iklan, izin) mengurangi jumlah orang yang sampai ke gelombang 2.

---

## 2. Tujuan dan Metrik

### 2.1 Tujuan produk

1. Pemain baru memahami cara bermain **tanpa membaca lebih dari dua kalimat**.
2. Dinding yang runtuh terasa **pantas**: pemain bisa menunjuk penyebabnya.
3. Satu run selesai dalam **5–10 menit**, dan pemain ingin mengulanginya.
4. Build berjalan di browser tanpa error konsol dan tanpa install.

### 2.2 Metrik keberhasilan (diukur lewat playtest, bukan analytics)

Karena tidak ada telemetri daring, metrik diambil dari sesi playtest
(§15.4) dan pengamatan langsung:

| Metrik | Target | Cara ukur |
|---|---|---|
| Waktu sampai aksi pertama (menaruh bata) | ≤ 15 detik dari klik mulai | Stopwatch saat sesi |
| Pemain yang menyelesaikan gelombang 1 | ≥ 90% (9/10) | Observasi |
| Pemain yang menyelesaikan kelima gelombang | ≥ 50% (5/10) | Observasi |
| Pemain yang menekan "Coba Lagi" setelah kalah | ≥ 70% | Observasi |
| Pemain yang bisa menjelaskan kenapa dindingnya runtuh | ≥ 80% | Wawancara 1 pertanyaan setelah sesi |
| Fps minimum saat 350 bata + 40 monster | ≥ 45 | DevTools Performance, 20 detik |
| Error konsol selama satu run penuh | 0 | DevTools Console |

### 2.3 Bukan tujuan (v1.0)

- Multiplayer, leaderboard, akun.
- Progresi antar sesi, unlock, meta-upgrade.
- Cerita, dialog, kampanye multi-level.
- Level editor atau mod.
- Mobile/touch, gamepad.
- Musik (lihat §20; SFX saja di v1.0).
- Lokalisasi lebih dari dua bahasa.

### 2.4 Anti-tujuan (kalau ini terjadi, produknya gagal)

1. Dinding bergetar atau bata saling tenggelam saat diam.
2. Bata tidak bisa runtuh, atau runtuh tanpa akibat.
3. Pemain butuh lebih dari 30 detik untuk tahu apa yang harus dilakukan.
4. Frame drop di bawah 45 fps pada beban puncak.
5. Klik pemain tidak cocok dengan slot yang ditekan (offset letterbox).

---

## 3. Riset dan Posisi Pasar

### 3.1 Genre

**Physics-based fortress defense.** Hibrida tiga hal: ekonomi bangun
(Bridge Constructor), fase bertahan bergelombang (Kingdom Rush), dan
keruntuhan struktur yang bisa ditonton (Crush the Castle, dari sisi sebaliknya).

Bukan tower defense ketat: tidak ada jalur tetap, menara bisa runtuh, dan
"menara" adalah dinding yang kamu susun sendiri.

### 3.2 Referensi dan apa yang diambil

| Referensi | Diambil | Tidak diambil |
|---|---|---|
| **Rampart** (1990) | Dua fase: susun, lalu bertahan | Potongan tetromino, multiplayer |
| **Bridge Constructor** | Struktur fisik, anggaran terbatas, beban | Level banyak, kendaraan |
| **Poly Bridge** | Rasa "aku tahu kenapa ini patah" | Replay, leaderboard, gaya kartun cerah |
| **Crush the Castle / Angry Birds** | Kepuasan menonton struktur roboh | Sudut pandang penyerang |
| **Kingdom Rush** | Gelombang, pemanah, kurva sulit | Menara tetap, hero, upgrade tree |
| **Castle Story / Besiege** | Membangun dari potongan individual | Skala besar, 3D |
| **They Are Billions** | Tekanan gelombang pada basis yang kamu bangun | Manajemen unit, ekonomi panjang |

### 3.3 Diferensiasi

1. **Bata adalah benda, bukan angka.** Satu-satunya hal di kategori ini yang
   membuat dinding bisa runtuh karena susunannya sendiri.
2. **Puing menetap.** Kekalahan meninggalkan bekas di kastil, bukan layar
   ulang yang bersih.
3. **Dua jalur keterampilan dalam satu run:** menyusun (lambat, penuh
   perhitungan) dan memanah manual (cepat, refleks).

### 3.4 Referensi visual

Pixel art 16 px, palet gelap 16 warna, latar malam ungu-tua, bata tanah liat
hangat, siluet monster hijau kusam. Referensi rasa: *Kingdom: New Lands*
(siluet dan kabut), *Dead Cells* (keterbacaan gerak), *Dome Keeper* (HUD
minimal). Tidak meniru salah satunya; yang diambil hanya tingkat keterbacaan.

---

## 4. Pilar Desain

Setiap keputusan yang tidak dijawab dokumen ini diselesaikan dengan memilih
yang paling memenuhi pilar, berurutan:

1. **Bobot yang jujur.** Bata punya massa, gesekan, dan konsekuensi. Tidak ada
   angka yang disembunyikan kalau bisa ditunjukkan lewat gerak.
2. **Terbaca dalam satu lihat.** Setiap keadaan penting (bahan habis, slot
   terisi, inti terluka, gelombang datang) harus terlihat tanpa teks.
3. **Kegagalan yang bisa dipelajari.** Kalah selalu punya sebab yang bisa
   ditunjuk pemain, dan mengulang tidak menghukum.
4. **Cepat, bukan dalam.** Satu run 5–10 menit; tidak ada sistem yang butuh
   lebih dari satu sesi untuk dipahami.

---

## 5. Pemain dan Alur

### 5.1 Core loop

```
        ┌─────────────────────────────────────────────┐
        │                                             │
   [BUILD] ── taruh bata, pemanah, perbaiki inti ──┐  │
        │                                          │  │
        │ tekan Mulai Gelombang                    │  │
        ▼                                          │  │
   [WAVE] ── monster masuk, dinding runtuh,         │  │
        │    kamu memanah manual                   │  │
        │                                          │  │
        │ semua monster mati ──► +12n bahan ───────┘  │
        │                                            │
        │ inti 0 HP ──► [RESULT: kalah] ── Coba Lagi ─┘
        │
        └─ gelombang 5 selesai ──► [RESULT: menang]
```

### 5.2 Sesi khas (target 7 menit)

| Menit | Yang terjadi |
|---|---|
| 0:00–0:20 | Menu → satu kalimat aturan → fase bangun, panah tutorial |
| 0:20–1:20 | Menyusun dinding pertama (45–60 bata), satu pemanah |
| 1:20–2:00 | Gelombang 1 (3 goblin), menonton dinding pertama kena pukulan |
| 2:00–3:00 | Menambal, menambah tinggi, pemanah kedua |
| 3:00–5:30 | Gelombang 2–4, puing mulai menumpuk, perbaikan inti pertama |
| 5:30–7:00 | Gelombang 5 (14 goblin, 3 perusak, 4 pemanjat), hasil |

### 5.3 60 detik pertama (paling menentukan)

1. **0–3 s:** layar judul. Bata jatuh menimpa goblin di belakang judul (animasi
   berulang, bukan video). Tombol `Bangun Kastil`.
2. **3–8 s:** satu kalimat: "Susun bata. Bata punya massa. Dinding yang runtuh
   tidak kembali." Tombol `Mengerti`.
3. **8–12 s:** fase bangun. Kursor sudah memegang bata hantu. Tiga panah
   berdenyut menunjuk slot kosong. Teks kecil: `klik untuk menaruh bata`.
4. **12–20 s:** pemain menaruh 3–6 bata. Panah hilang. `Mulai Gelombang`
   menyala.
5. **20–40 s:** gelombang 1. Tiga goblin berjalan, memukul, bata retak, satu
   bata jatuh. Getar layar 2 px. Pemain mengerti aturannya tanpa satu pun
   paragraf.

---

## 6. Fitur

Prioritas MoSCoW. Setiap fitur punya kriteria penerimaan yang bisa diuji.

### 6.1 F1 — Membangun bata (Must)

**Deskripsi:** pemain menaruh bata pada grid 16 × 8, satu per satu atau dengan
drag, selama fase `BUILD`.

**Aturan:**
- Slot valid: di dalam zona bangun (`x = 120..760`), di atas lantai
  (`y = 480`), tidak ditempati bata/puing, di luar radius 1 petak inti.
- Klik kiri menaruh satu bata. Drag mengisi setiap slot yang dilewati, berhenti
  di slot terblokir pertama dan saat bahan habis.
- Klik kanan menghapus bata dan mengembalikan bahan penuh. Tidak berlaku di
  fase `WAVE` atau saat mode pemanah.
- Preview hantu mengikuti kursor: hijau + garis penuh bila valid, silang +
  garis putus-putus bila tidak (bukan hanya warna, lihat §14).
- Cap 350 bata aktif. Saat cap tercapai, penempatan ditolak dengan preview
  tidak valid dan HUD `bata 350/350` berkedip sekali.
- Bata yang diletakkan tanpa penopang tetap boleh; ia akan jatuh saat gelombang
  dimulai.

**Kriteria penerimaan:**
- [ ] Menaruh bata di slot kosong mengurangi bahan tepat 1.
- [ ] Drag dari kolom 2 ke kolom 9 dengan 3 bahan menaruh tepat 3 bata.
- [ ] Klik kanan di fase `WAVE` tidak mengubah jumlah bata.
- [ ] Slot di luar zona tidak pernah menerima bata, walau kursor ditekan lama.
- [ ] Bahan tidak pernah negatif.

### 6.2 F2 — Fisika yang beku saat membangun (Must)

**Deskripsi:** selama `BUILD`, semua body bata adalah *fixed*; saat `WAVE`
dimulai, semua menjadi *dynamic* dalam satu langkah; setelah gelombang,
dibekukan lagi.

**Aturan:**
- Fixed timestep 1/60, akumulator, maksimum 5 langkah per frame.
- Bata: density 1, friction 0.85, restitution 0.02, linear damping 0.1,
  angular damping 0.2.
- Body tidur aktif; dampak membangunkan.
- CCD hanya untuk monster perusak dan hanya bila kecepatannya > 200 px/s.

**Kriteria penerimaan:**
- [ ] 200 bata disusun 20 × 10, disimulasikan 10 detik: drift < 1 px.
- [ ] Menghapus 3 bata dasar menjatuhkan ≥ 40% bata di atasnya.
- [ ] Tidak ada body yang tertidur dalam keadaan melayang.

### 6.3 F3 — Gelombang dan monster (Must)

**Deskripsi:** lima gelombang, tiga jenis monster, monster masuk dari kanan,
berjalan ke kiri, memukul rintangan pertama.

| Jenis | HP | Kecepatan | Damage/pukulan | Interval | Perilaku khusus |
|---|---|---|---|---|---|
| Goblin | 60 | 40 px/s | 34 | 0.8 s | — |
| Perusak | 300 | 20 px/s | 100 | 2.0 s | CCD, getar layar 4 px |
| Pemanjat | 40 | 50 px/s | 34 | 0.8 s | Mencari tepi dinding, memanjat 60 px/s |

**Komposisi gelombang:**

| Gelombang | Goblin | Perusak | Pemanjat | Total HP | Bahan diberi |
|---|---|---|---|---|---|
| 1 | 3 | 0 | 0 | 180 | +12 |
| 2 | 5 | 1 | 0 | 600 | +24 |
| 3 | 8 | 1 | 2 | 860 | +36 |
| 4 | 10 | 2 | 3 | 1320 | +48 |
| 5 | 14 | 3 | 4 | 1900 | — (selesai) |

**Aturan gelombang:**
- Monster muncul berurutan dengan jarak waktu: goblin 2.5 s, perusak 6.0 s,
  pemanjat 4.0 s; tiga jenis pertama kali muncul pada t = 0, 8, 12.
- Gelombang berakhir ketika monster terakhir mati. Tidak ada timer, tidak ada
  despawn.
- Monster tidak bertabrakan satu sama lain (kinematik); mereka berjalan dengan
  offset vertikal kecil agar tidak bertumpuk visual.
- Monster menyerang bata pertama yang menghalangi jalurnya; bila tidak ada,
  menyerang inti.

**Kriteria penerimaan:**
- [ ] Gelombang 3 memunculkan tepat 8 goblin, 1 perusak, 2 pemanjat.
- [ ] Goblin menghancurkan bata dalam 3 pukulan (2.4 s), perusak dalam 1.
- [ ] Monster tidak pernah berhenti bergerak tanpa menyerang apa pun selama
      5 detik.
- [ ] Gelombang dinyatakan selesai hanya setelah monster terakhir mati.

### 6.4 F4 — Pemanah dan panah manual (Must)

**Deskripsi:** pemanah ditempatkan di atas bata; pemain juga bisa melepas panah
sendiri saat gelombang berlangsung.

**Aturan pemanah:**
- Biaya 15 bahan, menempati satu bata, satu pemanah per bata.
- Jangkauan 180 px, damage 12, interval 1.1 s, hanya menembak monster yang
  pandangannya tidak terhalang bata.
- Ikut jatuh bersama batanya dan mati saat menyentuh tanah.

**Aturan panah manual:**
- Cooldown 0.35 s, damage 10, kecepatan 500 px/s, gravitasi 300 px/s².
- Menembus bata dan puing sendiri (collision group `friendlyFire` mati),
  hanya mengenai monster dan tanah.
- Hanya aktif saat `WAVE`.

**Kriteria penerimaan:**
- [ ] Pemanah tidak menembak monster di balik bata.
- [ ] Pemanah memilih monster terdekat di dalam jangkauan.
- [ ] Panah manual melewati dinding sendiri tanpa mengurangi apa pun.
- [ ] Pemanah yang batanya hancur tidak tertinggal melayang.

### 6.5 F5 — Inti, kalah, menang, ulang (Must)

- Inti 32 × 48 px di x = 80, HP 500.
- Pukulan monster ke inti: 50 damage.
- HP inti terbawa antar gelombang; perbaikan 2 bahan per 25 HP, maksimum 500,
  hanya di `BUILD`, dan tidak memotong bahan bila HP penuh.
- Inti 0 HP → kalah: freeze 80 ms, getar 8 px, layar hasil.
- Gelombang 5 selesai dengan inti hidup → menang.
- `Coba Lagi` memulihkan keadaan saat gelombang itu dimulai (HP inti, bahan,
  susunan bata) dalam satu klik.

**Kriteria penerimaan:**
- [ ] Kalah menampilkan layar hasil dan tidak bisa menaruh bata lagi.
- [ ] Coba Lagi mengembalikan jumlah bata dan bahan ke nilai snapshot.
- [ ] Klik inti saat HP penuh tidak mengurangi bahan.

### 6.6 F6 — Puing (Must)

- Bata yang setelah gelombang masih dalam 3° dan 3 px dari slotnya kembali
  menjadi bata biasa.
- Selain itu menjadi puing: menetap, menempati slot yang tumpang-tindih,
  memblokir penempatan, dan tidak bisa dijadikan penopang.
- Puing dihapus dengan klik kanan, tanpa refund, atau hancur oleh damage.
- Puing diberi garis luar berbeda + tooltip saat kursor berhenti di atasnya.

**Kriteria penerimaan:**
- [ ] Bata miring 10° menjadi puing dan memblokir slotnya.
- [ ] Bata 2°/1 px kembali menjadi bata biasa.
- [ ] Puing tidak bisa dipakai menopang bata baru.

### 6.7 F7 — Kamera, efek, dan rasa (Must)

- Kamera tetap; getar layar: 2 px saat goblin memukul bata, 4 px saat perusak,
  8 px saat inti kena. Durasi 0.12 s.
- Bata hancur: 4 pecahan (pool 120, umur 2 s), debu, angka damage.
- Angka damage melayang naik 24 px/s, memudar 0.6 s, maksimum 40 bersamaan.
- Efek impact dari `pixelfx`: `impact_small`, `dust_puff`, `brick_break`.
- Opsi `Kurangi gerak` mematikan getar dan memperpendek partikel.

### 6.8 F8 — Menu, tutorial, hasil (Must)

- Menu: judul, animasi bata jatuh (deterministik, berulang), satu tombol.
- Tutorial: satu layar kalimat + tiga panah di fase bangun; hilang setelah
  3 bata ditaruh; tidak muncul lagi dalam sesi yang sama.
- Hasil: menang/kalah, statistik (gelombang tercapai, bata tersisa, monster
  mati), tombol `Coba Lagi` / `Main Lagi` / `Bangun Bebas`.

### 6.9 F9 — Audio (Must)

Enam SFX disintesis saat boot (WebAudio), tanpa file audio: taruh bata, hapus
bata, panah lepas, pukulan bata, bata hancur, inti kena. Master −12 dBFS,
puncak SFX −6 dBFS. Tombol mute di HUD, tersimpan di `localStorage`.

**Kriteria penerimaan:**
- [ ] Mute bertahan setelah reload.
- [ ] Tidak ada error konsol bila tab di-latar (audio context suspended).

### 6.10 F10 — Kontrol dan pengaturan (Must)

| Aksi | Input |
|---|---|
| Taruh bata | Klik kiri pada slot kosong |
| Deret bata | Drag kiri |
| Hapus / bongkar puing | Klik kanan |
| Mode pemanah | `2`, klik pada bata kosong |
| Mode bata | `1` |
| Lepas panah | Klik kiri saat `WAVE` |
| Mulai gelombang | `Spasi` atau tombol |
| Batal mode | `Esc` |
| Mute | `M` |
| Kurangi gerak | `R` |

### 6.11 P1 — Mode stres (Should, untuk QA)

URL `?stress` menaruh 350 bata dan 40 monster untuk mengukur fps. Tidak
muncul di UI.

### 6.12 P2 — Bangun bebas (Could)

Fase bangun tanpa gelombang, tanpa batas bahan, untuk bermain dengan fisika.
Muncul di layar hasil dan menu.

### 6.13 P3 — Bagikan hasil (Could, v1.1)

Tombol yang menyalin satu baris teks: `Vieal — menang, 5 gelombang, 63 bata
tersisa`. Tanpa gambar, tanpa unggah.

---

## 7. Ekonomi dan Penyeimbangan

### 7.1 Sumber dan pengeluaran

| Item | Nilai |
|---|---|
| Bahan awal | 60 |
| Bonus menyelesaikan gelombang n | 12 × n |
| Total tersedia sepanjang run | 180 |
| Harga bata | 1 |
| Harga pemanah | 15 |
| Refund hapus bata | 1 (penuh) |
| Harga perbaikan inti | 2 per 25 HP |

Konsekuensi yang disengaja: 180 bahan berarti pemain **tidak bisa** mengisi
seluruh layar, dan setiap pemanah berarti 15 bata yang tidak dibangun. Ini
pilihan utama pemain: lebar, tinggi, atau tembakan.

### 7.2 Belanja khas per gelombang (target, bukan aturan)

| Gelombang | Bahan masuk | Kumulatif | Bata dibangun | Pemanah | Perbaikan |
|---|---|---|---|---|---|
| 1 | 60 | 60 | 45 | 1 | 0 |
| 2 | +12 | 27 | 20 | 0 | 0 |
| 3 | +24 | 51 | 30 | 1 | 0 |
| 4 | +36 | 57 | 27 | 2 | 0 |
| 5 | +48 | 78 | 30 | 2 | 2 |

### 7.3 Time-to-kill (untuk verifikasi, bukan janji)

| Situasi | Perhitungan | Hasil |
|---|---|---|
| Goblin vs bata | 100 HP ÷ 34 per 0.8 s | 3 pukulan, 2.4 s |
| Perusak vs bata | 100 ÷ 100 | 1 pukulan |
| Pemanah vs goblin | 60 ÷ 12 × 1.1 s | 6 panah, 6.6 s |
| Pemanah vs perusak | 300 ÷ 12 × 1.1 s | 25 panah, 27.5 s |
| Panah manual vs goblin | 60 ÷ 10 × 0.35 s | 6 panah, 2.1 s |
| Goblin vs inti | 500 ÷ 50 × 0.8 s | 10 pukulan, 8 s |
| Dinding 45 bata vs 3 goblin | 45 × 2.4 s ÷ 3 | 36 s bertahan |

### 7.4 Tuas penyeimbangan (semua di `src/config.ts`)

Urutan yang boleh diubah saat tuning, dari paling aman: komposisi gelombang →
bonus bahan → HP monster → harga pemanah → damage pemanah → HP bata. Jangan
mengubah fisika untuk menyeimbangkan; fisika hanya diubah untuk bug.

---

## 8. Desain Level (Gelombang)

Satu arena, bukan level. Variasi datang dari komposisi gelombang.

**Tata letak dunia (koordinat dunia, 960 × 540):**

```
y=0    ┌──────────────────────────────────────────────┐
       │                                              │
       │        zona bangun: x 120..760               │
       │        grid 16×8, lantai y=480               │
y=480  ├──[inti]─────────[ lantai ]───────────[spawn]──┤
       x=80               120..760               x=900
```

- Inti di x = 80, y = 480 (kaki di lantai).
- Spawn monster di x = 900, y = 476.
- Tidak ada parit, tanjakan, atau platform. Semua struktur buatan pemain.

**Jadwal spawn per gelombang (detik sejak gelombang mulai):**

| Gelombang | Spawn |
|---|---|
| 1 | goblin 0, 3, 6 |
| 2 | goblin 0, 2.5, 5, 7.5, 10; perusak 8 |
| 3 | goblin 0, 2.5, 5, 7.5, 10, 12.5, 15, 17.5; perusak 8; pemanjat 12, 16 |
| 4 | goblin 0–22.5 (10, tiap 2.5); perusak 8, 18; pemanjat 12, 16, 20 |
| 5 | goblin 0–32.5 (14, tiap 2.5); perusak 8, 18, 28; pemanjat 12, 16, 20, 24 |

---

## 9. UX dan UI

### 9.1 Daftar layar

| Layar | Isi | Tombol |
|---|---|---|
| `menu` | Judul, animasi, versi kecil di pojok | `Bangun Kastil` |
| `tutorial` | Satu kalimat + 3 ikon kecil (bata, pemanah, panah) | `Mengerti` |
| `build` | Kanvas + HUD + toolbar | `Mulai Gelombang` |
| `wave` | Kanvas + HUD + indikator cooldown panah | — |
| `result` | Menang/kalah + 3 statistik | `Coba Lagi` / `Main Lagi` / `Bangun Bebas` |

### 9.2 HUD (pojok kiri atas, satu baris)

```
┌───────────────────────────────────────────────┐
│ bahan 63   bata 218/350   inti ███████░░ 400   │
│ gelombang 3/5                    [♪] [⏸?]     │
└───────────────────────────────────────────────┘
```

Empat angka saja. Bar inti memakai bentuk + angka, bukan hanya warna.
Tidak ada tombol jeda di v1.0 (game pendek; jeda menambah state).

### 9.3 Toolbar (kiri bawah)

Dua slot: `1 Bata (1)` dan `2 Pemanah (15)`. Slot aktif punya garis tebal,
bukan hanya warna. Harga tampil di dalam slot.

### 9.4 Wireframe fase bangun

```
┌──────────────────────────────────────────────────────────────┐
│ bahan 43   bata 17/350   inti ██████████ 500   gelombang 2/5  │
│                                                              │
│                                    ┌──┐                      │
│                    ┌──┬──┬──┐       │  │  ← bata pemain       │
│                    ├──┼──┼──┤       │  │                      │
│          ┌──┬──┬──┼──┼──┼──┤       │  │                      │
│          ├──┼──┼──┼──┼──┼──┤       │  │                      │
│   [inti]─┴──┴──┴──┴──┴──┴──┴───────┴──┘           [goblin→]  │
│ ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔ │
│ [1 Bata] [2 Pemanah]                 [ Mulai Gelombang ▶ ]   │
└──────────────────────────────────────────────────────────────┘
```

### 9.5 Keadaan dan pesan

| Keadaan | Tampilan |
|---|---|
| Slot valid | Kotak hijau, garis penuh |
| Slot tidak valid | Silang putih, garis putus-putus, alasan singkat di bawah kursor (`terisi`, `di luar zona`, `bahan habis`, `batas 350`) |
| Bahan habis | Angka bahan berkedip sekali, slot harga pemanah jadi abu-abu |
| Inti terluka | Bar berubah, angka turun, denyut merah tipis di tepi layar |
| Gelombang akan datang | Teks `gelombang 3 — 8 goblin, 1 perusak, 2 pemanjat` di atas selama 2 s sebelum spawn |
| Puing di bawah kursor | Tooltip `puing — klik kanan untuk membongkar` |

### 9.6 Prinsip UI

- Tidak ada modal saat `WAVE`.
- Tidak ada teks lebih dari 8 kata di dalam permainan.
- Setiap angka di HUD punya label satu kata.
- Tombol minimal 44 × 44 px di ruang layar (22 × 22 di dunia).

---

## 10. Arah Seni

### 10.1 Spesifikasi

| Item | Nilai |
|---|---|
| Resolusi sprite | 16 px grid; bata 16 × 8 |
| Palet | 16 warna, gelap, saturasi rendah |
| Animasai | Goblin 4 frame jalan, 2 frame pukul; perusak 4 + 2; pemanjat 4 + 2; pemanah 2 diam + 1 tembak; api 3 frame |
| Gaya garis | Tanpa outline hitam; bentuk dibaca dari kontras nilai |
| Latar | Tiga lapis: langit gradasi gelap, silhouettes bukit, kabut |
| Partikel | Kotak 1–2 px, tanpa blur |

### 10.2 Palet

| Nama | Hex | Pakai |
|---|---|---|
| bg | `#0d0b12` | latar |
| ink | `#1b1626` | bayangan |
| soil | `#2a2136` | tanah |
| stone | `#3d2f4a` | batu |
| fog | `#5a4a63` | kabut |
| dust | `#8a7a8f` | debu |
| bone | `#c8b8ad` | teks sekunder |
| light | `#f2e6d8` | teks utama |
| brick-dark | `#7a3520` | bata bayangan |
| brick | `#a8532f` | bata |
| brick-light | `#d9764a` | bata terang |
| brick-hi | `#e8a06a` | highlight bata |
| moss | `#5d7a3f` | lumut, goblin |
| gold | `#e0b64a` | aksen, bahan |
| blood | `#c0392b` | damage, inti terluka |
| sky | `#3f6f8f` | langit malam |

### 10.3 Daftar sprite

| Sprite | Ukuran | Frame | Catatan |
|---|---|---|---|
| brick | 16 × 8 | 3 (utuh, retak, parah) | Retak dari tekstur noise deterministik |
| rubble | 16 × 8 | 2 | Rotasi bebas, garis luar putus-putus |
| goblin | 16 × 16 | 6 | Siluet jelas pada latar gelap |
| ram | 32 × 24 | 6 | Kepala di kiri |
| climber | 16 × 16 | 6 | Kuku panjang, warna lebih terang dari goblin |
| archer | 12 × 16 | 3 | Busur di kanan |
| king | 32 × 48 | 2 | Mahkota emas, satu-satunya emas besar di layar |
| arrow | 8 × 2 | 1 | — |
| debris | 4 × 4 | 1 | Diwarnai dari palet bata |
| dust | 8 × 8 | 3 | Alfa 50% |

Aset dibuat lewat kode (array string + palet di `src/assets/sprites.ts`) atau
`PIXI.Graphics`; tidak ada file PNG yang di-commit.

### 10.4 Aturan keterbacaan

- Monster selalu lebih gelap dari latar, bata selalu lebih terang.
- Satu-satunya warna jenuh tinggi adalah emas (bahan) dan merah (bahaya).
- Getar layar tidak pernah melebihi 8 px — cukup terasa, tidak menyakitkan.
- Animasi jalan 8 fps; tidak ada gerak halus yang mengaburkan siluet.

---

## 11. Arah Audio

| SFX | Sumber | Karakter |
|---|---|---|
| place | Oscillator square 220 Hz, 60 ms, decay cepat | "tuk" kayu |
| remove | Square 140 Hz, 80 ms | "tok" lebih rendah |
| arrow | Noise band-pass 2 kHz, 100 ms | desis |
| hit | Noise low-pass 400 Hz + square 90 Hz, 120 ms | "bam" tumpul |
| break | Noise 2 lapis + square 60 Hz, 250 ms | retak dan runtuh kecil |
| core | Square 55 Hz + saw 110 Hz, 400 ms | dengung rendah |

- Master −12 dBFS; tidak ada kompresor.
- Mute menyimpan nilai di `localStorage["vieal.mute"]`.
- Audio context dibuat setelah interaksi pertama (kebijakan autoplay browser).
- Musik: tidak ada di v1.0 (§20).

---

## 12. Arsitektur Teknis

### 12.1 Tumpukan

TypeScript (strict) · Vite · PixiJS 8 (render) · Rapier2D compat (fisika) ·
vitest (uji) · `pixelfx` (efek) · WebAudio (SFX).

### 12.2 Modul dan tanggung jawab

```
src/
  config.ts            semua angka gameplay
  core/
    grid.ts            matematika sel ↔ dunia, zona bangun
    run.ts             state machine fase, inti, menang/kalah
    input.ts           peta tombol → Command (murni, tanpa DOM)
    loop.ts            requestAnimationFrame, dt clamp, urutan langkah
  physics/
    world.ts           satu-satunya pemilik body Rapier
    groups.ts          collision groups (tabel §12.5)
  entities/
    brick.ts           BrickStore: bata, puing, cap, damage, snapshot
    monster.ts         data monster, spawn, langkah murni
    archer.ts          penempatan, target
    arrow.ts           proyektil, tabrakan
  systems/
    economy.ts         bahan, refund, perbaikan
    combat.ts          damage, crush
    settle.ts          klasifikasi bata vs puing
    crush.ts           rumus timpa, pool pecahan
  render/
    app.ts             init Pixi, layer, letterbox
    sync.ts            interpolasi body → sprite
    juice.ts           getar, angka melayang
  ui/
    hud.ts             teks HUD
    screens.ts         menu, tutorial, hasil
    tutorial.ts        panah bimbingan
  audio/sfx.ts         sintesis 6 SFX
  assets/sprites.ts    atlas procedural
  main.ts              perakitan
tests/
  core/ entities/ systems/ physics/ render/ ui/ integration/ perf/
```

### 12.3 Aliran data per frame

```
input (DOM) → Command → systems (murni) → PhysicsWorld.step(dt)
          → states() → sync.ts (interpolasi) → Pixi render
```

Aturan keras: `entities/` dan `systems/` tidak boleh mengimpor Pixi atau
menyentuh DOM. `physics/` tidak boleh mengimpor Pixi. Ini yang membuat uji
headless mungkin.

### 12.4 Urutan langkah game (`advance`)

1. Terapkan `Command` yang tertunda (paling banyak 1 per frame).
2. Perbarui ekonomi dan status run.
3. Langkah monster (murni), kumpulkan `MonsterEvent`.
4. Terapkan event: damage bata, damage inti, hapus bata hancur.
5. Langkah fisika (`step(dt)`).
6. Klasifikasi puing setelah gelombang selesai.
7. Sinkronkan posisi ke sprite (interpolasi).
8. Perbarui efek dan UI.

### 12.5 Collision groups

Rapier: `membership << 16 | filter`.

| Entitas | Membership | Filter |
|---|---|---|
| brick | `0x0001` | `0x0001 \| 0x0002 \| 0x0008 \| 0x0010` |
| debris | `0x0002` | `0x0001 \| 0x0002 \| 0x0010` |
| monster sensor | `0x0008` | `0x0001` |
| ground | `0x0010` | `0x0001 \| 0x0002` |

Monster adalah **kinematik + sensor**, bukan body dynamic: ia tidak didorong
bata, tetapi bata yang menghantamnya memberi damage (`CRUSH`). Panah bukan
body fisika sama sekali; tabrakannya dihitung di `entities/arrow.ts`.

### 12.6 Determinisme

Fixed timestep, tanpa `Math.random` di gameplay. Semua "acak" visual memakai
hash dari id entitas. Ini membuat uji fisika dapat direproduksi dan bug bisa
diulang persis.

### 12.7 Penyimpanan lokal

| Kunci | Isi | Kapan ditulis |
|---|---|---|
| `vieal.mute` | `"1"` / `"0"` | Saat tombol mute ditekan |
| `vieal.reducedMotion` | `"1"` / `"0"` | Saat opsi diubah |
| `vieal.tutorialSeen` | `"1"` | Setelah tutorial ditutup |

Tidak ada data lain. Tidak ada cookie, tidak ada ID.

### 12.8 Penanganan error

- WASM Rapier gagal: tangkap di boot, tampilkan teks `Gagal memuat mesin
  fisika. Coba muat ulang.` + tombol, bukan layar putih.
- `window.onerror`: tampilkan overlay kecil dengan pesan; jangan menelan error.
- Audio context gagal: game jalan tanpa suara, tanpa error di konsol.

---

## 13. Anggaran Performa

### 13.1 Anggaran frame (16.67 ms, target 60 fps)

| Bagian | Anggaran |
|---|---|
| Input + sistem murni | 1.5 ms |
| Fisika (350 body) | 4.0 ms |
| Ekstraksi + render Pixi | 6.0 ms |
| Efek + UI | 1.5 ms |
| Sisa (GC, browser) | 3.6 ms |

### 13.2 Batas entitas

| Entitas | Batas keras |
|---|---|
| Bata aktif | 350 |
| Puing | 150 |
| Monster | 40 |
| Pecahan | 120 |
| Panah | 30 |
| Angka damage | 40 |
| Partikel | 200 |

### 13.3 Anggaran muat dan ukuran

| Metrik | Target |
|---|---|
| First contentful paint | < 1.0 s (lokal) |
| Dapat dimainkan (menu muncul) | < 1.5 s |
| Bundle JS (gzip) | ≤ 350 KB |
| WASM Rapier (gzip) | ≤ 500 KB |
| Total transfer awal (gzip) | ≤ 900 KB |
| Memori JS setelah 1 run | < 150 MB |

---

## 14. Aksesibilitas dan Lokalisasi

### 14.1 Aksesibilitas

| Kebutuhan | Implementasi |
|---|---|
| Buta warna | Validasi tidak hanya warna: silang + garis putus-putus; bar inti memakai bentuk + angka |
| Kontras teks | ≥ 4.5:1 terhadap latar (`light` di `bg` = 14.8:1) |
| Getar | Opsi `Kurangi gerak` (tombol `R`) mematikan getar, memotong partikel 50% |
| Ukuran teks | ≥ 12 px di ruang layar (6 px dunia × 2) |
| Keyboard | Spasi memulai gelombang, `1`/`2` ganti mode, `Esc` batal, `M` mute |
| Fokus | Tidak ada modal yang menangkap fokus; tidak ada input teks |
| Epilepsi | Tidak ada kilatan > 3 Hz; getar maksimum 8 px |

### 14.2 Lokalisasi

- Bahasa: `id` (default), `en`.
- Semua string di `src/i18n.ts`, satu objek per bahasa, tidak ada string di
  dalam logika.
- Angka tanpa pemisah ribuan (maksimum 500).

---

## 15. QA

### 15.1 Piramida uji

| Lapis | Jumlah target | Cakupan |
|---|---|---|
| Unit (vitest) | ≥ 60 | grid, bata, ekonomi, run, monster, crush, settle, input, HUD |
| Integrasi | ≥ 8 | satu gelombang penuh, kalah, menang, retry, cap |
| Fisika headless | 3 | stabilitas, runtuh, akumulator |
| Manual | 1 matriks | §15.2 |

### 15.2 Matriks manual

| Browser | 1920×1080 | 1366×768 | 1280×720 | 2560×1440 |
|---|---|---|---|---|
| Chrome terbaru | Wajib | Wajib | Wajib | Sebaiknya |
| Firefox terbaru | Wajib | Wajib | Sebaiknya | Tidak |
| Safari terbaru | Wajib | Sebaiknya | Tidak | Tidak |
| Edge | Sebaiknya | Tidak | Tidak | Tidak |

Skenario wajib: satu run penuh, satu kalah, satu retry, satu mute, satu
resize saat bermain, satu tab di-latar 30 detik lalu kembali.

### 15.3 Tingkat keparahan bug

| Level | Definisi | Aksi |
|---|---|---|
| S1 | Tidak bisa main (layar putih, crash, fisika mati) | Blokir rilis |
| S2 | Kehilangan progres/keadaan salah (retry salah, bahan negatif, bata hilang) | Blokir rilis |
| S3 | Visual/audio salah tapi main tetap jalan | Perbaiki sebelum rilis bila < 2 jam |
| S4 | Kosmetik, teks, nitpick | Backlog |

### 15.4 Protokol playtest

- 10 peserta, masing-masing 15 menit, tanpa dibantu.
- Fasilitator hanya boleh menjawab: "coba saja" dan "apa yang kamu lihat?".
- Catat: waktu aksi pertama, gelombang tercapai, jumlah retry, komentar spontan,
  dan satu pertanyaan akhir: "kenapa dindingmu runtuh?"
- Satu sesi = satu daftar perubahan; hanya 3 perubahan teratas yang diterapkan
  sebelum sesi berikutnya, agar tidak menebak.

### 15.5 Checklist rilis

- [x] `npm ci && npm run build && npm test` hijau (80 uji, commit d718fba+).
- [x] Tidak ada error/warning di konsol pada satu run penuh (smoke browser penuh).
- [ ] Fps ≥ 45 pada `?stress` — belum terukur di desktop headed; fisika mortared terukur 1,27 ms/step vs 18,5 ms/step semua-dynamic (lihat README).
- [ ] Semua uji manual §15.2 lulus di Chrome dan Firefox — Chrome terverifikasi; Firefox headless di lingkungan CI tidak bisa render WebGL, perlu dibuka manual di desktop.
- [x] URL publik bisa dibuka tanpa login.
- [x] `README.md` memuat kontrol dan hasil ukur fps.
- [x] Halaman itch.io terisi, tangkapan layar dan GIF terpasang — konten siap di `marketing/itch-page.md` + aset; unggah manual oleh pemilik.

---

## 16. Analytics dan Privasi

Tidak ada analytics pihak ketiga, tidak ada pelacakan, tidak ada cookie.
Satu-satunya data yang disimpan adalah preferensi lokal (§12.7). Alasan:
produk gratis tanpa akun; telemetri akan menambah izin, CSP, dan
ketidakpercayaan tanpa memberi angka yang lebih baik daripada 10 sesi
playtest langsung.

---

## 17. Milestone dan Jadwal

Asumsi: satu orang, 20–25 jam/minggu, 6 minggu. Setiap minggu punya *gate*
yang harus lulus sebelum lanjut.

| Minggu | Isi | Gate (harus lulus) |
|---|---|---|
| **W1** | Scaffold, config, grid, BrickStore, ekonomi, dunia fisika | Uji stabilitas 200 bata dan uji runtuh hijau |
| **W2** | Sinkronisasi render, state run, monster, spawn | Bisa memulai gelombang dan goblin memukul dinding |
| **W3** | Timpa, puing, pemanah, panah, input, drag | Satu gelombang bisa dimainkan dengan pemanah dan panah manual |
| **W4** | HUD, menu, tutorial, hasil, efek, SFX, perakitan loop | **Content complete** — 5 gelombang bisa diselesaikan, fitur dibekukan |
| **W5** | Playtest 10 orang, penyeimbangan, perbaikan S1–S3, deploy | Metrik §2.2 terukur; tidak ada S1/S2 |
| **W6** | Poles, halaman itch.io, GIF, trailer 30 s, rilis | Checklist §15.5 penuh |

**Urutan cut bila tertinggal (dari yang pertama dipotong):** bagikan hasil (P3)
→ bangun bebas (P2) → lokalisasi `en` → audio → pemanjat → efek `pixelfx`
(ganti dengan partikel sederhana) → puing menetap (turunkah ke versi
"puing dibersihkan otomatis"), dengan catatan bahwa cut terakhir mengubah
pilar desain dan harus disetujui pemilik.

---

## 18. Risiko

| # | Risiko | Pemicu | Dampak | Mitigasi |
|---|---|---|---|---|
| R1 | Tumpukan bata bergetar | Uji W1 gagal | Fatal (pilar 1) | Uji lebih dulu sebelum sistem lain; naikkan iterasi solver; kurangi damping; jangan ubah fisika untuk balancing |
| R2 | Fps < 45 di laptop pameran | Uji `?stress` | Demo patah | Turunkan cap ke 250, matikan CCD selain perusak, kurangi pecahan |
| R3 | Pemain tidak paham puing | Playtest W5 | Bingung, kalah tak terjelaskan | Garis luar berbeda, tooltip, dan gelombang 1 tanpa perusak |
| R4 | Ekonomi terlalu longgar/ketat | Playtest | Tidak ada keputusan atau mustahil menang | Semua angka di `config.ts`; satu iterasi per sesi |
| R5 | WASM gagal dimuat | Laporan pengguna | Layar putih | `try/catch` boot + pesan terbaca |
| R6 | Klik meleset karena letterbox | Resize | Tidak bisa bermain | Uji `screenToWorld`; uji manual di 4 resolusi |
| R7 | Scope creep (level, hero, musik) | W4 | Tidak rilis | Daftar cut §17; fitur baru hanya masuk backlog |
| R8 | Bug fisika tak terduga saat runtuh massal | W3 | Crash S1 | Uji dua monster menghancurkan bata yang sama; pool dan hapus body dengan hati-hati |

---

## 19. Go-to-Market

### 19.1 Halaman itch.io

**Judul:** Vieal — a castle you can actually break

**Kalimat pembuka:** Susun kastil dari bata yang punya massa, lalu pertahankan
dari lima gelombang monster yang merobohkannya bata demi bata. Satu run,
lima menit, tanpa install.

**Isi halaman:**
1. GIF utama: dinding runtuh menimpa goblin (3 detik).
2. Tangkapan layar: fase bangun dengan HUD.
3. Tangkapan layar: gelombang 5, layar penuh monster.
4. Tangkapan layar: hasil menang.
5. Kontrol (tabel §6.10).
6. Catatan teknis: dibuat dengan PixiJS + Rapier, fisika 60 Hz, tanpa server.
7. Tombol `Play in browser`, `Download` (opsional zip `dist`).

**Tag:** tower-defense, physics, building, castle, 2d, pixel-art, singleplayer,
short, free.

### 19.2 Trailer 30 detik (storyboard)

| Detik | Gambar | Teks |
|---|---|---|
| 0–4 | Menu, bata jatuh menimpa goblin | — |
| 4–10 | Tangan menyusun 6 bata cepat | "bata punya massa" |
| 10–16 | Gelombang 1, goblin memukul, bata retak | "dinding tidak bohong" |
| 16–24 | Dinding runtuh, bata menimpa dua goblin, getar | "runtuh tidak kembali" |
| 24–30 | Kemenangan, puing di layar | "Vieal — main gratis di browser" |

### 19.3 Devlog (3 tulisan)

1. "Kenapa Matter.js tidak cukup untuk 200 bata" — data drift, keputusan Rapier.
2. "Membekukan fisika supaya membangun terasa enak" — fase beku.
3. "Puing yang menetap mengubah desain" — dari kanvas bersih ke bekas.

---

## 20. Pasca-rilis dan Backlog

**v1.1 (bila ada pemain):** bagikan hasil, lokalisasi `en` penuh, mode bangun
bebas, statistik akhiran yang lebih kaya.

**v1.2:** pemanjat versi baru (melompat), arena kedua (parit), musik 60 detik.

**v2.0:** mobile/touch (tap-to-place, pinch zoom), level terkurasi, dan
mungkin editor kecil.

**Backlog yang sengaja ditolak untuk sekarang:** multiplayer, meta-progresi,
hero, kartu, upgrade tree, akun, cloud save, leaderboard.

---

## 21. Definisi Selesai (v1.0)

Rilis dianggap selesai jika **semua** ini benar:

- [ ] Lima gelombang bisa dimainkan dari menu sampai layar hasil tanpa error.
- [ ] Kalah dan menang sama-sama bisa dicapai; retry memulihkan snapshot.
- [ ] Uji stabilitas dan runtuh hijau dan dijalankan di CI.
- [ ] Tidak ada angka gameplay di luar `config.ts`.
- [ ] 60 fps di mesin pengembang, ≥ 45 fps pada `?stress`.
- [ ] Bundle total ≤ 900 KB gzip.
- [ ] Matriks manual Chrome + Firefox lulus di 1920×1080 dan 1366×768.
- [ ] Kontrol keyboard berfungsi untuk semua aksi utama.
- [ ] Mute dan kurangi gerak bertahan setelah reload.
- [ ] Halaman itch.io, GIF, dan trailer siap.
- [ ] Kriteria penerimaan F1–F10 di §6 semuanya tercentang.

---

## 22. Lampiran

### A. Nilai konfigurasi final

```ts
WORLD   = { width: 960, height: 540, scale: 2, floorY: 480 }
GRID    = { w: 16, h: 8, minX: 120, maxX: 760 }
BRICK   = { hp: 100, cap: 350 }
ECONOMY = { start: 60, perWave: 12, brick: 1, archer: 15,
            repairCost: 2, repairAmount: 25 }
CORE    = { x: 80, y: 480, w: 32, h: 48, hp: 500, hit: 50 }
ARCHER  = { range: 180, damage: 12, interval: 1.1 }
ARROW   = { speed: 500, damage: 10, cooldown: 0.35 }
SETTLE  = { maxAngleDeg: 3, maxOffsetPx: 2 }
CRUSH   = { minSpeed: 120, factor: 0.08 }
DEBRIS  = { pool: 120, life: 2 }
WAVES   = [ {goblin:3,ram:0,climber:0}, {goblin:5,ram:1,climber:0},
            {goblin:8,ram:1,climber:2}, {goblin:10,ram:2,climber:3},
            {goblin:14,ram:3,climber:4} ]
```

### B. Pohon berkas target

```
vieal/
  index.html
  package.json
  tsconfig.json
  vite.config.ts
  src/
    config.ts  main.ts
    core/      grid.ts run.ts input.ts loop.ts
    physics/   world.ts groups.ts
    entities/  brick.ts monster.ts archer.ts arrow.ts
    systems/   economy.ts combat.ts settle.ts crush.ts
    render/    app.ts sync.ts juice.ts
    ui/        hud.ts screens.ts tutorial.ts
    audio/     sfx.ts
    assets/    sprites.ts
    i18n.ts
  tests/
    core/ entities/ systems/ physics/ render/ ui/ integration/ perf/
  docs/
    superpowers/specs/2026-12-15-vieal-castle-design.md
    superpowers/plans/2026-12-16-vieal-castle.md
    product/PRD-vieal.md
  .github/workflows/deploy.yml
  README.md
```

### C. Glosarium

| Istilah | Arti |
|---|---|
| **Bata** | Satu blok 16 × 8 yang menempati satu slot grid; punya HP dan body fisika |
| **Puing** | Bata yang tidak lagi sejajar grid; menetap, memblokir slot, tidak menopang |
| **Fase beku** | Keadaan `BUILD` di mana semua body bata fixed |
| **Gelombang** | Satu set monster dengan jadwal spawn tetap |
| **Inti** | Raja/struktur di belakang dinding; HP 500; kalah bila 0 |
| **Bahan** | Mata uang tunggal (0–350 dalam satu run) |
| **Snapshot** | Salinan keadaan saat gelombang dimulai, untuk `Coba Lagi` |
| **Cap** | Batas keras 350 bata aktif, untuk performa |
| **Crush** | Damage dari bata yang jatuh menimpa monster |
| **Settle** | Proses menentukan bata tetap bata atau menjadi puing setelah gelombang |
