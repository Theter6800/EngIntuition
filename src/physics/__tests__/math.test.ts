import { describe, expect, it } from 'vitest';
import { applyMatrix2x2, solveEigen2D } from '../math/eigen2d';
import { solveFourierSeries } from '../math/fourierSeries';
import { analyzeOdeStability, rk4AmplificationFactor } from '../math/odeStability';

describe('eigen2d — 2x2 matrix invariants & eigen-decomposition', () => {
  it('verifies A*v = lambda*v for symmetric & asymmetric matrices and complex rotation eigenvalues', () => {
    const sym = { a11: 3, a12: 1, a21: 1, a22: 3 };
    const res = solveEigen2D(sym);

    expect(res.hasRealEigenvalues).toBe(true);
    expect(res.lambda1Re).toBeCloseTo(4, 8);
    expect(res.lambda2Re).toBeCloseTo(2, 8);
    expect(res.lambda1Re + res.lambda2Re).toBeCloseTo(res.trace, 8);
    expect(res.lambda1Re * res.lambda2Re).toBeCloseTo(res.determinant, 8);

    const v1 = res.eigenvector1!;
    const av1 = applyMatrix2x2(sym, v1);
    expect(av1.x).toBeCloseTo(res.lambda1Re * v1.x, 8);
    expect(av1.y).toBeCloseTo(res.lambda1Re * v1.y, 8);

    // 90-deg rotation has pure imaginary eigenvalues +-j
    const rot = solveEigen2D({ a11: 0, a12: -1, a21: 1, a22: 0 });
    expect(rot.hasRealEigenvalues).toBe(false);
    expect(rot.lambda1Re).toBeCloseTo(0, 8);
    expect(rot.lambda1Im).toBeCloseTo(1, 8);
  });
});

describe('fourierSeries — orthogonality & Wilbraham–Gibbs overshoot', () => {
  it('converges smoothly for triangle wave and shows ~9% Gibbs overshoot on square wave', () => {
    const triLow = solveFourierSeries('triangle', 3);
    const triHigh = solveFourierSeries('triangle', 25);
    expect(triHigh.rmsError).toBeLessThan(triLow.rmsError * 0.2);

    const sq = solveFourierSeries('square', 35, 600);
    expect(sq.gibbsOvershootPct).toBeGreaterThan(7.5);
    expect(sq.gibbsOvershootPct).toBeLessThan(10.5);
  });
});

describe('odeStability — Euler vs RK4 stability boundaries', () => {
  it('detects Euler instability above lambda*dt > 2 while RK4 stays stable up to ~2.785', () => {
    const stableBoth = analyzeOdeStability({ odeId: 'decay', rateOrFreq: 2, dt: 0.5 }); // z = -1
    expect(stableBoth.eulerStable).toBe(true);
    expect(stableBoth.rk4Stable).toBe(true);

    const eulerBlowup = analyzeOdeStability({ odeId: 'decay', rateOrFreq: 2, dt: 1.2 }); // z = -2.4
    expect(eulerBlowup.eulerStable).toBe(false);
    expect(eulerBlowup.rk4Stable).toBe(true);

    // Pure harmonic oscillator: Forward Euler always unstable, RK4 stable for omega*dt < 2*sqrt(2)
    const osc = analyzeOdeStability({ odeId: 'oscillator', rateOrFreq: 2, dt: 0.2 });
    expect(osc.eulerStable).toBe(false);
    expect(osc.rk4Stable).toBe(true);
    expect(rk4AmplificationFactor(0, 2.8)).toBeLessThan(1.0);
    expect(rk4AmplificationFactor(0, 2.9)).toBeGreaterThan(1.0);
  });
});
