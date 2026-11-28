/**
 * Pure TypeScript SDOF mechanical vibrations solver (free damped & forced harmonic).
 * Zero React or DOM dependencies.
 */

export type VibrationDampingRegime =
  'undamped' | 'underdamped' | 'critically_damped' | 'overdamped';

export interface SdofFreeInput {
  massKg: number;
  stiffnessNm: number;
  dampingNsM: number;
  x0M: number;
  v0Ms: number;
  tEndS?: number;
  samples?: number;
}

export interface SdofFreePoint {
  t: number;
  x: number;
  v: number;
  kineticJ: number;
  potentialJ: number;
  totalEnergyJ: number;
}

export interface SdofFreeResult {
  omegaN: number;
  freqHz: number;
  periodS: number;
  criticalDamping: number;
  zeta: number;
  omegaD: number | null;
  logDecrement: number | null;
  regime: VibrationDampingRegime;
  trajectory: SdofFreePoint[];
}

export interface SdofForcedPoint {
  r: number;
  omega: number;
  magnification: number;
  phaseDeg: number;
  transmissibility: number;
}

export interface SdofForcedResult {
  omegaN: number;
  zeta: number;
  r: number;
  magnification: number;
  phaseDeg: number;
  transmissibility: number;
  staticDeflectionM: number;
  steadyAmplitudeM: number;
  resonantPeakR: number | null;
  resonantPeakMag: number | null;
  sweep: SdofForcedPoint[];
}

export function evaluateSdofFreeAt(
  t: number,
  massKg: number,
  stiffnessNm: number,
  dampingNsM: number,
  x0M: number,
  v0Ms: number,
): { x: number; v: number } {
  const wn = Math.sqrt(stiffnessNm / massKg);
  const cCrit = 2 * Math.sqrt(stiffnessNm * massKg);
  const zeta = Math.max(0, dampingNsM / cCrit);

  if (zeta <= 1e-6) {
    const x = x0M * Math.cos(wn * t) + (v0Ms / wn) * Math.sin(wn * t);
    const v = -x0M * wn * Math.sin(wn * t) + v0Ms * Math.cos(wn * t);
    return { x, v };
  }

  if (zeta < 1 - 1e-4) {
    const wd = wn * Math.sqrt(1 - zeta * zeta);
    const A = x0M;
    const B = (v0Ms + zeta * wn * x0M) / wd;
    const env = Math.exp(-zeta * wn * t);
    const cosT = Math.cos(wd * t);
    const sinT = Math.sin(wd * t);
    const x = env * (A * cosT + B * sinT);
    const v = env * ((B * wd - zeta * wn * A) * cosT - (A * wd + zeta * wn * B) * sinT);
    return { x, v };
  }

  if (zeta <= 1 + 1e-4) {
    const env = Math.exp(-wn * t);
    const c2 = v0Ms + wn * x0M;
    const x = env * (x0M + c2 * t);
    const v = env * (v0Ms - wn * c2 * t);
    return { x, v };
  }

  const sq = Math.sqrt(zeta * zeta - 1);
  const s1 = -zeta * wn + wn * sq;
  const s2 = -zeta * wn - wn * sq;
  const C1 = (v0Ms - s2 * x0M) / (s1 - s2);
  const C2 = (s1 * x0M - v0Ms) / (s1 - s2);
  const x = C1 * Math.exp(s1 * t) + C2 * Math.exp(s2 * t);
  const v = C1 * s1 * Math.exp(s1 * t) + C2 * s2 * Math.exp(s2 * t);
  return { x, v };
}

