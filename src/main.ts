import { Assets, Container, Graphics, Sprite, Text, Texture, TilingSprite } from 'pixi.js';
import { ARCHER, ARROW, BRICK, CORE, ECONOMY, FX, GRID, MONSTERS, PALETTE, UI, WAVES, WORLD, type MonsterKind } from './config';
import { BrickStore, type Brick } from './entities/brick';
import { makeMonster, spawnSchedule, stepMonster, type Monster, type MonsterEvent } from './entities/monster';
import { arrowHits, archerTarget, spawnPlayerArrow, stepArrow, type Arrow } from './entities/arrow';
import { PhysicsWorld, type BodyState } from './physics/world';
import { classifySettle, crushDamage, DebrisPool, rubbleCells } from './systems/crush';
import { newRun, startWave, endWave, hitCore, retryRun, type RunState } from './core/run';
import { commandForKey, planDrag, screenToWorld, type Mode } from './core/input';
import { cellToWorld, inBounds, worldToCell, type Cell } from './core/grid';
import { Loop } from './core/loop';
import { createApp, loadGroundTiles } from './render/app';
import { createSprites, brickVariant, type SpriteSet } from './assets/sprites';
import { Shake, FloatingNumbers } from './render/juice';
import { hudText } from './ui/hud';
import { t, type Lang } from './i18n';
import { playSfx, unlockAudio } from './audio/sfx';
import { cellKey } from './core/grid';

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

  const groundFillSprite = new TilingSprite({ texture: ground.fill, width: WORLD.width, height: WORLD.floorY ? 44 : 44 });
  groundFillSprite.position.set(0, WORLD.floorY + 16);
  groundFillSprite.tint = 0x6b5a78;
  layers.ground.addChild(groundFillSprite);
  const groundTopSprite = new TilingSprite({ texture: ground.top, width: WORLD.width, height: 16 });
  groundTopSprite.position.set(0, WORLD.floorY);
  groundTopSprite.tint = 0x9a8aa5;
  layers.ground.addChild(groundTopSprite);

  // core building + king
  const coreG = new Graphics();
  coreG.rect(CORE.x - 4, WORLD.floorY - 6, CORE.w + 8, 6).fill(PALETTE.deep);
  layers.ground.addChild(coreG);
  const king = new Sprite(sprites.king[0]);
  king.anchor.set(0.5, 1);
  king.position.set(CORE.x + CORE.w / 2, WORLD.floorY);
  layers.actors.addChild(king);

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
  let placedFirst = false;
  let tutorialArrowsLeft = lsGet('vieal.tutorialSeen') === '1' ? 0 : 3;

  let monsters: Monster[] = [];
  let arrows: Arrow[] = [];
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
    ui.toolbar.brickBtn.alpha = mode === 'brick' && run.phase === 'build' ? 1 : 0.55;
    ui.toolbar.archerBtn.alpha = mode === 'archer' && run.phase === 'build' ? 1 : 0.55;
    ui.toolbar.archerPrice.visible = run.economy.canAfford(ECONOMY.archerCost);
    ui.hud.startBtnGfx.clear();
    const enabled = run.phase === 'build' && (placedFirst || freeBuild);
    ui.hud.startBtnGfx
      .rect(0, 0, UI.startW, UI.startH)
      .fill(enabled ? 0x5d7a3f : 0x3d2f4a)
      .stroke({ width: 2, color: enabled ? PALETTE.gold : PALETTE.stone });
    ui.hud.startBtnGfx.position.set(UI.startX, UI.startY);
    ui.hud.startBtnLabel.position.set(UI.startX + UI.startW / 2, UI.startY + 12);
  }

  function sfx(name: Parameters<typeof playSfx>[0]): void { playSfx(name, muted); }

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
    const level = b.hp > 70 ? 0 : b.hp > 40 ? 1 : 2;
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
  }

  function placeBrickAt(cell: Cell, spend = true): Brick | null {
    if (spend) {
      if (run.phase !== 'build') return null;
      if (!run.economy.spend(ECONOMY.brickCost)) { flashMaterials(); return null; }
    }
    const b = store.place(cell);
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
    if (refund && b.kind === 'brick') run.economy.refund(ECONOMY.brickCost);
    phys.remove(b.id);
    store.remove(b.id);
    spawnParticles(b.x || (b.cell ? cellToWorld(b.cell).x : 0), b.y || (b.cell ? cellToWorld(b.cell).y : 0), 3, PALETTE.dust, 30, 0.3);
    removeBrickVisual(b.id);
    archerTimers.delete(b.id);
    sfx('remove');
    refreshHud();
  }

  function placeArcher(cell: Cell): void {
    const b = store.brickAt(cell);
    if (!b || b.kind !== 'brick' || b.hasArcher) return;
    if (!run.economy.spend(ECONOMY.archerCost)) { flashMaterials(); return; }
    b.hasArcher = true;
    archerTimers.set(b.id, 0);
    sfx('place');
    refreshHud();
  }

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

  function damageBrick(id: number, amount: number, wx: number, wy: number): void {
    const b = store.get(id);
    if (!b) return;
    const res = store.damage(id, amount);
    if (res === 'destroyed') {
      phys.remove(id);
      onBrickDestroyed(b, wx, wy);
    } else if (res === 'alive') {
      const spr = brickSprites.get(id);
      if (spr) spr.texture = sprites.brickTex[brickVariant(b.cell?.col ?? 0, b.cell?.row ?? 0)][b.hp > 70 ? 0 : b.hp > 40 ? 1 : 2];
      if (b.kind === 'rubble') spr && (spr.texture = sprites.rubbleTex);
    }
  }

  function damageMonster(m: Monster, dmg: number, cause: 'arrow' | 'crush'): void {
    if (m.dead) return;
    m.hp -= dmg;
    m.hitFlash = 0.12;
    addFloater(m.x + 8, m.y - 20, dmg, cause === 'crush' ? PALETTE.gold : PALETTE.light);
    spawnParticles(m.x + 8, m.y - 8, 4, PALETTE.gold, 50, 0.3);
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
        const res = classifySettle(st.x, st.y, st.angle, b.cell);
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
    monsters = [];
    arrows = [];
    waveTime = 0;
    schedule = spawnSchedule(run.waveIndex);
    scheduleIdx = 0;
    phys.unfreezeAll();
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
    ui.screens.retryBtnLabel.text = win ? t('btn_again', lang) : t('btn_retry', lang);
    ui.rootScreens.result.visible = true;
    sfx(win ? 'core' : 'break');
  }

  function resetToSnapshot(): void {
    const snap = run.snapshot;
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
    if (snap) {
      run.snapshot = null;
      run.coreHp = snap.coreHp;
      run.economy.materials = snap.materials;
      run.waveIndex = snap.waveIndex;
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
        // archers
        const brickCentres = store.all().filter(b => b.kind === 'brick' && b.cell).map(b => {
          const w = cellToWorld(b.cell as Cell);
          return { id: b.id, x: w.x, y: w.y };
        });
        const liveMonsters = monsters.filter(m => !m.dead);
        for (const b of store.all()) {
          if (!b.hasArcher || b.kind !== 'brick' || !b.cell) continue;
          const w = cellToWorld(b.cell);
          let timer = (archerTimers.get(b.id) ?? 0) + 1 / 60;
          if (timer >= ARCHER.interval) {
            const targetId = archerTarget({ x: w.x, y: w.y }, liveMonsters, brickCentres);
            if (targetId !== null) {
              const tm = monsters.find(m => m.id === targetId);
              if (tm) {
                const arrow = spawnPlayerArrow(w.x, w.y - 12, tm.x + 8, tm.y - 8, 'archer');
                arrows.push(arrow);
                timer = 0;
                sfx('arrow');
              }
            }
          }
          archerTimers.set(b.id, timer);
        }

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
            const dmg = crushDamage(BRICK.mass, speed);
            if (dmg > 0) {
              damageMonster(m, dmg, 'crush');
              spawnParticles(st.x, st.y, 6, PALETTE.dust, 50, 0.4);
              if (m.dead) break;
            }
          }
        }

        // arrows (substepped)
        for (const a of arrows) {
          if (a.dead) continue;
          const dist = Math.hypot(a.vx, a.vy) * (1 / 60);
          const subs = Math.max(1, Math.ceil(dist / ARROW.maxSubstep));
          const sdt = (1 / 60) / subs;
          let hit = false;
          for (let sIdx = 0; sIdx < subs && !hit; sIdx++) {
            stepArrow(a, sdt);
            if (a.y >= WORLD.floorY) { a.dead = true; break; }
            for (const m of monsters) {
              if (m.dead) continue;
              if (arrowHits(a, m)) {
                damageMonster(m, a.damage, 'arrow');
                a.dead = true; hit = true; break;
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
      spr.tint = m.hitFlash > 0 ? 0xffffff : 0xffffff;
      if (m.hitFlash > 0) spr.tint = 0xffffff; else spr.tint = 0xffffff;
      spr.scale.set(m.kind === 'ram' ? 1 : 1);
      // windup flag: show when attackTimer close to interval
      const fl = monsterFlags.get(m.id);
      if (fl) {
        const interval = m.kind === 'ram' ? 2.0 : 0.8;
        fl.visible = m.targetBrickId !== null && m.attackTimer > interval - 0.2;
        fl.position.set(m.x + stat.w / 2, m.y - stat.h - 6);
      }
    }

    // archers follow bricks
    for (const b of store.all()) {
      if (b.hasArcher && b.kind === 'brick') {
        let spr = archerSprites.get(b.id);
        if (!spr) {
          spr = new Sprite(sprites.archerIdle[0]);
          spr.anchor.set(0.5, 1);
          layers.actors.addChild(spr);
          archerSprites.set(b.id, spr);
        }
        const bs = brickSprites.get(b.id);
        const bx = bs ? bs.x : b.x, by = bs ? bs.y : b.y;
        spr.position.set(bx, by - 4);
        spr.rotation = bs ? bs.rotation : 0;
        spr.texture = Math.floor(performance.now() / 500) % 2 === 0 ? sprites.archerIdle[0] : sprites.archerIdle[1];
      } else {
        const spr = archerSprites.get(b.id);
        if (spr) { spr.destroy(); archerSprites.delete(b.id); }
      }
    }
    for (const [id, spr] of [...archerSprites.entries()]) {
      const b = store.get(id);
      if (!b || !b.hasArcher) { spr.destroy(); archerSprites.delete(id); }
    }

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

    // material flash reset
    if (flashUntil && performance.now() > flashUntil) {
      ui.hud.materials.style.fill = PALETTE.gold;
      flashUntil = 0; hudDirtyFlash = 0;
    }
    void hudDirtyFlash;

    // tutorial arrows pulse
    ui.tutorialHint.visible = run.phase === 'build' && tutorialArrowsLeft > 0 && !ui.rootScreens.tutorial.visible && !ui.rootScreens.menu.visible;
    if (ui.tutorialHint.visible) {
      ui.tutorialHint.alpha = 0.6 + Math.sin(performance.now() / 200) * 0.4;
    }
    ui.hud.ghostReason.visible = false;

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
    setMode: (m) => { mode = m; refreshHud(); },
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
      const used = retryRun(run);
      run = used;
      // restore snapshot bricks manually (retryRun copies economy/hp; snapshot bricks handled below)
      resetToSnapshot();
    },
    onAgain: () => { fullReset(); run.phase = 'build'; },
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
    phys.unfreezeAll();
    refreshHud();
  }

  refreshHud();
  if (run.phase === 'menu') ui.rootScreens.menu.visible = true;

  const loop = new Loop({
    fixedUpdate: (tick) => { lastTick = tick; fixedUpdate(tick); },
    render: (alpha, dt) => render(alpha, dt),
    onVisibility: (hidden) => { if (hidden) firing = false; },
  });
  loop.start();
  (window as unknown as { __vieal: unknown }).__vieal = { getRun: () => run, getStore: () => store, getMonsters: () => monsters, phys, app };
}

