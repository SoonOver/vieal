# Vieal — Arah Seni: Karakter, Monster, Medan

**Tanggal:** 2026-12-16
**Mengikat:** ukuran sprite dan palet di sini menggantikan `docs/product/PRD-vieal.md` §10.
**Aturan lisensi:** file yang di-commit ke repo **hanya CC0**. Aset CC-BY dipakai
sebagai acuan visual (pose, siluet, palet), bukan sebagai file. Alasannya: kredit
CC-BY wajib tampil di layar kredit, dan satu aset berlisensi campur membuat
`CREDITS.md` harus dirawat selamanya untuk demo 5 menit.

---

## 1. Keputusan aset

| Kebutuhan | Keputusan | Sumber | Lisensi |
|---|---|---|---|
| Bata 16 × 8, 3 tingkat kerusakan | **Digambar sendiri, prosedural** | — | milik sendiri |
| Puing 16 × 8 | **Digambar sendiri** | — | milik sendiri |
| Medan: tanah, batu, lumut, gerbang | **Diambil** (CC0, 16 × 16) | [2D Castle Platformer Tileset — RottingPixels](https://opengameart.org/content/2d-castle-platformer-tileset-16x16) | CC0 |
| Latar: gunung, kabut, langit | **Digambar sendiri** (gradien + siluet) | — | milik sendiri |
| Monster (3 jenis) | **Digambar sendiri, 16 × 16** | acuan siluet: [Goblin — thekingphoenix](https://opengameart.org/content/goblin-free-pixelart) (CC0, 32×32), [LPC Goblin — Redshrike](https://opengameart.org/content/lpc-goblin-full-sheet) (CC-BY 3.0, 64×64) | milik sendiri |
| Penjaga perisai & goblin pembom (v1.1) | **Digambar sendiri**, mekaniknya dipinjam | [Pixel Castle Foes — vinish.dev](https://vinish.dev/free-2d-game-assets/pixel-castle-foes) | CC-BY 4.0 (acuan) |
| Pemanah, raja | **Digambar sendiri** | — | milik sendiri |
| Animasi siluet bergaya *dark silhouette* | **Acuan gaya saja** | [Goblin Scout Silhouette — zneeke](https://zneeke.itch.io/goblin-scout-silhouette) (64×64, 38 animasi) | gratis untuk proyek, dilarang redistribusi |
| Font | **Digambar sendiri, bitmap 5 × 7** | — | milik sendiri |

### 1.1 Yang **tidak** diambil, dan kenapa

| Paket | Alasan ditolak |
|---|---|
| [IronKeep — PrawnForge](https://prawnforge.itch.io/ironkeep-medieval-tower-defense-pixel-art-asset-pack) | 32 × 32, tampak atas 3/4. Game kita tampak samping; semua sprite akan terlihat salah arah |
| [Fort Defense — Worlds Without End](https://worldswithoutend.itch.io/fort-defense-animated-pixel-art-enemies) | 24 frame per animasi, menghadap tenggara; ukuran dan arah tidak cocok, dan lisensinya tidak jelas untuk redistribusi |
| [MiniFolks Goblins](https://lyaseek.itch.io/minifgob) | Berbayar dan 32 × 32; kualitas bagus tapi tidak bisa di-commit untuk demo gratis |
| Kenney Tower Defense | CC0 dan bersih, tapi semuanya tampak atas. Tidak ada yang bisa dipakai untuk sisi samping |
| LPC Goblin (file) | 64 × 64, CC-BY + GPL. GPL pada aset membawa kewajiban yang tidak sepadan untuk satu monster |
| Vinish Pixel Castle Foes (file) | 36 × 34, wajib kredit, dan ukurannya memaksa grid baru. Dipakai sebagai acuan pose, bukan file |

**Yang diambil cuma satu paket:** tileset kastil CC0 16 × 16. Itu pun hanya
untuk medan dan hiasan; bata yang runtuh tetap digambar sendiri karena butuh
tiga tingkat kerusakan pada ukuran 16 × 8 yang tidak disediakan paket mana pun.

### 1.2 Cara mengambil tileset CC0

1. Unduh `castle-tileset.png` dari halaman OpenGameArt di atas.
2. Simpan ke `assets/tiles/castle-cc0.png` **apa adanya** (jangan di-resize).
3. Catat di `CREDITS.md`: `Castle platformer tileset by RottingPixels (CC0)`.
4. Potong lewat atlas JSON kecil `assets/tiles/castle-cc0.json` yang menandai
   nama tile yang dipakai: `ground_top`, `ground_fill`, `stone_block`,
   `stone_top`, `moss`, `gate_arch`, `rubble_decor`.
5. Di kode, semua tile dimuat dengan `scaleMode: 'nearest'` dan ditempel pada
   koordinat kelipatan 16. Tidak ada rotasi atau scaling non-integer.

---

## 2. Prinsip visual (berlaku untuk semua sprite)

1. **Uji siluet 1 warna.** Setiap entitas harus dikenali dari bentuk hitam
   penuh pada latar `#0d0b12`. Kalau tidak dikenali, bentuknya salah, bukan
   warnanya.
2. **Uji 3 detik.** Pada 16 px, satu detail khas per entitas. Goblin: telinga
   panjang. Perusak: bahu lebar. Pemanjat: kuku panjang. Pemanah: busur.
   Raja: mahkota.
3. **Nilai lebih penting daripada warna.** Bentuk dibaca dari terang-gelap;
   warna hanya memperkuat. Monster selalu lebih gelap dari bata.
4. **Tidak ada garis luar hitam penuh.** Batas bentuk memakai warna tergelap
   palet (`ink`), bukan hitam murni, supaya tidak terlihat seperti stiker.
5. **Satu sumber cahaya**, dari kiri-atas. Highlight di sisi atas-kiri,
   bayangan di bawah-kanan, konsisten di semua sprite.
6. **Gerak 8 fps**, tanpa easing. Pixel art yang di-interpolasi terlihat
   lembek dan menghapus kesan tegas.
7. **Warna jenuh tinggi hanya untuk informasi:** emas = bahan/HP inti, merah =
   bahaya/damage. Monster tidak boleh memakai emas kecuali matanya (satu
   piksel) supaya terlihat hidup.

---

## 3. Monster

### 3.1 Peran dan pembacaan

| Monster | Peran | Dibaca dari | Warna dominan | Ukuran |
|---|---|---|---|---|
| Goblin | tekanan jumlah | telinga panjang, tubuh kecil | `moss` gelap | 16 × 16 |
| Perusak | ancaman struktural | bahu dan punggung lebar, kepala rendah | `stone` + `blood` | 32 × 24 |
| Pemanjat | ancaman vertikal | kuku, tubuh ramping, condong ke depan | `moss` terang | 16 × 16 |

Ketiganya harus berbeda **dalam satu warna**: goblin = gumpalan rendah,
perusak = trapesium lebar, pemanjat = garis miring.

### 3.2 Siluet acuan (mask 16 × 16, `#` = badan)

Goblin (rendah, telinga keluar):

```
................
................
......######....
.....#.####.#...
....#.######.#..
....#.######.#..
.....#.####.#...
......#.##.#....
.....##.##.##...
.....#..##..#...
......#.##.#....
.......##.......
.......##.......
......#..#......
......#..#......
................
```

Perusak (32 × 24, trapesium lebar, kepala di kiri):

```
................................
..........########..............
........############............
......##############............
....##################..........
...####################.........
..######################........
..######################........
..######################........
...####################.........
....###################.........
.....##..##########..##.........
.....##..##########..##.........
.....##..##########..##.........
......#...########...#..........
......#...#......#...#..........
......#...#......#...#..........
......#...#......#...#..........
......##.##......##.##..........
................................
```

Pemanjat (ramping, condong ke kiri, kuku):

```
................
................
.......#####....
......#.####....
.....#.######...
....#.#######...
....#.#######...
.....#.#####....
......#.###.....
.....##.###.....
....#..###......
...#...##.......
..#....##.......
.#.....#.#......
.#.....#..#.....
................
```

Mask ini **bukan** sprite final; ini alat uji. Yang diimplementasikan adalah
mask yang sama dengan detail 1 px di dalamnya (mata, gigi, kuku).

### 3.3 Detail per monster

**Goblin**

- Tubuh: `moss` (`#5d7a3f`), bayangan `#3f5129`, highlight `#8fa864`.
- Telinga: dua piksel keluar dari kepala, arah belakang (kanan, karena
  menghadap kiri).
- Mata: 1 px `gold` (`#e0b64a`), selalu di baris yang sama dengan telinga.
- Gigi: 1 px `bone` di bawah mata.
- Ciri gerak: langkah pendek dan cepat, badan naik-turun 1 px.

**Perusak**

- Tubuh: `stone` (`#3d2f4a`) dengan pelat punggung `#5a4a63`.
- Tanduk: dua piksel `bone`.
- Mata: 2 px `blood` (bukan emas — ini bukan makhluk hidup biasa).
- Ciri gerak: langkah lambat, badan bergoyang 2 px, tidak pernah berhenti
  di antara langkah (kesan berat).
- Palu/gepeng di tangan kanan: 1 blok 6 × 4 `brick-dark`.

**Pemanjat**

- Tubuh lebih ramping, warna `#7d9a55` (lebih terang dari goblin, supaya
  terbaca di dinding gelap).
- Kuku: 3 px `bone` di ujung tangan dan kaki.
- Ciri gerak: merangkak, badan hampir horizontal saat memanjat.
- Selama memanjat, sprite diputar 90° (badan horizontal) — satu-satunya
  rotasi yang diizinkan pada sprite.

### 3.4 Animasi (jumlah frame dan pose)

| Animasi | Goblin | Perusak | Pemanjat | fps |
|---|---|---|---|---|
| Jalan | 4 | 4 | 4 | 8 |
| Angkat tangan (windup) | 2 | 2 | 2 | 10 |
| Pukul | 2 | 2 | 2 | 10 |
| Terkena (hit) | 1 | 1 | 1 | — |
| Mati | 3 | 4 | 3 | 8 |
| Memanjat | — | — | 4 | 8 |

**Pose kunci:**

- **Jalan 4 frame:** kontak kiri, naik, kontak kanan, naik. Kaki bergeser 2 px,
  badan 1 px (perusak 2 px).
- **Windup 2 frame:** lengan naik, badan condong 2 px ke belakang. Durasi
  0,2 s (2 frame @ 10 fps). Ini **tell** yang memberi pemain waktu memanah.
- **Pukul 2 frame:** lengan turun, badan condong 3 px ke depan, 1 px getar
  pada frame kedua.
- **Hit 1 frame:** sprite diberi tint putih 60 ms (`tint = 0xffffff`), bukan
  frame terpisah. Menghemat art dan selalu terbaca.
- **Mati 3 frame:** jatuh ke depan, tengkurap, hilang. Setelah frame terakhir,
  spawn 6 partikel `moss` dan hapus sprite.

### 3.5 Aturan pembacaan di layar

- Monster yang sedang windup **wajib** punya tanda selain pose: 1 px `blood`
  berkedip di atas kepala pada 6 Hz. Tanpa itu, di 16 px pemain tidak melihat
  lengan naik.
- Monster yang memanjat diberi bayangan 1 px di dinding di bawahnya.
- Tidak ada outline merah pada monster yang terluka; HP hanya lewat tint
  singkat dan angka damage melayang.

---

## 4. Karakter

### 4.1 Raja (32 × 48, di dalam inti)

- Duduk di singgasana batu, diam. Tidak beranimasi selain 2 frame bernapas
  (badan 1 px) pada 2 fps.
- Mahkota `gold` 8 × 4 — satu-satunya area emas besar di layar; ketika inti
  terluka, mahkota berkedip `blood` 1 frame setiap 0,5 s.
- Jubah `stone` gelap, wajah `bone`.
- Saat inti 0 HP: satu frame raja jatuh ke samping + 6 partikel `gold`.
- Alasan raja terlihat: pemain harus punya sesuatu untuk diratapi saat kalah.
  Tanpa raja, inti hanya kotak HP.

### 4.2 Pemanah (12 × 16)

- Berdiri di atas bata, kaki 4 px, badan 8 px, kepala 4 px.
- Busur di sisi kanan (menghadap kanan, ke arah monster).
- Warna: `dust` (`#8a7a8f`) untuk jubah, `bone` untuk wajah, `brick-dark`
  untuk busur.
- Animasi: diam 2 frame (2 fps), tembak 1 frame (badan mundur 1 px, tali
  dilepas). Panah muncul dari ujung busur, bukan dari tengah badan.
- Saat bata di bawahnya menjadi puing, pemanah jatuh dengan rotasi 90° dan
  mati saat menyentuh lantai (3 frame, 8 fps).

### 4.3 Font bitmap 5 × 7

- Glyph `A–Z`, `0–9`, `.,:/-%()!—`. Huruf kecil **tidak** dipakai; semua teks
  kapital kecil lewat glyph yang sama dengan tinggi 7 px. Ini bukan pilihan
  estetika, ini menghindari dua ukuran font yang harus dirawat.
- Spasi 1 px. Tinggi baris 9 px.
- Dua ukuran saja: skala 1 (7 px, HUD dan tooltip) dan skala 2 (14 px, judul
  dan tombol). Tidak ada skala 1,5.
- Warna: `light` untuk teks utama, `bone` untuk sekunder, `blood` untuk
  peringatan, `gold` untuk bahan.
- Digambar dari peta string di `assets/font.ts`, dipanggang ke satu tekstur
  saat boot.

---

## 5. Medan

### 5.1 Lapisan (dari belakang ke depan)

| Lapis | Isi | Parallax | Warna |
|---|---|---|---|
| 0 | Langit gradien vertikal | 0 | `#0d0b12` → `#1b1626` → `#3f6f8f` di 25% atas |
| 1 | Bulan (lingkaran 40 px) + 12 bintang 1 px | 0 | `bone` 40%, `light` 20% |
| 2 | Gunung jauh (siluet poligon) | 0,05 | `#1b1626` |
| 3 | Reruntuhan menara jauh | 0,12 | `#2a2136` |
| 4 | Bukit + pohon mati | 0,25 | `#2a2136` + `#3d2f4a` |
| 5 | Kabut horizontal (band 24 px, alfa 30%) | 0,35 | `fog` |
| 6 | Lantai + bata pemain | 1,0 | tileset CC0 + bata |
| 7 | Partikel dan UI | 1,0 | — |

Parallax hanya menggeser `x`, tidak pernah `y`, dan hanya saat kamera bergerak.
Kamera di game ini **statis**, jadi parallax hanya dipakai untuk getar layar
(semua lapisan bergeser sama besar) — nilainya disimpan untuk kemungkinan
kamera bergerak di v1.1.

### 5.2 Lantai

- Permukaan atas di `y = 480`, tebal 60 px sampai `y = 540`.
- Baris tile atas memakai `ground_top` dari tileset CC0, isi bawah
  `ground_fill`.
- Di `x = 80..112` (inti) lantai memakai `stone_top` supaya inti terlihat
  seperti bagian bangunan, bukan ditempel.
- 12 titik dekorasi tetap (bukan acak): 6 batu kecil `stone_block`, 3 lumut
  `moss`, 3 puing dekoratif `rubble_decor` yang tidak punya collider dan tidak
  bisa dibongkar. Posisinya hardcoded supaya tidak mengganggu grid.
- Garis horizon `y = 480` diberi 1 px `dust` di atas `ground_top` agar
  permukaan terbaca walau bata menutupinya.

### 5.3 Bata pemain (prosedural, inti visual game ini)

Bata adalah satu-satunya aset yang **harus** terlihat berbeda per instance,
karena dinding 300 bata yang identik terlihat seperti tekstur, bukan susunan.

**Algoritma tekstur per slot (deterministik):**

```
h = hash(col * 73856093 ^ row * 19349663 ^ variant)
variant = h % 3            // 3 tekstur dasar
noise   = h >> 8
```

Tekstur dasar (digambar sekali saat boot, 3 buah 16 × 8):

1. **Polos:** isi `brick`, garis atas 1 px `brick-hi`, garis bawah 1 px
   `brick-dark`, 1 px mortar kiri `ink`.
2. **Retak halus:** polos + 2 px `brick-dark` diagonal di kuadran kanan.
3. **Berbintik:** polos + 3 px `brick-light` tersebar sesuai `noise`.

Tingkat kerusakan (tint/overlay, bukan tekstur baru):

| HP | Visual |
|---|---|
| 100–70 | tekstur dasar |
| 69–40 | + retak 4 px `ink` dari atas-tengah, 1 px chip di sudut kanan-atas |
| 39–1 | + retak bercabang 8 px, 2 px chip kiri-bawah, warna digelapkan 10% (`tint 0xd9d9d9`) |

Puing: tekstur dasar + rotasi bebas + garis luar `ink` **putus-putus** 1 px
(4 px nyala, 2 px mati). Ini satu-satunya objek dengan garis putus-putus,
sehingga puing selalu terbaca sebagai "bukan bata".

### 5.4 Inti

- 32 × 48: batu `stone`, pintu `ink`, dua jendela 4 × 4 `gold` meredup.
- Bar HP inti tidak menempel pada sprite; ada di HUD.
- Saat HP < 50%, jendela berkedip 1 frame setiap 1 s.

---

## 6. Palet final (16 warna, DawnBringer-16 disesuaikan)

| Peran | Hex | Catatan |
|---|---|---|
| bg | `#0d0b12` | latar terjauh |
| ink | `#1b1626` | garis, mortar, bayangan |
| deep | `#2a2136` | gunung, tanah bawah |
| stone | `#3d2f4a` | batu, perusak |
| fog | `#5a4a63` | kabut, highlight batu |
| dust | `#8a7a8f` | jubah pemanah, debu |
| bone | `#c8b8ad` | wajah, teks sekunder, kuku |
| light | `#f2e6d8` | teks utama |
| brick-dark | `#7a3520` | bata bayangan |
| brick | `#a8532f` | bata |
| brick-light | `#d9764a` | bata terang |
| brick-hi | `#e8a06a` | highlight atas bata |
| moss-d | `#3f5129` | goblin bayangan |
| moss | `#5d7a3f` | goblin, lumut |
| moss-l | `#8fa864` | goblin highlight, pemanjat |
| gold | `#e0b64a` | bahan, mata goblin, mahkota |
| blood | `#c0392b` | damage, mata perusak, peringatan |
| sky | `#3f6f8f` | langit |

Itu 18 entri; dua dipakai hanya sebagai gradien langit (`deep`, `sky`), jadi
palet efektif sprite tetap 16. Batas keras: **tidak ada warna di luar tabel
ini**, termasuk di partikel dan UI.

---

## 7. Teknis pemuatan

| Hal | Aturan |
|---|---|
| Filter | `scaleMode: 'nearest'` global; tidak ada `linear` |
| Posisi | Semua sprite ditempel pada koordinat dunia bulat (bukan pecahan) saat `BUILD`; saat `WAVE` mengikuti body dan boleh pecahan, tetapi dibulatkan saat render (`Math.round`) |
| Skala | Hanya 1× di dunia; 2× hanya untuk seluruh stage (`WORLD.scale`) |
| Anchor | Kiri-atas untuk tile; tengah untuk monster dan panah |
| Flip | `scale.x = -1` untuk sprite yang menghadap kanan; posisi anchor digeser lebar sprite |
| Atlas | Satu tekstur per kelompok (monster, karakter, bata, tile, font, fx) |
| Memori tekstur | ≤ 512 × 512 per atlas, total ≤ 4 atlas |
| Tint | Hanya untuk hit flash dan inti terluka; tint permanen dilarang (merusak palet) |

### 7.1 Struktur file

```
assets/
  tiles/castle-cc0.png        (CC0, di-commit)
  tiles/castle-cc0.json       peta tile yang dipakai
  sprites.json                peta glyph/mask → koordinat atlas
src/assets/
  sprites.ts                  rasterisasi mask string → texture saat boot
  font.ts                     glyph 5×7
  palette.ts                  konstanta warna
CREDITS.md
```

Tidak ada file audio. Tidak ada file font. Hanya satu PNG eksternal, dan itu
CC0.

---

## 8. Kriteria penerimaan visual

- [ ] Setiap monster dikenali dari siluet hitam pada latar `bg` dalam < 1 detik
      oleh 3 orang berbeda.
- [ ] Goblin, perusak, dan pemanjat bisa dibedakan **tanpa warna** (uji
      grayscale).
- [ ] Bata 100 HP, 50 HP, dan puing bisa dibedakan tanpa melihat HUD.
- [ ] Tidak ada piksel di luar palet §6 (diperiksa dengan skrip: hitung warna
      unik di setiap tekstur atlas).
- [ ] Tidak ada sprite yang posisinya pecahan saat `BUILD`.
- [ ] Tidak ada sprite yang di-scale selain 1× di dalam dunia.
- [ ] HUD terbaca pada 1280 × 720 (teks 7 px × 2 skala = 14 px layar).
- [ ] `CREDITS.md` memuat RottingPixels (CC0) dan menyebut acuan CC-BY yang
      tidak dipakai sebagai file.

---

## 9. Kenapa tidak mengambil semua dari internet

Tiga alasan, semuanya praktis:

1. **Ukuran dan arah.** Hampir semua paket kastil/TD di pasar adalah tampak
   atas 32 × 32. Game ini tampak samping dengan bata 16 × 8. Memaksa paket
   itu berarti mengubah grid, fisika, dan seluruh angka damage — biaya yang
   jauh lebih besar daripada menggambar 8 sprite.
2. **Kerusakan bertingkat.** Tidak ada paket yang menyediakan bata 16 × 8
   dengan tiga tingkat retak dan varian rotasi bebas. Itu justru aset paling
   penting di game ini, dan harus dibuat sendiri.
3. **Lisensi.** Satu file CC-BY memaksa layar kredit dan perawatan atribusi.
   Satu file dari paket berbayar tidak boleh di-commit. Untuk demo yang
   dibagikan publik, CC0 + gambar sendiri adalah kombinasi yang paling murah
   dirawat.

Yang tetap diambil: **tileset kastil CC0 16 × 16** untuk medan, karena
ukurannya pas, lisensinya bersih, dan menghemat sekitar satu hari kerja
menggambar batu dan tanah.

---

## 10. Referensi (semua sudah dicek)

| # | Referensi | URL | Lisensi | Dipakai untuk |
|---|---|---|---|---|
| 1 | 2D Castle Platformer Tileset | https://opengameart.org/content/2d-castle-platformer-tileset-16x16 | CC0 | **File medan** |
| 2 | GOBLIN FREE PIXELART | https://opengameart.org/content/goblin-free-pixelart | CC0 | Acuan siluet goblin 32×32 |
| 3 | LPC Goblin Full Sheet | https://opengameart.org/content/lpc-goblin-full-sheet | CC-BY 3.0 + GPL | Acuan pose memanjat dan mati |
| 4 | Pixel Castle Foes | https://vinish.dev/free-2d-game-assets/pixel-castle-foes | CC-BY 4.0 | Acuan penjaga perisai & pembom (v1.1) |
| 5 | Goblin Scout Silhouette | https://zneeke.itch.io/goblin-scout-silhouette | gratis, tanpa redistribusi | Acuan gaya siluet gelap |
| 6 | IronKeep TD Pack | https://prawnforge.itch.io/ironkeep-medieval-tower-defense-pixel-art-asset-pack | berbayar | Ditolak: tampak atas |
| 7 | Fort Defense 24 Enemies | https://worldswithoutend.itch.io/fort-defense-animated-pixel-art-enemies | berbayar | Ditolak: arah dan ukuran |
| 8 | MiniFolks Goblins | https://lyaseek.itch.io/minifgob | berbayar | Ditolak: 32×32 |
| 9 | Castle Brick Connecting Tileset | https://opengameart.org/content/castle-brick-connecting-tileset-16x16 | CC-BY 3.0 | Acuan pola bata (bukan file) |
| 10 | 8-bit side-scroller castle tiles | https://opengameart.org/content/8-bit-side-scroller-castle-tiles | tidak jelas | Acuan komposisi latar |
