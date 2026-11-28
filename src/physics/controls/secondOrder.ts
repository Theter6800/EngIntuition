/**
 * Pure TypeScript canonical second-order LTI system solver.
 * G(s) = K * wn^2 / (s^2 + 2 * zeta * wn * s + wn^2)
 * Zero React or DOM dependencies.
 */

import type { Complex } from '../core/complex';

export type DampingRegime = 'undamped' | 'underdamped' | 'critically_damped' | 'overdamped';

export interface SecondOrderPoint {
  t: number;
  y: number;
  xVel: number;
}

export interface SecondOrderAnalysis {
  zeta: number;
  wn: number;
  gain: number;
  regime: DampingRegime;
  poles: [Complex, Complex];
  wd: number | null; // damped natural frequency [rad/s] when 0 <= zeta < 1
  overshootPct: number;
  peakTimeS: number | null;
  settlingTime2PctS: number | null;
  riseTime10to90S: number | null;
  steadyState: number;
  trajectory: SecondOrderPoint[];
}

export function classifyDamping(zeta: number): DampingRegime {
  if (zeta <= 1e-4) return 'undamped';
  if (zeta < 1 - 1e-3) return 'underdamped';
  if (zeta <= 1 + 1e-3) return 'critically_damped';
  return 'overdamped';
}

export function evaluateSecondOrderStep(
  t: number,
  zeta: number,
  wn: number,
  gain = 1,
): { y: number; dyDt: number } {
  const z = Math.max(0, zeta);
  if (t <= 0) return { y: 0, dyDt: 0 };

  if (z <= 1e-6) {
    const y = gain * (1 - Math.cos(wn * t));
    const dyDt = gain * wn * Math.sin(wn * t);
    return { y, dyDt };
  }

  if (z < 1 - 1e-4) {
    const sq = Math.sqrt(1 - z * z);
    const wd = wn * sq;
    const env = Math.exp(-z * wn * t);
    const cosTerm = Math.cos(wd * t);
    const sinTerm = Math.sin(wd * t);
    const y = gain * (1 - env * (cosTerm + (z / sq) * sinTerm));
    const dyDt = gain * ((wn / sq) * env * sinTerm);
    return { y, dyDt };
  }

  if (z <= 1 + 1e-4) {
    const env = Math.exp(-wn * t);
    const y = gain * (1 - env * (1 + wn * t));
    const dyDt = gain * wn * wn * t * env;
    return { y, dyDt };
  }

  // Overdamped: two distinct negative real poles
  const sq = Math.sqrt(z * z - 1);
  const s1 = -z * wn + wn * sq;
  const s2 = -z * wn - wn * sq;
  const denom = s1 - s2;
  const y = gain * (1 + (s2 * Math.exp(s1 * t) - s1 * Math.exp(s2 * t)) / denom);
  const dyDt = gain * ((s1 * s2 * (Math.exp(s1 * t) - Math.exp(s2 * t))) / denom);
  return { y, dyDt };
}

export function analyzeSecondOrderSystem(
  zeta: number,
  wn: number,
  gain = 1,
  tEnd = 10,
  samples = 240,
): SecondOrderAnalysis {
  const z = Math.max(0, zeta);
  const regime = classifyDamping(z);

  let poles: [Complex, Complex];
  let wd: number | null = null;

  if (z < 1) {
    wd = wn * Math.sqrt(1 - z * z);
    const sigma = -z * wn;
    poles = [
      { re: sigma, im: wd },
      { re: sigma, im: -wd },
    ];
  } else {
    const sq = Math.sqrt(Math.max(0, z * z - 1));
    poles = [
      { re: -z * wn + wn * sq, im: 0 },
      { re: -z * wn - wn * sq, im: 0 },
    ];
  }

  const overshootPct =
    z < 1 - 1e-4 ? (z <= 1e-6 ? 100 : 100 * Math.exp((-Math.PI * z) / Math.sqrt(1 - z * z))) : 0;

  const peakTimeS = z < 1 - 1e-4 && wd && wd > 0 ? Math.PI / wd : null;

  const trajectory: SecondOrderPoint[] = [];
  for (let i = 0; i <= samples; i += 1) {
    const t = (i / samples) * tEnd;
    const { y, dyDt } = evaluateSecondOrderStep(t, z, wn, gain);
    trajectory.push({ t, y, xVel: dyDt });
  }

  // Compute numerical 10%-90% rise time & 2% settling time on dense curve
  let t10: number | null = null;
  let t90: number | null = null;
  const denseCount = 600;
  const scanWindow = Math.max(tEnd, z > 0.05 ? 8 / (z * wn) : tEnd);
  let settlingTime2PctS: number | null = null;

  if (z > 1e-4) {
    let lastOutside = 0;
    for (let i = 0; i <= denseCount; i += 1) {
      const t = (i / denseCount) * scanWindow;
      const { y } = evaluateSecondOrderStep(t, z, wn, gain);
      const norm = gain !== 0 ? y / gain : 0;
      if (t10 === null && norm >= 0.1) t10 = t;
      if (t90 === null && norm >= 0.9) t90 = t;
      if (Math.abs(norm - 1) > 0.02) {
        lastOutside = t;
      }
    }
    settlingTime2PctS = lastOutside;
  } else {
    // Undamped: measure first rise to 90%
    for (let i = 0; i <= denseCount; i += 1) {
      const t = (i / denseCount) * tEnd;
      const { y } = evaluateSecondOrderStep(t, z, wn, gain);
      const norm = gain !== 0 ? y / gain : 0;
      if (t10 === null && norm >= 0.1) t10 = t;
      if (t90 === null && norm >= 0.9) {
        t90 = t;
        break;
      }
    }
  }

  const riseTime10to90S = t10 !== null && t90 !== null ? Math.max(0, t90 - t10) : null;

  return {
    zeta: z,
    wn,
    gain,
    regime,
    poles,
    wd,
    overshootPct,
    peakTimeS,
    settlingTime2PctS,
    riseTime10to90S,
    steadyState: gain,
    trajectory,
  };
}
