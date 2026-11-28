/**
 * Pure TypeScript 2-DOF coupled oscillator & tuned mass damper solver.
 * Zero React or DOM dependencies.
 */

import { cAbs, cDiv, complex } from '../core/complex';

export interface TwoDofInput {
  m1Kg: number;
  m2Kg: number;
  k1Nm: number;
  kcNm: number;
  k2Nm: number; // Set k2 = 0 for a Tuned Mass Damper (TMD) on m1
  x1Init?: number;
  x2Init?: number;
  absorberDampingRatio?: number;
}

export interface TwoDofFrfPoint {
  omega: number;
  amp1Normalized: number; // |X1 / (F1/k1)|
  amp2Normalized: number;
}

export interface TwoDofTimePoint {
  t: number;
  x1: number;
  x2: number;
}

export interface TwoDofResult {
  omega1: number;
  omega2: number;
  freq1Hz: number;
  freq2Hz: number;
  /** Mode 1 shape normalized to phi1 = 1 (in-phase) */
  mode1Phi2: number;
  /** Mode 2 shape normalized to phi1 = 1 (out-of-phase) */
  mode2Phi2: number;
  /** Tuned absorber anti-resonance frequency sqrt((kc + k2)/m2) */
  antiResonanceOmega: number;
  frf: TwoDofFrfPoint[];
  freeResponse: TwoDofTimePoint[];
}

export function solveTwoDofSystem(input: TwoDofInput, tEnd = 14, timeSamples = 260): TwoDofResult {
  const m1 = Math.max(0.1, input.m1Kg);
  const m2 = Math.max(0.05, input.m2Kg);
  const k1 = Math.max(1, input.k1Nm);
  const kc = Math.max(0.5, input.kcNm);
  const k2 = Math.max(0, input.k2Nm);

  const k11 = k1 + kc;
  const k22 = k2 + kc;

  // Solve m1*m2*lambda^2 - (m1*k22 + m2*k11)*lambda + (k11*k22 - kc^2) = 0
  const a = m1 * m2;
  const b = -(m1 * k22 + m2 * k11);
  const c = k11 * k22 - kc * kc;
  const disc = Math.sqrt(Math.max(0, b * b - 4 * a * c));

  const lambda1 = Math.max(1e-6, (-b - disc) / (2 * a));
  const lambda2 = Math.max(lambda1, (-b + disc) / (2 * a));

  const omega1 = Math.sqrt(lambda1);
  const omega2 = Math.sqrt(lambda2);

  // Mode shapes normalized with phi1 = 1: (k11 - m1*lambda)*1 - kc*phi2 = 0
  const mode1Phi2 = (k11 - m1 * lambda1) / kc;
  const mode2Phi2 = (k11 - m1 * lambda2) / kc;

  const antiResonanceOmega = Math.sqrt(k22 / m2);

  // Frequency response under F1 on mass 1 with light structural/absorber damping
  const zetaAbs = input.absorberDampingRatio ?? 0.03;
  const c2 = 2 * zetaAbs * Math.sqrt(k22 * m2);
  const c1 = 0.02 * Math.sqrt(k11 * m1);

  const omegaMax = Math.max(omega2 * 1.6, antiResonanceOmega * 1.8, 12);
  const frf: TwoDofFrfPoint[] = [];
  const fStatic = 1 / k1;

  for (let i = 0; i <= 200; i += 1) {
    const w = 0.05 + (i / 200) * (omegaMax - 0.05);
    const z11 = complex(k11 - m1 * w * w, w * (c1 + c2));
    const z22 = complex(k22 - m2 * w * w, w * c2);
    const z12 = complex(-kc, -w * c2);

    // det = z11*z22 - z12^2
    const det = {
      re: z11.re * z22.re - z11.im * z22.im - (z12.re * z12.re - z12.im * z12.im),
      im: z11.re * z22.im + z11.im * z22.re - 2 * z12.re * z12.im,
    };

    const x1Complex = cDiv(z22, det);
    const x2Complex = cDiv({ re: -z12.re, im: -z12.im }, det);

    frf.push({
      omega: w,
      amp1Normalized: Math.min(18, cAbs(x1Complex) / fStatic),
      amp2Normalized: Math.min(18, cAbs(x2Complex) / fStatic),
    });
  }

  // Exact undamped modal superposition free response for initial displacements (v1=v2=0)
  const x10 = input.x1Init ?? 1;
  const x20 = input.x2Init ?? 0;
  // Solve [1, 1; mode1Phi2, mode2Phi2] * [q1; q2] = [x10; x20]
  const detPhi = mode2Phi2 - mode1Phi2;
  const q1 = Math.abs(detPhi) > 1e-9 ? (mode2Phi2 * x10 - x20) / detPhi : 0.5 * x10;
  const q2 = Math.abs(detPhi) > 1e-9 ? (-mode1Phi2 * x10 + x20) / detPhi : 0.5 * x10;

  const freeResponse: TwoDofTimePoint[] = [];
  for (let i = 0; i <= timeSamples; i += 1) {
    const t = (i / timeSamples) * tEnd;
    const c1t = q1 * Math.cos(omega1 * t);
    const c2t = q2 * Math.cos(omega2 * t);
    freeResponse.push({
      t,
      x1: c1t + c2t,
      x2: mode1Phi2 * c1t + mode2Phi2 * c2t,
    });
  }

  return {
    omega1,
    omega2,
    freq1Hz: omega1 / (2 * Math.PI),
    freq2Hz: omega2 / (2 * Math.PI),
    mode1Phi2,
    mode2Phi2,
    antiResonanceOmega,
    frf,
    freeResponse,
  };
}
