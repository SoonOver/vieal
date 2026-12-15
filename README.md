# Vieal — Bata Punya Massa

> **Status: v0.0.1 (alpha — belum fix).** Versi 1.1 ditunda sampai gate
> rilis di `docs/product/PRD-vieal.md` §15.5 lulus (playtest, Firefox
> desktop, fps headed). Nama versi sengaja kecil sampai permainan ini
> benar-benar stabil dimainkan orang lain.

Game browser 2D: susun kastil dari bata yang punya massa fisik, lalu tahan
5 gelombang monster yang merobohkannya bata demi bata.

**Rampart, tapi batanya punya massa.**

## Main

Build statis, tanpa server dan tanpa akun:

```bash
npm ci
npm run build
npx serve dist        # atau server statis apa pun
```

Mode pengembangan:

```bash
npm run dev           # http://localhost:5173
npm test              # 74 uji (termasuk harness fisika headless)
npm run typecheck
```

URL khusus: `?stress` (336 bata + 40 monster untuk mengukur fps),
`?debug` (overlay jumlah entitas & fase).

## Kontrol

| Aksi | Input |
|---|---|
| Taruh bata | Klik kiri pada slot kosong |
| Deret bata | Drag kiri |
| Hapus bata / bongkar puing | Klik kanan |
| Mode pemanah | `2`, klik pada bata kosong |
| Mode ranjau / minyak / balista | `3` / `4` / `5` (setelah riset) |
| Bengkel teknologi | `B` atau tombol **BENGKEL** |
| Mode bata | `1` |
| Lepas panah | Klik kiri (tahan) saat gelombang |
| Perbaiki inti | Klik raja saat fase bangun (2 bahan / 25 HP) |
| Mulai gelombang | `Spasi` atau tombol |
| Mute / Kurangi gerak | `M` / `R` |

## Cara bermain

1. Kamu punya 60 bahan. 1 bata = 1 bahan, pemanah = 15.
2. Susun dinding di zona bangun. Bata baru harus bertumpu: di tanah, di
   atas bata lain, atau jadi kunci lengkung di antara dua bata. Bata yang
   menggantung satu sisi ditolak. Selama gelombang, dinding yang tertopang
   berdiri mortared — ia hanya runtuh bila alasnya dihancurkan monster.
   Di atas bata teratas muncul parapet; di situlah struktur dipasang.
3. Buka **Bengkel** (`B`) dan riset teknologi: bata batu, tambang, latihan
   pemanah, ranjau, kuali minyak, timpa berat, balista, perekat. Detailnya
   di `docs/tech/tech-tree.md`.
4. Tekan **Mulai Gelombang**. Goblin memukul bata (3 pukulan), perusak
   menghancurkan satu bata per pukulan, pemanjat memanjat dinding.
5. Bata yang jatuh menimpa monster memberi damage. Pemanah di atas dinding
   menembak otomatis; kamu juga bisa memanah manual.
6. Monster yang lolos menyerang raja di belakang dinding. Raja 0 HP = kalah.
   Habisi kelima gelombang = menang.
7. Bata yang roboh dan miring menjadi **puing**: menetap, memblokir slot,
   hanya bisa dibongkar dengan klik kanan (tanpa refund).

Setiap gelombang selesai memberi 12 × nomor gelombang bahan. Total bahan
sepanjang run: 180 — jadi kamu tidak bisa mengisi seluruh layar.

## Teknologi

TypeScript (strict) · Vite · PixiJS 8 (render) · Rapier2D/WASM (fisika) ·
vitest · WebAudio (SFX disintesis, tanpa file audio).

Arsitektur: logika murni (`src/core`, `src/entities`, `src/systems`) tidak
mengimpor Pixi/DOM sehingga bisa diuji headless. Selama fase bangun semua
body bata `fixed` (tidak ada jitter); saat gelombang dimulai semuanya menjadi
`dynamic` sekaligus, lalu dibekukan dan diklasifikasi ulang menjadi bata
atau puing setelah gelombang selesai.

Gravitasi, massa, dan toleransi settle dipilih dari pengukuran headless,
bukan tebakan — lihat `docs/tech/mechanics-and-physics.md` §16 dan uji
`tests/physics/stability.test.ts` (dinding 5×8 dynamic: drift < 2 px).

## Performa

Target: 60 fps, minimum 45 fps pada `?stress` (336 bata + 40 monster).

Catatan penting: sejak sistem mortared, gameplay nyata jauh lebih ringan
daripada mode `?stress`. Terukur headless (Rapier saja, 600 step):
336 bata fixed (mortared) + 12 dynamic = **1,27 ms/step**, sedangkan
336 bata dynamic sekaligus (persis mode `?stress`) = **18,5 ms/step** —
di atas anggaran frame 16,67 ms. Jadi angka fps `?stress` adalah kasus
terburuk yang sengaja dilepas semua bata; permainan biasa hanya
melepas bata yang kehilangan penopang.

fps rAF di browser headless tidak representatif (rendering maupun
presentasi headless tidak sama dengan jendela desktop), jadi ukur fps
akhir di mesin nyata dengan membuka `?stress` dan DevTools; bila di
bawah 45 fps, turunkan `BRICK.cap` di `src/config.ts` (350 → 250).

Ukuran build: ~800 KB gzip total (JS + WASM Rapier).

## Struktur

```
src/config.ts        semua angka gameplay (satu-satunya sumber)
src/core/            grid, state machine run, input, loop
src/entities/        bata, monster, pemanah, panah
src/systems/         ekonomi, timpa/puing, settle, teknologi, struktur, aturan bangun
src/physics/         dunia Rapier (satu-satunya pemilik body)
src/render/          Pixi app, sinkronisasi sprite, efek
src/ui/ audio/ assets/ i18n.ts
tests/               unit + fisika headless + integrasi ringan
docs/                PRD, spec teknis, arah seni, rencana
public/tiles/        tileset kastil CC0 (RottingPixels)
```

## Dokumen

- `docs/product/PRD-vieal.md` — produk, fitur, jadwal, go-to-market
- `docs/tech/mechanics-and-physics.md` — fisika & mekanik tingkat implementasi
- `docs/tech/tech-tree.md` — pohon teknologi bengkel & struktur V2
- `docs/tech/01-core.md`, `02-render-ui-audio.md` — core, render/UI/audio
- `docs/art/art-direction.md` — monster, karakter, medan, lisensi aset
- `docs/superpowers/plans/2026-12-16-vieal-castle.md` — rencana 14 task

## Kredit

Lihat `CREDITS.md`. Tileset medan: Castle Platformer Tileset oleh
RottingPixels (CC0). Semua sprite karakter, monster, dan bata digambar
prosedural saat boot.
