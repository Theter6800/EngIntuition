import { describe, expect, it } from 'vitest';
import {
  solveEulerTurbomachine,
  solveHydrostaticsStability,
} from '../fluids/hydrostaticsAndMachines';
import { solveOttoDieselDual } from '../thermo/ottoDieselDual';
import { solveRankineCycle, solveVcrAndPsychro } from '../thermo/rankineVcr';

describe('GATE ME Phase 1 Thermal & Fluid Machines kernels', () => {
  it('reverses Otto vs Diesel vs Dual efficiency ranking between same-r and same-Pmax constraints', () => {
    const sameR = solveOttoDieselDual('sameCompression', 12, 1000);
    expect(sameR.otto.etaThermal).toBeGreaterThan(sameR.dual.etaThermal);
    expect(sameR.dual.etaThermal).toBeGreaterThan(sameR.diesel.etaThermal);

    const sameP = solveOttoDieselDual('samePeakPressure', 8, 900);
    expect(sameP.otto.pMaxBar).toBeCloseTo(sameP.diesel.pMaxBar, 0);
    expect(sameP.otto.pMaxBar).toBeCloseTo(sameP.dual.pMaxBar, 0);
    expect(sameP.diesel.etaThermal).toBeGreaterThan(sameP.dual.etaThermal);
    expect(sameP.dual.etaThermal).toBeGreaterThan(sameP.otto.etaThermal);
  });

  it('computes Rankine cycle dryness, low pump back-work ratio, and VCR throttling COP', () => {
    const rankine = solveRankineCycle(8, 10, 500, 1.0);
    expect(rankine.backWorkRatio).toBeLessThan(0.025);
    expect(rankine.etaThermal).toBeGreaterThan(0.35);
    expect(rankine.etaThermal).toBeLessThan(rankine.etaCarnot);

    const vcr = solveVcrAndPsychro(-10, 40, 4, 4, 25, 55);
    expect(vcr.h4KjKg).toBeCloseTo(vcr.h3KjKg, 6);
    expect(vcr.copRefrig).toBeLessThan(vcr.copCarnot);
    expect(vcr.dewPointC).toBeLessThan(25);
  });

  it('solves hydrostatic y_cp > y_bar, barge GM stability, and Euler turbomachine head curves', () => {
    const hydro = solveHydrostaticsStability(2.0, 90, 1.0, 6.0, 2.0, 1.8);
    expect(hydro.yCpM).toBeGreaterThan(hydro.yBarM);
    // KB = 1.0, BM = 36 / (12*2) = 1.5, KG = 1.8 -> GM = 0.7 m > 0
    expect(hydro.gmHeightM).toBeCloseTo(0.7, 5);
    expect(hydro.isStableBarge).toBe(true);

    const pumpBack = solveEulerTurbomachine(0.15, 0.025, 1450, 0.04, 30);
    const pumpFwd = solveEulerTurbomachine(0.15, 0.025, 1450, 0.04, 120);
    expect(pumpBack.bladeType).toBe('backward');
    expect(pumpBack.degreeOfReaction).toBeGreaterThan(0.5);
    expect(pumpFwd.eulerHeadM).toBeGreaterThan(pumpBack.eulerHeadM);
  });
});