function showError(msg: string): void {
  const el = document.getElementById('err');
  const m = document.getElementById('err-msg');
  const b = document.getElementById('err-btn');
  if (m) m.textContent = msg;
  if (el) el.style.display = 'grid';
  if (b) b.onclick = () => location.reload();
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
  grad.addColorStop(0, '#0d0b12'); grad.addColorStop(0.45, '#1b1626'); grad.addColorStop(0.75, '#2a2136');
  sctx.fillStyle = grad; sctx.fillRect(0, 0, 960, 540);
  const skyTex = Texture.from(skyCanvas); skyTex.source.scaleMode = 'nearest';
  const sky = new Sprite(skyTex);
  layers.sky.addChild(sky);

  // moon + stars
  const moon = new Graphics();
  moon.circle(820, 80, 26).fill(0xc8b8ad);
  moon.circle(808, 72, 22).fill(0x1b1626);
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
  far.poly([0, 480, 0, 330, 120, 260, 240, 350, 360, 240, 480, 360, 620, 250, 760, 340, 880, 270, 960, 340, 960, 480]).fill(0x1b1626);
  layers.far.addChild(far);
  // ruined tower far right
  far.rect(880, 300, 26, 180).fill(0x1b1626);
  far.rect(876, 288, 34, 14).fill(0x1b1626);

  // mid hills + dead trees
  const mid = new Graphics();
  mid.poly([0, 480, 0, 420, 200, 390, 400, 440, 600, 400, 800, 445, 960, 415, 960, 480]).fill(0x2a2136);
  layers.mid.addChild(mid);
  const tree = (x: number, base: number, s: number) => {
    mid.rect(x, base - 34 * s, 3 * s, 34 * s).fill(0x2a2136);
    mid.rect(x - 10 * s, base - 44 * s, 12 * s, 3 * s).fill(0x2a2136);
    mid.rect(x + 3, base - 52 * s, 10 * s, 3 * s).fill(0x2a2136);
  };
  tree(60, 455, 1); tree(700, 450, 1.4); tree(300, 460, 0.8);
  // fog bands
  const fog = new Graphics();
  fog.rect(0, 370, 960, 26).fill({ color: 0x5a4a63, alpha: 0.16 });
  fog.rect(0, 448, 960, 20).fill({ color: 0x5a4a63, alpha: 0.22 });
  layers.fog.addChild(fog);
}

