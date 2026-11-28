/**
 * Pure TypeScript numerical ODE stability and error analyzer (Forward Euler vs. RK4).
 * Zero React or DOM dependencies.
 */

import { cAbs, cAdd, cDiv, cMul, complex } from '../core/complex';
import { rk4Step } from '../core/ode';

export type OdeBenchmarkId = 'decay' | 'oscillator';

export interface OdeStabilityInput {
  odeId: OdeBenchmarkId;
  rateOrFreq: number; // lambda for y'=-lambda*y OR omega for y''+omega^2*y=0
  dt: number;
  tEnd?: number;
}

export interface OdeComparisonPoint {
  t: number;
  exact: number;
  euler: number;
  rk4: number;
}

export interface OdeStabilityResult {
  zMag: number;
  eulerAmplification: number;
  rk4Amplification: number;
  eulerStable: boolean;
  rk4Stable: boolean;
  eulerMaxAbsError: number;
  rk4MaxAbsError: number;
  series: OdeComparisonPoint[];
}

export function rk4AmplificationFactor(zRe: number, zIm: number): number {
  const z = complex(zRe, zIm);
  const z2 = cMul(z, z);
  const z3 = cMul(z2, z);
  const z4 = cMul(z3, z);

  const term = cAdd(
    cAdd(complex(1, 0), z),
    cAdd(cDiv(z2, complex(2, 0)), cAdd(cDiv(z3, complex(6, 0)), cDiv(z4, complex(24, 0)))),
  );
  return cAbs(term);
}

export function analyzeOdeStability(input: OdeStabilityInput): OdeStabilityResult {
  const k = Math.max(0.2, input.rateOrFreq);
  const dt = Math.max(0.02, input.dt);
  const tEnd = input.tEnd ?? 8.0;
  const steps = Math.max(1, Math.round(tEnd / dt));

  const zRe = input.odeId === 'decay' ? -k * dt : 0;
  const zIm = input.odeId === 'oscillator' ? k * dt : 0;

  const eulerAmplification = Math.hypot(1 + zRe, zIm);
  const rk4Amplification = rk4AmplificationFactor(zRe, zIm);
  const eulerStable = eulerAmplification <= 1 + 1e-9;
  const rk4Stable = rk4Amplification <= 1 + 1e-9;

  const deriv =
    input.odeId === 'decay'
      ? (_t: number, y: readonly number[]) => [-k * y[0]]
      : (_t: number, y: readonly number[]) => [y[1], -k * k * y[0]];

  let yEuler = input.odeId === 'decay' ? [1] : [1, 0];
  let yRk4 = input.odeId === 'decay' ? [1] : [1, 0];

  const series: OdeComparisonPoint[] = [];
  let eulerMaxAbsError = 0;
  let rk4MaxAbsError = 0;

  for (let i = 0; i <= steps; i += 1) {
    const t = i * dt;
    const exact = input.odeId === 'decay' ? Math.exp(-k * t) : Math.cos(k * t);

    const eVal = Math.max(-8, Math.min(8, yEuler[0]));
    const rVal = Math.max(-8, Math.min(8, yRk4[0]));

    eulerMaxAbsError = Math.max(eulerMaxAbsError, Math.abs(yEuler[0] - exact));
    rk4MaxAbsError = Math.max(rk4MaxAbsError, Math.abs(yRk4[0] - exact));

    series.push({ t, exact, euler: eVal, rk4: rVal });

    if (i < steps) {
      const dyE = deriv(t, yEuler);
      yEuler = yEuler.map((v, idx) => v + dt * dyE[idx]);
      yRk4 = rk4Step(deriv, t, yRk4, dt);
    }
  }

  return {
    zMag: Math.hypot(zRe, zIm),
    eulerAmplification,
    rk4Amplification,
    eulerStable,
    rk4Stable,
    eulerMaxAbsError,
    rk4MaxAbsError,
    series,
  };
}
