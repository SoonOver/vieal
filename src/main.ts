import { Assets, Container, Graphics, Sprite, Text, Texture, TilingSprite } from 'pixi.js';
import { ARCHER, ARROW, BRICK, CORE, DUST, ECONOMY, FX, GRID, MONSTERS, PALETTE, STRUCTURE, TECH, TORCHES, UI, WAVES, WORLD, type MonsterKind } from './config';
import { BrickStore, type Brick, type StructureKind } from './entities/brick';
import { makeMonster, spawnSchedule, stepMonster, type Monster, type MonsterEvent } from './entities/monster';
import { arrowHits, arrowHitsBrick, archerTarget, spawnPlayerArrow, stepArrow, type Arrow } from './entities/arrow';
import { PhysicsWorld, type BodyState } from './physics/world';
import { classifySettle, crushDamage, DebrisPool, rubbleCells } from './systems/crush';
import { newRun, startWave, endWave, hitCore, retryRun, research, type RunState, type Snapshot } from './core/run';
import { commandForKey, planDrag, screenToWorld, type Mode } from './core/input';
import { cellToWorld, inBounds, worldToCell, type Cell } from './core/grid';
import { Loop } from './core/loop';
import { createApp, loadGroundTiles } from './render/app';
import { createSprites, brickVariant, type SpriteSet } from './assets/sprites';
import { Shake, FloatingNumbers } from './render/juice';
import { hudText, shareText } from './ui/hud';
import { serializeSave, parseSave } from './systems/save';
import { t, type Lang } from './i18n';
import { playSfx, unlockAudio } from './audio/sfx';
import { cellKey } from './core/grid';
import { effects, TECHS, TECH_BY_ID, techState, type TechId } from './systems/tech';
import { checkPlacement, isTopOfColumn, supportedBrickIds } from './systems/build';
import {
  ballistaTarget, canMount, canPlaceSpike, makeSpike, mountedStructures,
  oilSplash, oilTarget, stepSpikes, structureCost, type Spike,
} from './systems/structures';

const params = new URLSearchParams(location.search);
const DEBUG = params.has('debug');
const STRESS = params.has('stress');
const lang: Lang = (localStorage.getItem('vieal.lang') as Lang) === 'en' ? 'en' : 'id';

function lsGet(k: string): string | null { try { return localStorage.getItem(k); } catch { return null; } }
function lsSet(k: string, v: string): void { try { localStorage.setItem(k, v); } catch { /* noop */ } }

let muted = lsGet('vieal.mute') === '1';
let reducedMotion = lsGet('vieal.reducedMotion') === '1';

function makeText(str: string, size: number, color: number, weight: string = 'bold'): Text {
  const tx = new Text(str, {
    fontFamily: 'ui-monospace, "Cascadia Mono", Consolas, monospace',
    fontSize: size, fontWeight: weight as 'bold', fill: color,
  });
  tx.resolution = 2;
  return tx;
}
function centreText(tx: Text, cx: number): void { tx.anchor.set(0.5, 0); tx.x = cx; }
function textW(tx: Text): number { return tx.width; }

