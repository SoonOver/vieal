import { ECONOMY } from '../config';
const MAX_MATERIALS = 999;
export class Economy {
  private m: number;
  constructor(initial: number) { this.m = Math.max(0, Math.min(MAX_MATERIALS, Math.floor(initial))); }
  get materials(): number { return this.m; }
  set materials(v: number) { this.m = Math.max(0, Math.min(MAX_MATERIALS, Math.floor(v))); }
  canAfford(n: number): boolean { return n >= 0 && this.m >= n; }
  spend(n: number): boolean {
    if (!this.canAfford(n)) return false;
    this.m -= Math.floor(n);
    return true;
  }
  refund(n: number): void { this.m = Math.min(MAX_MATERIALS, this.m + Math.max(0, Math.floor(n))); }
  /** Wave reward: 12 × waveNumber, plus any quarry bonus. */
  grantWave(waveNumber: number, bonus = 0): number {
    const gain = ECONOMY.perWave * Math.max(0, waveNumber) + Math.max(0, Math.floor(bonus));
    this.m = Math.min(MAX_MATERIALS, this.m + gain);
    return this.m;
  }
  repair(coreHp: number, maxHp: number): number {
    if (coreHp >= maxHp) return coreHp;
    if (!this.canAfford(ECONOMY.repairCost)) return coreHp;
    this.m -= ECONOMY.repairCost;
    return Math.min(maxHp, coreHp + ECONOMY.repairAmount);
  }
}
