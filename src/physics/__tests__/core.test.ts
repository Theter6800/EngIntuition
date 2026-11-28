import { describe, expect, it } from 'vitest';
import {
  cAbs,
  cAdd,
  cArg,
  cDiv,
  cExp,
  cMul,
  complex,
  cSub,
  evalPolynomial,
  evalTransferFunction,
  fromPolar,
} from '../core/complex';
import { integrateRK4, integrateRK45 } from '../core/ode';
import { bisect, brentSolve, newtonRaphson } from '../core/rootFinding';

describe('rootFinding', () => {
  it('solves transcendental equation cos(x) - x = 0 with brentSolve and bisect', () => {
    const fn = (x: number) => Math.cos(x) - x;
    const expectedDottie = 0.7390851332151607;

    const brent = brentSolve(fn, 0, 1, { tol: 1e-12 });
    expect(brent.converged).toBe(true);
    expect(brent.root).toBeCloseTo(expectedDottie, 10);

    const bis = bisect(fn, 0, 1, { tol: 1e-10 });
    expect(bis.converged).toBe(true);
    expect(bis.root).toBeCloseTo(expectedDottie, 9);
  });

  it('solves cubic equation with newtonRaphson and falls back safely when bracketed', () => {
    const fn = (x: number) => x * x * x - 2 * x - 5;
    const dfn = (x: number) => 3 * x * x - 2;
    const res = newtonRaphson(fn, dfn, 2, { tol: 1e-12, bracket: [1, 3] });
    expect(res.converged).toBe(true);
    expect(res.root).toBeCloseTo(2.0945514815423265, 10);
  });

  it('throws on invalid bracket with same sign', () => {
    expect(() => brentSolve((x) => x * x + 1, -1, 1)).toThrow();
  });
});

describe('ode integrators', () => {
  it('integrates undamped harmonic oscillator accurately with RK4 and RK45', () => {
    const omega = 2;
    // y = [x, v], x' = v, v' = -omega^2 * x
    const deriv = (_t: number, y: readonly number[]) => [y[1], -omega * omega * y[0]];
    const tEnd = 2 * Math.PI;

    const traj4 = integrateRK4(deriv, 0, tEnd, [1, 0], { dt: 0.01 });
    const last4 = traj4.y[traj4.y.length - 1];
    expect(last4[0]).toBeCloseTo(Math.cos(omega * tEnd), 5);
    expect(last4[1]).toBeCloseTo(-omega * Math.sin(omega * tEnd), 5);

    const traj45 = integrateRK45(deriv, 0, tEnd, [1, 0], { rtol: 1e-8, atol: 1e-10 });
    const last45 = traj45.y[traj45.y.length - 1];
    expect(last45[0]).toBeCloseTo(1, 6);
    expect(last45[1]).toBeCloseTo(0, 6);
  });

  it('matches analytical exponential decay', () => {
    const traj = integrateRK45((_t, y) => [-0.5 * y[0]], 0, 4, [10], { rtol: 1e-8, atol: 1e-10 });
    const finalY = traj.y[traj.y.length - 1][0];
    expect(finalY).toBeCloseTo(10 * Math.exp(-2), 6);
  });
});

describe('complex arithmetic & transfer function evaluator', () => {
  it('performs basic complex operations and Euler identity', () => {
    const a = complex(3, 4);
    const b = complex(1, -2);
    expect(cAbs(a)).toBe(5);
    expect(cAdd(a, b)).toEqual({ re: 4, im: 2 });
    expect(cSub(a, b)).toEqual({ re: 2, im: 6 });
    expect(cMul(a, b)).toEqual({ re: 11, im: -2 });
    const q = cDiv(a, b);
    expect(q.re).toBeCloseTo(-1, 10);
    expect(q.im).toBeCloseTo(2, 10);

    const euler = cExp(complex(0, Math.PI));
    expect(euler.re).toBeCloseTo(-1, 12);
    expect(euler.im).toBeCloseTo(0, 12);

    const p = fromPolar(2, Math.PI / 3);
    expect(cArg(p)).toBeCloseTo(Math.PI / 3, 12);
  });

  it('evaluates polynomials and transfer functions at s = j*omega', () => {
    // G(s) = 1 / (s + 1) at s = j*1 => 0.5 - 0.5j
    const poly = evalPolynomial([1, 2, 3], complex(2, 0)); // 2^2 + 2*2 + 3 = 11
    expect(poly).toEqual({ re: 11, im: 0 });

    const g = evalTransferFunction([1], [1, 1], complex(0, 1));
    expect(g.re).toBeCloseTo(0.5, 12);
    expect(g.im).toBeCloseTo(-0.5, 12);
  });
});
