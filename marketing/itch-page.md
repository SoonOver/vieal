# Vieal — a castle you can actually break

**Susun kastil dari bata yang punya massa, lalu pertahankan dari lima
gelombang monster yang merobohkannya bata demi bata.**

Satu run, lima menit, tanpa install. Gratis di browser.

![Dinding dimakan goblin lalu roboh](collapse.gif)

## Cara bermain

1. Kamu punya **60 bahan**. Bata = 1 bahan. Susun dinding yang bertumpu —
   di tanah, di atas bata lain, atau sebagai lengkung — karena yang
   menggantung tidak bisa dibangun.
2. Pasang **pemanah** di atas dinding, lalu tekan **Mulai Gelombang**.
3. Goblin memukul bata hingga retak dan hancur. Perusak menghancurkan
   satu bata per pukulan. Pemanjat memanjat dindingmu.
4. Bata yang kehilangan alas **jatuh sungguhan** — dan menimpa monster
   yang ada di bawahnya. Bata yang roboh miring menjadi **puing** yang
   menetap dan menghalangi slot sampai dibongkar.
5. Monster yang lolos menyerang raja di gerbang keep. Raja jatuh = kalah.
   Tahan kelima gelombang = menang.

## Bengkel — teknologi kastil

Di antara gelombang, belanjakan bahanmu di **Bengkel** (`B`):

- **Bata Batu** — dinding 50% lebih kuat
- **Tambang** — bahan ekstra tiap gelombang
- **Latihan Pemanah** — tembakan lebih cepat & keras
- **Ranjau** — jebakan tanah 3 pakai
- **Kuali Minyak** — siram monster di bawah dinding, lalu bakar mereka
- **Timpa Berat** — bata jatuh jauh lebih mematikan
- **Balista** — bolt penembus 70 damage
- **Perekat** — dinding bergeser sedikit tetap utuh, bukan puing

Total satu run hanya 180 bahan — kamu tidak bisa membeli semuanya.
Pilih jalurmu.

![Fase bangun](build-phase.png)

![Gelombang 5](wave5.png)

![Kemenangan](result-win.png)

## Kontrol

| Aksi | Input |
|---|---|
| Taruh bata / deret bata | Klik kiri / drag kiri |
| Hapus bata, bongkar puing & ranjau | Klik kanan |
| Mode bata / pemanah / ranjau / minyak / balista | `1` `2` `3` `4` `5` |
| Bengkel teknologi | `B` |
| Perbaiki raja (2 bahan / 25 HP) | Klik raja saat fase bangun |
| Tembak panah manual | Tahan klik kiri saat gelombang |
| Mulai gelombang | `Spasi` / tombol |
| Mute / kurangi gerak | `M` / `R` |

## Catatan teknis

- PixiJS 8 (render) + Rapier2D/WASM (fisika), TypeScript, Vite.
- Fisika 60 Hz; dinding yang tertopang berdiri *mortared* dan hanya
  runtuh saat alasnya dihancurkan — lalu setiap bata adalah rigid body
  sungguhan yang bisa menimpa, berguling, dan menjadi puing.
- Tanpa server, tanpa akun, tanpa analytics. Build statis ±800 KB gzip.

**Tags:** tower-defense, physics, building, castle, 2d, pixel-art,
singleplayer, short, free
