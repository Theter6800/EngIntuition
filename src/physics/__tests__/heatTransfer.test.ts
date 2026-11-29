import { describe, expect, it } from 'vitest';
import { solveCriticalInsulation } from '../heatTransfer/conduction';
import { solveFinsAndLumped } from '../heatTransfer/finsAndLumped';
import { solveHeatExchanger } from '../heatTransfer/heatExchangers';
import { solveRadiationShields } from '../heatTransfer/radiation';

describe('Heat Transfer kernels', () => {
  it('computes exact cylinder critical radius k/h and shows peak heat loss at r_crit', () => {
    const res = solveCriticalInsulation('cylinder', 4, 4, 0.2, 10, 80, 20);
    // r_crit = k/h = 0.2 / 10 = 0.02 m = 20 mm; since r_outer = 8 mm < 20 mm, heat loss increases!
    expect(res.rCritMm).toBeCloseTo(20, 4);
    expect(res.heatIncreasesWithInsulation).toBe(true);
    expect(res.qAtCritical).toBeGreaterThan(res.qInsulated);
    expect(res.qInsulated).toBeGreaterThan(res.qBare);
  });

  it('satisfies insulated-tip fin efficiency and Biot lumped capacitance threshold', () => {
    const fin = solveFinsAndLumped('insulated', 80, 4, 200, 25, 140, 25);
    expect(fin.finEfficiency).toBeCloseTo(Math.tanh(fin.mL) / fin.mL, 4);
    expect(fin.biotNumber).toBeLessThan(0.1);
    expect(fin.isLumpedValid).toBe(true);
  });

  it('matches Heat Exchanger epsilon-NTU Q_actual and UA*LMTD identically', () => {
    const hx = solveHeatExchanger('counterflow', 2500, 1800, 2000, 150, 30);
    expect(hx.qActualW).toBeCloseTo(hx.uaWK * hx.lmtdC, 1);
    expect(hx.effectiveness).toBeGreaterThan(
      solveHeatExchanger('parallel', 2500, 1800, 2000, 150, 30).effectiveness,
    );
  });

  it('enforces exact 1 / (N + 1) radiation shield reduction for equal emissivities', () => {
    const rad = solveRadiationShields('parallelPlates', 1000, 400, 0.8, 0.8, 0.8, 3);
    expect(rad.shieldFactor).toBeCloseTo(1 / 4, 5);
    expect(rad.wienPeak1Um).toBeCloseTo(2.8978, 3);
  });
});
