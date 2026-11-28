/**
 * Pure TypeScript 2-body Keplerian orbital mechanics solver.
 * Zero React or DOM dependencies.
 */

import { MU_EARTH, R_EARTH } from '../core/constants';

export type ConicType = 'circular' | 'elliptical' | 'parabolic' | 'hyperbolic';

export interface CelestialBodyPreset {
  id: 'earth' | 'moon' | 'mars';
  name: string;
  mu: number; // GM [m^3 / s^2]
  radiusM: number; // [m]
  atmosphereTopM: number;
}

export const CELESTIAL_BODIES: Record<CelestialBodyPreset['id'], CelestialBodyPreset> = {
  earth: {
    id: 'earth',
    name: 'Earth',
    mu: MU_EARTH,
    radiusM: R_EARTH,
    atmosphereTopM: 100_000,
  },
  moon: {
    id: 'moon',
    name: 'Moon',
    mu: 4.9048695e12,
    radiusM: 1_737_400,
    atmosphereTopM: 0,
  },
  mars: {
    id: 'mars',
    name: 'Mars',
    mu: 4.282837e13,
    radiusM: 3_389_500,
    atmosphereTopM: 80_000,
  },
};

export interface OrbitPoint {
  xM: number;
  yM: number;
  rM: number;
  nuRad: number;
}

export interface OrbitSolution {
  conicType: ConicType;
  suborbital: boolean;
  eccentricity: number;
  semiMajorAxisM: number; // Infinity for parabolic
  semiLatusRectumM: number;
  periapsisRadiusM: number;
  apoapsisRadiusM: number | null; // null if parabolic/hyperbolic
  specificEnergyJkg: number;
  specificAngularMomentum: number;
  periodSeconds: number | null;
  burnPointSpeedMs: number;
  circularSpeedAtBurnMs: number;
  escapeSpeedAtBurnMs: number;
  periapsisSpeedMs: number;
  apoapsisSpeedMs: number | null;
  vInfinityMs: number | null;
  trajectoryPoints: OrbitPoint[];
}

export interface HohmannTransferResult {
  r1M: number;
  r2M: number;
  deltaV1Ms: number;
  deltaV2Ms: number;
  totalDeltaVMs: number;
  transferTimeSeconds: number;
  transferEccentricity: number;
}

/**
 * Solves Kepler's equation M = E - e sin(E) for eccentric anomaly E [rad] (0 <= e < 1).
 */
