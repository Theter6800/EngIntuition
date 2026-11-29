export interface FatigueDesignResult {
  sigmaMeanMpa: number;
  sigmaAltMpa: number;
  kf: number;
  seMpa: number;
  syMpa: number;
  sutMpa: number;
  fosSoderberg: number;
  fosGoodman: number;
  fosGerber: number;
  fosLangerYield: number;
  passesGoodman: boolean;
  passesSoderberg: boolean;
}

export interface BoltVectorResult {
  id: string;
  xMm: number;
  yMm: number;
  fPrimaryKn: number;
  fSecondaryKn: number;
  fResultantKn: number;
  isCritical: boolean;
}

export interface EccentricJointSpringResult {
  loadPKn: number;
  eccentricityMm: number;
  bolts: BoltVectorResult[];
  maxBoltShearKn: number;
  springIndexC: number;
  wahlFactorKw: number;
  springShearMpa: number;
}

/**
 * Evaluates fluctuating-load Fatigue Failure Criteria:
 * Soderberg, Modified Goodman, parabolic Gerber, and first-cycle Langer Yield.
 */
export function solveFatigueDesign(
  sigmaMeanMpa: number,
  sigmaAltMpa: number,
  kf: number,
  seMpa = 220,
  syMpa = 400,
  sutMpa = 580,
): FatigueDesignResult {
  const sm = Math.max(0, sigmaMeanMpa);
  const sa = Math.max(0, sigmaAltMpa * Math.max(1.0, kf));

  const invSod = sa / seMpa + sm / syMpa;
  const invGood = sa / seMpa + sm / sutMpa;
  const invYield = (sa + sm) / syMpa;

  const fosSoderberg = invSod > 1e-6 ? 1 / invSod : 99;
  const fosGoodman = invGood > 1e-6 ? 1 / invGood : 99;
  const fosLangerYield = invYield > 1e-6 ? 1 / invYield : 99;

  // Gerber parabolic: (N * sa / Se) + (N * sm / Sut)^2 = 1
  let fosGerber = 99;
  if (sm < 1e-4) {
    fosGerber = seMpa / Math.max(1e-6, sa);
  } else {
    const aCoeff = Math.pow(sm / sutMpa, 2);
    const bCoeff = sa / seMpa;
    fosGerber = (-bCoeff + Math.sqrt(bCoeff * bCoeff + 4 * aCoeff)) / (2 * aCoeff);
  }

  return {
    sigmaMeanMpa: sm,
    sigmaAltMpa: sa,
    kf,
    seMpa,
    syMpa,
    sutMpa,
    fosSoderberg,
    fosGoodman,
    fosGerber,
    fosLangerYield,
    passesGoodman: fosGoodman >= 1.0 && fosLangerYield >= 1.0,
    passesSoderberg: fosSoderberg >= 1.0,
  };
}

/**
 * Solves 4-bolt Eccentric Shear Bracket + Helical Spring Wahl Shear Factor.
 */
export function solveEccentricJointAndSpring(
  loadPKn: number,
  eccentricityMm: number,
  boltSpacingMm = 80,
  springIndexC = 6,
  wireDiamMm = 8,
): EccentricJointSpringResult {
  const halfS = boltSpacingMm / 2;
  const coords = [
    { id: 'TL', x: -halfS, y: halfS },
    { id: 'TR', x: halfS, y: halfS },
    { id: 'BL', x: -halfS, y: -halfS },
    { id: 'BR', x: halfS, y: -halfS },
  ];

  // CG is at (0,0), downward vertical load P at +eccentricityMm creates clockwise torque M = P * e
  const nBolts = coords.length;
  const f1 = loadPKn / nBolts;
  const momentKnMm = loadPKn * eccentricityMm;
  const sumR2 = coords.reduce((acc, c) => acc + c.x * c.x + c.y * c.y, 0);

  const boltsRaw = coords.map((c) => {
    const r = Math.hypot(c.x, c.y);
    const f2 = (momentKnMm * r) / Math.max(1e-6, sumR2);
    // Clockwise moment tangent direction at (x, y) is (+y, -x) / r; primary load is (0, -1)
    const f2x = (momentKnMm * c.y) / sumR2;
    const f2y = (-momentKnMm * c.x) / sumR2;
    const fx = f2x;
    const fy = -f1 + f2y;
    return {
      id: c.id,
      xMm: c.x,
      yMm: c.y,
      fPrimaryKn: f1,
      fSecondaryKn: f2,
      fResultantKn: Math.hypot(fx, fy),
      isCritical: false,
    };
  });

  const maxBoltShearKn = Math.max(...boltsRaw.map((b) => b.fResultantKn));
  const bolts = boltsRaw.map((b) => ({
    ...b,
    isCritical: Math.abs(b.fResultantKn - maxBoltShearKn) < 1e-4,
  }));

  // Helical compression spring Wahl factor K_w
  const cVal = Math.max(3, Math.min(14, springIndexC));
  const wahlFactorKw = (4 * cVal - 1) / (4 * cVal - 4) + 0.615 / cVal;
  const meanDiamM = (cVal * wireDiamMm) / 1000;
  const wireDiamM = wireDiamMm / 1000;
  const forceN = loadPKn * 1000;
  const springShearMpa =
    (wahlFactorKw * ((8 * forceN * meanDiamM) / (Math.PI * Math.pow(wireDiamM, 3)))) / 1e6;

  return {
    loadPKn,
    eccentricityMm,
    bolts,
    maxBoltShearKn,
    springIndexC: cVal,
    wahlFactorKw,
    springShearMpa,
  };
}
