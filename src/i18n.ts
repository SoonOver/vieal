export const STRINGS = {
  id: {
    menu_start: 'BANGUN KASTIL', menu_tagline: 'BATA PUNYA MASSA', menu_version: 'V1.0',
    tutorial_1: 'SUSUN BATA.', tutorial_2: 'BATA PUNYA MASSA.',
    tutorial_3: 'DINDING YANG RUNTUH TIDAK KEMBALI.',
    btn_ok: 'MENGERTI', btn_start: 'MULAI GELOMBANG', btn_retry: 'COBA LAGI',
    btn_again: 'MAIN LAGI', btn_free: 'BANGUN BEBAS',
    hud_materials: 'BAHAN', hud_bricks: 'BATA', hud_wave: 'GELOMBANG',
    win: 'MENANG', lose: 'KALAH',
    stat_wave: 'GELOMBANG', stat_bricks: 'BATA TERSISA', stat_kills: 'MONSTER MATI',
    cap_reached: 'BATAS 350', tooltip_rubble: 'KLIK KANAN UNTUK BONGKAR',
    wave_incoming: 'GELOMBANG', phase_build: 'MEMBANGUN', phase_wave: 'BERTAHAN',
    err_wasm: 'GAGAL MEMUAT MESIN FISIKA.', err_reload: 'MUAT ULANG',
    invalid_filled: 'TERISI', invalid_out: 'DI LUAR ZONA',
    invalid_funds: 'BAHAN HABIS', invalid_cap: 'BATAS 350',
    toolbar_brick: 'BATA', toolbar_archer: 'PEMANAH',
    hint_place: 'KLIK UNTUK MENARUH BATA', hint_wave: 'KLIK UNTUK MEMANAH',
    goblin: 'GOBLIN', ram: 'PERUSAK', climber: 'PEMANJAT',
  },
  en: {
    menu_start: 'BUILD CASTLE', menu_tagline: 'BRICKS HAVE MASS', menu_version: 'V1.0',
    tutorial_1: 'STACK BRICKS.', tutorial_2: 'BRICKS HAVE MASS.',
    tutorial_3: 'COLLAPSED WALLS DO NOT COME BACK.',
    btn_ok: 'GOT IT', btn_start: 'START WAVE', btn_retry: 'TRY AGAIN',
    btn_again: 'PLAY AGAIN', btn_free: 'FREE BUILD',
    hud_materials: 'MATERIAL', hud_bricks: 'BRICKS', hud_wave: 'WAVE',
    win: 'YOU WIN', lose: 'YOU LOSE',
    stat_wave: 'WAVE', stat_bricks: 'BRICKS LEFT', stat_kills: 'MONSTERS KILLED',
    cap_reached: 'LIMIT 350', tooltip_rubble: 'RIGHT CLICK TO CLEAR',
    wave_incoming: 'WAVE', phase_build: 'BUILDING', phase_wave: 'DEFEND',
    err_wasm: 'FAILED TO LOAD PHYSICS ENGINE.', err_reload: 'RELOAD',
    invalid_filled: 'OCCUPIED', invalid_out: 'OUT OF ZONE',
    invalid_funds: 'NO MATERIAL', invalid_cap: 'LIMIT 350',
    toolbar_brick: 'BRICK', toolbar_archer: 'ARCHER',
    hint_place: 'CLICK TO PLACE A BRICK', hint_wave: 'CLICK TO SHOOT',
    goblin: 'GOBLIN', ram: 'RAM', climber: 'CLIMBER',
  },
} as const;

export type Lang = keyof typeof STRINGS;
export type StringKey = keyof (typeof STRINGS)['id'];

export function t(key: StringKey, lang: Lang = 'id'): string {
  const table = STRINGS[lang] as Record<string, string>;
  return table[key] ?? `???${key}???`;
}