interface UIRefs {
  hud: {
    materials: Text; bricks: Text; coreVal: Text; wave: Text; coreBar: Graphics;
    startBtnGfx: Graphics; startBtnLabel: Text; banner: Text; bannerUntil: number; muteLabel: Text;
    ghostReason: Text;
  };
  toolbar: { brickBtn: Container; archerBtn: Container; archerPrice: Text };
  screens: { resultTitle: Text; statWave: Text; statBricks: Text; statKills: Text; retryBtnLabel: Text };
  rootScreens: { menu: Container; tutorial: Container; result: Container };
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
  muteLabel.anchor.set(1, 0); muteLabel.position.set(UI.hudX + UI.hudW - 10, UI.row2Y - 6);
  hudRoot.addChild(muteLabel);

  const startBtnGfx = new Graphics();
  startBtnGfx.position.set(UI.startX, UI.startY);
  hudRoot.addChild(startBtnGfx);
  const startBtnLabel = makeText(t('btn_start', lang), 13, PALETTE.light);
  startBtnLabel.anchor.set(0.5, 0);
  startBtnLabel.position.set(UI.startX + UI.startW / 2, UI.startY + 12);
  hudRoot.addChild(startBtnLabel);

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
  const brickBtnMade = mkBtn(UI.toolbarX, `1 ${t('toolbar_brick', lang)}`, '1');
  const archerBtnMade = mkBtn(UI.toolbarX + UI.buttonW + UI.buttonGap, `2 ${t('toolbar_archer', lang)}`, '15');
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
    const dim = new Graphics(); dim.rect(0, 0, 960, 540).fill({ color: 0x0d0b12, alpha: 0.55 });
    menu.addChild(dim);
    const title = makeText('VIEAL', 44, PALETTE.light);
    centreText(title, 480); title.y = 140;
    const shadow = makeText('VIEAL', 44, PALETTE.ink);
    centreText(shadow, 482); shadow.y = 142;
    menu.addChild(shadow, title);
    const tag = makeText(t('menu_tagline', lang), 14, PALETTE.bone);
    centreText(tag, 480); tag.y = 200;
    menu.addChild(tag);
    const btn = buttonRect(350, 270, 260, 48, t('menu_start', lang), 16);
    btn.root.name = 'menuStart';
    menu.addChild(btn.root);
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
    tutorial.addChild(l1, l2, l3);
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
  let statWaveRef: Text, statBricksRef: Text, statKillsRef: Text, retryLabelRef: Text;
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
    statWaveRef = s1; statBricksRef = s2; statKillsRef = s3;
    result.addChild(s1, s2, s3);
    const retry = buttonRect(360, 300, 240, 44, t('btn_retry', lang), 15);
    retry.root.name = 'resultRetry';
    retryLabelRef = retry.label;
    result.addChild(retry.root);
    const free = buttonRect(380, 360, 200, 40, t('btn_free', lang), 13);
    free.root.name = 'resultFree';
    result.addChild(free.root);
    result.visible = false;
  }
  parent.addChild(result);

  return {
    hud: { materials, bricks, coreVal, wave, coreBar, startBtnGfx, startBtnLabel, banner, bannerUntil: 0, muteLabel, ghostReason },
    toolbar: { brickBtn: brickBtnMade.root, archerBtn: archerBtnMade.root, archerPrice: archerBtnMade.price },
    screens: { resultTitle: resultTitleRef!, statWave: statWaveRef!, statBricks: statBricksRef!, statKills: statKillsRef!, retryBtnLabel: retryLabelRef! },
    rootScreens: { menu, tutorial, result },
    tutorialHint,
    debugText,
    hudRoot,
    toolbarRoot: toolbar,
  };
}

