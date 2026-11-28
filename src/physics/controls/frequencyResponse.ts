/**
 * Pure TypeScript frequency-response, Bode plot, phase-unwrapping,
 * and Gain/Phase Margin solver.
 * Zero React or DOM dependencies.
 */

import { cAbs, cArg, complex, evalTransferFunction } from '../core/complex';
import { bisect } from '../core/rootFinding';

export interface TransferFunctionSpec {
  gain: number;
  numIntegrators: 0 | 1 | 2;
  realPoles: readonly number[]; // e.g. [-1, -2] means (s + 1)(s + 2)
  realZeros: readonly number[]; // e.g. [-3] means (s + 3)
  complexPolePair?: { wn: number; zeta: number } | null;
  delaySec?: number;
}

export interface BodePoint {
  omega: number;
  magLinear: number;
  magDb: number;
  phaseDeg: number; // unwrapped continuous phase
}

export interface StabilityMarginsResult {
  points: BodePoint[];
  gainCrossoverRadS: number | null;
  phaseMarginDeg: number | null;
  phaseCrossoverRadS: number | null;
  gainMarginLinear: number | null;
  gainMarginDb: number | null;
  closedLoopStableHint: 'stable' | 'marginal' | 'unstable' | 'indeterminate';
}

/**
 * Multiplies two descending-order polynomials.
 */
export function polyMul(a: readonly number[], b: readonly number[]): number[] {
  const out = new Array<number>(a.length + b.length - 1).fill(0);
  for (let i = 0; i < a.length; i += 1) {
    for (let j = 0; j < b.length; j += 1) {
      out[i + j] += a[i] * b[j];
    }
  }
  return out;
}

/**
 * Builds descending-order numerator & denominator polynomials from pole/zero specs.
 * Standard form: L(s) = K * prod(1 - s/z) or prod(s - z)?
 * Uses monic root convention: K * prod(s - z_i) / (s^m * prod(s - p_i) * (s^2 + 2*zeta*wn*s + wn^2))
 */
export function buildTransferPolynomials(spec: TransferFunctionSpec): {
  num: number[];
  den: number[];
} {
  let num = [spec.gain];
  for (const z of spec.realZeros) {
    num = polyMul(num, [1, -z]);
  }

  let den = [1];
  for (let i = 0; i < spec.numIntegrators; i += 1) {
    den = polyMul(den, [1, 0]);
  }
  for (const p of spec.realPoles) {
    den = polyMul(den, [1, -p]);
  }
  if (spec.complexPolePair) {
    const { wn, zeta } = spec.complexPolePair;
    den = polyMul(den, [1, 2 * zeta * wn, wn * wn]);
  }
  return { num, den };
}