async function boot(): Promise<void> {
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  let app: Awaited<ReturnType<typeof createApp>>['app'];
  let layers: Awaited<ReturnType<typeof createApp>>['layers'];
  try {
    const made = await createApp(canvas);
    app = made.app; layers = made.layers;
  } catch (e) {
    console.error(e);
    showError('Gagal memuat tampilan.');
    return;
  }

  let phys: PhysicsWorld;
  try {
    phys = await PhysicsWorld.create();
  } catch (e) {
    console.error('Rapier init failed', e);
    showError(t('err_wasm', lang));
    return;
  }

  // ---- assets ----
  const ground = await loadGroundTiles();
  let sprites: SpriteSet;
  try {
    sprites = createSprites(ground.top, ground.fill);
  } catch (e) {
    console.error(e);
    showError('Gagal memuat sprite.');
    return;
  }

  // ---- background ----
  buildBackground(layers);

  const groundTex = makeGroundTextures();
  const groundFillSprite = new TilingSprite({ texture: groundTex.fill, width: WORLD.width, height: WORLD.floorY ? 44 : 44 });
  groundFillSprite.position.set(0, WORLD.floorY + 16);
  groundFillSprite.tint = 0xb8bcc8;
  layers.ground.addChild(groundFillSprite);
  const groundTopSprite = new TilingSprite({ texture: groundTex.top, width: WORLD.width, height: 16 });
  groundTopSprite.position.set(0, WORLD.floorY);
  groundTopSprite.tint = 0xffffff;
  layers.ground.addChild(groundTopSprite);

  // curtain wall + keep gate behind the build zone (the castle feel)
  const curtain = new Graphics();
  {
    const wallTop = 332;
    curtain.rect(36, wallTop, 732, WORLD.floorY - wallTop).fill({ color: 0x272b38, alpha: 0.92 });
    curtain.rect(36, wallTop, 732, 3).fill(0x4a5163);
    curtain.rect(36, WORLD.floorY - 14, 732, 14).fill(0x232630);
    // ashlar courses
    for (let y = wallTop + 8; y < WORLD.floorY; y += 16) {
      curtain.rect(36, y, 732, 1).fill({ color: 0x1b1e29, alpha: 0.7 });
      const off = ((y - wallTop) / 16) % 2 === 0 ? 0 : 14;
      for (let x = 36 + off; x < 768; x += 28) curtain.rect(x, y - 8, 1, 8).fill(0x2c2f3e);
    }
    // weather streaks
    let sd = 7;
    const srnd = () => { sd = (sd * 1103515245 + 12345) & 0x7fffffff; return sd / 0x7fffffff; };
    for (let i = 0; i < 42; i++) {
      const x = 40 + srnd() * 724, y = wallTop + 6 + srnd() * 90;
      curtain.rect(x, y, 2, 10 + srnd() * 26).fill({ color: 0x232030, alpha: 0.35 });
    }
    // battlements along the wall top
    for (let x = 36; x < 768; x += 24) {
      curtain.rect(x, wallTop - 12, 13, 14).fill(0x4a5163);
      curtain.rect(x, wallTop - 12, 13, 2).fill(0x7b8499);
      curtain.rect(x + 12, wallTop - 12, 1, 14).fill(0x333949);
    }
    // corner turret at the far end of the wall
    curtain.rect(740, wallTop - 34, 30, WORLD.floorY - wallTop + 34).fill(0x4a5163);
    curtain.rect(736, wallTop - 42, 38, 10).fill(0x5a6274);
    for (let x = 738; x < 772; x += 12) curtain.rect(x, wallTop - 50, 7, 9).fill(0x4a5163);
    curtain.rect(750, wallTop - 18, 10, 18).fill(0x12111a);
  }
  layers.ground.addChild(curtain);

  // keep gate (damaged visually as core HP falls)
  const gate = new Sprite(sprites.gateTex[0]);
  gate.anchor.set(0.5, 1);
  gate.position.set(CORE.x + CORE.w / 2, WORLD.floorY);
  gate.scale.set(1.15);
  layers.ground.addChild(gate);

  // king in front of the gate
  const king = new Sprite(sprites.king[0]);
  king.anchor.set(0.5, 1);
  king.position.set(CORE.x + CORE.w / 2, WORLD.floorY);
  layers.actors.addChild(king);

  // torches on the curtain wall: sprite + additive glow, flickered in render
  interface TorchView { spr: Sprite; glow: Sprite; phase: number }
  const torchViews: TorchView[] = TORCHES.map((tp, i) => {
    const spr = new Sprite(sprites.torchTex);
    spr.anchor.set(0.5, 1);
    spr.position.set(tp.x, tp.y + 14);
    spr.scale.set(tp.scale);
    layers.ground.addChild(spr);
    const glow = new Sprite(sprites.glowTex);
    glow.anchor.set(0.5);
    glow.blendMode = 'add';
    glow.position.set(tp.x, tp.y);
    glow.scale.set(1.5 * tp.scale);
    layers.ground.addChild(glow);
    return { spr, glow, phase: i * 1.7 };
  });
  void torchViews;

  // ---- state ----
  const store = new BrickStore();
  let run: RunState = newRun();
  run.phase = 'menu';
  let mode: Mode = 'brick';
  let freeBuild = false;
  let waveTime = 0;
  let schedule = spawnSchedule(0);
  let scheduleIdx = 0;
  let kills = 0;
  let lastShareText = '';
  let shareCopiedUntil = 0;
  let imageSavedUntil = 0;
  let paused = false;
  let saveSig = '';
  let placedFirst = false;
  let tutorialArrowsLeft = lsGet('vieal.tutorialSeen') === '1' ? 0 : 3;

  let monsters: Monster[] = [];
  let arrows: Arrow[] = [];
  let spikes: Spike[] = [];
  let nextSpikeId = 1;
  let waveSnapshotSpikes: Spike[] = [];
  let shopOpen = false;
  let reasonUntil = 0;
  const spikeSprites = new Map<number, Sprite>();
  const archerTimers = new Map<number, number>();
  const crushCooldown = new Map<string, number>();
  const debrisPool = new DebrisPool(120);
  interface DebrisItem { spr: Sprite; x: number; y: number; vx: number; vy: number; age: number; rot: number; vr: number }
  const debrisItems: DebrisItem[] = [];
  const debrisSpritePool: Sprite[] = [];
  for (let i = 0; i < 120; i++) {
    const s = new Sprite(sprites.debrisTex);
    s.anchor.set(0.5); s.visible = false;
    layers.fx.addChild(s); debrisSpritePool.push(s);
  }

  const shake = new Shake(8, reducedMotion);
  const floaters = new FloatingNumbers(FX.maxDamageNumbers);
  const floaterPool: Text[] = [];
  for (let i = 0; i < 44; i++) {
    const tx = makeText('', 11, PALETTE.gold);
    tx.visible = false; tx.anchor.set(0.5, 0);
    layers.fx.addChild(tx); floaterPool.push(tx);
  }

  interface Particle { spr: Sprite; x: number; y: number; vx: number; vy: number; age: number; life: number }
  const particles: Particle[] = [];
  const particlePool: Sprite[] = [];
  const dotTex = makeDotTexture();
  for (let i = 0; i < 220; i++) {
    const s = new Sprite(dotTex);
    s.visible = false; s.anchor.set(0.5);
    layers.fx.addChild(s); particlePool.push(s);
  }

  const brickSprites = new Map<number, Sprite>();
  const monsterSprites = new Map<number, Sprite>();
  const monsterFlags = new Map<number, Sprite>();
  const flagTex = makeDotTexture();
  const archerSprites = new Map<number, Sprite>();
  const structureSprites = new Map<number, Sprite>();
  const merlonSprites = new Map<number, Sprite>();

  // drifting ember dust in the torchlight
  interface DustMote { spr: Sprite; bx: number; by: number; speed: number; phase: number }
  const dustMotes: DustMote[] = [];
  {
    let sd = 99;
    const rnd = () => { sd = (sd * 48271) % 2147483647; return sd / 2147483647; };
    const dustTex = makeDotTexture();
    for (let i = 0; i < DUST.count; i++) {
      const spr = new Sprite(dustTex);
      spr.tint = PALETTE.ember;
      spr.alpha = DUST.alpha * (0.5 + rnd() * 0.8);
      spr.scale.set(rnd() < 0.3 ? 2 : 1);
      layers.fx.addChild(spr);
      dustMotes.push({ spr, bx: rnd() * 960, by: 120 + rnd() * 340, speed: DUST.speed * (0.6 + rnd()), phase: rnd() * Math.PI * 2 });
    }
  }

  // ghost preview
  const ghost = new Sprite(sprites.brickTex[0][0]);
  ghost.anchor.set(0.5); ghost.alpha = 0.55; ghost.visible = false;
  layers.bricks.addChild(ghost);
  const ghostX = new Graphics();
  ghostX.visible = false;
  layers.bricks.addChild(ghostX);

  // ---- HUD / UI ----
  const ui = buildUI(layers.ui, lang);
  const hudCache = { materials: '', bricks: '', core: '', wave: '' };

  // ---- gameplay helpers ----
  function refreshHud(): void {
    ui.hudRoot.visible = run.phase !== 'menu';
    ui.toolbarRoot.visible = run.phase !== 'menu';
    ui.rootScreens.workshop.visible = shopOpen && run.phase === 'build';
    const h = hudText(run, store.count());
    if (h.materials !== hudCache.materials) { ui.hud.materials.text = h.materials; hudCache.materials = h.materials; }
    if (h.bricks !== hudCache.bricks) { ui.hud.bricks.text = h.bricks; hudCache.bricks = h.bricks; }
    if (h.core !== hudCache.core) { ui.hud.coreVal.text = h.core; hudCache.core = h.core; }
    if (h.wave !== hudCache.wave) { ui.hud.wave.text = `${t('hud_wave', lang)} ${h.wave}`; hudCache.wave = h.wave; }
    const fill = Math.round((Math.max(0, run.coreHp) / CORE.hp) * UI.coreBarW);
    ui.hud.coreBar.clear();
    ui.hud.coreBar.rect(0, 0, UI.coreBarW, UI.coreBarH).fill(PALETTE.ink);
    if (fill > 0) ui.hud.coreBar.rect(0, 0, fill, UI.coreBarH).fill(run.coreHp < CORE.hp / 2 ? PALETTE.blood : PALETTE.gold);
    ui.hud.coreBar.position.set(UI.colCoreBar, UI.coreBarY);
    ui.hud.startBtnLabel.text = run.phase === 'wave' ? `${t('wave_incoming', lang)} ${Math.min(run.waveIndex + 1, WAVES.length)}` : t('btn_start', lang);
    const fx = effects(run.techs);
    ui.toolbar.brickBtn.alpha = mode === 'brick' && run.phase === 'build' ? 1 : 0.55;
    ui.toolbar.archerBtn.alpha = mode === 'archer' && run.phase === 'build' ? 1 : 0.55;
    ui.toolbar.spikesBtn.alpha = mode === 'spikes' && run.phase === 'build' ? 1 : 0.55;
    ui.toolbar.oilBtn.alpha = mode === 'oil' && run.phase === 'build' ? 1 : 0.55;
    ui.toolbar.ballistaBtn.alpha = mode === 'ballista' && run.phase === 'build' ? 1 : 0.55;
    ui.toolbar.spikesBtn.visible = fx.spikes;
    ui.toolbar.oilBtn.visible = fx.mounted.includes('oil');
    ui.toolbar.ballistaBtn.visible = fx.mounted.includes('ballista');
    ui.toolbar.archerPrice.visible = run.economy.canAfford(ECONOMY.archerCost);
    ui.toolbar.spikesPrice.visible = run.economy.canAfford(STRUCTURE.spikes.cost);
    ui.toolbar.oilPrice.visible = run.economy.canAfford(STRUCTURE.oil.cost);
    ui.toolbar.ballistaPrice.visible = run.economy.canAfford(STRUCTURE.ballista.cost);
    ui.hud.shopBtnLabel.text = `${t('toolbar_shop', lang)} [B]`;
    ui.hud.shopBtnGfx.clear();
    ui.hud.shopBtnGfx.rect(0, 0, UI.shopW, UI.shopH)
      .fill(shopOpen ? 0x5d4a2f : 0x1c1a28)
      .stroke({ width: 2, color: shopOpen ? PALETTE.gold : PALETTE.fog });
    ui.hud.pauseBtnLabel.text = paused ? t('btn_resume', lang) : t('btn_pause', lang);
    ui.hud.pauseBtnGfx.clear();
    ui.hud.pauseBtnGfx.rect(0, 0, UI.pauseW, UI.shopH)
      .fill(paused ? 0x5d4a2f : 0x1c1a28)
      .stroke({ width: 2, color: paused ? PALETTE.gold : PALETTE.fog });
    ui.hud.startBtnGfx.clear();
    const enabled = run.phase === 'build' && (placedFirst || freeBuild);
    ui.hud.startBtnGfx
      .rect(0, 0, UI.startW, UI.startH)
      .fill(enabled ? 0x5d7a3f : 0x3d2f4a)
      .stroke({ width: 2, color: enabled ? PALETTE.gold : PALETTE.stone });
    ui.hud.startBtnGfx.position.set(UI.startX, UI.startY);
    ui.hud.startBtnLabel.position.set(UI.startX + UI.startW / 2, UI.startY + 12);
    saveRun();
  }

  function sfx(name: Parameters<typeof playSfx>[0]): void { playSfx(name, muted); }

  /** Persist the build-phase run so a reload can resume it from the menu. */
  function saveRun(): void {
    if (run.phase !== 'build') return;
    const sig = `${run.waveIndex}|${run.coreHp}|${run.economy.materials}|${run.techs.size}|${store.count()}|${spikes.length}`;
    if (sig === saveSig) return;
    saveSig = sig;
    try {
      lsSet('vieal.save', serializeSave({
        waveIndex: run.waveIndex, coreHp: run.coreHp,
        materials: run.economy.materials, techs: [...run.techs],
        bricks: store.snapshot(),
        spikes: spikes.map(s => ({ cell: { ...s.cell }, uses: s.uses })),
      }));
    } catch { /* storage full/blocked: resume unavailable this session */ }
  }

  function clearSave(): void {
    saveSig = '';
    try { localStorage.removeItem('vieal.save'); } catch { /* noop */ }
  }

  function loadSaveRun(): void {
    const raw = lsGet('vieal.save');
    if (!raw) return;
    const data = parseSave(raw);
    if (!data) return;
    fullReset();
    run.waveIndex = data.waveIndex;
    run.coreHp = data.coreHp;
    run.economy.materials = data.materials;
    run.techs = new Set(data.techs);
    run.phase = 'build';
    store.restore(data.bricks.map(b => ({
      ...b, maxHp: b.maxHp || 100, structure: b.structure ?? null, blockedCells: b.blockedCells ?? [],
    })));
    for (const b of store.all()) {
      if (b.kind === 'brick' && b.cell) {
        const w = cellToWorld(b.cell);
        b.x = w.x; b.y = w.y;
        phys.addBrick(b.id, w.x, w.y, true);
      } else {
        phys.addBrick(b.id, b.x, b.y, true);
      }
      if (b.structure) archerTimers.set(b.id, 0);
      brickSpriteFor(b);
    }
    refreshAllBrickSprites();
    for (const sp of data.spikes) {
      const spike = makeSpike(nextSpikeId++, sp.cell);
      spike.uses = sp.uses;
      spikes.push(spike);
      syncSpikeSprite(spike);
    }
    placedFirst = store.count() > 0;
    shopOpen = false;
    paused = false;
    saveSig = '';
    ui.rootScreens.menu.visible = false;
    refreshWorkshop();
    refreshHud();
  }

  function togglePause(): void {
    if (run.phase !== 'build' && run.phase !== 'wave') return;
    paused = !paused;
    if (paused) firing = false;
    refreshHud();
  }

  function refreshWorkshop(): void {
    for (const card of ui.workshop.cards) {
      const def = TECH_BY_ID[card.id];
      const state = techState(card.id, run.techs, run.waveIndex);
      const afford = run.economy.canAfford(def.cost);
      card.gfx.clear();
      const bg = state === 'owned' ? 0x3a3524 : state === 'locked' ? 0x1c1a28 : afford ? 0x2a2738 : 0x33222a;
      const border = state === 'owned' ? PALETTE.gold : state === 'locked' ? PALETTE.stone : afford ? PALETTE.fog : PALETTE.blood;
      card.gfx.rect(0, 0, UI.workshop.cardW, UI.workshop.cardH).fill({ color: bg, alpha: 0.97 }).stroke({ width: 2, color: border });
      card.name.text = t(def.nameKey, lang);
      card.name.style.fill = state === 'locked' ? PALETTE.dust : PALETTE.light;
      card.desc.text = t(def.descKey, lang);
      card.tier.text = `${t('shop_tier', lang)} ${def.tier}`;
      card.price.text = `${def.cost} ${t('hud_materials', lang)}`;
      card.price.style.fill = afford || state === 'owned' ? PALETTE.gold : PALETTE.blood;
      card.status.text = state === 'owned' ? t('shop_owned', lang)
        : state === 'locked' ? `${t('shop_locked', lang)} ${TECH.tierWave[def.tier] + 1}`
        : afford ? t('shop_buy', lang) : t('shop_no_funds', lang);
      card.status.style.fill = state === 'owned' ? PALETTE.gold : state === 'locked' ? PALETTE.dust : afford ? PALETTE.mossL : PALETTE.blood;
    }
    ui.workshop.materials.text = `${t('hud_materials', lang)} ${run.economy.materials}`;
  }

  function buyTechHandler(id: TechId): void {
    if (run.phase !== 'build') return;
    const had = run.techs.has(id);
    run = research(run, id);
    if (had || !run.techs.has(id)) { flashMaterials(); refreshWorkshop(); refreshHud(); return; }
    if (id === 'masonry') {
      const fx = effects(run.techs);
      for (const b of store.all()) {
        const ratio = b.maxHp > 0 ? b.hp / b.maxHp : 1;
        b.maxHp = fx.brickHp;
        b.hp = Math.max(1, Math.round(fx.brickHp * ratio));
      }
      refreshAllBrickSprites();
    }
    sfx('research');
    spawnParticles(CORE.x + CORE.w / 2, WORLD.floorY - 30, 10, PALETTE.gold, 45, 0.55);
    refreshWorkshop();
    refreshHud();
  }

  function spawnParticles(x: number, y: number, count: number, color: number, speed: number, life: number, dirAngle?: number, spread = Math.PI * 2): void {
    let n = reducedMotion ? Math.ceil(count / 2) : count;
    for (let i = 0; i < n; i++) {
      const spr = particlePool.find(p => !p.visible);
      if (!spr) return;
      const ang = dirAngle !== undefined ? dirAngle + (Math.random() - 0.5) * spread * 0.6 : Math.random() * Math.PI * 2;
      const sp = speed * (0.5 + Math.random() * 0.5);
      spr.visible = true;
      spr.tint = color;
      spr.scale.set(Math.random() < 0.4 ? 2 : 1);
      particles.push({ spr, x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 20, age: 0, life: life * (0.7 + Math.random() * 0.6) });
    }
  }

  function spawnDebris(x: number, y: number): void {
    debrisPool.spawn(x, y, 4);
    for (let i = 0; i < 4; i++) {
      let spr = debrisSpritePool.find(s => !s.visible);
      if (!spr) { spr = debrisSpritePool[0]; const old = debrisItems.find(d => d.spr === spr); if (old) debrisItems.splice(debrisItems.indexOf(old), 1); }
      if (!spr) return;
      spr.visible = true;
      const ang = Math.random() * Math.PI * 2;
      const sp = 40 + Math.random() * 60;
      debrisItems.push({ spr, x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 60, age: 0, rot: Math.random() * 3, vr: (Math.random() - 0.5) * 8 });
    }
  }

  function addFloater(x: number, y: number, value: number, color: number): void {
    floaters.spawn(x, y, value, color);
  }

  function brickSpriteFor(b: Brick): Sprite {
    let spr = brickSprites.get(b.id);
    if (!spr) {
      spr = new Sprite(sprites.brickTex[0][0]);
      spr.anchor.set(0.5);
      layers.bricks.addChild(spr);
      brickSprites.set(b.id, spr);
    }
    const level = store.damageLevel(b);
    if (b.kind === 'rubble') {
      if (spr.texture !== sprites.rubbleTex) spr.texture = sprites.rubbleTex;
      spr.rotation = b.angle;
    } else {
      const v = brickVariant(b.cell?.col ?? 0, b.cell?.row ?? 0);
      const desired = sprites.brickTex[v][level];
      if (spr.texture !== desired) spr.texture = desired;
      spr.rotation = 0;
    }
    return spr;
  }

  function removeBrickVisual(id: number): void {
    const spr = brickSprites.get(id);
    if (spr) { spr.destroy(); brickSprites.delete(id); }
    const a = archerSprites.get(id);
    if (a) { a.destroy(); archerSprites.delete(id); }
    const st = structureSprites.get(id);
    if (st) { st.destroy(); structureSprites.delete(id); }
    const ml = merlonSprites.get(id);
    if (ml) { ml.destroy(); merlonSprites.delete(id); }
  }

  function showReason(key: 'invalid_support' | 'invalid_filled' | 'invalid_out' | 'invalid_cap' | 'invalid_funds' | 'invalid_ground', x: number, y: number): void {
    ui.hud.ghostReason.text = t(key, lang);
    ui.hud.ghostReason.position.set(x, y);
    ui.hud.ghostReason.visible = true;
    reasonUntil = performance.now() + 900;
  }

  function placeBrickAt(cell: Cell, spend = true): Brick | null {
    const cw0 = cellToWorld(cell);
    if (spikes.some(s => s.cell.col === cell.col && s.cell.row === cell.row)) {
      showReason('invalid_filled', cw0.x - 20, cw0.y - 22);
      return null;
    }
    if (!freeBuild) {
      const check = checkPlacement(store, cell);
      if (check !== 'ok') {
        if (check === 'support') showReason('invalid_support', cw0.x - 30, cw0.y - 22);
        else if (check === 'occupied') showReason('invalid_filled', cw0.x - 20, cw0.y - 22);
        else if (check === 'cap') showReason('invalid_cap', cw0.x - 24, cw0.y - 22);
        else showReason('invalid_out', cw0.x - 24, cw0.y - 22);
        return null;
      }
    }
    if (spend) {
      if (run.phase !== 'build') return null;
      if (!run.economy.spend(ECONOMY.brickCost)) { flashMaterials(); return null; }
    }
    const b = store.place(cell, effects(run.techs).brickHp);
    if (!b) { if (spend) run.economy.refund(ECONOMY.brickCost); return null; }
    const w = cellToWorld(cell);
    b.x = w.x; b.y = w.y;
    phys.addBrick(b.id, w.x, w.y, true);
    const spr = brickSpriteFor(b);
    spr.position.set(w.x, w.y);
    placedFirst = true;
    if (tutorialArrowsLeft > 0) tutorialArrowsLeft--;
    sfx('place');
    spawnParticles(w.x, w.y + 4, 2, PALETTE.dust, 25, 0.3);
    refreshHud();
    return b;
  }

  function removeBrick(b: Brick, refund: boolean): void {
    if (refund && b.kind === 'brick') {
      run.economy.refund(ECONOMY.brickCost + (b.structure ? structureCost(b.structure) : 0));
    }
    phys.remove(b.id);
    store.remove(b.id);
    spawnParticles(b.x || (b.cell ? cellToWorld(b.cell).x : 0), b.y || (b.cell ? cellToWorld(b.cell).y : 0), 3, PALETTE.dust, 30, 0.3);
    removeBrickVisual(b.id);
    archerTimers.delete(b.id);
    sfx('remove');
    refreshHud();
  }

  function placeStructure(cell: Cell, mode: Mode): void {
    if (run.phase !== 'build') return;
    const fx = effects(run.techs);
    const w = cellToWorld(cell);
    if (mode === 'spikes') {
      if (!fx.spikes) { showReason('invalid_funds', w.x - 40, w.y - 30); return; }
      if (!canPlaceSpike(store, cell, spikes)) {
        showReason(cell.row !== 0 ? 'invalid_ground' : 'invalid_filled', w.x - 34, w.y - 24);
        return;
      }
      if (!run.economy.spend(STRUCTURE.spikes.cost)) { flashMaterials(); return; }
      const sp = makeSpike(nextSpikeId++, cell);
      spikes.push(sp);
      syncSpikeSprite(sp);
      sfx('spike');
      spawnParticles(w.x, w.y + 4, 3, PALETTE.dust, 25, 0.3);
      refreshHud();
      return;
    }
    if (mode === 'brick') { placeBrickAt(cell); return; }
    const kind = mode as StructureKind;
    if (!fx.mounted.includes(kind)) return;
    if (!canMount(store, cell)) { showReason('invalid_filled', w.x - 26, w.y - 26); return; }
    const cost = structureCost(kind);
    if (!run.economy.spend(cost)) { flashMaterials(); return; }
    const b = store.brickAt(cell)!;
    b.structure = kind;
    archerTimers.set(b.id, 0);
    sfx(kind === 'ballista' ? 'ballista' : 'place');
    spawnParticles(w.x, w.y - 8, 4, PALETTE.gold, 30, 0.35);
    refreshHud();
  }

  function syncSpikeSprite(sp: Spike): Sprite {
    let spr = spikeSprites.get(sp.id);
    if (!spr) {
      spr = new Sprite(sprites.spikeTex);
      spr.anchor.set(0.5, 1);
      layers.bricks.addChild(spr);
      spikeSprites.set(sp.id, spr);
    }
    spr.position.set(sp.x, sp.y);
    spr.tint = sp.uses >= 3 ? 0xffffff : sp.uses === 2 ? 0xb8b8c8 : 0x7a7a8a;
    return spr;
  }

  function removeSpike(sp: Spike, refundIt: boolean): void {
    if (refundIt) run.economy.refund(STRUCTURE.spikes.cost);
    spikes = spikes.filter(s => s.id !== sp.id);
    const spr = spikeSprites.get(sp.id);
    if (spr) { spr.destroy(); spikeSprites.delete(sp.id); }
    sfx('remove');
    refreshHud();
  }

  function placeArcher(cell: Cell): void { placeStructure(cell, 'archer'); }

  let flashUntil = 0;
  function flashMaterials(): void {
    flashUntil = performance.now() + 300;
    ui.hud.materials.style.fill = PALETTE.blood;
  }

  function onBrickDestroyed(b: Brick, wx: number, wy: number): void {
    spawnDebris(wx, wy);
    spawnParticles(wx, wy, 6, PALETTE.brickLight, 70, 0.5);
    sfx('break');
    removeBrickVisual(b.id);
    archerTimers.delete(b.id);
  }

  /** Bricks that lost their structural support become free bodies and fall. */
  function releaseUnsupported(): void {
    const supported = supportedBrickIds(store);
    for (const b of store.all()) {
      if (b.kind === 'brick' && !supported.has(b.id) && phys.isFixed(b.id)) {
        phys.setFixed(b.id, false);
      }
    }
  }

  function damageBrick(id: number, amount: number, wx: number, wy: number): void {
    const b = store.get(id);
    if (!b) return;
    const res = store.damage(id, amount);
    if (res === 'destroyed') {
      phys.remove(id);
      onBrickDestroyed(b, wx, wy);
      releaseUnsupported();
    } else if (res === 'alive') {
      const spr = brickSprites.get(id);
      if (spr) spr.texture = sprites.brickTex[brickVariant(b.cell?.col ?? 0, b.cell?.row ?? 0)][store.damageLevel(b)];
      if (b.kind === 'rubble') spr && (spr.texture = sprites.rubbleTex);
    }
  }

  function damageMonster(m: Monster, dmg: number, cause: 'arrow' | 'crush' | 'oil' | 'spike' | 'ballista'): void {
    if (m.dead) return;
    m.hp -= dmg;
    m.hitFlash = 0.12;
    addFloater(m.x + 8, m.y - 20, dmg, cause === 'crush' ? PALETTE.gold : cause === 'oil' ? PALETTE.torch : cause === 'spike' ? PALETTE.steel : PALETTE.light);
    spawnParticles(m.x + 8, m.y - 8, 4, cause === 'oil' ? PALETTE.torch : PALETTE.gold, 50, 0.3);
    if (m.hp <= 0) {
      m.dead = true;
      kills++;
      spawnParticles(m.x + 8, m.y - 8, 8, PALETTE.moss, 60, 0.5);
      const spr = monsterSprites.get(m.id);
      if (spr) { spr.destroy(); monsterSprites.delete(m.id); }
      const fl = monsterFlags.get(m.id);
      if (fl) { fl.destroy(); monsterFlags.delete(m.id); }
    }
  }

  // ---- settle (wave -> build) ----
  function settle(): void {
    const states = phys.states();
    const toRubble: Array<{ b: Brick; x: number; y: number; angle: number }> = [];
    for (const b of [...store.all()]) {
      const st = states.get(b.id);
      if (!st) continue;
      if (b.kind === 'brick' && b.cell) {
        const fx = effects(run.techs);
        const res = classifySettle(st.x, st.y, st.angle, b.cell, { px: fx.settlePx, deg: fx.settleDeg });
        if (res.kind === 'brick') {
          const w = cellToWorld(res.cell);
          b.x = w.x; b.y = w.y; b.angle = 0;
          phys.setTranslation(b.id, w.x, w.y);
          phys.setFixed(b.id, true);
        } else if (res.kind === 'rubble') {
          toRubble.push({ b, x: st.x, y: st.y, angle: st.angle });
        } else {
          phys.remove(b.id); store.remove(b.id); removeBrickVisual(b.id);
        }
      } else {
        // was rubble: re-settle in place
        toRubble.push({ b, x: st.x, y: st.y, angle: st.angle });
      }
    }
    // cap rubble
    toRubble.sort((a, b2) => b2.x - a.x);
    let rubbleAllowed = Math.max(0, BRICK.rubbleCap - store.all().filter(x => x.kind === 'rubble' && !toRubble.includes({ b: x, x: 0, y: 0, angle: 0 } as never)).length);
    void rubbleAllowed;
    let kept = 0;
    for (const r of toRubble) {
      if (kept >= BRICK.rubbleCap) {
        phys.remove(r.b.id); store.remove(r.b.id); removeBrickVisual(r.b.id);
        continue;
      }
      kept++;
      const cells = rubbleCells(r.x, r.y, r.angle);
      // rubble must not block cells already claimed by snapped bricks;
      // overlapping is acceptable: blocked set unions both.
      store.markRubble(r.b.id, r.x, r.y, r.angle, cells);
      phys.setPose(r.b.id, r.x, r.y, r.angle);
      phys.setFixed(r.b.id, true);
      const spr = brickSpriteFor(r.b);
      spr.position.set(r.x, r.y);
    }
    refreshAllBrickSprites();
  }

  function refreshAllBrickSprites(): void {
    for (const b of store.all()) {
      const spr = brickSpriteFor(b);
      if (b.kind === 'brick' && b.cell) {
        const w = cellToWorld(b.cell);
        spr.position.set(w.x, w.y); spr.rotation = 0;
      } else {
        spr.position.set(b.x, b.y); spr.rotation = b.angle;
      }
    }
    // remove sprites for bricks no longer present
    for (const id of [...brickSprites.keys()]) if (!store.get(id)) removeBrickVisual(id);
  }

  function beginWave(): void {
    if (run.phase !== 'build' || freeBuild) return;
    run = startWave(run, store.snapshot());
    waveSnapshotSpikes = spikes.map(s => ({ ...s, cell: { ...s.cell } }));
    shopOpen = false;
    paused = false;
    monsters = [];
    arrows = [];
    waveTime = 0;
    schedule = spawnSchedule(run.waveIndex);
    scheduleIdx = 0;
    // Mortared masonry: structurally supported bricks stay fixed; only
    // unsupported bricks and rubble are released to physics. A sound wall
    // therefore never creeps or self-collapses — it falls when undermined.
    const supported = supportedBrickIds(store);
    const released = store.all()
      .filter(b => b.kind === 'rubble' || !supported.has(b.id))
      .map(b => b.id);
    phys.unfreezeOnly(released);
    ui.rootScreens.menu.visible = false;
    ui.rootScreens.tutorial.visible = false;
    ui.rootScreens.result.visible = false;
    ui.hud.banner.text = `${t('wave_incoming', lang)} ${run.waveIndex + 1} — ${waveSummary(schedule)}`;
    ui.hud.banner.visible = true;
    ui.hud.bannerUntil = performance.now() + 2000;
    refreshHud();
  }

  function finishWaveIfDone(): void {
    if (run.phase !== 'wave') return;
    const allSpawned = scheduleIdx >= schedule.length;
    const allDead = monsters.every(m => m.dead);
    if (!allSpawned || !allDead) return;
    monsters = monsters.filter(m => !m.dead);
    settle();
    const prev = run;
    run = endWave(run);
    if (run.phase === 'result') {
      showResult(run.outcome === 'win');
    } else if (prev.phase === 'wave') {
      // grant already done inside endWave
    }
    refreshHud();
  }

  function showResult(win: boolean): void {
    ui.screens.resultTitle.text = win ? t('win', lang) : t('lose', lang);
    ui.screens.resultTitle.style.fill = win ? PALETTE.gold : PALETTE.blood;
    ui.screens.statWave.text = `${t('stat_wave', lang)} ${Math.min(run.waveIndex + (win ? 0 : 1), WAVES.length)}/${WAVES.length}`;
    ui.screens.statBricks.text = `${t('stat_bricks', lang)} ${store.count()}`;
    ui.screens.statKills.text = `${t('stat_kills', lang)} ${kills}`;
    ui.screens.statTech.text = `${t('stat_tech', lang)} ${run.techs.size}/8`;
    ui.screens.retryBtnLabel.text = win ? t('btn_again', lang) : t('btn_retry', lang);
    ui.screens.shareBtnLabel.text = t('btn_share', lang);
    ui.screens.imageBtnLabel.text = t('btn_image', lang);
    shareCopiedUntil = 0;
    imageSavedUntil = 0;
    ui.rootScreens.result.visible = true;
    sfx(win ? 'core' : 'break');
  }

  function resetToSnapshot(snapOverride?: Snapshot | null): void {
    const snap = snapOverride ?? run.snapshot;
    phys.clearAll();
    for (const id of [...brickSprites.keys()]) removeBrickVisual(id);
    for (const m of monsters) { monsterSprites.get(m.id)?.destroy(); monsterFlags.get(m.id)?.destroy(); }
    monsterSprites.clear(); monsterFlags.clear();
    monsters = []; arrows = [];
    store.clear();
    store.restore(snap ? snap.bricks : []);
    for (const b of store.all()) {
      if (b.kind === 'brick' && b.cell) {
        const w = cellToWorld(b.cell);
        b.x = w.x; b.y = w.y;
        phys.addBrick(b.id, w.x, w.y, true);
      } else {
        phys.addBrick(b.id, b.x, b.y, true);
      }
      brickSpriteFor(b);
    }
    refreshAllBrickSprites();
    // restore spikes + structure timers as of wave start
    for (const spr of spikeSprites.values()) spr.destroy();
    spikeSprites.clear();
    spikes = waveSnapshotSpikes.map(s => ({ ...s, cell: { ...s.cell } }));
    for (const sp of spikes) syncSpikeSprite(sp);
    archerTimers.clear();
    for (const b of store.all()) if (b.structure) archerTimers.set(b.id, 0);
    shopOpen = false;
    if (snap) {
      run.snapshot = null;
      run.coreHp = snap.coreHp;
      run.economy.materials = snap.materials;
      run.waveIndex = snap.waveIndex;
      run.techs = new Set(snap.techs);
    }
    run.phase = 'build'; run.outcome = null;
    placedFirst = store.count() > 0;
    ui.rootScreens.result.visible = false;
    refreshHud();
  }

  function fullReset(): void {
    phys.clearAll();
    for (const id of [...brickSprites.keys()]) removeBrickVisual(id);
    for (const m of monsters) { monsterSprites.get(m.id)?.destroy(); monsterFlags.get(m.id)?.destroy(); }
    monsterSprites.clear(); monsterFlags.clear();
    monsters = []; arrows = [];
    for (const spr of spikeSprites.values()) spr.destroy();
    spikeSprites.clear();
    spikes = []; waveSnapshotSpikes = [];
    archerTimers.clear(); shopOpen = false; mode = 'brick';
    paused = false; clearSave();
    store.clear();
    debrisItems.forEach(d => { d.spr.visible = false; });
    debrisItems.length = 0; debrisPool.clear();
    kills = 0; placedFirst = false; freeBuild = false;
    run = newRun();
    ui.rootScreens.result.visible = false;
    ui.rootScreens.menu.visible = false;
    refreshHud();
  }

  // ---- fixed update ----
  let prevStates = new Map<number, BodyState>();
  let curStates = new Map<number, BodyState>();
  let playerCooldown = 0;
  let loseFreezeTicks = 0;
  let firing = false;
  let pointerWorld = { x: 480, y: 270 };

  function fixedUpdate(tick: number): void {
    if (loseFreezeTicks > 0) { loseFreezeTicks--; if (loseFreezeTicks === 0) showResult(false); return; }

    if (run.phase === 'wave') {
      waveTime += 1 / 60;
      while (scheduleIdx < schedule.length && schedule[scheduleIdx].time <= waveTime) {
        const it = schedule[scheduleIdx++];
        const m = makeMonster(it.kind, 900 + Math.random() * 20);
        // deterministic-ish lane offset via sin of id (visual only uses hitFlash offset)
        m.y = WORLD.floorY;
        monsters.push(m);
      }
      if (ui.hud.banner.visible && performance.now() > ui.hud.bannerUntil) ui.hud.banner.visible = false;

      // monsters at <=0 HP die even if the killing blow was not routed through damageMonster
      for (const m of monsters) if (!m.dead && m.hp <= 0) damageMonster(m, 1, 'arrow');

      const events: MonsterEvent[] = [];
      for (const m of monsters) if (!m.dead) events.push(...stepMonster(m, 1 / 60, store));
      for (const ev of events) {
        if (ev.type === 'hitBrick') {
          const b = store.get(ev.brickId);
          const m = monsters.find(x => x.id === ev.monsterId);
          const bx = b ? (b.cell ? cellToWorld(b.cell).x : b.x) : 0;
          const by = b ? (b.cell ? cellToWorld(b.cell).y : b.y) : 0;
          const mkind = m?.kind;
          damageBrick(ev.brickId, ev.damage, bx, by);
          sfx('hit');
          spawnParticles(bx - 8, by, 3, PALETTE.stone, 30, 0.3);
          if (mkind === 'ram') shake.trigger(FX.shakeRam, FX.shakeTime);
          else shake.trigger(FX.shakeGoblin, FX.shakeTime);
        } else if (ev.type === 'hitCore') {
          run = hitCore(run, ev.damage);
          sfx('core');
          shake.trigger(FX.shakeCore, FX.shakeTime);
          addFloater(CORE.x + 16, WORLD.floorY - CORE.h - 6, ev.damage, PALETTE.blood);
          spawnParticles(CORE.x + CORE.w / 2, WORLD.floorY - 20, 6, PALETTE.blood, 60, 0.5);
          if (run.outcome === 'lose') { loseFreezeTicks = 5; }
          refreshHud();
        }
      }
      if (run.phase !== 'result' && (run.outcome as string | null) !== 'lose') {
        // mounted structures: archers, oil cauldrons, ballistas
        const fxNow = effects(run.techs);
        const brickCentres = store.all()
          .filter(b => b.kind === 'brick')
          .map(b => (b.cell && Math.abs(b.x) < 1 ? cellToWorld(b.cell) : { x: b.x, y: b.y }));
        const liveMonsters = monsters.filter(m => !m.dead);
        for (const ms of mountedStructures(store.all())) {
          const b = store.get(ms.brickId);
          if (!b) continue;
          const px = b.x || ms.x, py = b.y || ms.y;
          let timer = (archerTimers.get(b.id) ?? 0) + 1 / 60;
          if (ms.kind === 'archer' && timer >= fxNow.archerInterval) {
            const targetId = archerTarget({ x: px, y: py }, liveMonsters, brickCentres);
            const tm = targetId !== null ? monsters.find(m => m.id === targetId) : undefined;
            if (tm) {
              arrows.push(spawnPlayerArrow(px, py - 12, tm.x + 8, tm.y - 8, 'archer', { damage: fxNow.archerDamage }));
              timer = 0;
              sfx('arrow');
            }
          } else if (ms.kind === 'oil' && timer >= STRUCTURE.oil.interval) {
            const tm = oilTarget(px, py, liveMonsters);
            if (tm) {
              timer = 0;
              const splashX = tm.x + 8;
              for (const hit of oilSplash(splashX, WORLD.floorY - 8, liveMonsters)) {
                const hm = monsters.find(m => m.id === hit.monsterId);
                if (!hm || hm.dead) continue;
                hm.burn = STRUCTURE.oil.burnTime;
                damageMonster(hm, hit.damage, 'oil');
              }
              spawnParticles(splashX, WORLD.floorY - 14, 10, PALETTE.torch, 55, 0.45, Math.PI / 2, 1.1);
              spawnParticles(px, py - 6, 5, PALETTE.ember, 30, 0.4);
              sfx('oil');
            }
          } else if (ms.kind === 'ballista' && timer >= STRUCTURE.ballista.interval) {
            const tm = ballistaTarget(px, py, liveMonsters);
            if (tm) {
              timer = 0;
              arrows.push(spawnPlayerArrow(px + 6, py - 10, tm.x + 8, tm.y - 10, 'ballista'));
              spawnParticles(px + 6, py - 10, 3, PALETTE.dust, 35, 0.25);
              sfx('ballista');
            }
          }
          archerTimers.set(b.id, timer);
        }

        // ground spikes
        for (const hit of stepSpikes(spikes, monsters, 1 / 60)) {
          const hm = monsters.find(m => m.id === hit.monsterId);
          if (hm && !hm.dead) damageMonster(hm, hit.damage, 'spike');
          spawnParticles(hit.x, hit.y - 2, 4, PALETTE.steel, 45, 0.3);
          sfx('spike');
        }
        spikes = spikes.filter(s => s.uses > 0);
        for (const [sid, spr] of [...spikeSprites.entries()]) if (!spikes.some(s => s.id === sid)) { spr.destroy(); spikeSprites.delete(sid); }
        for (const sp of spikes) syncSpikeSprite(sp);

        // player firing
        playerCooldown -= 1 / 60;
        if (firing && playerCooldown <= 0 && !freeBuild) {
          const ox = CORE.x + CORE.w / 2, oy = WORLD.floorY - CORE.h - 6;
          arrows.push(spawnPlayerArrow(ox, oy, pointerWorld.x, pointerWorld.y, 'player'));
          playerCooldown = ARROW.cooldown;
          sfx('arrow');
        }

        // physics
        prevStates = curStates.size ? curStates : phys.states();
        phys.step(1 / 60);
        curStates = phys.states();

        // crush: falling bricks onto monsters (prefilter fast bodies once per tick)
        const fastStates = [...curStates.values()].filter(st => Math.hypot(st.vx, st.vy) >= 60);
        for (const m of monsters) {
          if (m.dead) continue;
          const stat = MONSTERS[m.kind];
          for (const st of fastStates) {
            const b = store.get(st.id);
            if (!b) continue;
            const speed = Math.hypot(st.vx + stat.speed, st.vy);
            if (speed < 120) continue;
            if (st.x < m.x - 8 || st.x > m.x + stat.w + 8) continue;
            if (st.y < m.y - stat.h - 8 || st.y > m.y + 4) continue;
            const key = `${b.id}:${m.id}`;
            const last = crushCooldown.get(key) ?? -999;
            const nowT = tick / 60;
            if (nowT - last < 0.25) continue;
            crushCooldown.set(key, nowT);
            const dmg = crushDamage(BRICK.mass, speed, fxNow.crushFactor, fxNow.crushCap);
            if (dmg > 0) {
              damageMonster(m, dmg, 'crush');
              spawnParticles(st.x, st.y, 6, PALETTE.dust, 50, 0.4);
              if (m.dead) break;
            }
          }
        }

        // arrows (substepped); bricks stop arrows cold
        const brickHitboxes = store.all().map(b => {
          const st = curStates.get(b.id);
          return st ? { x: st.x, y: st.y, angle: st.angle } : { x: b.x, y: b.y, angle: b.angle };
        });
        for (const a of arrows) {
          if (a.dead) continue;
          const dist = Math.hypot(a.vx, a.vy) * (1 / 60);
          const subs = Math.max(1, Math.ceil(dist / ARROW.maxSubstep));
          const sdt = (1 / 60) / subs;
          for (let sIdx = 0; sIdx < subs && !a.dead; sIdx++) {
            stepArrow(a, sdt);
            if (a.y >= WORLD.floorY) { a.dead = true; break; }
            if (arrowHitsBrick(a, brickHitboxes)) {
              a.dead = true;
              spawnParticles(a.x, a.y, 3, PALETTE.dust, 30, 0.25);
              sfx('hit');
              break;
            }
            for (const m of monsters) {
              if (m.dead || a.hitIds.includes(m.id)) continue;
              if (arrowHits(a, m)) {
                a.hitIds.push(m.id);
                damageMonster(m, a.damage, a.from === 'ballista' ? 'ballista' : 'arrow');
                if (a.hitIds.length > a.pierce) { a.dead = true; break; }
              }
            }
          }
        }
        arrows = arrows.filter(a => !a.dead);

        // sync brick logical positions from physics (for archer follow / sprites fallback)
        for (const b of store.all()) {
          const st = curStates.get(b.id);
          if (st) { b.x = st.x; b.y = st.y; b.angle = st.angle; }
        }

        monsters = monsters.filter(m => !m.dead || true); // keep dead for sprite cleanup handled in damageMonster
        if (run.outcome !== 'lose') finishWaveIfDone();
        void tick;
      }
    }

    // particles & debris & floaters always tick (visual systems)
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.age += 1 / 60;
      p.vy += 250 * (1 / 60);
      p.x += p.vx * (1 / 60); p.y += p.vy * (1 / 60);
      if (p.age >= p.life) { p.spr.visible = false; particles.splice(i, 1); }
    }
    for (let i = debrisItems.length - 1; i >= 0; i--) {
      const d = debrisItems[i];
      d.age += 1 / 60;
      d.vy += 800 * (1 / 60);
      d.x += d.vx * (1 / 60); d.y += d.vy * (1 / 60);
      d.rot += d.vr * (1 / 60);
      if (d.y > WORLD.floorY - 2) { d.y = WORLD.floorY - 2; d.vy = 0; d.vx *= 0.7; d.vr *= 0.7; }
      if (d.age >= 2) { d.spr.visible = false; debrisItems.splice(i, 1); }
    }
    debrisPool.update(1 / 60);
    floaters.update(1 / 60);
  }

  // ---- render ----
  let hudDirtyFlash = flashUntil;
  function render(alpha: number, _dt: number): void {
    void _dt;
    // shake
    const off = shake.offset(1 / 60);
    layers.world.position.set(off.x, off.y);

    // bricks
    for (const b of store.all()) {
      const spr = brickSpriteFor(b);
      if (run.phase === 'wave') {
        const cur = curStates.get(b.id);
        const prev = prevStates.get(b.id) ?? cur;
        if (cur) {
          const sx = prev ? prev.x + (cur.x - prev.x) * alpha : cur.x;
          const sy = prev ? prev.y + (cur.y - prev.y) * alpha : cur.y;
          spr.position.set(Math.round(sx), Math.round(sy));
          spr.rotation = b.kind === 'rubble' ? cur.angle : cur.angle;
          if (b.kind === 'brick') spr.rotation = cur.angle;
        }
      } else {
        if (b.kind === 'brick' && b.cell) {
          const w = cellToWorld(b.cell);
          spr.position.set(w.x, w.y); spr.rotation = 0;
        } else {
          spr.position.set(b.x, b.y); spr.rotation = b.angle;
        }
      }
    }

    // monsters
    for (const m of monsters) {
      if (m.dead) continue;
      let spr = monsterSprites.get(m.id);
      if (!spr) {
        spr = new Sprite(sprites.goblinWalk[0]);
        spr.anchor.set(0.5, 1);
        layers.actors.addChild(spr);
        monsterSprites.set(m.id, spr);
        const fl = new Sprite(flagTex);
        fl.tint = PALETTE.blood; fl.scale.set(2); fl.visible = false;
        layers.actors.addChild(fl);
        monsterFlags.set(m.id, fl);
      }
      const stat = ((): { w: number; h: number } => ({ w: m.kind === 'ram' ? 32 : 16, h: m.kind === 'ram' ? 24 : 16 }))();
      const frameIdx = Math.floor(performance.now() / 125 + m.id) % 4;
      const desiredTex = m.kind === 'goblin' ? sprites.goblinWalk[frameIdx % sprites.goblinWalk.length]
        : m.kind === 'ram' ? sprites.ramWalk[frameIdx % sprites.ramWalk.length]
        : (m.climbing ? sprites.climberClimb[frameIdx % sprites.climberClimb.length] : sprites.climberWalk[frameIdx % sprites.climberWalk.length]);
      if (spr.texture !== desiredTex) spr.texture = desiredTex;
      const bob = m.kind === 'ram' ? Math.sin(performance.now() / 180 + m.id) * 1 : Math.abs(Math.sin(performance.now() / 125 + m.id)) * 1;
      spr.position.set(m.x + stat.w / 2, m.y + bob + ((m.id % 3) * 2 - 2) * 0);
      spr.rotation = m.climbing ? -Math.PI / 2 : 0;
      spr.tint = m.burn > 0 ? 0xff9a4d : m.hitFlash > 0 ? 0xffe9c9 : 0xffffff;
      spr.scale.set(m.kind === 'ram' ? 1.12 : 1.22);
      // windup flag: show when attackTimer close to interval
      const fl = monsterFlags.get(m.id);
      if (fl) {
        const interval = m.kind === 'ram' ? 2.0 : 0.8;
        fl.visible = m.targetBrickId !== null && m.attackTimer > interval - 0.2;
        fl.position.set(m.x + stat.w / 2, m.y - stat.h - 6);
      }
    }

    // mounted structures + parapet merlons follow their bricks
    for (const b of store.all()) {
      const bs = brickSprites.get(b.id);
      const bx = bs ? bs.x : b.x, by = bs ? bs.y : b.y;
      const brot = bs ? bs.rotation : 0;
      if (b.structure === 'archer' && b.kind === 'brick') {
        let spr = archerSprites.get(b.id);
        if (!spr) {
          spr = new Sprite(sprites.archerIdle[0]);
          spr.anchor.set(0.5, 1);
          layers.actors.addChild(spr);
          archerSprites.set(b.id, spr);
        }
        spr.position.set(bx, by - 4);
        spr.rotation = brot;
        spr.scale.set(1.25);
        spr.texture = Math.floor(performance.now() / 500) % 2 === 0 ? sprites.archerIdle[0] : sprites.archerIdle[1];
      } else {
        const spr = archerSprites.get(b.id);
        if (spr) { spr.destroy(); archerSprites.delete(b.id); }
      }
      if ((b.structure === 'oil' || b.structure === 'ballista') && b.kind === 'brick') {
        let spr = structureSprites.get(b.id);
        if (!spr) {
          spr = new Sprite(b.structure === 'oil' ? sprites.oilTex : sprites.ballistaTex);
          spr.anchor.set(0.5, 1);
          layers.actors.addChild(spr);
          structureSprites.set(b.id, spr);
        }
        const want = b.structure === 'oil' ? sprites.oilTex : sprites.ballistaTex;
        if (spr.texture !== want) spr.texture = want;
        spr.position.set(bx, by - 4);
        spr.rotation = brot;
        spr.scale.set(b.structure === 'ballista' ? 1.35 : 1.2);
      } else {
        const spr = structureSprites.get(b.id);
        if (spr) { spr.destroy(); structureSprites.delete(b.id); }
      }
      // crenellated parapet on the topmost brick of each column
      const showMerlon = b.kind === 'brick' && !!b.cell && isTopOfColumn(store, b.cell) && !b.structure;
      if (showMerlon) {
        let spr = merlonSprites.get(b.id);
        if (!spr) {
          spr = new Sprite(sprites.merlonTex);
          spr.anchor.set(0.5, 1);
          layers.bricks.addChild(spr);
          merlonSprites.set(b.id, spr);
        }
        spr.position.set(bx, by - 3);
        spr.rotation = brot;
        spr.visible = true;
      } else {
        const spr = merlonSprites.get(b.id);
        if (spr) { spr.destroy(); merlonSprites.delete(b.id); }
      }
    }
    for (const [id, spr] of [...archerSprites.entries()]) {
      const b = store.get(id);
      if (!b || b.structure !== 'archer') { spr.destroy(); archerSprites.delete(id); }
    }
    for (const [id, spr] of [...structureSprites.entries()]) {
      const b = store.get(id);
      if (!b || (b.structure !== 'oil' && b.structure !== 'ballista')) { spr.destroy(); structureSprites.delete(id); }
    }
    for (const sp of spikes) syncSpikeSprite(sp);

    // arrows sprites (pooled simple: create/destroy via map by arrow id)
    syncArrowSprites(layers.actors, arrows, sprites, arrowSpriteMap);

    // particles
    for (const p of particles) { p.spr.position.set(Math.round(p.x), Math.round(p.y)); }
    for (const d of debrisItems) { d.spr.position.set(Math.round(d.x), Math.round(d.y)); d.spr.rotation = d.rot; d.spr.alpha = Math.max(0, 1 - d.age / 2); }

    // floaters
    floaterPool.forEach((tx, i) => {
      const items = floaters.list();
      const it = items[i];
      if (!it) { tx.visible = false; return; }
      tx.visible = true;
      tx.text = it.text;
      tx.style.fill = it.color;
      tx.position.set(it.x, it.y);
      tx.alpha = Math.max(0, 1 - Math.max(0, it.age - 0.3) / 0.3);
    });

    // king dead tint
    king.tint = run.coreHp <= 0 ? 0x8a7a8f : 0xffffff;
    king.texture = run.coreHp <= 0 ? sprites.kingDead : sprites.king[0];

    // keep gate cracks follow core HP
    const gateLevel = run.coreHp <= 0 ? sprites.gateBroken
      : run.coreHp > CORE.hp * 0.66 ? sprites.gateTex[0]
      : run.coreHp > CORE.hp * 0.33 ? sprites.gateTex[1] : sprites.gateTex[2];
    if (gate.texture !== gateLevel) gate.texture = gateLevel;

    // torch flicker (static under reduced motion)
    const nowMs = performance.now();
    for (const tv of torchViews) {
      if (reducedMotion) {
        tv.glow.scale.set(1.5); tv.glow.alpha = 0.7;
        tv.spr.scale.set(1);
      } else {
        const f = 1 + Math.sin(nowMs / 90 + tv.phase) * FX.torchFlicker + Math.sin(nowMs / 37 + tv.phase * 2.3) * 0.06;
        tv.glow.scale.set(1.5 * f);
        tv.glow.alpha = 0.55 + (f - 1) * 0.5;
        tv.spr.scale.set(f, 1 + (f - 1) * 0.5);
      }
    }
    // ember dust drifts right-to-left through the courtyard
    for (const d of dustMotes) {
      const x = ((d.bx - nowMs / 1000 * d.speed) % 960 + 960) % 960;
      d.spr.position.set(x, d.by + Math.sin(nowMs / 900 + d.phase) * 6);
    }

    // material flash reset
    if (flashUntil && performance.now() > flashUntil) {
      ui.hud.materials.style.fill = PALETTE.gold;
      flashUntil = 0; hudDirtyFlash = 0;
    }
    if (shareCopiedUntil && performance.now() > shareCopiedUntil) {
      ui.screens.shareBtnLabel.text = t('btn_share', lang);
      shareCopiedUntil = 0;
    }
    if (imageSavedUntil && performance.now() > imageSavedUntil) {
      ui.screens.imageBtnLabel.text = t('btn_image', lang);
      imageSavedUntil = 0;
    }
    if (paused) {
      ui.hud.banner.text = t('paused_banner', lang);
      ui.hud.banner.visible = run.phase === 'build' || run.phase === 'wave';
    }
    void hudDirtyFlash;

    // tutorial arrows pulse
    ui.tutorialHint.visible = run.phase === 'build' && tutorialArrowsLeft > 0 && !ui.rootScreens.tutorial.visible && !ui.rootScreens.menu.visible;
    if (ui.tutorialHint.visible) {
      ui.tutorialHint.alpha = 0.6 + Math.sin(performance.now() / 200) * 0.4;
    }
    ui.hud.ghostReason.visible = reasonUntil > 0 && performance.now() < reasonUntil;

    if (DEBUG) {
      ui.debugText.text = `tick ${lastTick} bricks ${store.count()} monsters ${monsters.length} arrows ${arrows.length} phase ${run.phase} hp ${Math.round(run.coreHp)} mat ${run.economy.materials}`;
    }

    app.render();
  }

  let lastTick = 0;
  const arrowSpriteMap = new Map<number, Sprite>();

  // ---- input ----
  setupInput(canvas, {
    getRun: () => run,
    getMode: () => mode,
    setMode: (m) => {
      const fx = effects(run.techs);
      if (m === 'spikes' && !fx.spikes) return;
      if ((m === 'oil' || m === 'ballista') && !fx.mounted.includes(m)) return;
      mode = m; refreshHud();
    },
    getPointer: () => pointerWorld,
    setPointer: (p) => { pointerWorld = p; },
    setFiring: (v) => { firing = v; },
    isFiring: () => firing,
    tryShoot: (p) => {
      if (run.phase !== 'wave') return;
      if (playerCooldown > 0) return;
      const ox = CORE.x + CORE.w / 2, oy = WORLD.floorY - CORE.h - 6;
      arrows.push(spawnPlayerArrow(ox, oy, p.x, p.y, 'player'));
      playerCooldown = ARROW.cooldown;
      sfx('arrow');
    },
    placeCells: (cells) => { for (const c of cells) placeBrickAt(c); refreshHud(); },
    removeAt: (cell) => {
      if (run.phase !== 'build') return;
      const sp = spikes.find(s => s.cell.col === cell.col && s.cell.row === cell.row);
      if (sp) { removeSpike(sp, true); refreshHud(); return; }
      const b = store.brickAt(cell);
      if (b) { removeBrick(b, true); refreshHud(); return; }
      // rubble?
      for (const rb of store.all()) {
        if (rb.kind === 'rubble' && rb.blockedCells.some(c => c.col === cell.col && c.row === cell.row)) {
          removeBrick(rb, false); refreshHud(); return;
        }
      }
    },
    archerAt: (cell) => { if (run.phase === 'build') placeArcher(cell); },
    structureAt: (cell, m) => { if (run.phase === 'build') placeStructure(cell, m); },
    getSpikes: () => spikes,
    onToggleShop: () => {
      if (run.phase !== 'build') return;
      shopOpen = !shopOpen;
      refreshWorkshop();
      refreshHud();
    },
    isShopOpen: () => shopOpen,
    onBuyTech: (id) => buyTechHandler(id),
    onTogglePause: () => togglePause(),
    onToggleLang: () => {
      lsSet('vieal.lang', lang === 'id' ? 'en' : 'id');
      location.reload();
    },
    onContinue: () => loadSaveRun(),
    onShareImage: () => {
      try {
        app.renderer.render(app.stage);
        canvas.toBlob(blob => {
          if (!blob) return;
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = 'vieal-hasil.png';
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        }, 'image/png');
      } catch { /* capture unavailable in this browser */ }
      ui.screens.imageBtnLabel.text = t('btn_saved', lang);
      imageSavedUntil = performance.now() + 1600;
      sfx('research');
    },
    repair: () => {
      if (run.phase !== 'build') return;
      const before = run.coreHp;
      run.coreHp = run.economy.repair(run.coreHp, CORE.hp);
      if (run.coreHp > before) { sfx('place'); spawnParticles(CORE.x + 16, WORLD.floorY - 24, 4, PALETTE.gold, 30, 0.4); }
      refreshHud();
    },
    startWave: () => beginWave(),
    onCoreClick: () => run.phase === 'build',
    uiHit: (p) => hitTestUI(p, ui, run.phase),
    onMenuStart: () => {
      ui.rootScreens.menu.visible = false;
      if (lsGet('vieal.tutorialSeen') !== '1') {
        ui.rootScreens.tutorial.visible = true;
      } else {
        run.phase = 'build';
      }
    },
    onTutorialOk: () => {
      ui.rootScreens.tutorial.visible = false;
      lsSet('vieal.tutorialSeen', '1');
      run.phase = 'build';
    },
    onRetry: () => {
      const snap = run.snapshot;
      const used = retryRun(run);
      run = used;
      resetToSnapshot(snap);
    },
    onAgain: () => { fullReset(); run.phase = 'build'; },
    onShare: () => {
      lastShareText = shareText({
        win: run.outcome === 'win', waveIndex: run.waveIndex,
        bricks: store.count(), kills, tech: run.techs.size,
      }, lang);
      try {
        if (navigator.clipboard?.writeText) void navigator.clipboard.writeText(lastShareText);
      } catch { /* clipboard unavailable: label still confirms the text */ }
      ui.screens.shareBtnLabel.text = t('btn_copied', lang);
      shareCopiedUntil = performance.now() + 1600;
      sfx('research');
    },
    onFreeBuild: () => {
      fullReset();
      freeBuild = true;
      run.economy.materials = 999;
      run.phase = 'build';
      ui.rootScreens.result.visible = false;
      refreshHud();
    },
    onToggleMute: () => {
      muted = !muted;
      lsSet('vieal.mute', muted ? '1' : '0');
      ui.hud.muteLabel.text = muted ? 'MUTE' : 'SUARA';
    },
    onToggleMotion: () => {
      reducedMotion = !reducedMotion;
      lsSet('vieal.reducedMotion', reducedMotion ? '1' : '0');
      shake.setReduced(reducedMotion);
    },
    store,
    ghost, ghostX,
  });

  // stress mode
  if (STRESS) {
    ui.rootScreens.menu.visible = false;
    const snapRun = run;
    void snapRun;
    run.phase = 'build';
    run.economy.materials = 999;
    for (let col = 2; col < 30; col++) {
      for (let row = 0; row < 12; row++) {
        const c = { col, row };
        if (!inBounds(c)) continue;
        const b = store.place(c);
        if (!b) break;
        const w = cellToWorld(c);
        b.x = w.x; b.y = w.y;
        phys.addBrick(b.id, w.x, w.y, true);
        brickSpriteFor(b);
      }
    }
    // spawn 40 goblins for perf check
    for (let i = 0; i < 40; i++) monsters.push(makeMonster('goblin', 700 + i * 6));
    run.phase = 'wave';
    schedule = []; scheduleIdx = 0;
    // Realistic stress: left half stays mortared, right half is released
    // as in a mass collapse — the gameplay worst case, not 336 free bodies.
    phys.unfreezeOnly(store.all().filter(b => b.cell && b.cell.col >= 16).map(b => b.id));
    refreshHud();
  }

  refreshHud();
  if (run.phase === 'menu') ui.rootScreens.menu.visible = true;

  const loop = new Loop({
    fixedUpdate: (tick) => { lastTick = tick; if (!paused) fixedUpdate(tick); },
    render: (alpha, dt) => render(alpha, dt),
    onVisibility: (hidden) => {
      if (hidden) {
        firing = false;
        if (run.phase === 'wave') paused = true;
      }
    },
  });
  loop.start();
  (window as unknown as { __vieal: unknown }).__vieal = { getRun: () => run, getStore: () => store, getMonsters: () => monsters, getSpikes: () => spikes, getLastShare: () => lastShareText, phys, app };
}

