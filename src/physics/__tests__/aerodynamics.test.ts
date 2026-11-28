import { describe, expect, it } from 'vitest';
import { solveLiftingLine } from '../aerodynamics/liftingLine';
import { solvePotentialFlow } from '../aerodynamics/potentialFlow';
import { solveThinAirfoil } from '../aerodynamics/thinAirfoil';

describe('Aerodynamics kernels', () => {
  it('reproduces symmetric thin airfoil lift slope 2*pi and zero quarter-chord moment', () => {
    const sym = solveThinAirfoil(0, 4, 12, 5.0, 0);
    expect(sym.alphaZeroLiftDeg).toBeCloseTo(0, 4);
    expect(sym.cmQuarterChord).toBeCloseTo(0, 4);
    expect(sym.cl).toBeCloseTo(2 * Math.PI * ((5 * Math.PI) / 180), 3);
    expect(sym.xCpFrac).toBeCloseTo(0.25, 3);

    // NACA 2412 benchmark: zero-lift AoA ~ -2.08 deg, negative Cm,c/4
    const naca2412 = solveThinAirfoil(2, 4, 12, 0, 0);
    expect(naca2412.alphaZeroLiftDeg).toBeCloseTo(-2.08, 1);
    expect(naca2412.cmQuarterChord).toBeCloseTo(-0.053, 2);

    // Prandtl-Glauert scales lift by 1 / sqrt(1 - M^2)
    const comp = solveThinAirfoil(0, 4, 12, 5.0, 0.6);
    expect(comp.betaPG).toBeCloseTo(0.8, 6);
    expect(comp.cl).toBeCloseTo(sym.cl / 0.8, 3);
  });

  it('tracks stagnation point migration on spinning cylinder and enforces Kutta on Joukowsky airfoil', () => {
    const cylZero = solvePotentialFlow('cylinder', 20, 0, 0, 12, 0);
    expect(cylZero.cl).toBeCloseTo(0, 6);
    expect(cylZero.stagnationCount).toBe(2);

    // At critical spin ratio gammaRatio = 1, stagnation points coalesce at bottom (0, -R)
    const cylCrit = solvePotentialFlow('cylinder', 20, 0, 0, 12, 1.0);
    expect(cylCrit.stagnationPoints[0].y).toBeCloseTo(-1, 3);
    expect(cylCrit.liftPerSpanNpm).toBeGreaterThan(0);

    // Joukowsky airfoil at Kutta condition satisfies Kutta-Joukowsky lift and finite TE pressure
    const airfoilKutta = solvePotentialFlow('airfoil', 30, 5, 2, 12, 1.0);
    expect(airfoilKutta.cl).toBeGreaterThan(0.5);
    const tePoint = airfoilKutta.cpPlot[airfoilKutta.cpPlot.length - 1];
    expect(Math.abs(tePoint.cpUpper - tePoint.cpLower)).toBeLessThan(0.25);
  });

  it('reproduces exact Prandtl elliptic wing lift slope and Oswald efficiency e = 1', () => {
    const elliptic = solveLiftingLine('elliptic', 8, 1, 6, 0, 0.018);
    expect(elliptic.oswaldEfficiency).toBeCloseTo(1.0, 3);
    expect(elliptic.inducedDragFactorDelta).toBeCloseTo(0, 3);
    expect(elliptic.liftSlopePerRad).toBeCloseTo((2 * Math.PI) / (1 + 2 / 8), 2);
    expect(elliptic.cdInduced).toBeCloseTo(
      (elliptic.cl * elliptic.cl) / (Math.PI * 8 * elliptic.oswaldEfficiency),
      4,
    );

    // Rectangular wing (taperRatio = 1) is less efficient than elliptic (e < 1)
    const rect = solveLiftingLine('tapered', 8, 1.0, 6, 0, 0.018);
    expect(rect.oswaldEfficiency).toBeLessThan(0.97);
    expect(rect.oswaldEfficiency).toBeGreaterThan(0.9);
  });
});
