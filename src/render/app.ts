import { Application, Assets, Container, Rectangle, Texture } from 'pixi.js';
import { WORLD } from '../config';

export interface Layers {
  sky: Container; far: Container; mid: Container; fog: Container;
  ground: Container; bricks: Container; actors: Container; fx: Container; ui: Container;
  world: Container;
}

export async function createApp(canvas: HTMLCanvasElement): Promise<{ app: Application; layers: Layers }> {
  const app = new Application();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  await app.init({
    canvas,
    width: WORLD.width * WORLD.scale,
    height: WORLD.height * WORLD.scale,
    backgroundColor: 0x0d0b12,
    antialias: false,
    autoDensity: true,
    resolution: dpr,
    roundPixels: true,
    powerPreference: 'high-performance',
  } as Parameters<typeof app.init>[0]);
  app.ticker.stop();
  app.stage.scale.set(WORLD.scale);

  const world = new Container();
  app.stage.addChild(world);
  const layers: Layers = {
    world,
    sky: new Container(), far: new Container(), mid: new Container(), fog: new Container(),
    ground: new Container(), bricks: new Container(), actors: new Container(), fx: new Container(), ui: new Container(),
  };
  world.addChild(layers.sky, layers.far, layers.mid, layers.fog, layers.ground, layers.bricks, layers.actors, layers.fx);
  app.stage.addChild(layers.ui);

  const layout = (): void => {
    const w = window.innerWidth, h = window.innerHeight;
    const s = Math.min(w / (WORLD.width * WORLD.scale), h / (WORLD.height * WORLD.scale));
    canvas.style.width = `${Math.round(WORLD.width * WORLD.scale * s)}px`;
    canvas.style.height = `${Math.round(WORLD.height * WORLD.scale * s)}px`;
    canvas.style.left = `${Math.round((w - WORLD.width * WORLD.scale * s) / 2)}px`;
    canvas.style.top = `${Math.round((h - WORLD.height * WORLD.scale * s) / 2)}px`;
  };
  layout();
  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    layout();
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(layout, 100);
  });
  return { app, layers };
}

/** Load the CC0 castle tileset and crop ground tiles; falls back to a solid tint texture. */
export async function loadGroundTiles(): Promise<{ top: Texture; fill: Texture }> {
  try {
    const tex = await Assets.load<Texture>('tiles/castle-cc0.png');
    tex.source.scaleMode = 'nearest';
    const top = new Texture({ source: tex.source, frame: new Rectangle(0, 0, 16, 16) });
    const fill = new Texture({ source: tex.source, frame: new Rectangle(0, 16, 16, 16) });
    top.source.scaleMode = 'nearest'; fill.source.scaleMode = 'nearest';
    return { top, fill };
  } catch {
    const c = document.createElement('canvas'); c.width = 16; c.height = 16;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#4a3520'; ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#6a5030'; ctx.fillRect(0, 0, 16, 3);
    const fallback = Texture.from(c);
    fallback.source.scaleMode = 'nearest';
    return { top: fallback, fill: fallback };
  }
}