function showError(msg: string): void {
  const el = document.getElementById('err');
  const m = document.getElementById('err-msg');
  const b = document.getElementById('err-btn');
  if (m) m.textContent = msg;
  if (el) el.style.display = 'grid';
  if (b) b.onclick = () => location.reload();
}

function makeGroundTextures(): { top: Texture; fill: Texture } {
  const mk = (draw: (c: CanvasRenderingContext2D) => void): Texture => {
    const c = document.createElement('canvas'); c.width = 16; c.height = 16;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    draw(ctx);
    const tex = Texture.from(c); tex.source.scaleMode = 'nearest';
    return tex;
  };
  const top = mk(ctx => {
    ctx.fillStyle = '#232634'; ctx.fillRect(0, 0, 16, 16);
    const stone = (x: number, y: number, w: number, h: number, base: string, hi: string) => {
      ctx.fillStyle = base; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = hi; ctx.fillRect(x, y, w, 1);
      ctx.fillStyle = '#232634'; ctx.fillRect(x, y + h - 1, w, 1);
    };
    stone(0, 0, 7, 7, '#59647a', '#8d97ab');
    stone(8, 0, 8, 7, '#4e586c', '#7b869c');
    stone(0, 8, 8, 8, '#525c72', '#828da2');
    stone(9, 8, 7, 8, '#454f63', '#6e7a90');
  });
  const fill = mk(ctx => {
    ctx.fillStyle = '#22242e'; ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#2e3240'; ctx.fillRect(2, 3, 5, 3); ctx.fillRect(10, 8, 5, 3); ctx.fillRect(4, 12, 4, 2);
    ctx.fillStyle = '#191b23'; ctx.fillRect(0, 0, 16, 1); ctx.fillRect(7, 6, 2, 1); ctx.fillRect(13, 2, 1, 2);
    ctx.fillStyle = '#3a4050'; ctx.fillRect(3, 3, 3, 1); ctx.fillRect(11, 8, 3, 1);
  });
  return { top, fill };
}