export function solveSdofFreeVibration(input: SdofFreeInput): SdofFreeResult {
  const m = Math.max(0.05, input.massKg);
  const k = Math.max(0.1, input.stiffnessNm);
  const c = Math.max(0, input.dampingNsM);
  const tEnd = input.tEndS ?? 10;
  const samples = input.samples ?? 240;

  const omegaN = Math.sqrt(k / m);
  const freqHz = omegaN / (2 * Math.PI);
  const periodS = (2 * Math.PI) / omegaN;
  const criticalDamping = 2 * Math.sqrt(k * m);
  const zeta = c / criticalDamping;

  const regime: VibrationDampingRegime =
    zeta <= 1e-4
      ? 'undamped'
      : zeta < 1 - 1e-3
        ? 'underdamped'
        : zeta <= 1 + 1e-3
          ? 'critically_damped'
          : 'overdamped';

  const omegaD = zeta < 1 ? omegaN * Math.sqrt(1 - zeta * zeta) : null;
  const logDecrement =
    zeta > 1e-4 && zeta < 1 ? (2 * Math.PI * zeta) / Math.sqrt(1 - zeta * zeta) : null;

  const trajectory: SdofFreePoint[] = [];
  for (let i = 0; i <= samples; i += 1) {
    const t = (i / samples) * tEnd;
    const { x, v } = evaluateSdofFreeAt(t, m, k, c, input.x0M, input.v0Ms);
    const kineticJ = 0.5 * m * v * v;
    const potentialJ = 0.5 * k * x * x;
    trajectory.push({
      t,
      x,
      v,
      kineticJ,
      potentialJ,
      totalEnergyJ: kineticJ + potentialJ,
    });
  }

  return {
    omegaN,
    freqHz,
    periodS,
    criticalDamping,
    zeta,
    omegaD,
    logDecrement,
    regime,
    trajectory,
  };
}

export function harmonicMagnification(r: number, zeta: number): number {
  const denom = Math.hypot(1 - r * r, 2 * zeta * r);
  return denom > 1e-9 ? 1 / denom : 1e6;
}

export function harmonicPhaseLagDeg(r: number, zeta: number): number {
  return (Math.atan2(2 * zeta * r, 1 - r * r) * 180) / Math.PI;
}

export function forceTransmissibility(r: number, zeta: number): number {
  const num = Math.hypot(1, 2 * zeta * r);
  const den = Math.hypot(1 - r * r, 2 * zeta * r);
  return den > 1e-9 ? num / den : 1e6;
}

export function solveSdofForcedVibration(
  massKg: number,
  stiffnessNm: number,
  zeta: number,
  excitationOmegaRadS: number,
  forceAmpN = 10,
): SdofForcedResult {
  const m = Math.max(0.05, massKg);
  const k = Math.max(0.1, stiffnessNm);
  const z = Math.max(0.005, zeta);
  const omegaN = Math.sqrt(k / m);
  const r = Math.max(0, excitationOmegaRadS) / omegaN;

  const magnification = harmonicMagnification(r, z);
  const phaseDeg = harmonicPhaseLagDeg(r, z);
  const transmissibility = forceTransmissibility(r, z);
  const staticDeflectionM = forceAmpN / k;
  const steadyAmplitudeM = staticDeflectionM * magnification;

  const resonantPeakR = z < Math.SQRT1_2 ? Math.sqrt(1 - 2 * z * z) : null;
  const resonantPeakMag = resonantPeakR !== null ? harmonicMagnification(resonantPeakR, z) : null;

  const sweep: SdofForcedPoint[] = [];
  for (let i = 0; i <= 180; i += 1) {
    const ri = (i / 180) * 3.0;
    sweep.push({
      r: ri,
      omega: ri * omegaN,
      magnification: Math.min(18, harmonicMagnification(ri, z)),
      phaseDeg: harmonicPhaseLagDeg(ri, z),
      transmissibility: Math.min(18, forceTransmissibility(ri, z)),
    });
  }

  return {
    omegaN,
    zeta: z,
    r,
    magnification,
    phaseDeg,
    transmissibility,
    staticDeflectionM,
    steadyAmplitudeM,
    resonantPeakR,
    resonantPeakMag,
    sweep,
  };
}
