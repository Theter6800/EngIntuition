import { describe, expect, it } from 'vitest';
import { solveEoqAndQueue, solveGraphicalLp, solvePertCpm } from '../industrial/operationsResearch';
import {
  solveCastingAndRolling,
  solveMetrologyFits,
} from '../manufacturing/castingFormingMetrology';
import { solveFeCarbonDiagram, solveMerchantCutting } from '../manufacturing/materialsAndCutting';

describe('GATE ME Phase 3 Manufacturing, Materials & OR kernels', () => {
  it('computes exact Fe-Fe3C eutectoid Lever Rule fractions and Merchant cutting balance', () => {
    const eutectoid = solveFeCarbonDiagram(0.76, 650);
    expect(eutectoid.pearlitePct).toBeCloseTo(100, 1);

    const hypo = solveFeCarbonDiagram(0.4, 650);
    expect(hypo.proeutectoidPct + hypo.pearlitePct).toBeCloseTo(100, 5);
    expect(hypo.proeutectoidPhase).toBe('α-Ferrite');

    const cut = solveMerchantCutting(10, 25, 0.5, 90, 0.25);
    // R^2 = Fc^2 + Ft^2 = Fs^2 + Fn^2? Specifically R = sqrt(Fc^2 + Ft^2) = resultantForceN
    expect(Math.hypot(cut.cuttingForceFcN, cut.thrustForceFtN)).toBeCloseTo(cut.resultantForceN, 3);
    expect(Math.hypot(cut.frictionForceFN, cut.normalForceNN)).toBeCloseTo(cut.resultantForceN, 3);
  });

  it('orders Chvorinov solidification times Sphere > Cylinder > Cube and checks rolling draft', () => {
    const cast = solveCastingAndRolling(1000, 200, 0.1, 1.5);
    expect(cast.tSolidSphereMin).toBeGreaterThan(cast.tSolidCylinderMin);
    expect(cast.tSolidCylinderMin).toBeGreaterThan(cast.tSolidCubeMin);
    expect(cast.draftMaxMm).toBeCloseTo(0.1 * 0.1 * 200, 5); // 2.0 mm >= 1.5 mm
    expect(cast.canBiteWithoutPush).toBe(true);

    const clear = solveMetrologyFits(50, 25, -25, 16);
    expect(clear.fitType).toBe('Clearance Fit');
    expect(clear.minClearanceUm).toBeCloseTo(9, 4);
  });

  it('solves graphical LP vertices, PERT/CPM critical path, EOQ crossover, and M/M/1 queue', () => {
    const lp = solveGraphicalLp(40, 30, 100, 80, 60);
    // Optimal of max 40x1+30x2 subject to 2x1+x2<=100, x1+2x2<=80, x1+x2<=60 => (40,20) => 2200
    expect(lp.optX1).toBeCloseTo(40, 4);
    expect(lp.optX2).toBeCloseTo(20, 4);
    expect(lp.optZ).toBeCloseTo(2200, 4);

    const pert = solvePertCpm(4, 6, 5, 2, 18.5);
    expect(pert.criticalPathIds).toContain('A');
    expect(pert.criticalPathIds).toContain('F');
    expect(pert.probOnTimePct).toBeGreaterThan(50);

    const or = solveEoqAndQueue(2000, 50, 2, 4, 5);
    // EOQ = sqrt(2*2000*50 / 2) = sqrt(100000) = 316.2277; rho = 0.8 -> Lq = 0.64 / 0.2 = 3.2
    expect(or.eoqUnits).toBeCloseTo(Math.sqrt(100000), 3);
    expect(or.lqEntities).toBeCloseTo(3.2, 4);
  });
});