function makeDotTexture(): Texture {
  const c = document.createElement('canvas'); c.width = 2; c.height = 2;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 2, 2);
  const t = Texture.from(c); t.source.scaleMode = 'nearest';
  return t;
}

function waveSummary(schedule: Array<{ kind: MonsterKind }>): string {
  const counts = { goblin: 0, ram: 0, climber: 0 } as Record<MonsterKind, number>;
  for (const s of schedule) counts[s.kind]++;
  const parts: string[] = [];
  if (counts.goblin) parts.push(`${counts.goblin} GOBLIN`);
  if (counts.ram) parts.push(`${counts.ram} PERUSAK`);
  if (counts.climber) parts.push(`${counts.climber} PEMANJAT`);
  return parts.join(', ');
}

function syncArrowSprites(parent: Container, arrows: Arrow[], sprites: SpriteSet, map: Map<number, Sprite>): void {
  for (const a of arrows) {
    let spr = map.get(a.id);
    if (!spr) {
      spr = new Sprite(sprites.arrowTex);
      spr.anchor.set(0.5);
      parent.addChild(spr);
      map.set(a.id, spr);
    }
    spr.position.set(a.x, a.y);
    spr.rotation = Math.atan2(a.vy, a.vx);
    spr.visible = true;
  }
  for (const [id, spr] of [...map.entries()]) {
    if (!arrows.some(a => a.id === id)) { spr.destroy(); map.delete(id); }
  }
}