type UiButtonId = 'menuStart' | 'tutorialOk' | 'resultRetry' | 'resultFree' | 'modeBrick' | 'modeArcher' | 'startWave' | 'repair' | 'mute' | null;

function hitTestUI(p: { x: number; y: number }, ui: UIRefs, phase: string): UiButtonId {
  const inRect = (x: number, y: number, w: number, h: number) => p.x >= x && p.x <= x + w && p.y >= y && p.y <= y + h;
  if (ui.rootScreens.result.visible) {
    if (inRect(360, 300, 240, 44)) return 'resultRetry';
    if (inRect(380, 360, 200, 40)) return 'resultFree';
    return null;
  }
  if (ui.rootScreens.tutorial.visible) {
    if (inRect(380, 320, 200, 44)) return 'tutorialOk';
    return null;
  }
  if (ui.rootScreens.menu.visible) {
    if (inRect(350, 270, 260, 48)) return 'menuStart';
    return null;
  }
  if (phase === 'build') {
    if (inRect(UI.toolbarX, UI.toolbarY, UI.buttonW, UI.buttonH)) return 'modeBrick';
    if (inRect(UI.toolbarX + UI.buttonW + UI.buttonGap, UI.toolbarY, UI.buttonW, UI.buttonH)) return 'modeArcher';
    if (inRect(UI.startX, UI.startY, UI.startW, UI.startH)) return 'startWave';
  }
  if (inRect(CORE.x, WORLD.floorY - CORE.h, CORE.w, CORE.h)) return 'repair';
  // mute area top-right of HUD
  if (inRect(UI.hudX + UI.hudW - 70, UI.hudY, 70, 24)) return 'mute';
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
  repair: () => void;
  startWave: () => void;
  onCoreClick: () => boolean;
  uiHit: (p: { x: number; y: number }) => UiButtonId;
  onMenuStart: () => void;
  onTutorialOk: () => void;
  onRetry: () => void;
  onAgain: () => void;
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
    if (uiHit === 'modeBrick') { d.setMode('brick'); return; }
    if (uiHit === 'modeArcher') { d.setMode('archer'); return; }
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
    // ghost preview
    const valid = inBounds(cell) && !d.store.blocked(cell);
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
      if (dragging) {
        const budget = d.getRun().economy.materials;
        dragCurrent = planDrag(dragStart, cell, budget,
          (c) => d.store.blocked(c),
          (c) => checkRubble(d.store, c),
          (c) => d.store.brickAt(c) !== null);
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
        if (d.getMode() === 'archer') d.archerAt(cell);
        else d.placeCells([cell]);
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
    const cmd = commandForKey(e.key, run.phase);
    if (!cmd) return;
    if (cmd.type === 'setMode') d.setMode(cmd.mode);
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
