/**
 * Deterministic seeded PRNG (Mulberry32 + FNV-1a string hash)
 * Enables reproducible GENESIS world generation and CHRONOS simulation replay.
 */

export function hashSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export class SeededRng {
  private state: number;

  constructor(seed: string | number) {
    this.state = typeof seed === 'number' ? seed >>> 0 : hashSeed(seed);
  }

  /** Returns float in [0, 1) */
  next(): number {
    this.state += 0x6d2b79f5;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Returns integer in [min, max] inclusive */
  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }

  shuffle<T>(arr: readonly T[]): T[] {
    const out = [...arr];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  id(prefix: string): string {
    const n = Math.floor(this.next() * 0xfffffff)
      .toString(16)
      .padStart(7, '0');
    return `${prefix}_${n}`;
  }

  ipPrivate(): string {
    return `192.0.2.${this.int(10, 240)}`; // RFC 5737 reserved documentation IP block
  }

  ipExternal(): string {
    return `198.51.100.${this.int(12, 245)}`; // RFC 5737 reserved documentation IP block
  }
}

export function deterministicStateHash(input: string): string {
  const h1 = hashSeed(input).toString(16).padStart(8, '0');
  const h2 = hashSeed(input.split('').reverse().join('')).toString(16).padStart(8, '0');
  return `${h1}${h2}`;
}