function buildBackground(layers: Awaited<ReturnType<typeof createApp>>['layers']): void {
  // sky gradient via canvas texture sprite
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 960; skyCanvas.height = 540;
  const sctx = skyCanvas.getContext('2d')!;
  const grad = sctx.createLinearGradient(0, 0, 0, 540);
  grad.addColorStop(0, '#0d0d1d'); grad.addColorStop(0.42, '#23233d'); grad.addColorStop(0.74, '#3d3550'); grad.addColorStop(1, '#5a4250');
  sctx.fillStyle = grad; sctx.fillRect(0, 0, 960, 540);
  const skyTex = Texture.from(skyCanvas); skyTex.source.scaleMode = 'nearest';
  const sky = new Sprite(skyTex);
  layers.sky.addChild(sky);

  // moon + stars
  const moon = new Graphics();
  moon.circle(820, 80, 26).fill(0xe6dcc8);
  moon.circle(812, 86, 4).fill({ color: 0xcbbfa8, alpha: 0.6 });
  moon.circle(820, 70, 3).fill({ color: 0xcbbfa8, alpha: 0.5 });
  moon.circle(830, 88, 2).fill({ color: 0xcbbfa8, alpha: 0.45 });
  layers.sky.addChild(moon);
  const stars = new Graphics();
  let seed = 42;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  for (let i = 0; i < 90; i++) {
    const x = rnd() * 960, y = rnd() * 260;
    stars.rect(x, y, 1, 1).fill(rnd() > 0.6 ? 0xf2e6d8 : 0x8a7a8f);
  }
  layers.sky.addChild(stars);

  // far mountains
  const far = new Graphics();
  far.poly([0, 480, 0, 330, 120, 260, 240, 350, 360, 240, 480, 360, 620, 250, 760, 340, 880, 270, 960, 340, 960, 480]).fill(0x1d1d33);
  layers.far.addChild(far);
  // ruined tower far right
  far.rect(880, 300, 26, 180).fill(0x1d1d33);
  far.rect(876, 288, 34, 14).fill(0x1d1d33);
  far.rect(892, 312, 6, 12).fill({ color: 0xffb347, alpha: 0.85 });
  far.rect(52, 262, 34, 58).fill(0x23233d);
  far.rect(48, 250, 12, 16).fill(0x23233d);
  far.rect(78, 254, 10, 12).fill(0x23233d);
  far.rect(64, 282, 8, 14).fill({ color: 0xffb347, alpha: 0.7 });

  // mid hills + dead trees
  const mid = new Graphics();
  mid.poly([0, 480, 0, 420, 200, 390, 400, 440, 600, 400, 800, 445, 960, 415, 960, 480]).fill(0x272038);
  layers.mid.addChild(mid);
  const pine = (x: number, base: number, s: number) => {
    mid.rect(x - 1.5 * s, base - 10 * s, 3 * s, 10 * s).fill(0x1d1a2b);
    for (let i = 0; i < 3; i++) {
      const w = (16 - i * 4) * s, y = base - (10 + i * 9) * s;
      mid.poly([x - w / 2, y, x + w / 2, y, x, y - 12 * s]).fill(0x1d1a2b);
    }
  };
  const deadTree = (x: number, base: number, s: number) => {
    mid.rect(x, base - 34 * s, 3 * s, 34 * s).fill(0x1d1a2b);
    mid.rect(x - 10 * s, base - 44 * s, 12 * s, 3 * s).fill(0x1d1a2b);
    mid.rect(x + 3, base - 52 * s, 10 * s, 3 * s).fill(0x1d1a2b);
  };
  pine(820, 458, 1.5); pine(760, 464, 1.1); pine(905, 452, 1.8); pine(150, 466, 1.2); pine(430, 462, 1.0);
  deadTree(60, 455, 1); deadTree(700, 450, 1.2); deadTree(300, 460, 0.8);
  // fog bands
  const fog = new Graphics();
  fog.rect(0, 362, 960, 10).fill({ color: 0x8d93a4, alpha: 0.08 });
  fog.rect(0, 374, 960, 18).fill({ color: 0x5a6072, alpha: 0.13 });
  fog.rect(0, 436, 960, 12).fill({ color: 0x8d93a4, alpha: 0.10 });
  fog.rect(0, 450, 960, 20).fill({ color: 0x5a6072, alpha: 0.18 });
  layers.fog.addChild(fog);
}

