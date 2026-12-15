import RAPIER from '@dimforge/rapier2d-compat';
import { BRICK, TICK, WORLD } from '../config';

export interface BodyState { id: number; x: number; y: number; angle: number; asleep: boolean; vx: number; vy: number }

export class PhysicsWorld {
  private world!: RAPIER.World;
  private bodies = new Map<number, RAPIER.RigidBody>();
  private colliders = new Map<number, RAPIER.Collider>();
  private acc = 0;

  static async create(): Promise<PhysicsWorld> {
    await RAPIER.init();
    const w = new PhysicsWorld();
    w.world = new RAPIER.World({ x: 0, y: WORLD.gravityY });
    const ip = w.world.integrationParameters;
    // Field names differ across minor versions; set defensively.
    const set = (obj: Record<string, unknown>, key: string, val: number) => { if (key in obj) obj[key] = val; };
    const rec = ip as unknown as Record<string, unknown>;
    // 4 iterations: mortared gameplay is mostly fixed bodies anyway, and
    // mass-release cascades stay cheaper; the 5x8 dynamic drift test in
    // tests/physics/stability.test.ts guards the stability budget.
    set(rec, 'numSolverIterations', 4);
    set(rec, 'numAdditionalFrictionIterations', 4);
    set(rec, 'numInternalPgsIterations', 1);
    set(rec, 'allowedLinearError', 0.001);
    set(rec, 'predictionDistance', 0.002);
    // ground
    const groundBody = w.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(480, WORLD.floorY + 30));
    const groundCol = RAPIER.ColliderDesc.cuboid(480, 30)
      .setFriction(0.9).setRestitution(0);
    w.world.createCollider(groundCol, groundBody);
    return w;
  }

  addBrick(id: number, x: number, y: number, fixed: boolean): void {
    if (this.bodies.has(id)) this.remove(id);
    const desc = fixed
      ? RAPIER.RigidBodyDesc.fixed().setTranslation(x, y)
      : RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y)
          .setLinearDamping(BRICK.linDamp).setAngularDamping(BRICK.angDamp).setCanSleep(true);
    const body = this.world.createRigidBody(desc);
    const col = RAPIER.ColliderDesc.cuboid(8, 4)
      .setMass(BRICK.mass)
      .setFriction(BRICK.friction)
      .setRestitution(BRICK.restitution)
      .setCollisionGroups(0x00010001);
    const collider = this.world.createCollider(col, body);
    this.bodies.set(id, body);
    this.colliders.set(id, collider);
  }

  setFixed(id: number, fixed: boolean): void {
    const b = this.bodies.get(id); if (!b) return;
    if (fixed) {
      b.setBodyType(RAPIER.RigidBodyType.Fixed, false);
      b.setLinvel({ x: 0, y: 0 }, false);
      b.setAngvel(0, false);
    } else {
      b.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
      b.setLinvel({ x: 0, y: 0 }, true);
      b.setAngvel(0, true);
      b.wakeUp();
    }
  }

  isFixed(id: number): boolean {
    const b = this.bodies.get(id);
    return !!b && b.bodyType() === RAPIER.RigidBodyType.Fixed;
  }

  /** Unfreeze only the given bodies (unsupported bricks + rubble at wave start). */
  unfreezeOnly(ids: Iterable<number>): void {
    const sorted = [...new Set(ids)].sort((a, b) => a - b);
    for (const id of sorted) this.setFixed(id, false);
    if (sorted.length) this.world.step();
  }

  /** Unfreeze every body (BUILD -> WAVE). Caller runs one empty step after. */
  unfreezeAll(): void {
    const ids = [...this.bodies.keys()].sort((a, b) => a - b);
    for (const id of ids) this.setFixed(id, false);
    this.world.step();
  }

  setTranslation(id: number, x: number, y: number): void {
    const b = this.bodies.get(id); if (!b) return;
    b.setTranslation({ x, y }, false);
    b.setRotation(0, false);
    b.setLinvel({ x: 0, y: 0 }, false);
    b.setAngvel(0, false);
  }
  setPose(id: number, x: number, y: number, angle: number): void {
    const b = this.bodies.get(id); if (!b) return;
    b.setTranslation({ x, y }, false);
    b.setRotation(angle, false);
  }

  remove(id: number): void {
    const b = this.bodies.get(id);
    if (b) { this.world.removeRigidBody(b); this.bodies.delete(id); this.colliders.delete(id); }
  }

  clearAll(): void {
    for (const id of [...this.bodies.keys()]) this.remove(id);
    this.acc = 0;
  }

  step(dt: number): number {
    this.acc += Math.min(dt, 0.1);
    let steps = 0;
    while (this.acc >= TICK && steps < 5) {
      // terminal velocity clamp before each substep
      for (const body of this.bodies.values()) {
        if (body.bodyType() !== RAPIER.RigidBodyType.Dynamic) continue;
        const v = body.linvel();
        const vx = Math.max(-WORLD.terminalV, Math.min(WORLD.terminalV, v.x));
        const vy = Math.max(-WORLD.terminalV, Math.min(WORLD.terminalV, v.y));
        if (vx !== v.x || vy !== v.y) body.setLinvel({ x: vx, y: vy }, true);
      }
      this.world.timestep = TICK;
      this.world.step();
      this.acc -= TICK;
      steps++;
    }
    if (steps === 5) this.acc = 0;
    return steps;
  }

  states(): Map<number, BodyState> {
    const out = new Map<number, BodyState>();
    for (const [id, body] of this.bodies) {
      const t = body.translation();
      const v = body.linvel();
      out.set(id, { id, x: t.x, y: t.y, angle: body.rotation(), asleep: body.isSleeping(), vx: v.x, vy: v.y });
    }
    return out;
  }

  hasSupport(id: number): boolean {
    const all = this.states();
    const s = all.get(id);
    if (!s) return false;
    for (const [oid, o] of all) {
      if (oid === id) continue;
      if (Math.abs(o.x - s.x) < 16 && o.y > s.y && o.y - s.y <= 9) return true;
    }
    return s.y >= WORLD.floorY - 5;
  }

  destroy(): void {
    this.world.free();
    this.bodies.clear(); this.colliders.clear();
  }
}
