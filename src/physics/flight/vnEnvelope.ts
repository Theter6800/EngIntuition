import { G0, P_STD, R_AIR_SPECIFIC, T_STD } from '../core/constants';

const RHO_SEA_LEVEL = P_STD / (R_AIR_SPECIFIC * T_STD);

export interface VnPoint {
  vMs: number;
  nPos: number;
  nNeg: number;
  nGustPos: number;
  nGustNeg: number;
}

export type EnvelopeStatus = 'safe' | 'stall' | 'structural-over-g' | 'overspeed';

export interface VnEnvelopeResult {
  wingLoadingNm2: number;
  clMaxPos: number;
  clMaxNeg: number;
  nLimitPos: number;
  nLimitNeg: number;
  vDiveMs: number;
  gustSpeedMs: number;
  vStall1gMs: number;
  vCornerMs: number;
  vNegCornerMs: number;
  airspeedMs: number;
  loadFactorN: number;
  bankAngleDeg: number;
  turnRateDegS: number;
  turnRadiusM: number;
  status: EnvelopeStatus;
  envelopePolygon: Array<{ x: number; y: number }>;
  curve: VnPoint[];
}

/**
 * Solves structural V-n flight maneuvering & gust envelope plus coordinated turn kinematics.
 */
export function solveVnEnvelope(
  wingLoadingNm2: number,
  clMaxPos: number,
  clMaxNeg: number,
  nLimitPos: number,
  nLimitNeg: number,
  vDiveMs: number,
  gustSpeedMs: number,
  airspeedMs: number,
  loadFactorN: number,
): VnEnvelopeResult {
  const ws = Math.max(400, wingLoadingNm2);
  const clPos = Math.max(0.8, clMaxPos);
  const clNeg = Math.max(0.4, Math.abs(clMaxNeg));
  const nPosLim = Math.max(2.0, nLimitPos);
  const nNegLim = -Math.max(1.0, Math.abs(nLimitNeg));
  const vd = Math.max(80, vDiveMs);

  const vStall1gMs = Math.sqrt((2 * ws) / (RHO_SEA_LEVEL * clPos));
  const vCornerMs = vStall1gMs * Math.sqrt(nPosLim);
  const vNegStall1g = Math.sqrt((2 * ws) / (RHO_SEA_LEVEL * clNeg));
  const vNegCornerMs = vNegStall1g * Math.sqrt(Math.abs(nNegLim));

  // Pratt gust alleviation factor assuming standard lift slope a = 5.5 rad^-1 and chord ~ 2.0m
  const clAlpha = 5.5;
  const meanChordM = 2.0;
  const muG = (2 * ws) / (RHO_SEA_LEVEL * meanChordM * clAlpha * G0);
  const kg = (0.88 * muG) / (5.3 + muG);

  const evalPosStall = (v: number) => (0.5 * RHO_SEA_LEVEL * v * v * clPos) / ws;
  const evalNegStall = (v: number) => -(0.5 * RHO_SEA_LEVEL * v * v * clNeg) / ws;

  const evalGustDeltaN = (v: number) => (RHO_SEA_LEVEL * gustSpeedMs * v * clAlpha * kg) / (2 * ws);

  const curve: VnPoint[] = [];
  const nSteps = 55;
  for (let i = 0; i <= nSteps; i++) {
    const v = (i / nSteps) * vd;
    const dn = evalGustDeltaN(v);
    curve.push({
      vMs: v,
      nPos: Math.min(nPosLim, evalPosStall(v)),
      nNeg: Math.max(nNegLim, evalNegStall(v)),
      nGustPos: 1 + dn,
      nGustNeg: 1 - dn,
    });
  }

  // Closed polygon tracing the safe V-n envelope
  const upperPath: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= 30; i++) {
    const v = (i / 30) * Math.min(vd, vCornerMs);
    upperPath.push({ x: v, y: Math.min(nPosLim, evalPosStall(v)) });
  }
  if (vCornerMs < vd) {
    upperPath.push({ x: vd, y: nPosLim });
  }
  const lowerPath: Array<{ x: number; y: number }> = [];
  if (vNegCornerMs < vd) {
    lowerPath.push({ x: vd, y: nNegLim });
  }
  for (let i = 30; i >= 0; i--) {
    const v = (i / 30) * Math.min(vd, vNegCornerMs);
    lowerPath.push({ x: v, y: Math.max(nNegLim, evalNegStall(v)) });
  }
  const envelopePolygon = [...upperPath, ...lowerPath];

  // Check operating point status
  const nPosAtV = evalPosStall(airspeedMs);
  const nNegAtV = evalNegStall(airspeedMs);
  let status: EnvelopeStatus = 'safe';
  if (airspeedMs > vd) {
    status = 'overspeed';
  } else if (loadFactorN > nPosLim || loadFactorN < nNegLim) {
    status = 'structural-over-g';
  } else if (loadFactorN > nPosAtV || loadFactorN < nNegAtV) {
    status = 'stall';
  }

  // Level coordinated turn kinematics for n >= 1
  const nTurn = Math.max(1.0, Math.abs(loadFactorN));
  const bankAngleDeg = (Math.acos(1 / nTurn) * 180) / Math.PI;
  const gAccelLat = G0 * Math.sqrt(Math.max(0, nTurn * nTurn - 1));
  const turnRateRadS = gAccelLat / Math.max(10, airspeedMs);
  const turnRateDegS = (turnRateRadS * 180) / Math.PI;
  const turnRadiusM = gAccelLat > 0.05 ? (airspeedMs * airspeedMs) / gAccelLat : Infinity;

  return {
    wingLoadingNm2: ws,
    clMaxPos: clPos,
    clMaxNeg: clNeg,
    nLimitPos: nPosLim,
    nLimitNeg: nNegLim,
    vDiveMs: vd,
    gustSpeedMs,
    vStall1gMs,
    vCornerMs,
    vNegCornerMs,
    airspeedMs,
    loadFactorN,
    bankAngleDeg,
    turnRateDegS,
    turnRadiusM,
    status,
    envelopePolygon,
    curve,
  };
}