interface UIRefs {
  hud: {
    materials: Text; bricks: Text; coreVal: Text; wave: Text; coreBar: Graphics;
    startBtnGfx: Graphics; startBtnLabel: Text; banner: Text; bannerUntil: number; muteLabel: Text;
    ghostReason: Text; shopBtnGfx: Graphics; shopBtnLabel: Text;
    pauseBtnGfx: Graphics; pauseBtnLabel: Text; langBtnGfx: Graphics; langBtnLabel: Text;
  };
  toolbar: {
    brickBtn: Container; archerBtn: Container; spikesBtn: Container; oilBtn: Container; ballistaBtn: Container;
    archerPrice: Text; spikesPrice: Text; oilPrice: Text; ballistaPrice: Text;
  };
  workshop: {
    cards: Array<{ id: TechId; gfx: Graphics; name: Text; desc: Text; tier: Text; price: Text; status: Text }>;
    materials: Text;
  };
  screens: { resultTitle: Text; statWave: Text; statBricks: Text; statKills: Text; statTech: Text; retryBtnLabel: Text; shareBtnLabel: Text; imageBtnLabel: Text };
  rootScreens: { menu: Container; tutorial: Container; result: Container; workshop: Container };
  tutorialHint: Text;
  debugText: Text;
  hudRoot: Container;
  toolbarRoot: Container;
}

function buttonRect(x: number, y: number, w: number, h: number, label: string, labelSize = 13): { root: Container; gfx: Graphics; label: Text } {
  const root = new Container();
  const gfx = new Graphics();
  gfx.rect(x, y, w, h).fill(0x1b1626).stroke({ width: 2, color: 0x5a4a63 });
  root.addChild(gfx);
  const tx = makeText(label, labelSize, PALETTE.light);
  centreText(tx, x + w / 2); tx.y = y + (h - labelSize) / 2 + 1;
  root.addChild(tx);
  root.position.set(0, 0);
  return { root, gfx, label: tx };
}

