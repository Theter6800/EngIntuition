import { describe, expect, it } from 'vitest';
import { solvePumpCavitation, waterVaporPressureKpa } from '../fluids/pumpCavitation';

describe('pumpCavitation — NPSH margin, suction drop cavitation & thermal vapour effect', () => {
  it('triggers cavitation exactly when local eye absolute pressure falls to liquid vapour pressure', () => {
    const safe = solvePumpCavitation(101.325, 2.5, 25, 1.0, 50, 35);
    expect(safe.cavitationRegime).toBe('safe');
    expect(safe.npshAvailableM).toBeGreaterThan(safe.npshRequiredM);
    expect(safe.impellerEyeMinAbsKpa).toBeGreaterThan(safe.vaporPressureKpa);

    // Lowering suction tank pressure at constant temperature drives eye pressure down to Pv -> cavitation
    const lowSuction = solvePumpCavitation(50, 2.5, 25, 1.0, 50, 35);
    expect(lowSuction.vaporPressureKpa).toBeCloseTo(safe.vaporPressureKpa, 5);
    expect(lowSuction.npshAvailableM).toBeLessThan(lowSuction.npshRequiredM);
    expect(lowSuction.cavitationRegime).toBe('cavitating');
    expect(lowSuction.impellerEyeMinAbsKpa).toBeLessThanOrEqual(lowSuction.vaporPressureKpa);
  });

  it('reduces NPSH_A monotonically with higher liquid temperature and higher suction lift', () => {
    const cold = solvePumpCavitation(101.325, 3.0, 20, 1.0, 50, 35);
    const hot = solvePumpCavitation(101.325, 3.0, 85, 1.0, 50, 35);

    expect(waterVaporPressureKpa(85)).toBeGreaterThan(50);
    expect(hot.npshAvailableM).toBeLessThan(cold.npshAvailableM);
    expect(hot.cavitationRegime).toBe('cavitating');

    const highLift = solvePumpCavitation(101.325, 7.8, 20, 1.0, 50, 35);
    expect(highLift.npshAvailableM).toBeLessThan(cold.npshAvailableM);
    expect(highLift.suctionLiftZM).toBeGreaterThan(highLift.maxAllowableSuctionLiftM);
  });
});
