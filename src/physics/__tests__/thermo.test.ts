import { describe, expect, it } from 'vitest';
import { solveEntropyExergy } from '../thermo/entropyExergy';
import { solveGasCycle } from '../thermo/gasCycles';
import { solveReversedCycle } from '../thermo/refrigerationHeatPump';

describe('Thermodynamics kernels', () => {
  it('reproduces Carnot, Otto, and ideal Brayton efficiency identities exactly', () => {
    const carnot = solveGasCycle('carnot', 8, 1200, 300, 1.4, 1.0);
    expect(carnot.etaCycle).toBeCloseTo(1 - 300 / 1200, 5);

    const otto = solveGasCycle('otto', 10, 1800, 300, 1.4, 1.0);
    expect(otto.etaCycle).toBeCloseTo(1 - Math.pow(10, 1 - 1.4), 5);
    expect(otto.wNetKjKg).toBeCloseTo(otto.qInKjKg - otto.qOutKjKg, 4);

    const brayton = solveGasCycle('brayton', 12, 1500, 300, 1.4, 1.0);
    expect(brayton.etaCycle).toBeCloseTo(1 - Math.pow(12, -(1.4 - 1) / 1.4), 5);
  });

  it('satisfies Gouy-Stodola exergy destruction X_dest = T0 * S_gen and Curzon-Ahlborn efficiency', () => {
    const res = solveEntropyExergy(1200, 300, 300, 0.5, 0.8);
    expect(res.exergyDestTotalKw).toBeCloseTo(300 * res.sGenTotalKwK, 6);
    expect(res.exergySourceKw).toBeCloseTo(res.wActualKw + res.exergyDestTotalKw, 4);
    expect(res.sGenTotalKwK).toBeGreaterThan(0);
    // Curzon-Ahlborn efficiency = 1 - sqrt(300/1200) = 0.5
    expect(res.etaCurzonAhlborn).toBeCloseTo(0.5, 5);
    expect(res.tCurzonOptimalK).toBeCloseTo(600, 4);
  });

  it('satisfies First-Law energy balance Q_H = Q_L + W_in and COP_HP = COP_R + 1', () => {
    const hp = solveReversedCycle('heatPump', 0, 25, 2.0, 0.5);
    expect(hp.qHotDeliveredKw).toBeCloseTo(hp.qColdExtractedKw + hp.wInputKw, 6);
    expect(hp.copCarnotHp).toBeCloseTo(hp.copCarnotRefrig + 1, 6);
    expect(hp.sGenKwK).toBeGreaterThan(0);
  });
});
