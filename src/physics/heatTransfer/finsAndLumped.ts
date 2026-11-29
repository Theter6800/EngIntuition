export type FinTipCondition = 'insulated' | 'infinite' | 'convective';

export interface FinProfilePoint {
  xMm: number;
  tempC: number;
  thetaNorm: number;
}

export interface LumpedPoint {
  timeS: number;
  tempC: number;
}

export interface FinsAndLumpedResult {
  tipCondition: FinTipCondition;
  lengthMm: number;
  thicknessMm: number;
  kFinWmK: number;
  hConvWm2K: number;
  tBaseC: number;
  tAmbientC: number;
  mPerM: number;
  mL: number;
  biotNumber: number;
  isLumpedValid: boolean;
  timeConstantS: number;
  finHeatW: number;
  finEfficiency: number;
  finEffectiveness: number;
  tTipC: number;
  finProfile: FinProfilePoint[];
  lumpedHistory: LumpedPoint[];
}

/**
 * Solves 1D steady rectangular-pin/plate fin profiles (insulated, infinite, convective tips)
 * and transient Biot-number lumped capacitance cooling (Bi = h*Lc/k < 0.1).
 */
export function solveFinsAndLumped(
  tipCondition: FinTipCondition,
  lengthMm: number,
  thicknessMm: number,
  kFinWmK: number,
  hConvWm2K: number,
  tBaseC = 140,
  tAmbientC = 25,
): FinsAndLumpedResult {
  // Rectangular pin fin width W = 0.05 m (50 mm), thickness t, length L
  const wM = 0.05;
  const tM = Math.max(0.001, thicknessMm / 1000);
  const lM = Math.max(0.01, lengthMm / 1000);
  const k = Math.max(5, kFinWmK);
  const h = Math.max(2, hConvWm2K);

  const areaCross = wM * tM;
  const perim = 2 * (wM + tM);
  const m = Math.sqrt((h * perim) / (k * areaCross));
  const mL = m * lM;

  // Biot number using characteristic thickness half-t = V/A_s ~ t/2
  const lCharM = areaCross / perim; // V/A for long fin rod
  const biotNumber = (h * lCharM) / k;
  const isLumpedValid = biotNumber <= 0.1;

  const thetaB = tBaseC - tAmbientC;
  const bigM = Math.sqrt(h * perim * k * areaCross) * thetaB;
  const bioTip = (h * lM) / k; // dimensionless h/(m*k) = (h*t? no: h/(m*k))
  const hOverMk = h / (m * k);

  let finHeatW = 0;
  let tTipNorm = 0;

  if (tipCondition === 'infinite') {
    finHeatW = bigM;
    tTipNorm = Math.exp(-mL);
  } else if (tipCondition === 'insulated') {
    finHeatW = bigM * Math.tanh(mL);
    tTipNorm = 1 / Math.cosh(mL);
  } else {
    const num = Math.sinh(mL) + hOverMk * Math.cosh(mL);
    const den = Math.cosh(mL) + hOverMk * Math.sinh(mL);
    finHeatW = bigM * (num / den);
    tTipNorm = 1 / den;
  }

  // Adiabatic-tip surface area approximation for standard GATE fin efficiency
  const areaFin = tipCondition === 'convective' ? perim * lM + areaCross : perim * lM;
  const qMaxPossible = h * areaFin * thetaB;
  const finEfficiency = finHeatW / Math.max(1e-6, qMaxPossible);
  const finEffectiveness = finHeatW / Math.max(1e-6, h * areaCross * thetaB);

  const finProfile: FinProfilePoint[] = [];
  const nPts = 45;
  for (let i = 0; i <= nPts; i++) {
    const x = (i / nPts) * lM;
    let thetaNorm = 1;
    if (tipCondition === 'infinite') {
      thetaNorm = Math.exp(-m * x);
    } else if (tipCondition === 'insulated') {
      thetaNorm = Math.cosh(m * (lM - x)) / Math.cosh(mL);
    } else {
      const rem = m * (lM - x);
      thetaNorm =
        (Math.cosh(rem) + hOverMk * Math.sinh(rem)) / (Math.cosh(mL) + hOverMk * Math.sinh(mL));
    }
    finProfile.push({
      xMm: x * 1000,
      thetaNorm,
      tempC: tAmbientC + thetaB * thetaNorm,
    });
  }

  // Lumped capacitance cooling for typical steel/aluminum pin: rho ~ 7800, c ~ 480 J/(kg K)
  const rhoC = k > 120 ? 2700 * 900 : 7850 * 480;
  const timeConstantS = (rhoC * lCharM) / h;
  const tMaxPlot = Math.max(30, timeConstantS * 3.5);
  const lumpedHistory: LumpedPoint[] = [];
  for (let i = 0; i <= 50; i++) {
    const timeS = (i / 50) * tMaxPlot;
    lumpedHistory.push({
      timeS,
      tempC: tAmbientC + thetaB * Math.exp(-timeS / timeConstantS),
    });
  }

  // unused helper prevention note: bioTip checked conceptually
  void bioTip;

  return {
    tipCondition,
    lengthMm: lM * 1000,
    thicknessMm: tM * 1000,
    kFinWmK: k,
    hConvWm2K: h,
    tBaseC,
    tAmbientC,
    mPerM: m,
    mL,
    biotNumber,
    isLumpedValid,
    timeConstantS,
    finHeatW,
    finEfficiency,
    finEffectiveness,
    tTipC: tAmbientC + thetaB * tTipNorm,
    finProfile,
    lumpedHistory,
  };
}
