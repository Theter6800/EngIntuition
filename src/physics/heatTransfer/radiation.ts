export type EnclosureType = 'parallelPlates' | 'concentricCylinders' | 'concentricSpheres';

export interface ShieldCurvePoint {
  shieldsN: number;
  qFluxWm2: number;
  reductionPct: number;
}

export interface RadiationResult {
  enclosure: EnclosureType;
  t1K: number;
  t2K: number;
  eps1: number;
  eps2: number;
  epsShield: number;
  radiusRatio: number; // r1 / r2 for concentric geometries
  nShields: number;
  qUnshieldedWm2: number;
  qShieldedWm2: number;
  shieldFactor: number;
  shieldTempsK: number[];
  rTotalNoShield: number;
  rTotalWithShields: number;
  wienPeak1Um: number;
  shieldCurve: ShieldCurvePoint[];
}

const SIGMA_SB = 5.670374419e-8;

/**
 * Solves gray diffuse radiation heat transfer in 2-surface enclosures
 * with N radiation shields (1 / (N + 1) reduction for equal emissivities).
 */
export function solveRadiationShields(
  enclosure: EnclosureType,
  t1K: number,
  t2K: number,
  eps1: number,
  eps2: number,
  epsShield: number,
  nShields: number,
  radiusRatio = 0.5,
): RadiationResult {
  const safeT1 = Math.max(300, t1K);
  const safeT2 = Math.max(100, Math.min(safeT1 - 10, t2K));
  const e1 = Math.max(0.05, Math.min(1.0, eps1));
  const e2 = Math.max(0.05, Math.min(1.0, eps2));
  const eS = Math.max(0.03, Math.min(1.0, epsShield));
  const nS = Math.max(0, Math.min(6, Math.round(nShields)));
  const rRatio = Math.max(0.1, Math.min(0.95, radiusRatio));

  const areaRatio =
    enclosure === 'parallelPlates'
      ? 1.0
      : enclosure === 'concentricCylinders'
        ? rRatio
        : rRatio * rRatio;

  // Base thermal resistance normalized to A1 = 1 m^2
  const rNoShield = (1 - e1) / e1 + 1.0 + areaRatio * ((1 - e2) / e2);
  const ebDiff = SIGMA_SB * (Math.pow(safeT1, 4) - Math.pow(safeT2, 4));
  const qUnshieldedWm2 = ebDiff / rNoShield;

  // Shields placed cleanly near plate / inner surface A_s ~ A_1 (for parallel plates exact at any placement)
  const rPerShieldPlate = 2 * ((1 - eS) / eS) + 1.0;
  const evalShielded = (n: number): number => {
    if (n === 0) return qUnshieldedWm2;
    const rTot =
      enclosure === 'parallelPlates'
        ? rNoShield + n * rPerShieldPlate
        : rNoShield + n * (1.0 + 2 * ((1 - eS) / eS));
    return ebDiff / rTot;
  };

  const qShieldedWm2 = evalShielded(nS);
  const shieldFactor = qShieldedWm2 / Math.max(1e-6, qUnshieldedWm2);

  // Equilibrium fourth-power interpolation temperatures for N shields
  const shieldTempsK: number[] = [];
  if (nS > 0) {
    const rLeftUnit = (1 - e1) / e1 + 0.5 + (1 - eS) / eS;
    const rMidUnit = 1 + 2 * ((1 - eS) / eS);
    for (let j = 1; j <= nS; j++) {
      const rBefore = rLeftUnit + (j - 1) * rMidUnit;
      const rTotApprox = rNoShield + nS * (1 + 2 * ((1 - eS) / eS));
      const frac = Math.min(0.98, Math.max(0.02, rBefore / rTotApprox));
      const t4 = Math.pow(safeT1, 4) - frac * (Math.pow(safeT1, 4) - Math.pow(safeT2, 4));
      shieldTempsK.push(Math.pow(t4, 0.25));
    }
  }

  const shieldCurve: ShieldCurvePoint[] = [];
  for (let n = 0; n <= 6; n++) {
    const q = evalShielded(n);
    shieldCurve.push({
      shieldsN: n,
      qFluxWm2: q,
      reductionPct: (1 - q / Math.max(1e-6, qUnshieldedWm2)) * 100,
    });
  }

  return {
    enclosure,
    t1K: safeT1,
    t2K: safeT2,
    eps1: e1,
    eps2: e2,
    epsShield: eS,
    radiusRatio: rRatio,
    nShields: nS,
    qUnshieldedWm2,
    qShieldedWm2,
    shieldFactor,
    shieldTempsK,
    rTotalNoShield: rNoShield,
    rTotalWithShields: ebDiff / Math.max(1e-6, qShieldedWm2),
    wienPeak1Um: 2897.8 / safeT1,
    shieldCurve,
  };
}
