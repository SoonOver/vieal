# Vieal — Indeks Spesifikasi Teknis

Dokumen di folder ini adalah spesifikasi implementasi, bukan ringkasan. Urutan
membacanya:

| # | Berkas | Isi | Mengikat |
|---|---|---|---|
| 0 | `../product/PRD-vieal.md` | Produk, fitur, ekonomi, jadwal, go-to-market | ya (kecuali angka teknis) |
| 1 | `01-core.md` | Config, grid, loop, state machine, input, ekonomi, boot | ya |
| 2 | `mechanics-and-physics.md` | Satuan, massa, solver, fase beku, damage, crush, settle, 30 kasus tepi | ya |
| 3 | `02-render-ui-audio.md` | Pixi, tekstur, sinkronisasi, HUD, layar, partikel, audio, aksesibilitas | ya |
| 4 | `../art/art-direction.md` | Monster, karakter, medan, palet, tileset CC0, kriteria visual | ya |
| 5 | `../superpowers/specs/2026-12-15-vieal-castle-design.md` | Desain produk dan teknis (dokumen asal) | ya, bila tidak bertabrakan |
| 6 | `../superpowers/plans/2026-12-16-vieal-castle.md` | Rencana kerja Task 1–14 | ya untuk urutan kerja |

## Aturan prioritas bila dokumen berbeda

1. `mechanics-and-physics.md` — angka fisika dan damage.
2. `art-direction.md` — ukuran sprite dan palet.
3. `01-core.md`, `02-render-ui-audio.md` — arsitektur dan tata letak.
4. PRD — fitur dan kriteria penerimaan.
5. Spec dan rencana asal — konteks.

## Konvensi angka

- 1 unit dunia = 1 piksel dunia; kanvas 960 × 540, dirender 2×.
- Semua angka gameplay berasal dari `src/config.ts`.
- Semua teks UI memakai font bitmap 5 × 7 pada skala 2 (kecuali angka damage
  yang memakai skala 1).

## Status

| Dokumen | Status |
|---|---|
| PRD | selesai |
| Spec desain | selesai, sudah dikoreksi terhadap fisika |
| Rencana implementasi | selesai, 14 task |
| Spec core | selesai |
| Spec fisika-mekanik | selesai |
| Spec render/UI/audio | selesai |
| Arah seni | selesai, 1 aset CC0 diambil |
| Kode | belum ada |