export function computeBodeAndMargins(
  spec: TransferFunctionSpec,
  omegaMin = 0.05,
  omegaMax = 100,
  numPoints = 240,
): StabilityMarginsResult {
  const { num, den } = buildTransferPolynomials(spec);
  const delaySec = spec.delaySec ?? 0;

  const logMin = Math.log10(omegaMin);
  const logMax = Math.log10(omegaMax);

  const rawPoints: Array<{
    omega: number;
    magLinear: number;
    magDb: number;
    wrappedPhase: number;
  }> = [];

  for (let i = 0; i <= numPoints; i += 1) {
    const omega = Math.pow(10, logMin + (i / numPoints) * (logMax - logMin));
    const val = evalTransferFunction(num, den, complex(0, omega), delaySec);
    const magLinear = Math.max(1e-12, cAbs(val));
    const magDb = 20 * Math.log10(magLinear);
    const wrappedPhase = cArg(val);
    rawPoints.push({ omega, magLinear, magDb, wrappedPhase });
  }

  // Anchor initial low-frequency phase based on integrator count and DC sign
  // Evaluate DC sign excluding s^m factor
  let dcVal = spec.gain;
  for (const z of spec.realZeros) dcVal *= -z;
  let denDc = 1;
  for (const p of spec.realPoles) denDc *= -p;
  if (spec.complexPolePair) denDc *= spec.complexPolePair.wn * spec.complexPolePair.wn;
  const dcSign = dcVal / (denDc || 1);

  const expectedLowFreqDeg = -90 * spec.numIntegrators + (dcSign < 0 ? -180 : 0);
  const firstWrappedDeg = (rawPoints[0].wrappedPhase * 180) / Math.PI;
  const kShift = Math.round((expectedLowFreqDeg - firstWrappedDeg) / 360);
  let prevPhaseDeg = firstWrappedDeg + kShift * 360;

  const points: BodePoint[] = [
    {
      omega: rawPoints[0].omega,
      magLinear: rawPoints[0].magLinear,
      magDb: rawPoints[0].magDb,
      phaseDeg: prevPhaseDeg,
    },
  ];

  for (let i = 1; i < rawPoints.length; i += 1) {
    const curDeg = (rawPoints[i].wrappedPhase * 180) / Math.PI;
    // Shift curDeg by multiple of 360 to minimize jump from prevPhaseDeg
    let delta = curDeg - prevPhaseDeg;
    delta = ((((delta + 180) % 360) + 360) % 360) - 180;
    const unwrapped = prevPhaseDeg + delta;
    prevPhaseDeg = unwrapped;
    points.push({
      omega: rawPoints[i].omega,
      magLinear: rawPoints[i].magLinear,
      magDb: rawPoints[i].magDb,
      phaseDeg: unwrapped,
    });
  }

  // Helper to evaluate continuous phase near a point on grid
  const evalMagDb = (w: number) => {
    const v = evalTransferFunction(num, den, complex(0, w), delaySec);
    return 20 * Math.log10(Math.max(1e-12, cAbs(v)));
  };

  // Find gain crossover (first crossing of 0 dB)
  let gainCrossoverRadS: number | null = null;
  let phaseMarginDeg: number | null = null;
  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    if ((a.magDb >= 0 && b.magDb <= 0) || (a.magDb <= 0 && b.magDb >= 0)) {
      if (a.magDb === b.magDb) continue;
      const wGc = bisect(evalMagDb, a.omega, b.omega, { tol: 1e-8 }).root;
      const frac =
        (Math.log10(wGc) - Math.log10(a.omega)) / (Math.log10(b.omega) - Math.log10(a.omega));
      const phaseAtGc = a.phaseDeg + frac * (b.phaseDeg - a.phaseDeg);
      gainCrossoverRadS = wGc;
      phaseMarginDeg = 180 + phaseAtGc;
      break;
    }
  }

  // Find phase crossover (first crossing of -180 deg)
  let phaseCrossoverRadS: number | null = null;
  let gainMarginLinear: number | null = null;
  let gainMarginDb: number | null = null;
  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    if ((a.phaseDeg >= -180 && b.phaseDeg <= -180) || (a.phaseDeg <= -180 && b.phaseDeg >= -180)) {
      if (a.phaseDeg === b.phaseDeg) continue;
      const frac = (-180 - a.phaseDeg) / (b.phaseDeg - a.phaseDeg);
      const wPc = Math.pow(
        10,
        Math.log10(a.omega) + frac * (Math.log10(b.omega) - Math.log10(a.omega)),
      );
      const magAtPc = cAbs(evalTransferFunction(num, den, complex(0, wPc), delaySec));
      phaseCrossoverRadS = wPc;
      gainMarginLinear = magAtPc > 1e-12 ? 1 / magAtPc : Infinity;
      gainMarginDb = -20 * Math.log10(Math.max(1e-12, magAtPc));
      break;
    }
  }

  // Stability hint (for minimum-phase open-loop stable plants)
  const hasRhpPole = spec.realPoles.some((p) => p > 0);
  let closedLoopStableHint: StabilityMarginsResult['closedLoopStableHint'] = 'indeterminate';
  if (!hasRhpPole) {
    if (phaseMarginDeg !== null && gainMarginDb !== null) {
      if (Math.abs(phaseMarginDeg) < 0.5 || Math.abs(gainMarginDb) < 0.1) {
        closedLoopStableHint = 'marginal';
      } else if (phaseMarginDeg > 0 && gainMarginDb > 0) {
        closedLoopStableHint = 'stable';
      } else {
        closedLoopStableHint = 'unstable';
      }
    } else if (phaseMarginDeg !== null) {
      closedLoopStableHint = phaseMarginDeg > 0 ? 'stable' : 'unstable';
    } else if (gainMarginDb !== null) {
      closedLoopStableHint = gainMarginDb > 0 ? 'stable' : 'unstable';
    } else if (points.every((p) => p.magDb < 0)) {
      closedLoopStableHint = 'stable';
    }
  }

  return {
    points,
    gainCrossoverRadS,
    phaseMarginDeg,
    phaseCrossoverRadS,
    gainMarginLinear,
    gainMarginDb,
    closedLoopStableHint,
  };
}
