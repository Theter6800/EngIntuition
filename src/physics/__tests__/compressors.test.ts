import { describe, expect, it } from 'vitest';
import { R_AIR_SPECIFIC } from '../core/constants';
import { solveCompressor } from '../thermo/compressors';

describe('compressors — ATD reciprocating, intercooled, Roots, vane & dynamic physics', () => {
  it('proves increasing clearance reduces volumetric efficiency while ideal specific work (kJ/kg) is unchanged', () => {
    const lowClearance = solveCompressor('reciprocating-single', 100, 6, 300, 1.3, 2, 2.0);
    const highClearance = solveCompressor('reciprocating-single', 100, 6, 300, 1.3, 12, 2.0);

    // Volumetric efficiency drops strictly with c: eta_v = 1 + c - c * rp^(1/n)
    const expectedLowEta = (1 + 0.02 - 0.02 * Math.pow(6, 1 / 1.3)) * 100;
    const expectedHighEta = (1 + 0.12 - 0.12 * Math.pow(6, 1 / 1.3)) * 100;
    expect(lowClearance.volumetricEfficiencyPct!).toBeCloseTo(expectedLowEta, 4);
    expect(highClearance.volumetricEfficiencyPct!).toBeCloseTo(expectedHighEta, 4);
    expect(highClearance.volumetricEfficiencyPct!).toBeLessThan(
      lowClearance.volumetricEfficiencyPct!,
    );

    // Specific work per unit mass delivered MUST be identical regardless of clearance ratio c
    expect(highClearance.specificWorkKjKg).toBeCloseTo(lowClearance.specificWorkKjKg, 6);
    // Cycle work per revolution drops proportionally with delivered mass
    expect(highClearance.indicatedWorkCycleJ).toBeLessThan(lowClearance.indicatedWorkCycleJ);
  });

  it('shows two-stage perfect intercooling saves work and beats single-stage volumetric efficiency', () => {
    const single = solveCompressor('reciprocating-single', 100, 9, 300, 1.3, 5, 2.0);
    const twoStage = solveCompressor('reciprocating-two-stage', 100, 9, 300, 1.3, 5, 2.0);

    expect(twoStage.intermediatePressureKpa).toBeCloseTo(300, 5); // sqrt(100 * 900)
    expect(twoStage.specificWorkKjKg).toBeLessThan(single.specificWorkKjKg);
    expect(twoStage.specificWorkKjKg).toBeGreaterThan(twoStage.isothermalWorkKjKg);
    expect(twoStage.volumetricEfficiencyPct!).toBeGreaterThan(single.volumetricEfficiencyPct!);
  });

  it('orders Roots > Vane > Reversible Single-Stage work at identical pressure ratio', () => {
    const roots = solveCompressor('roots-blower', 100, 3, 300, 1.3, 5, 2.0);
    const vane = solveCompressor('vane-blower', 100, 3, 300, 1.3, 5, 2.0);
    const poly = solveCompressor('reciprocating-single', 100, 3, 300, 1.3, 5, 2.0);

    expect(roots.specificWorkKjKg).toBeCloseTo((R_AIR_SPECIFIC / 1000) * 300 * (3 - 1), 3);
    expect(roots.specificWorkKjKg).toBeGreaterThan(vane.specificWorkKjKg);
    expect(vane.specificWorkKjKg).toBeGreaterThan(poly.specificWorkKjKg);
    expect(roots.efficiencyPct).toBeLessThan(85);
  });
});
