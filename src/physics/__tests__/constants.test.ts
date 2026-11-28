import { describe, expect, it } from 'vitest';
import {
  G0,
  GAMMA_AIR,
  MU_EARTH,
  P_STD,
  R_AIR_SPECIFIC,
  R_EARTH,
  R_UNIVERSAL,
  T_STD,
} from '../core/constants';

describe('Physical constants', () => {
  it('defines positive standard SI values for air and Earth', () => {
    expect(R_UNIVERSAL).toBeCloseTo(8.31446, 4);
    expect(R_AIR_SPECIFIC).toBeCloseTo(287.053, 2);
    expect(GAMMA_AIR).toBe(1.4);
    expect(G0).toBeCloseTo(9.80665, 5);
    expect(P_STD).toBe(101325);
    expect(T_STD).toBe(288.15);
    expect(MU_EARTH).toBeGreaterThan(3.98e14);
    expect(R_EARTH).toBe(6_371_000);
  });
});