function buildUI(parent: Container, lang: Lang): UIRefs {
  const hudRoot = new Container();
  const bg = new Graphics();
  bg.rect(UI.hudX, UI.hudY, UI.hudW, UI.hudH).fill({ color: UI.hudBg, alpha: UI.hudBgAlpha }).stroke({ width: 1, color: UI.hudBorder });
  hudRoot.addChild(bg);

  const matLabel = makeText(t('hud_materials', lang), 13, PALETTE.bone);
  matLabel.position.set(UI.colBahanLabel, UI.row1Y - 6); hudRoot.addChild(matLabel);
  const materials = makeText('60', 13, PALETTE.gold);
  materials.position.set(UI.colBahanValue, UI.row1Y - 6); hudRoot.addChild(materials);

  const bricksLabel = makeText(t('hud_bricks', lang), 13, PALETTE.bone);
  bricksLabel.position.set(UI.colBataLabel, UI.row1Y - 6); hudRoot.addChild(bricksLabel);
  const bricks = makeText('0/350', 13, PALETTE.light);
  bricks.position.set(UI.colBataValue, UI.row1Y - 6); hudRoot.addChild(bricks);

  const coreBar = new Graphics();
  coreBar.position.set(UI.colCoreBar, UI.coreBarY);
  hudRoot.addChild(coreBar);
  const coreVal = makeText('500', 13, PALETTE.light);
  coreVal.position.set(UI.colCoreValue, UI.row1Y - 6); hudRoot.addChild(coreVal);

  const wave = makeText(`${t('hud_wave', lang)} 1/5`, 13, PALETTE.bone);
  wave.position.set(UI.colWave, UI.row2Y - 6); hudRoot.addChild(wave);

  const muteLabel = makeText(muted ? 'MUTE' : 'SUARA', 11, PALETTE.dust);
  muteLabel.anchor.set(1, 0); muteLabel.position.set(948, 12);
  hudRoot.addChild(muteLabel);

  const startBtnGfx = new Graphics();
  startBtnGfx.position.set(UI.startX, UI.startY);
  hudRoot.addChild(startBtnGfx);
  const startBtnLabel = makeText(t('btn_start', lang), 13, PALETTE.light);
  startBtnLabel.anchor.set(0.5, 0);
  startBtnLabel.position.set(UI.startX + UI.startW / 2, UI.startY + 12);
  hudRoot.addChild(startBtnLabel);

  const shopBtnGfx = new Graphics();
  shopBtnGfx.position.set(UI.shopX, UI.shopY);
  hudRoot.addChild(shopBtnGfx);
  const shopBtnLabel = makeText(`${t('toolbar_shop', lang)} [B]`, 12, PALETTE.light);
  shopBtnLabel.anchor.set(0.5, 0);
  shopBtnLabel.position.set(UI.shopX + UI.shopW / 2, UI.shopY + 9);
  hudRoot.addChild(shopBtnLabel);

  const pauseBtnGfx = new Graphics();
  pauseBtnGfx.position.set(UI.pauseX, UI.shopY);
  hudRoot.addChild(pauseBtnGfx);
  const pauseBtnLabel = makeText(t('btn_pause', lang), 12, PALETTE.light);
  pauseBtnLabel.anchor.set(0.5, 0);
  pauseBtnLabel.position.set(UI.pauseX + UI.pauseW / 2, UI.shopY + 9);
  hudRoot.addChild(pauseBtnLabel);

  const langBtnGfx = new Graphics();
  langBtnGfx.rect(0, 0, UI.langW, UI.shopH).fill(0x1c1a28).stroke({ width: 2, color: PALETTE.fog });
  langBtnGfx.position.set(UI.langX, UI.shopY);
  hudRoot.addChild(langBtnGfx);
  const langBtnLabel = makeText(lang.toUpperCase(), 12, PALETTE.light);
  langBtnLabel.anchor.set(0.5, 0);
  langBtnLabel.position.set(UI.langX + UI.langW / 2, UI.shopY + 9);
  hudRoot.addChild(langBtnLabel);

  const banner = makeText('', 16, PALETTE.light);
  banner.anchor.set(0.5, 0); banner.position.set(480, 80); banner.visible = false;
  hudRoot.addChild(banner);

  const ghostReason = makeText('', 11, PALETTE.blood);
  ghostReason.visible = false;
  hudRoot.addChild(ghostReason);

  const debugText = makeText('', 11, PALETTE.gold);
  debugText.position.set(12, 52); debugText.visible = DEBUG;
  hudRoot.addChild(debugText);

  parent.addChild(hudRoot);

  // toolbar
  const toolbar = new Container();
  const mkBtn = (x: number, label: string, price: string) => {
    const root = new Container();
    const g = new Graphics();
    g.rect(0, 0, UI.buttonW, UI.buttonH).fill({ color: 0x1b1626, alpha: 0.75 }).stroke({ width: 2, color: 0x5a4a63 });
    const lb = makeText(label, 12, PALETTE.light); lb.position.set(8, 4);
    const pr = makeText(price, 11, PALETTE.gold); pr.position.set(8, 22);
    root.addChild(g, lb, pr);
    root.position.set(x, UI.toolbarY);
    toolbar.addChild(root);
    return { root, price: pr };
  };
  const brickBtnMade = mkBtn(UI.toolbarX, `1 ${t('toolbar_brick', lang)}`, `1 ${t('hud_materials', lang)}`);
  const archerBtnMade = mkBtn(UI.toolbarX + (UI.buttonW + UI.buttonGap) * 1, `2 ${t('toolbar_archer', lang)}`, `${STRUCTURE.archer.cost} ${t('hud_materials', lang)}`);
  const spikesBtnMade = mkBtn(UI.toolbarX + (UI.buttonW + UI.buttonGap) * 2, `3 ${t('toolbar_spikes', lang)}`, `${STRUCTURE.spikes.cost} ${t('hud_materials', lang)}`);
  const oilBtnMade = mkBtn(UI.toolbarX + (UI.buttonW + UI.buttonGap) * 3, `4 ${t('toolbar_oil', lang)}`, `${STRUCTURE.oil.cost} ${t('hud_materials', lang)}`);
  const ballistaBtnMade = mkBtn(UI.toolbarX + (UI.buttonW + UI.buttonGap) * 4, `5 ${t('toolbar_ballista', lang)}`, `${STRUCTURE.ballista.cost} ${t('hud_materials', lang)}`);
  spikesBtnMade.root.visible = false; oilBtnMade.root.visible = false; ballistaBtnMade.root.visible = false;
  parent.addChild(toolbar);

  // tutorial hint
  const tutorialHint = makeText(t('hint_place', lang), 12, PALETTE.gold);
  tutorialHint.anchor.set(0.5, 0);
  tutorialHint.position.set(480, 60);
  tutorialHint.visible = false;
  parent.addChild(tutorialHint);

  // ---- menu screen ----
  const menu = new Container();
  {
    const dim = new Graphics(); dim.rect(0, 0, 960, 540).fill({ color: 0x0d0b12, alpha: 0.42 });
    menu.addChild(dim);
    const title = makeText('VIEAL', 56, PALETTE.light);
    centreText(title, 480); title.y = 140;
    const shadow = makeText('VIEAL', 56, PALETTE.ink);
    centreText(shadow, 482); shadow.y = 142;
    menu.addChild(shadow, title);
    const tag = makeText(t('menu_tagline', lang), 14, PALETTE.bone);
    centreText(tag, 480); tag.y = 200;
    menu.addChild(tag);
    const btn = buttonRect(350, 270, 260, 48, t('menu_start', lang), 16);
    btn.root.name = 'menuStart';
    menu.addChild(btn.root);
    const cont = buttonRect(350, 330, 260, 44, t('btn_continue', lang), 14);
    cont.root.name = 'menuContinue';
    cont.root.visible = !!lsGet('vieal.save');
    menu.addChild(cont.root);
    const ver = makeText(t('menu_version', lang), 11, PALETTE.stone);
    centreText(ver, 480); ver.y = 520;
    menu.addChild(ver);
  }
  parent.addChild(menu);

  // ---- tutorial screen ----
  const tutorial = new Container();
  {
    const dim = new Graphics(); dim.rect(0, 0, 960, 540).fill({ color: 0x0d0b12, alpha: 0.7 });
    const panel = new Graphics();
    panel.rect(200, 140, 560, 260).fill({ color: 0x1b1626, alpha: 0.96 }).stroke({ width: 2, color: 0x5a4a63 });
    tutorial.addChild(dim, panel);
    const l1 = makeText(t('tutorial_1', lang), 22, PALETTE.light); centreText(l1, 480); l1.y = 165;
    const l2 = makeText(t('tutorial_2', lang), 14, PALETTE.bone); centreText(l2, 480); l2.y = 202;
    const l3 = makeText(t('tutorial_3', lang), 14, PALETTE.bone); centreText(l3, 480); l3.y = 224;
    const l4 = makeText(t('tutorial_4', lang), 13, PALETTE.gold); centreText(l4, 480); l4.y = 244;
    tutorial.addChild(l1, l2, l3, l4);
    const icons = ['BATA', 'PEMANAH', 'PANAH'];
    icons.forEach((lab, i) => {
      const x = 400 + i * 80;
      const g = new Graphics();
      g.rect(x - 18, 252, 36, 36).fill(0x2a2136).stroke({ width: 1, color: 0x5a4a63 });
      tutorial.addChild(g);
      const tx = makeText(lab, 10, PALETTE.light); centreText(tx, x); tx.y = 292;
      tutorial.addChild(tx);
    });
    const ok = buttonRect(380, 320, 200, 44, t('btn_ok', lang), 14);
    ok.root.name = 'tutorialOk';
    tutorial.addChild(ok.root);
    tutorial.visible = false;
  }
  parent.addChild(tutorial);

  // ---- result screen ----
  const result = new Container();
  let resultTitleRef: Text;
  let statWaveRef: Text, statBricksRef: Text, statKillsRef: Text, statTechRef: Text, retryLabelRef: Text, shareLabelRef: Text, imageLabelRef: Text;
  {
    const dim = new Graphics(); dim.rect(0, 0, 960, 540).fill({ color: 0x0d0b12, alpha: 0.72 });
    result.addChild(dim);
    const title = makeText('MENANG', 30, PALETTE.gold);
    centreText(title, 480); title.y = 150;
    resultTitleRef = title;
    result.addChild(title);
    const s1 = makeText('', 14, PALETTE.light); centreText(s1, 480); s1.y = 218;
    const s2 = makeText('', 14, PALETTE.light); centreText(s2, 480); s2.y = 240;
    const s3 = makeText('', 14, PALETTE.light); centreText(s3, 480); s3.y = 262;
    const s4 = makeText('', 13, PALETTE.gold); centreText(s4, 480); s4.y = 284;
    statWaveRef = s1; statBricksRef = s2; statKillsRef = s3; statTechRef = s4;
    result.addChild(s1, s2, s3, s4);
    const retry = buttonRect(360, 312, 240, 44, t('btn_retry', lang), 15);
    retry.root.name = 'resultRetry';
    retryLabelRef = retry.label;
    result.addChild(retry.root);
    const free = buttonRect(380, 364, 200, 40, t('btn_free', lang), 13);
    free.root.name = 'resultFree';
    result.addChild(free.root);
    const share = buttonRect(380, 412, 200, 36, t('btn_share', lang), 12);
    share.root.name = 'resultShare';
    shareLabelRef = share.label;
    result.addChild(share.root);
    const image = buttonRect(380, 456, 200, 36, t('btn_image', lang), 12);
    image.root.name = 'resultImage';
    imageLabelRef = image.label;
    result.addChild(image.root);
    result.visible = false;
  }
  parent.addChild(result);

  // ---- workshop (technology) overlay ----
  const workshop = new Container();
  let workshopMaterialsRef: Text;
  const workshopCards: UIRefs['workshop']['cards'] = TECHS.map((def, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = UI.workshop.x + 20 + col * (UI.workshop.cardW + UI.workshop.gap);
    const y = UI.workshop.cardY + row * (UI.workshop.cardH + UI.workshop.rowGap);
    const root = new Container();
    root.position.set(x, y);
    const gfx = new Graphics();
    root.addChild(gfx);
    const name = makeText(t(def.nameKey, lang), 14, PALETTE.light);
    name.position.set(10, 8);
    (name.style as unknown as { wordWrap: boolean; wordWrapWidth: number }).wordWrap = true;
    (name.style as unknown as { wordWrapWidth: number }).wordWrapWidth = UI.workshop.cardW - 20;
    const desc = makeText(t(def.descKey, lang), 11, PALETTE.bone);
    desc.position.set(10, 32);
    const ds = desc.style as unknown as { wordWrap: boolean; wordWrapWidth: number; lineHeight: number };
    ds.wordWrap = true; ds.wordWrapWidth = UI.workshop.cardW - 20; ds.lineHeight = 14;
    const tier = makeText('', 10, PALETTE.dust); tier.position.set(10, 96);
    const price = makeText('', 11, PALETTE.gold); price.position.set(10, 112);
    const status = makeText('', 12, PALETTE.light); status.position.set(10, 128);
    root.addChild(name, desc, tier, price, status);
    workshop.addChild(root);
    return { id: def.id, gfx, name, desc, tier, price, status };
  });
  {
    const dim = new Graphics(); dim.rect(0, 0, 960, 540).fill({ color: 0x0d0b12, alpha: 0.68 });
    workshop.addChildAt(dim, 0);
    const panel = new Graphics();
    panel.rect(UI.workshop.x, UI.workshop.y, UI.workshop.w, UI.workshop.h)
      .fill({ color: 0x1c1a28, alpha: 0.98 }).stroke({ width: 2, color: PALETTE.fog });
    workshop.addChildAt(panel, 1);
    const title = makeText(t('shop_title', lang), 22, PALETTE.gold);
    title.position.set(UI.workshop.x + 20, UI.workshop.y + 14);
    const sub = makeText(t('shop_sub', lang), 12, PALETTE.bone);
    sub.position.set(UI.workshop.x + 20, UI.workshop.y + 42);
    workshopMaterialsRef = makeText('', 13, PALETTE.gold);
    workshopMaterialsRef.anchor.set(1, 0);
    workshopMaterialsRef.position.set(UI.workshop.x + UI.workshop.w - 20, UI.workshop.y + 16);
    const close = buttonRect(UI.workshop.closeX, UI.workshop.closeY, UI.workshop.closeW, UI.workshop.closeH, t('shop_close', lang), 13);
    close.root.name = 'shopClose';
    workshop.addChild(title, sub, workshopMaterialsRef, close.root);
    workshop.visible = false;
  }
  parent.addChild(workshop);

  return {
    hud: { materials, bricks, coreVal, wave, coreBar, startBtnGfx, startBtnLabel, banner, bannerUntil: 0, muteLabel, ghostReason, shopBtnGfx, shopBtnLabel, pauseBtnGfx, pauseBtnLabel, langBtnGfx, langBtnLabel },
    toolbar: {
      brickBtn: brickBtnMade.root, archerBtn: archerBtnMade.root, spikesBtn: spikesBtnMade.root, oilBtn: oilBtnMade.root, ballistaBtn: ballistaBtnMade.root,
      archerPrice: archerBtnMade.price, spikesPrice: spikesBtnMade.price, oilPrice: oilBtnMade.price, ballistaPrice: ballistaBtnMade.price,
    },
    workshop: { cards: workshopCards, materials: workshopMaterialsRef! },
    screens: { resultTitle: resultTitleRef!, statWave: statWaveRef!, statBricks: statBricksRef!, statKills: statKillsRef!, statTech: statTechRef!, retryBtnLabel: retryLabelRef!, shareBtnLabel: shareLabelRef!, imageBtnLabel: imageLabelRef! },
    rootScreens: { menu, tutorial, result, workshop },
    tutorialHint,
    debugText,
    hudRoot,
    toolbarRoot: toolbar,
  };
}

