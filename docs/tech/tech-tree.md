# Vieal V2 — Sistem Teknologi Kastil (Bengkel)

Bengkel dibuka dengan tombol **BENGKEL** atau tombol `B` selama fase bangun.
Semua riset permanen selama satu run dan ikut tersimpan di snapshot retry.
Total biaya seluruh pohon: 170 bahan. Satu run hanya memberi 180 bahan
(60 awal + 12/24/36/48 sesudah gelombang 1–4), jadi pemain tidak bisa
membeli semuanya — harus memilih jalur.

## Pohon teknologi

Tiga tingkat, dibuka berdasarkan gelombang yang sudah selesai
(`src/config.ts` → `TECH.tierWave`):

| Tingkat | Terbuka sejak | Isi |
|---|---|---|
| 1 | Gelombang 1 | Bata Batu, Tambang, Latihan Pemanah |
| 2 | Gelombang 2 | Ranjau, Kuali Minyak, Timpa Berat |
| 3 | Gelombang 3 | Balista, Perekat |

| Teknologi | Biaya | Efek mekanik nyata | Kode |
|---|---:|---|---|
| Bata Batu | 15 | HP semua bata (termasuk yang sudah berdiri, proporsional) 100 → 150 | `systems/tech.ts` `effects().brickHp` |
| Tambang | 20 | +6 bahan setiap gelombang selesai | `economy.grantWave(n, bonus)` |
| Latihan Pemanah | 15 | Pemanah: interval 1,1 s → 0,85 s, damage 12 → 15 | `effects().archerInterval/Damage` |
| Ranjau | 18 | Membuka mode `3`: ranjau tanah, 25 damage, 3 pakai, cooldown 0,6 s | `systems/structures.ts` `stepSpikes` |
| Kuali Minyak | 25 | Membuka mode `4`: kuali di atas bata (25 bahan), siram 40 + bakar 8 dps/3 s tiap 5 s ke monster di bawahnya | `oilTarget`, `oilSplash`, `Monster.burn` |
| Timpa Berat | 20 | Faktor crush 0,10 → 0,16, batas 80 → 120 | `crushDamage(m, v, factor, cap)` |
| Balista | 35 | Membuka mode `5`: balista di atas bata (30 bahan), bolt 70 damage, tembus 2 monster tambahan, tiap 3,2 s, jangkauan 340 | `ballistaTarget`, `Arrow.pierce` |
| Perekat | 22 | Bata bergeser ≤8 px / ≤8° snap balik, bukan jadi puing (dasar 3 px / 3°) | `classifySettle(..., limits)` |

## Struktur yang bisa dibangun

| Struktur | Biaya | Penempatan | Perilaku |
|---|---:|---|---|
| Pemanah | 15 | Di atas bata (`2`) | Menembak monster terdekat dalam 180 px dengan garis pandang bersih |
| Ranjau | 6 | Di tanah kosong row 0 (`3`, butuh riset) | Melukai monster yang berdiri di atasnya; gelap setelah 1 pakai tersisa |
| Kuali Minyak | 25 | Di atas bata (`4`, butuh riset) | Menyiram monster paling dekat ke keep di bawahnya |
| Balista | 30 | Di atas bata (`5`, butuh riset) | Bolt lurus 720 px/s menembus total 3 monster |

Struktur menempel pada bata: ikut jatuh bersamanya, hilang saat bata
hancur, dan ikut snapshot retry. Membongkar bata dengan klik kanan
mengembalikan biaya bata + biaya struktur. Ranjau yang dibongkar
di fase bangun kembali penuh (6 bahan).

## Aturan bangun V2

- Bata baru wajib bertumpu: di tanah, di atas bata lain, atau sebagai
  kunci lengkung antara dua bata (`systems/build.ts` `hasSupport`).
  Kantilever satu sisi ditolak dengan pesan alasan — sebelumnya bata
  seperti itu lolos lalu jatuh saat gelombang mulai.
- Selama gelombang, bata yang tertopang secara struktur tetap `fixed`
  (mortared); hanya bata tak tertopang dan puing yang dynamic. Begitu
  monster menghancurkan sebuah bata, graf penopang dihitung ulang
  (`supportedBrickIds`) dan bata yang kehilangan tumpuan langsung
  dilepas ke fisika: jatuh, menimpa, jadi puing. Dinding yang dibangun
  benar tidak pernah bergeser/runtuh sendiri (sebelumnya tumpukan
  ≥10 bata drift 8–41 px pada solver Rapier murni).
- Bata teratas setiap kolom digambar parapet (merlon), kecuali bila ada
  struktur di atasnya.
- Drag tetap bekerja bertahap: sel yang ditempatkan berurutan memberi
  penopang ke sel berikutnya.

## Identitas visual V2 ("kastil malam")

- Langit gradien malam dengan bulan purnama berkawah, bintang, pegunungan
  ber-silhouette dengan keep jauh berjendela menyala, dan menara reruntuhan.
- Tembok tirai (curtain wall) courses batu di belakang zona bangun dengan
  parapet, turret sudut, corengan cuaca, dan 4 obor yang cahayanya
  berkedip (additive glow, diam bila reduced-motion aktif).
- Gerbang keep 56×64 di belakang raja: portcullis, banner merah, dan
  retakan yang bertambah mengikuti HP inti; hancur total saat kalah.
- Bata ashlar batu biru-abu dengan sambungan mortar, highlight atas,
  dan retakan 2 tingkat berdasarkan rasio HP (`store.damageLevel`).
- Paving courtyard prosedural (batu pipih) menggantikan tile tanah merah
  dari tileset CC0.
- Debu ember melayang di cahaya obor; kabut berlapis di kaki bukit.
- Monster dan pemanah disgambar 1,22×, perusak 1,12×, dengan kilat hit
  dan tint oranye saat terbakar minyak.
