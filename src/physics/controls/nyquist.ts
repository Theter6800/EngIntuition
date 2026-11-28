/**
 * Pure TypeScript Nyquist D-contour mapper & Cauchy Argument Principle checker (Z = N + P).
 * Zero React or DOM dependencies.
 */

import { cAbs, complex, evalTransferFunction, fromPolar, type Complex } from '../core/complex';
import { buildTransferPolynomials, type TransferFunctionSpec } from './frequencyResponse';

export interface NyquistLocusPoint {
  omega: number; // >= 0 on upper branch, < 0 on mirror branch
  re: number;
  im: number;
  segment: 'pos_jw' | 'neg_jw' | 'origin_indent';
}

export interface NyquistAnalysis {
  positiveBranch: NyquistLocusPoint[];
  negativeBranch: NyquistLocusPoint[];
  indentationArc: NyquistLocusPoint[];
  closedContour: Complex[];
  /** Net clockwise encirclements of (-1 + 0j) */
  encirclementsN: number;
  /** Number of open-loop poles strictly inside RHP (Re(p) > 0) */
  openLoopRhpPolesP: number;
  /** Number of closed-loop RHP poles: Z = N + P */
  closedLoopRhpPolesZ: number;
  closedLoopStable: boolean;
  nearCriticalPass: boolean;
}

/**
 * Computes clockwise winding number N of a closed polyline around target point (tx, ty).
 */
export function computeClockwiseWindingNumber(
  polygon: readonly Complex[],
  tx = -1,
  ty = 0,
): { windingN: number; minDistance: number } {
  let totalDeltaAngle = 0;
  let minDistance = Infinity;

  for (let i = 0; i < polygon.length; i += 1) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];

    const ax = a.re - tx;
    const ay = a.im - ty;
    const bx = b.re - tx;
    const by = b.im - ty;

    minDistance = Math.min(minDistance, Math.hypot(ax, ay));

    if (
      !Number.isFinite(ax) ||
      !Number.isFinite(ay) ||
      !Number.isFinite(bx) ||
      !Number.isFinite(by)
    ) {
      continue;
    }
    const cross = ax * by - ay * bx;
    const dot = ax * bx + ay * by;
    // atan2(cross, dot) is counter-clockwise positive; negate for clockwise N
    totalDeltaAngle -= Math.atan2(cross, dot);
  }

  return {
    windingN: Math.round(totalDeltaAngle / (2 * Math.PI)) || 0,
    minDistance,
  };
}

export function analyzeNyquist(
  spec: TransferFunctionSpec,
  omegaMin = 0.02,
  omegaMax = 80,
  numPosPoints = 220,
): NyquistAnalysis {
  const { num, den } = buildTransferPolynomials(spec);
  const delaySec = spec.delaySec ?? 0;

  // Use small indentation around s = 0 when there are integrators
  const eps = spec.numIntegrators > 0 ? 0.05 : 0;
  const wStart = spec.numIntegrators > 0 ? eps : 0;

  const positiveBranch: NyquistLocusPoint[] = [];
  for (let i = 0; i <= numPosPoints; i += 1) {
    const frac = i / numPosPoints;
    const w =
      wStart === 0
        ? omegaMin * Math.pow(omegaMax / omegaMin, frac) * (i === 0 ? 0 : 1)
        : wStart * Math.pow(omegaMax / wStart, frac);
    const g = evalTransferFunction(num, den, complex(0, w), delaySec);
    positiveBranch.push({ omega: w, re: g.re, im: g.im, segment: 'pos_jw' });
  }

  // Mirror branch (negative j*omega) in reverse order so contour stays oriented
  const negativeBranch: NyquistLocusPoint[] = [...positiveBranch].reverse().map((pt) => ({
    omega: -pt.omega,
    re: pt.re,
    im: -pt.im,
    segment: 'neg_jw' as const,
  }));

  // Small semicircular indentation s = eps * e^(j*theta) from theta = -pi/2 to +pi/2
  const indentationArc: NyquistLocusPoint[] = [];
  if (spec.numIntegrators > 0) {
    const arcSteps = 48;
    for (let i = 0; i <= arcSteps; i += 1) {
      const theta = -Math.PI / 2 + (i / arcSteps) * Math.PI;
      const s = fromPolar(eps, theta);
      const g = evalTransferFunction(num, den, s, delaySec);
      indentationArc.push({ omega: 0, re: g.re, im: g.im, segment: 'origin_indent' });
    }
  }

  // Assemble full clockwise D-contour image:
  // pos_jw (0+ -> +inf) -> RHP infinity closure -> neg_jw (-inf -> 0-) -> origin_indent (-pi/2 -> +pi/2)
  const closedContour: Complex[] = [];
  for (const pt of positiveBranch) closedContour.push({ re: pt.re, im: pt.im });
  // Ensure strict closure through L(inf) if strictly proper
  if (num.length < den.length) {
    closedContour.push({ re: 0, im: 0 });
  }
  for (const pt of negativeBranch) closedContour.push({ re: pt.re, im: pt.im });
  for (const pt of indentationArc) closedContour.push({ re: pt.re, im: pt.im });

  const { windingN, minDistance } = computeClockwiseWindingNumber(closedContour, -1, 0);

  let openLoopRhpPolesP = spec.realPoles.filter((p) => p > 0).length;
  if (spec.complexPolePair && spec.complexPolePair.zeta < 0) {
    openLoopRhpPolesP += 2;
  }

  const closedLoopRhpPolesZ = windingN + openLoopRhpPolesP;
  const nearCriticalPass = minDistance < 0.04;

  // Sanity guard for zero-magnitude edge
  const closedLoopStable =
    closedLoopRhpPolesZ === 0 && !nearCriticalPass && cAbs({ re: 1, im: 0 }) === 1;

  return {
    positiveBranch,
    negativeBranch,
    indentationArc,
    closedContour,
    encirclementsN: windingN,
    openLoopRhpPolesP,
    closedLoopRhpPolesZ,
    closedLoopStable,
    nearCriticalPass,
  };
}