type UiButtonId =
  | 'menuStart' | 'tutorialOk' | 'resultRetry' | 'resultFree' | 'resultShare'
  | 'modeBrick' | 'modeArcher' | 'modeSpikes' | 'modeOil' | 'modeBallista'
  | 'startWave' | 'repair' | 'mute' | 'shopOpen' | 'shopClose' | 'shopBlock'
  | 'togglePause' | 'toggleLang' | 'menuContinue' | 'resultImage'
  | 'tech_masonry' | 'tech_quarry' | 'tech_drill' | 'tech_spikes' | 'tech_oil' | 'tech_heavy' | 'tech_ballista' | 'tech_mortar'
  | null;

const TECH_BUTTONS: Array<{ id: UiButtonId; tech: TechId }> = [
  { id: 'tech_masonry', tech: 'masonry' }, { id: 'tech_quarry', tech: 'quarry' },
  { id: 'tech_drill', tech: 'drill' }, { id: 'tech_spikes', tech: 'spikes' },
  { id: 'tech_oil', tech: 'oil' }, { id: 'tech_heavy', tech: 'heavy' },
  { id: 'tech_ballista', tech: 'ballista' }, { id: 'tech_mortar', tech: 'mortar' },
];

function hitTestUI(p: { x: number; y: number }, ui: UIRefs, phase: string): UiButtonId {
  const inRect = (x: number, y: number, w: number, h: number) => p.x >= x && p.x <= x + w && p.y >= y && p.y <= y + h;
  if (ui.rootScreens.workshop.visible) {
    if (inRect(UI.workshop.closeX, UI.workshop.closeY, UI.workshop.closeW, UI.workshop.closeH)) return 'shopClose';
    for (let i = 0; i < TECHS.length; i++) {
      const col = i % 4, row = Math.floor(i / 4);
      const x = UI.workshop.x + 20 + col * (UI.workshop.cardW + UI.workshop.gap);
      const y = UI.workshop.cardY + row * (UI.workshop.cardH + UI.workshop.rowGap);
      if (inRect(x, y, UI.workshop.cardW, UI.workshop.cardH)) return TECH_BUTTONS[i].id;
    }
    if (inRect(UI.workshop.x, UI.workshop.y, UI.workshop.w, UI.workshop.h)) return 'shopBlock';
    return 'shopBlock';
  }
  if (ui.rootScreens.result.visible) {
    if (inRect(360, 312, 240, 44)) return 'resultRetry';
    if (inRect(380, 364, 200, 40)) return 'resultFree';
    if (inRect(380, 412, 200, 36)) return 'resultShare';
    if (inRect(380, 456, 200, 36)) return 'resultImage';
    return null;
  }
  if (ui.rootScreens.tutorial.visible) {
    if (inRect(380, 320, 200, 44)) return 'tutorialOk';
    return null;
  }
  if (ui.rootScreens.menu.visible) {
    if (inRect(350, 270, 260, 48)) return 'menuStart';
    if (inRect(350, 330, 260, 44) && lsGet('vieal.save')) return 'menuContinue';
    return null;
  }
  if ((phase === 'build' || phase === 'wave') && inRect(UI.pauseX, UI.shopY, UI.pauseW, UI.shopH)) return 'togglePause';
  if (inRect(UI.langX, UI.shopY, UI.langW, UI.shopH)) return 'toggleLang';
  if (phase === 'build') {
    const btnX = (n: number) => UI.toolbarX + n * (UI.buttonW + UI.buttonGap);
    if (inRect(btnX(0), UI.toolbarY, UI.buttonW, UI.buttonH)) return 'modeBrick';
    if (inRect(btnX(1), UI.toolbarY, UI.buttonW, UI.buttonH)) return 'modeArcher';
    if (inRect(btnX(2), UI.toolbarY, UI.buttonW, UI.buttonH)) return 'modeSpikes';
    if (inRect(btnX(3), UI.toolbarY, UI.buttonW, UI.buttonH)) return 'modeOil';
    if (inRect(btnX(4), UI.toolbarY, UI.buttonW, UI.buttonH)) return 'modeBallista';
    if (inRect(UI.shopX, UI.shopY, UI.shopW, UI.shopH)) return 'shopOpen';
    if (inRect(UI.startX, UI.startY, UI.startW, UI.startH)) return 'startWave';
  }
  if (inRect(CORE.x, WORLD.floorY - CORE.h, CORE.w, CORE.h)) return 'repair';
  // mute area top-right of HUD
  if (inRect(866, 8, 82, 24)) return 'mute';
  return null;
}

interface InputDeps {
  getRun: () => RunState;
  getMode: () => Mode;
  setMode: (m: Mode) => void;
  getPointer: () => { x: number; y: number };
  setPointer: (p: { x: number; y: number }) => void;
  setFiring: (v: boolean) => void;
  isFiring: () => boolean;
  tryShoot: (p: { x: number; y: number }) => void;
  placeCells: (cells: Cell[]) => void;
  removeAt: (cell: Cell) => void;
  archerAt: (cell: Cell) => void;
  structureAt: (cell: Cell, mode: Mode) => void;
  getSpikes: () => Spike[];
  onToggleShop: () => void;
  onTogglePause: () => void;
  onToggleLang: () => void;
  onContinue: () => void;
  onShareImage: () => void;
  isShopOpen: () => boolean;
  onBuyTech: (id: TechId) => void;
  repair: () => void;
  startWave: () => void;
  onCoreClick: () => boolean;
  uiHit: (p: { x: number; y: number }) => UiButtonId;
  onMenuStart: () => void;
  onTutorialOk: () => void;
  onRetry: () => void;
  onAgain: () => void;
  onShare: () => void;
  onFreeBuild: () => void;
  onToggleMute: () => void;
  onToggleMotion: () => void;
  store: BrickStore;
  ghost: Sprite;
  ghostX: Graphics;
}

function setupInput(canvas: HTMLCanvasElement, d: InputDeps): void {
  let dragStart: Cell | null = null;
  let dragCurrent: Cell[] = [];
  let dragStartPx: { x: number; y: number } | null = null;
  let dragging = false;

  const toWorld = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    return screenToWorld(e.clientX, e.clientY, rect, 1920, 1080);
  };

  canvas.addEventListener('contextmenu', e => e.preventDefault());

  canvas.addEventListener('pointerdown', e => {
    unlockAudio();
    canvas.setPointerCapture?.(e.pointerId);
    const w = toWorld(e);
    d.setPointer(w);
    const run = d.getRun();
    const uiHit = d.uiHit(w);

    if (uiHit === 'menuStart') { d.onMenuStart(); return; }
    if (uiHit === 'tutorialOk') { d.onTutorialOk(); return; }
    if (uiHit === 'resultRetry') {
      if (run.outcome === 'win') d.onAgain(); else d.onRetry();
      return;
    }
    if (uiHit === 'resultFree') { d.onFreeBuild(); return; }
    if (uiHit === 'resultShare') { d.onShare(); return; }
    if (uiHit === 'modeBrick') { d.setMode('brick'); return; }
    if (uiHit === 'modeArcher') { d.setMode('archer'); return; }
    if (uiHit === 'modeSpikes') { d.setMode('spikes'); return; }
    if (uiHit === 'modeOil') { d.setMode('oil'); return; }
    if (uiHit === 'modeBallista') { d.setMode('ballista'); return; }
    if (uiHit === 'shopOpen' || uiHit === 'shopClose') { d.onToggleShop(); return; }
    if (uiHit === 'togglePause') { d.onTogglePause(); return; }
    if (uiHit === 'toggleLang') { d.onToggleLang(); return; }
    if (uiHit === 'menuContinue') { d.onContinue(); return; }
    if (uiHit === 'resultImage') { d.onShareImage(); return; }
    if (uiHit === 'shopBlock') return;
    if (uiHit && uiHit.startsWith('tech_')) { d.onBuyTech(uiHit.slice(5) as TechId); return; }
    if (uiHit === 'startWave') { d.startWave(); return; }
    if (uiHit === 'mute') { d.onToggleMute(); return; }
    if (uiHit === 'repair') { d.repair(); return; }

    if (e.button === 2) {
      if (run.phase === 'build' && d.getMode() === 'brick') {
        d.removeAt(worldToCell(w.x, w.y));
      }
      return;
    }
    if (e.button !== 0) return;

    if (run.phase === 'wave') {
      d.setFiring(true);
      d.tryShoot(w);
      return;
    }
    if (run.phase !== 'build') return;

    // on core?
    if (w.x >= CORE.x && w.x <= CORE.x + CORE.w && w.y >= WORLD.floorY - CORE.h && w.y <= WORLD.floorY) {
      d.repair();
      return;
    }

    const cell = worldToCell(w.x, w.y);
    dragStart = cell;
    dragStartPx = { x: e.clientX, y: e.clientY };
    dragging = false;
    dragCurrent = [];
  });

  canvas.addEventListener('pointermove', e => {
    const w = toWorld(e);
    d.setPointer(w);
    const run = d.getRun();
    if (run.phase !== 'build') { d.ghost.visible = false; d.ghostX.visible = false; return; }

    const cell = worldToCell(w.x, w.y);
    // ghost preview (mode-aware validity)
    const modeNow = d.getMode();
    const valid = modeNow === 'brick'
      ? checkPlacement(d.store, cell) === 'ok'
      : modeNow === 'spikes'
        ? canPlaceSpike(d.store, cell, d.getSpikes())
        : canMount(d.store, cell);
    const cw = cellToWorld(cell);
    d.ghost.position.set(cw.x, cw.y);
    d.ghost.visible = true;
    d.ghost.tint = valid ? 0x8fa864 : 0xc0392b;
    d.ghostX.clear();
    if (!valid) {
      d.ghostX.visible = true;
      d.ghostX.rect(cw.x - 8, cw.y - 4, 16, 8).stroke({ width: 1, color: 0xf2e6d8 });
      d.ghostX.moveTo(cw.x - 6, cw.y - 3).lineTo(cw.x + 6, cw.y + 3);
      d.ghostX.moveTo(cw.x + 6, cw.y - 3).lineTo(cw.x - 6, cw.y + 3);
      d.ghostX.stroke({ width: 1, color: 0xf2e6d8 });
    } else {
      d.ghostX.visible = false;
    }

    if (dragStart && dragStartPx) {
      const dx = e.clientX - dragStartPx.x, dy = e.clientY - dragStartPx.y;
      if (!dragging && Math.hypot(dx, dy) >= 4) dragging = true;
      if (dragging && d.getMode() === 'brick') {
        const budget = d.getRun().economy.materials;
        dragCurrent = planDrag(dragStart, cell, budget,
          (c) => d.store.blocked(c),
          (c) => checkRubble(d.store, c),
          (c) => d.store.brickAt(c) !== null);
      } else if (dragging) {
        dragCurrent = [];
      }
    }
  });

  const endDrag = (e: PointerEvent) => {
    const w = toWorld(e);
    d.setPointer(w);
    if (d.isFiring()) { d.setFiring(false); return; }
    if (!dragStart) return;
    if (d.getRun().phase === 'build') {
      if (dragging && dragCurrent.length) {
        d.placeCells(dragCurrent);
      } else {
        const cell = worldToCell(w.x, w.y);
        const modeNow = d.getMode();
        if (modeNow === 'brick') d.placeCells([cell]);
        else d.structureAt(cell, modeNow);
      }
    }
    dragStart = null; dragCurrent = []; dragging = false; dragStartPx = null;
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('pointerleave', () => { d.ghost.visible = false; d.ghostX.visible = false; });

  window.addEventListener('keydown', e => {
    if (e.repeat) return;
    const run = d.getRun();
    if (e.key === 'Escape' && d.isShopOpen()) { d.onToggleShop(); return; }
    const cmd = commandForKey(e.key, run.phase);
    if (!cmd) return;
    if (cmd.type === 'setMode') d.setMode(cmd.mode);
    else if (cmd.type === 'toggleShop') d.onToggleShop();
    else if (cmd.type === 'togglePause') d.onTogglePause();
    else if (cmd.type === 'startWave') d.startWave();
    else if (cmd.type === 'toggleMute') d.onToggleMute();
    else if (cmd.type === 'toggleMotion') d.onToggleMotion();
    if (e.key === ' ') e.preventDefault();
  });
}

function checkRubble(store: BrickStore, c: Cell): boolean {
  for (const b of store.all()) {
    if (b.kind === 'rubble' && b.blockedCells.some(x => x.col === c.col && x.row === c.row)) return true;
  }
  return false;
}

void Assets; void cellKey;
boot().catch(e => { console.error(e); showError('Gagal memulai game.'); });
