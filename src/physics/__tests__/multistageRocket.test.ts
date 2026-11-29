import { describe, expect, it } from 'vitest';
import { G0 } from '../core/constants';
import { solveMultistageMassTable, solveMultistageRocket } from '../propulsion/multistageRocket';

describe('multistageRocket — Tsiolkovsky staging & mass-fraction physics', () => {
  it('strictly beats equivalent SSTO mass at identical m0, payload, and structural ratio epsilon', () => {
    const twoStage = solveMultistageRocket(2, 400, 10, 0.09, 0.72, 310, 360);
    const threeStage = solveMultistageRocket(3, 400, 10, 0.09, 0.65, 310, 360);

    expect(twoStage.totalDeltaVKms).toBeGreaterThan(twoStage.sstoDeltaVKms);
    expect(twoStage.stagingGainKms).toBeGreaterThan(1.5);
    expect(threeStage.totalDeltaVKms).toBeGreaterThan(twoStage.totalDeltaVKms);
    expect(twoStage.reachesLeoIdeal).toBe(true);
  });

  it('obeys exact Tsiolkovsky equation stage by stage and respects SSTO zero-payload ceiling', () => {
    const oneStage = solveMultistageRocket(1, 300, 10, 0.1, 1.0, 320, 320);
    const expectedSsto = (320 * G0 * Math.log(300 / (290 * 0.1 + 10))) / 1000;
    expect(oneStage.totalDeltaVKms).toBeCloseTo(expectedSsto, 5);
    expect(oneStage.totalDeltaVKms).toBeLessThan(oneStage.theoreticalSstoZeroPayloadMaxKms);

    const twoSt = solveMultistageRocket(2, 400, 10, 0.1, 0.75, 300, 350);
    const st1 = twoSt.stages[0];
    const st2 = twoSt.stages[1];
    // After Stage 1 burnout, Stage 1 structure MUST be subtracted from Stage 2 initial mass
    expect(st2.initialMassAtIgnitionT).toBeCloseTo(
      st1.burnoutMassBeforeSepT - st1.structureMassT,
      5,
    );
  });

  it('locates an interior optimal Stage-1 mass split rather than boundary extremes', () => {
    const res = solveMultistageRocket(2, 450, 12, 0.09, 0.72, 310, 365);
    expect(res.optimalStage1Share2Stage).toBeGreaterThan(0.5);
    expect(res.optimalStage1Share2Stage).toBeLessThan(0.9);
    expect(res.maxPossible2StageDeltaVKms).toBeGreaterThanOrEqual(res.totalDeltaVKms - 1e-6);
  });

  it('solves explicit component mass tables with non-uniform stage structural fractions', () => {
    // Textbook 6,000 kg vehicle: S1 (3000p/1000s), S2 (1000p/500s), Payload 500 kg, ve = 3000 m/s
    const tableRes = solveMultistageMassTable(
      [
        { propellantMassT: 3.0, structureMassT: 1.0, veMs: 3000 },
        { propellantMassT: 1.0, structureMassT: 0.5, veMs: 3000 },
      ],
      0.5,
    );

    expect(tableRes.stages[0].initialMassAtIgnitionT).toBeCloseTo(6.0, 5);
    expect(tableRes.stages[0].burnoutMassBeforeSepT).toBeCloseTo(3.0, 5);
    expect(tableRes.stages[0].massRatio).toBeCloseTo(2.0, 5);
    expect(tableRes.stages[0].stageStructuralRatioEps).toBeCloseTo(0.25, 5);

    expect(tableRes.stages[1].initialMassAtIgnitionT).toBeCloseTo(2.0, 5);
    expect(tableRes.stages[1].burnoutMassBeforeSepT).toBeCloseTo(1.0, 5);
    expect(tableRes.stages[1].massRatio).toBeCloseTo(2.0, 5);
    expect(tableRes.stages[1].stageStructuralRatioEps).toBeCloseTo(1 / 3, 5);

    expect(tableRes.totalDeltaVKms).toBeCloseTo((3000 * Math.log(4)) / 1000, 5);
    expect(tableRes.sstoDeltaVKms).toBeCloseTo((3000 * Math.log(3)) / 1000, 5);
  });
});