export function solveEllipticKepler(meanAnomalyRad: number, e: number): number {
  const M = ((meanAnomalyRad % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  let E = e < 0.8 ? M : Math.PI;
  for (let i = 0; i < 30; i += 1) {
    const f = E - e * Math.sin(E) - M;
    const fp = 1 - e * Math.cos(E);
    const dE = f / fp;
    E -= dE;
    if (Math.abs(dE) < 1e-11) break;
  }
  return E;
}

/**
 * Solves hyperbolic Kepler's equation Mh = e sinh(H) - H for H (e > 1).
 */
export function solveHyperbolicKepler(meanAnomalyHyp: number, e: number): number {
  let H = Math.asinh(meanAnomalyHyp / e);
  for (let i = 0; i < 40; i += 1) {
    const f = e * Math.sinh(H) - H - meanAnomalyHyp;
    const fp = e * Math.cosh(H) - 1;
    const dH = f / fp;
    H -= dH;
    if (Math.abs(dH) < 1e-11) break;
  }
  return H;
}

/**
 * Computes orbit resulting from a tangential impulse deltaV [m/s] applied from a circular
 * reference orbit at altitude burnAltKm above the central body.
 */
export function solveOrbitFromBurn(
  burnAltKm: number,
  deltaVMs: number,
  body: CelestialBodyPreset = CELESTIAL_BODIES.earth,
  samples = 180,
): OrbitSolution {
  const r0 = body.radiusM + Math.max(50_000, burnAltKm * 1000);
  const vCirc = Math.sqrt(body.mu / r0);
  const vEsc = Math.sqrt((2 * body.mu) / r0);
  const v0 = Math.max(100, vCirc + deltaVMs);

  const h = r0 * v0;
  const p = (h * h) / body.mu;
  const eps = 0.5 * v0 * v0 - body.mu / r0;

  // Radial velocity at burn point is zero, so burn point is an apsis:
  // periapsis if v0 >= vCirc, apoapsis if v0 < vCirc
  const rawE = Math.abs((r0 * v0 * v0) / body.mu - 1);
  const eccentricity = rawE < 1e-6 ? 0 : rawE;

  let conicType: ConicType;
  if (eccentricity < 0.004) conicType = 'circular';
  else if (eccentricity < 0.996) conicType = 'elliptical';
  else if (eccentricity <= 1.004) conicType = 'parabolic';
  else conicType = 'hyperbolic';

  const isClosed = eccentricity < 0.996;
  const semiMajorAxisM = Math.abs(eps) > 1e-3 ? -body.mu / (2 * eps) : Number.POSITIVE_INFINITY;

  let periapsisRadiusM: number;
  let apoapsisRadiusM: number | null;
  let periapsisSpeedMs: number;
  let apoapsisSpeedMs: number | null;
  let periapsisIsAtZero = true;

  if (v0 >= vCirc) {
    periapsisRadiusM = r0;
    periapsisSpeedMs = v0;
    periapsisIsAtZero = true;
    apoapsisRadiusM = isClosed ? p / (1 - eccentricity) : null;
    apoapsisSpeedMs = apoapsisRadiusM ? h / apoapsisRadiusM : null;
  } else {
    apoapsisRadiusM = r0;
    apoapsisSpeedMs = v0;
    periapsisIsAtZero = false;
    periapsisRadiusM = p / (1 + eccentricity);
    periapsisSpeedMs = h / periapsisRadiusM;
  }

  const periodSeconds =
    isClosed && Number.isFinite(semiMajorAxisM)
      ? 2 * Math.PI * Math.sqrt(Math.pow(semiMajorAxisM, 3) / body.mu)
      : null;

  const vInfinityMs = eps > 0 ? Math.sqrt(2 * eps) : null;
  const suborbital = periapsisRadiusM < body.radiusM + body.atmosphereTopM;

  // Sample conic curve in orbital plane; keep burn point on +X axis
  const trajectoryPoints: OrbitPoint[] = [];
  const rotOffset = periapsisIsAtZero ? 0 : Math.PI;

  if (isClosed) {
    for (let i = 0; i <= samples; i += 1) {
      const nu = (i / samples) * 2 * Math.PI;
      const r = p / (1 + eccentricity * Math.cos(nu));
      const angle = nu + rotOffset;
      trajectoryPoints.push({
        xM: r * Math.cos(angle),
        yM: r * Math.sin(angle),
        rM: r,
        nuRad: nu,
      });
    }
  } else {
    // Open trajectory: clamp asymptote strictly inside nu_inf
    const cosLimit = -1 / Math.max(1.0001, eccentricity);
    const nuAsymp = Math.acos(Math.max(-0.999, Math.min(1, cosLimit)));
    const nuMax = Math.min(nuAsymp * 0.88, Math.PI * 0.82);
    for (let i = 0; i <= samples; i += 1) {
      const nu = -nuMax + (i / samples) * (2 * nuMax);
      const r = p / (1 + eccentricity * Math.cos(nu));
      if (r > r0 * 12) continue;
      trajectoryPoints.push({
        xM: r * Math.cos(nu),
        yM: r * Math.sin(nu),
        rM: r,
        nuRad: nu,
      });
    }
  }

  return {
    conicType,
    suborbital,
    eccentricity,
    semiMajorAxisM,
    semiLatusRectumM: p,
    periapsisRadiusM,
    apoapsisRadiusM,
    specificEnergyJkg: eps,
    specificAngularMomentum: h,
    periodSeconds,
    burnPointSpeedMs: v0,
    circularSpeedAtBurnMs: vCirc,
    escapeSpeedAtBurnMs: vEsc,
    periapsisSpeedMs,
    apoapsisSpeedMs,
    vInfinityMs,
    trajectoryPoints,
  };
}

/**
 * Evaluates spacecraft orbital state at normalized phase u in [0, 1] along the orbit.
 */
export function sampleSpacecraftState(
  orbit: OrbitSolution,
  phaseU: number,
  body: CelestialBodyPreset = CELESTIAL_BODIES.earth,
  burnAtPeriapsis = true,
): { xM: number; yM: number; rM: number; speedMs: number } {
  const e = orbit.eccentricity;
  const p = orbit.semiLatusRectumM;

  if (e < 0.996) {
    const M = (((phaseU % 1) + 1) % 1) * 2 * Math.PI;
    const E = solveEllipticKepler(M, e);
    const nu =
      2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E / 2), Math.sqrt(1 - e) * Math.cos(E / 2));
    const r = p / (1 + e * Math.cos(nu));
    const angle = nu + (burnAtPeriapsis ? 0 : Math.PI);
    const speedMs = Math.sqrt(body.mu * (2 / r - 1 / orbit.semiMajorAxisM));
    return {
      xM: r * Math.cos(angle),
      yM: r * Math.sin(angle),
      rM: r,
      speedMs,
    };
  }

  // Open trajectory: sweep along sampled points
  const pts = orbit.trajectoryPoints;
  if (pts.length === 0) {
    return {
      xM: orbit.periapsisRadiusM,
      yM: 0,
      rM: orbit.periapsisRadiusM,
      speedMs: orbit.periapsisSpeedMs,
    };
  }
  const idx = Math.min(
    pts.length - 1,
    Math.max(0, Math.floor((((phaseU % 1) + 1) % 1) * (pts.length - 1))),
  );
  const pt = pts[idx];
  const speedMs = Math.sqrt(Math.max(0, 2 * (orbit.specificEnergyJkg + body.mu / pt.rM)));
  return { xM: pt.xM, yM: pt.yM, rM: pt.rM, speedMs };
}

export function solveHohmannTransfer(
  r1M: number,
  r2M: number,
  mu = MU_EARTH,
): HohmannTransferResult {
  const aTx = 0.5 * (r1M + r2M);
  const v1 = Math.sqrt(mu / r1M);
  const v2 = Math.sqrt(mu / r2M);
  const vTx1 = Math.sqrt(mu * (2 / r1M - 1 / aTx));
  const vTx2 = Math.sqrt(mu * (2 / r2M - 1 / aTx));

  const deltaV1Ms = Math.abs(vTx1 - v1);
  const deltaV2Ms = Math.abs(v2 - vTx2);
  return {
    r1M,
    r2M,
    deltaV1Ms,
    deltaV2Ms,
    totalDeltaVMs: deltaV1Ms + deltaV2Ms,
    transferTimeSeconds: Math.PI * Math.sqrt(Math.pow(aTx, 3) / mu),
    transferEccentricity: Math.abs(r2M - r1M) / (r1M + r2M),
  };
}
