import { G0 } from '../core/constants';

export interface FrictionBeltWedgeResult {
  mu: number;
  wrapDeg: number;
  tSlackN: number;
  tTightMaxN: number;
  beltRatio: number;
  blockWidthM: number;
  pushHeightM: number;
  blockWeightN: number;
  pSlipN: number;
  pTipN: number;
  governingForceN: number;
  failsBy: 'slip' | 'tip';
  beltCurve: Array<{ wrapDeg: number; ratio: number }>;
}

export type RollingBodyType = 'ring' | 'cylinder' | 'sphere' | 'block';

export interface RollingImpactResult {
  bodyType: RollingBodyType;
  inclineDeg: number;
  muStatic: number;
  inertiaFactor: number; // I / (m R^2)
  accelIdealMs2: number;
  muMinRequired: number;
  rollsWithoutSlip: boolean;
  accelActualMs2: number;
  vBottomAfter5mMs: number;
  restitutionE: number;
  m1Kg: number;
  m2Kg: number;
  v1InitialMs: number;
  v2InitialMs: number;
  v1FinalMs: number;
  v2FinalMs: number;
  deltaKeLossJ: number;
  keLossPct: number;
}

/**
 * Solves Capstan belt friction (T1/T2 = exp(mu * theta))
 * and rigid-block slip vs. tip stability threshold.
 */
export function solveFrictionBeltBlock(
  mu: number,
  wrapDeg: number,
  tSlackN: number,
  blockWidthM: number,
  pushHeightM: number,
  blockWeightN = 500,
): FrictionBeltWedgeResult {
  const safeMu = Math.max(0.05, Math.min(0.85, mu));
  const safeWrapDeg = Math.max(30, Math.min(360, wrapDeg));
  const thetaRad = (safeWrapDeg * Math.PI) / 180;
  const beltRatio = Math.exp(safeMu * thetaRad);
  const tTightMaxN = tSlackN * beltRatio;

  const pSlipN = safeMu * blockWeightN;
  const pTipN = (blockWeightN * (0.5 * Math.max(0.2, blockWidthM))) / Math.max(0.1, pushHeightM);
  const failsBy = pTipN < pSlipN ? 'tip' : 'slip';
  const governingForceN = Math.min(pSlipN, pTipN);

  const beltCurve: Array<{ wrapDeg: number; ratio: number }> = [];
  for (let deg = 30; deg <= 360; deg += 15) {
    beltCurve.push({
      wrapDeg: deg,
      ratio: Math.exp(safeMu * ((deg * Math.PI) / 180)),
    });
  }

  return {
    mu: safeMu,
    wrapDeg: safeWrapDeg,
    tSlackN,
    tTightMaxN,
    beltRatio,
    blockWidthM,
    pushHeightM,
    blockWeightN,
    pSlipN,
    pTipN,
    governingForceN,
    failsBy,
    beltCurve,
  };
}

/**
 * Solves incline rolling-without-slipping race (ring/cylinder/sphere/block)
 * plus 1D direct central impact with restitution e.
 */
export function solveRollingAndImpact(
  bodyType: RollingBodyType,
  inclineDeg: number,
  muStatic: number,
  restitutionE: number,
  m1Kg = 4,
  m2Kg = 4,
  v1InitialMs = 6,
  v2InitialMs = 0,
): RollingImpactResult {
  const thRad = (Math.max(5, Math.min(60, inclineDeg)) * Math.PI) / 180;
  const sinT = Math.sin(thRad);
  const cosT = Math.cos(thRad);
  const tanT = Math.tan(thRad);

  const inertiaMap: Record<RollingBodyType, number> = {
    ring: 1.0,
    cylinder: 0.5,
    sphere: 0.4,
    block: 0.0,
  };
  const k = inertiaMap[bodyType];
  const accelIdealMs2 = (G0 * sinT) / (1 + k);
  const muMinRequired = k > 0 ? tanT / (1 + 1 / k) : 0;
  const rollsWithoutSlip = k === 0 ? true : muStatic >= muMinRequired - 1e-6;
  const accelActualMs2 = rollsWithoutSlip
    ? accelIdealMs2
    : Math.max(0, G0 * (sinT - muStatic * cosT));
  const vBottomAfter5mMs = Math.sqrt(2 * accelActualMs2 * 5.0);

  // 1D impact with coefficient of restitution e in [0, 1]
  const e = Math.max(0, Math.min(1, restitutionE));
  const mSum = m1Kg + m2Kg;
  const v1FinalMs =
    (m1Kg * v1InitialMs + m2Kg * v2InitialMs - m2Kg * e * (v1InitialMs - v2InitialMs)) / mSum;
  const v2FinalMs =
    (m1Kg * v1InitialMs + m2Kg * v2InitialMs + m1Kg * e * (v1InitialMs - v2InitialMs)) / mSum;
  const keInitial = 0.5 * m1Kg * v1InitialMs * v1InitialMs + 0.5 * m2Kg * v2InitialMs * v2InitialMs;
  const deltaKeLossJ =
    0.5 * ((m1Kg * m2Kg) / mSum) * (1 - e * e) * Math.pow(v1InitialMs - v2InitialMs, 2);

  return {
    bodyType,
    inclineDeg,
    muStatic,
    inertiaFactor: k,
    accelIdealMs2,
    muMinRequired,
    rollsWithoutSlip,
    accelActualMs2,
    vBottomAfter5mMs,
    restitutionE: e,
    m1Kg,
    m2Kg,
    v1InitialMs,
    v2InitialMs,
    v1FinalMs,
    v2FinalMs,
    deltaKeLossJ,
    keLossPct: keInitial > 1e-6 ? (deltaKeLossJ / keInitial) * 100 : 0,
  };
}
