import { ARCHER, CRUSH, SETTLE, TECH, TECH_COST } from '../config';
import type { StringKey } from '../i18n';
import type { StructureKind } from '../entities/brick';

export type TechId =
  | 'masonry' | 'quarry' | 'drill' | 'spikes'
  | 'oil' | 'heavy' | 'ballista' | 'mortar';
export type TechTier = 1 | 2 | 3;

export interface TechDef {
  id: TechId;
  tier: TechTier;
  cost: number;
  nameKey: StringKey;
  descKey: StringKey;
  /** structure this tech makes buildable */
  grants?: StructureKind;
}

export const TECHS: readonly TechDef[] = [
  { id: 'masonry', tier: 1, cost: TECH_COST.masonry, nameKey: 'tech_masonry', descKey: 'tech_masonry_d' },
  { id: 'quarry', tier: 1, cost: TECH_COST.quarry, nameKey: 'tech_quarry', descKey: 'tech_quarry_d' },
  { id: 'drill', tier: 1, cost: TECH_COST.drill, nameKey: 'tech_drill', descKey: 'tech_drill_d' },
  { id: 'spikes', tier: 2, cost: TECH_COST.spikes, nameKey: 'tech_spikes', descKey: 'tech_spikes_d' },
  { id: 'oil', tier: 2, cost: TECH_COST.oil, nameKey: 'tech_oil', descKey: 'tech_oil_d', grants: 'oil' },
  { id: 'heavy', tier: 2, cost: TECH_COST.heavy, nameKey: 'tech_heavy', descKey: 'tech_heavy_d' },
  { id: 'ballista', tier: 3, cost: TECH_COST.ballista, nameKey: 'tech_ballista', descKey: 'tech_ballista_d', grants: 'ballista' },
  { id: 'mortar', tier: 3, cost: TECH_COST.mortar, nameKey: 'tech_mortar', descKey: 'tech_mortar_d' },
];

export const TECH_BY_ID: Record<TechId, TechDef> = TECHS.reduce((acc, t) => {
  acc[t.id] = t; return acc;
}, {} as Record<TechId, TechDef>);

export type TechState = 'owned' | 'locked' | 'ready';

export function techState(id: TechId, techs: ReadonlySet<TechId>, waveIndex: number): TechState {
  if (techs.has(id)) return 'owned';
  const def = TECH_BY_ID[id];
  const gate = TECH.tierWave[def.tier];
  return waveIndex >= gate ? 'ready' : 'locked';
}

export function canBuy(id: TechId, techs: ReadonlySet<TechId>, waveIndex: number, materials: number): boolean {
  if (techState(id, techs, waveIndex) !== 'ready') return false;
  return materials >= TECH_BY_ID[id].cost;
}

/** Returns a new set; never mutates the input. */
export function buyTech(techs: ReadonlySet<TechId>, id: TechId): Set<TechId> {
  const next = new Set(techs);
  next.add(id);
  return next;
}

export interface TechEffects {
  brickHp: number;
  archerInterval: number;
  archerDamage: number;
  crushFactor: number;
  crushCap: number;
  settlePx: number;
  settleDeg: number;
  quarryBonus: number;
  /** mounted structures the player may build */
  mounted: StructureKind[];
  spikes: boolean;
}

export function effects(techs: ReadonlySet<TechId>): TechEffects {
  const has = (id: TechId): boolean => techs.has(id);
  return {
    brickHp: has('masonry') ? TECH.masonryBrickHp : 100,
    archerInterval: has('drill') ? TECH.drillInterval : ARCHER.interval,
    archerDamage: has('drill') ? TECH.drillDamage : ARCHER.damage,
    crushFactor: has('heavy') ? TECH.heavyFactor : CRUSH.factor,
    crushCap: has('heavy') ? TECH.heavyCap : CRUSH.cap,
    settlePx: has('mortar') ? TECH.mortarPx : SETTLE.maxOffsetPx,
    settleDeg: has('mortar') ? TECH.mortarDeg : SETTLE.maxAngleDeg,
    quarryBonus: has('quarry') ? TECH.quarryBonus : 0,
    mounted: [
      'archer',
      ...(has('oil') ? (['oil'] as StructureKind[]) : []),
      ...(has('ballista') ? (['ballista'] as StructureKind[]) : []),
    ],
    spikes: has('spikes'),
  };
}

export function techNames(techs: ReadonlySet<TechId>): string {
  return TECHS.filter(t => techs.has(t.id)).map(t => t.id).join(',');
}
