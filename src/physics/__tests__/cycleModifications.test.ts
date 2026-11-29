import { describe, expect, it } from 'vitest';
import { solveBraytonModified, solveRankineModified } from '../thermo/cycleModifications';

describe('cycleModifications — Brayton & Rankine reheat / regeneration / intercooling physics', () => {
  it('reproduces Brayton regeneration crossover at T2 = T4 and ICRR efficiency dominance', () => {
    const lowRpRegen = solveBraytonModified('regen', 4, 1400, 300, 0.9, 1.0);
    const lowRpSimple = solveBraytonModified('simple', 4, 1400, 300, 0.9, 1.0);
    const icrr = solveBraytonModified('icrr', 8, 1400, 300, 0.9, 1.0);

    // At low pressure ratio, T4 >> T2 so regeneration strictly boosts efficiency over simple Brayton
    expect(lowRpRegen.regenerationViable).toBe(true);
    expect(lowRpRegen.etaThermalPct).toBeGreaterThan(lowRpSimple.etaThermalPct);

    // Above crossover rp where T2 > T4, regeneration is not viable (tCombIn collapses to tCompOut)
    const highRp = solveBraytonModified('regen', 22, 1100, 300, 0.9, 1.0);
    expect(highRp.regenerationViable).toBe(false);
    expect(highRp.qRegenSavedKjKg).toBe(0);

    // Intercooling + Reheat + Regeneration outperforms simple cycle in both eta and w_net
    expect(icrr.etaThermalPct).toBeGreaterThan(icrr.simpleBaselineEtaPct);
    expect(icrr.wNetKjKg).toBeGreaterThan(icrr.simpleBaselineWNetKjKg);
  });

  it('reproduces Rankine reheat exhaust drying and OFWH regeneration efficiency boost vs net work drop', () => {
    const reheat = solveRankineModified('reheat', 10, 10, 1.0, 500, 1.0);
    const ofwh = solveRankineModified('regen-ofwh', 10, 10, 1.0, 500, 1.0);
    const combined = solveRankineModified('reheat-regen', 10, 10, 1.0, 500, 1.0);

    // Reheat strictly dries turbine exhaust (higher x_exit) and increases net specific work
    expect(reheat.xExit).toBeGreaterThan(reheat.simpleBaselineXExit);
    expect(reheat.wNetKjKg).toBeGreaterThan(reheat.simpleBaselineWNetKjKg);

    // Open Feedwater Heater increases mean T_add and thermal efficiency while reducing w_net per kg boiler steam
    expect(ofwh.bleedFractionY).toBeGreaterThan(0.1);
    expect(ofwh.bleedFractionY).toBeLessThan(0.35);
    expect(ofwh.meanTempHeatAddK).toBeGreaterThan(ofwh.simpleBaselineMeanTempK);
    expect(ofwh.etaThermalPct).toBeGreaterThan(ofwh.simpleBaselineEtaPct);
    expect(ofwh.wNetKjKg).toBeLessThan(ofwh.simpleBaselineWNetKjKg);

    // Combined Reheat + OFWH improves BOTH efficiency and exhaust dryness
    expect(combined.etaThermalPct).toBeGreaterThan(combined.simpleBaselineEtaPct);
    expect(combined.xExit).toBeGreaterThan(combined.simpleBaselineXExit);
  });
});
