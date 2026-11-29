import { G0, P_STD, R_AIR_SPECIFIC, T_STD } from '../core/constants';

const RHO_SEA_LEVEL = P_STD / (R_AIR_SPECIFIC * T_STD);

export interface DragPowerPoint {
  airspeedMs: number;
  dragParasiteN: number;
  dragInducedN: number;
  dragTotalN: number;
  thrustAvailN: number;
  powerReqKw: number;
  powerAvailKw: number;
  climbRateMs: number;
  lOverD: number;
}

export interface SteadyFlightResult {
  massKg: number;
  weightN: number;
  wingAreaM2: number;
  aspectRatio: number;
  oswaldE: number;
  cd0: number;
  clMax: number;
  altitudeKm: number;
  rhoKgM3: number;
  vStallMs: number;
  vMaxLOverDMs: number;
  vMinPowerMs: number;
  maxLOverD: number;
  minThrustReqN: number;
  minPowerReqKw: number;
  airspeedMs: number;
  clCurrent: number;
  dragParasiteN: number;
  dragInducedN: number;
  dragTotalN: number;
  thrustAvailN: number;
  powerReqKw: number;
  powerAvailKw: number;
  rateOfClimbMs: number;
  currentLOverD: number;
  isBacksideOfCurve: boolean;
  isStalled: boolean;
  curve: DragPowerPoint[];
}

/**
 * Simple ISA troposphere density rho(h) for h in [0, 11] km.
 */
export function isaDensityTroposphere(altitudeKm: number): number {
  const hM = Math.max(0, Math.min(11, altitudeKm)) * 1000;
  const tempRatio = 1 - (0.0065 * hM) / 288.15;
  return RHO_SEA_LEVEL * Math.pow(tempRatio, 4.2561);
}

/**
 * Computes steady level flight thrust/drag, power required, stall, max L/D,
 * minimum-power speed, and excess-power rate of climb.
 */
export function solveSteadyFlight(
  massKg: number,
  wingAreaM2: number,
  aspectRatio: number,
  cd0: number,
  oswaldE: number,
  clMax: number,
  altitudeKm: number,
  staticThrustKn: number,
  airspeedMs: number,
): SteadyFlightResult {
  const safeMass = Math.max(500, massKg);
  const weightN = safeMass * G0;
  const s = Math.max(5, wingAreaM2);
  const ar = Math.max(3, aspectRatio);
  const e = Math.max(0.5, Math.min(1.0, oswaldE));
  const safeCd0 = Math.max(0.01, cd0);
  const k = 1 / (Math.PI * ar * e);
  const rho = isaDensityTroposphere(altitudeKm);

  const vStallMs = Math.sqrt((2 * weightN) / (rho * s * Math.max(0.8, clMax)));
  const maxLOverD = 0.5 / Math.sqrt(safeCd0 * k);
  const vMaxLOverDMs = Math.sqrt(((2 * weightN) / (rho * s)) * Math.sqrt(k / safeCd0));
  const vMinPowerMs = Math.pow(3, -0.25) * vMaxLOverDMs;

  const minThrustReqN = weightN / maxLOverD;
  const minPowerReqKw =
    (0.5 * rho * Math.pow(vMinPowerMs, 3) * s * safeCd0 +
      (2 * k * weightN * weightN) / (rho * vMinPowerMs * s)) /
    1000;

  // Approximate turbofan thrust lapse with density ratio sigma^0.7
  const sigma = rho / RHO_SEA_LEVEL;
  const thrustAvailN = staticThrustKn * 1000 * Math.pow(sigma, 0.7);

  const evalAtV = (v: number): DragPowerPoint => {
    const safeV = Math.max(8, v);
    const q = 0.5 * rho * safeV * safeV;
    const dragParasiteN = q * s * safeCd0;
    const dragInducedN = (k * weightN * weightN) / (q * s);
    const dragTotalN = dragParasiteN + dragInducedN;
    const powerReqKw = (dragTotalN * safeV) / 1000;
    const powerAvailKw = (thrustAvailN * safeV) / 1000;
    const climbRateMs = ((thrustAvailN - dragTotalN) * safeV) / weightN;
    return {
      airspeedMs: safeV,
      dragParasiteN,
      dragInducedN,
      dragTotalN,
      thrustAvailN,
      powerReqKw,
      powerAvailKw,
      climbRateMs,
      lOverD: weightN / dragTotalN,
    };
  };

  const op = evalAtV(airspeedMs);
  const clCurrent = weightN / (0.5 * rho * airspeedMs * airspeedMs * s);

  const vMinPlot = Math.max(20, Math.floor(vStallMs * 0.85));
  const vMaxPlot = Math.max(220, Math.ceil(vMaxLOverDMs * 2.1));
  const curve: DragPowerPoint[] = [];
  const steps = 60;
  for (let i = 0; i <= steps; i++) {
    const v = vMinPlot + (i / steps) * (vMaxPlot - vMinPlot);
    curve.push(evalAtV(v));
  }

  return {
    massKg: safeMass,
    weightN,
    wingAreaM2: s,
    aspectRatio: ar,
    oswaldE: e,
    cd0: safeCd0,
    clMax,
    altitudeKm,
    rhoKgM3: rho,
    vStallMs,
    vMaxLOverDMs,
    vMinPowerMs,
    maxLOverD,
    minThrustReqN,
    minPowerReqKw,
    airspeedMs,
    clCurrent,
    dragParasiteN: op.dragParasiteN,
    dragInducedN: op.dragInducedN,
    dragTotalN: op.dragTotalN,
    thrustAvailN,
    powerReqKw: op.powerReqKw,
    powerAvailKw: op.powerAvailKw,
    rateOfClimbMs: op.climbRateMs,
    currentLOverD: op.lOverD,
    isBacksideOfCurve: airspeedMs < vMaxLOverDMs && airspeedMs >= vStallMs,
    isStalled: airspeedMs < vStallMs,
    curve,
  };
}
