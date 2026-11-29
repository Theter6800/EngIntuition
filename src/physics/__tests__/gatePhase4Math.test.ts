import { describe, expect, it } from 'vitest';
import {
  solveNumericalMethods,
  solveProbabilityDistribution,
  solveVectorFieldCalculus,
} from '../math/gateMath';

describe('GATE ME Phase 4 Engineering Mathematics kernels', () => {
  it('verifies Gauss flux and Stokes circulation on radial source, solid rotation, and free vortex', () => {
    const rad = solveVectorFieldCalculus('radialSource', 2, 1.5);
    expect(rad.divergence).toBeCloseTo(4, 5);
    expect(rad.fluxIntegral).toBeCloseTo(4 * Math.PI * 1.5 * 1.5, 1);
    expect(rad.circulationIntegral).toBeCloseTo(0, 5);

    const rot = solveVectorFieldCalculus('solidRotation', 1.5, 1.2);
    expect(rot.curlZ).toBeCloseTo(3.0, 5);
    expect(rot.circulationIntegral).toBeCloseTo(3.0 * Math.PI * 1.2 * 1.2, 1);
    expect(rot.fluxIntegral).toBeCloseTo(0, 5);

    // Free vortex has zero curl locally yet nonzero circulation 2*pi*k enclosing origin!
    const vortex = solveVectorFieldCalculus('freeVortex', 2, 1.0);
    expect(vortex.curlZ).toBeCloseTo(0, 5);
    expect(vortex.circulationIntegral).toBeCloseTo(2 * Math.PI * 2, 2);
  });

  it('converges Newton-Raphson on cubics and yields exact Simpson 1/3 integration for degree <= 3', () => {
    const nm = solveNumericalMethods('cubicWellBehaved', 2.5, 4);
    expect(nm.rootConverged).toBe(true);
    expect(nm.rootEst).toBeCloseTo(2.094551, 4);
    // Simpson's 1/3 rule is exact (zero error!) on cubic polynomials regardless of panel count
    expect(nm.simpsonError).toBeLessThan(1e-10);
    expect(nm.trapError).toBeGreaterThan(nm.simpsonError);
  });

  it('evaluates exact Normal CDF, Poisson mean=variance, and Binomial probabilities', () => {
    const norm = solveProbabilityDistribution('normal', 100, 15, 100);
    expect(norm.pLessEqual).toBeCloseTo(0.5, 4);

    const pois = solveProbabilityDistribution('poisson', 4, 1, 3);
    expect(pois.mean).toBeCloseTo(pois.variance, 5);
    expect(pois.pLessEqual + pois.pGreater).toBeCloseTo(1.0, 4);

    const bin = solveProbabilityDistribution('binomial', 10, 0.5, 5);
    expect(bin.mean).toBeCloseTo(5, 5);
    expect(bin.variance).toBeCloseTo(2.5, 5);
  });
});
