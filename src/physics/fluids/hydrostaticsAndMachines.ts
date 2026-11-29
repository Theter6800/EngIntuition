import { G0 } from '../core/constants';

export interface HydrostaticsResult {
  gateWidthM: number;
  gateLengthM: number;
  gateTiltDeg: number;
  topDepthM: number;
  yBarM: number;
  yCpM: number;
  hBarM: number;
  hydrostaticForceKn: number;
  bargeBeamM: number;
  bargeDraftM: number;
  kgHeightM: number;
  kbHeightM: number;
  bmRadiusM: number;
  gmHeightM: number;
  isStableBarge: boolean;
}

export type BladeCurveType = 'backward' | 'radial' | 'forward';

export interface EulerTriangleResult {
  r2M: number;
  b2M: number;
  rpm: number;
  flowM3S: number;
  beta2Deg: number;
  bladeType: BladeCurveType;
  u2Ms: number;
  vf2Ms: number;
  vw2Ms: number;
  v2Ms: number;
  vr2Ms: number;
  eulerHeadM: number;
  degreeOfReaction: number;
  powerKw: number;
  hqCurve: Array<{ flowRatio: number; headM: number }>;
}

/**
 * Solves GATE Hydrostatics: inclined submerged gate center of pressure (y_cp > y_bar)
 * plus floating rectangular barge metacentric stability GM = KB + I/V - KG.
 */
export function solveHydrostaticsStability(
  gateLengthM: number,
  gateTiltDeg: number,
  topDepthM: number,
  bargeBeamM: number,
  bargeDraftM: number,
  kgHeightM: number,
): HydrostaticsResult {
  const rho = 1000;
  const w = 1.5;
  const l = Math.max(0.5, gateLengthM);
  const thRad = (Math.max(15, Math.min(90, gateTiltDeg)) * Math.PI) / 180;
  const sinT = Math.sin(thRad);
  const topD = Math.max(0.2, topDepthM);

  const yTop = topD / sinT;
  const yBar = yTop + 0.5 * l;
  const hBar = yBar * sinT;
  const area = w * l;
  const iCentroid = (w * Math.pow(l, 3)) / 12;
  const yCp = yBar + iCentroid / (area * yBar);
  const forceKn = (rho * G0 * area * hBar) / 1000;

  // Rectangular floating barge metacentric height
  const b = Math.max(1.5, bargeBeamM);
  const d = Math.max(0.4, bargeDraftM);
  const kb = 0.5 * d;
  const bm = (b * b) / (12 * d);
  const gm = kb + bm - kgHeightM;

  return {
    gateWidthM: w,
    gateLengthM: l,
    gateTiltDeg,
    topDepthM: topD,
    yBarM: yBar,
    yCpM: yCp,
    hBarM: hBar,
    hydrostaticForceKn: forceKn,
    bargeBeamM: b,
    bargeDraftM: d,
    kgHeightM,
    kbHeightM: kb,
    bmRadiusM: bm,
    gmHeightM: gm,
    isStableBarge: gm > 0,
  };
}

/**
 * Solves Radial Turbomachine (Centrifugal Pump) Exit Velocity Triangle & Euler Head
 * H_e = (u2 * V_w2) / g for backward-curved, radial, and forward-curved blades.
 */
export function solveEulerTurbomachine(
  r2M: number,
  b2M: number,
  rpm: number,
  flowM3S: number,
  beta2Deg: number,
): EulerTriangleResult {
  const r2 = Math.max(0.08, r2M);
  const b2 = Math.max(0.015, b2M);
  const omega = (2 * Math.PI * rpm) / 60;
  const u2 = omega * r2;
  const areaOut = 2 * Math.PI * r2 * b2;
  const vf2 = Math.max(0.2, flowM3S / areaOut);

  const safeBeta = Math.max(18, Math.min(145, beta2Deg));
  const betaRad = (safeBeta * Math.PI) / 180;
  const cotBeta = Math.cos(betaRad) / Math.sin(betaRad);
  const vw2 = u2 - vf2 * cotBeta;
  const v2 = Math.hypot(vf2, vw2);
  const vr2 = vf2 / Math.sin(betaRad);

  const eulerHeadM = (u2 * vw2) / G0;
  const degreeOfReaction = 1 - vw2 / Math.max(1e-4, 2 * u2);
  const powerKw = (1000 * G0 * flowM3S * Math.max(0, eulerHeadM)) / 1000;

  const bladeType: BladeCurveType =
    safeBeta < 86 ? 'backward' : safeBeta > 94 ? 'forward' : 'radial';

  const hqCurve: Array<{ flowRatio: number; headM: number }> = [];
  for (let f = 0; f <= 1.8 + 1e-6; f += 0.15) {
    const qCand = Math.max(0.005, flowM3S * f);
    const vfCand = qCand / areaOut;
    const vwCand = u2 - vfCand * cotBeta;
    hqCurve.push({
      flowRatio: f,
      headM: (u2 * vwCand) / G0,
    });
  }

  return {
    r2M: r2,
    b2M: b2,
    rpm,
    flowM3S,
    beta2Deg: safeBeta,
    bladeType,
    u2Ms: u2,
    vf2Ms: vf2,
    vw2Ms: vw2,
    v2Ms: v2,
    vr2Ms: vr2,
    eulerHeadM,
    degreeOfReaction,
    powerKw,
    hqCurve,
  };
}
