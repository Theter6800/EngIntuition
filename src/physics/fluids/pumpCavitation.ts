import { G0, P_STD } from '../core/constants';

export type CavitationRegime = 'safe' | 'incipient' | 'cavitating';

export interface StreamlinePressurePoint {
  stationIdx: number; // 0: Tank surface, 1: Pipe mid, 2: Pump flange, 3: Impeller eye min, 4: Impeller mid, 5: Volute exit
  absPressureKpa: number;
}

export interface NpshFlowPoint {
  flowRateLs: number;
  npshAvailableM: number;
  npshRequiredM: number;
}

export interface PumpCavitationResult {
  suctionTankPressureKpa: number;
  suctionLiftZM: number;
  liquidTempC: number;
  suctionPipeLossHfM: number;
  flowRateLs: number;
  pumpTotalHeadM: number;
  waterDensityKgM3: number;
  vaporPressureKpa: number;
  vaporHeadM: number;
  suctionFlangeAbsKpa: number;
  impellerEyeMinAbsKpa: number;
  npshAvailableM: number;
  npshRequiredM: number;
  npshMarginM: number;
  thomaSigma: number;
  thomaCriticalSigma: number;
  maxAllowableSuctionLiftM: number;
  cavitationRegime: CavitationRegime;
  streamlineProfile: StreamlinePressurePoint[];
  npshVsFlowCurve: NpshFlowPoint[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Water saturation vapour pressure P_v(T) [kPa] via Magnus-Tetens / Antoine approximation.
 */
export function waterVaporPressureKpa(tempC: number): number {
  const t = clamp(tempC, 0, 100);
  return 0.61078 * Math.exp((17.27 * t) / (t + 237.3));
}

function waterDensityKgM3(tempC: number): number {
  const t = clamp(tempC, 0, 100);
  // Smooth empirical curve from 999.8 kg/m^3 at 4C to 958.4 kg/m^3 at 100C
  return 1000.1 - 0.0046 * Math.pow(t - 4, 2);
}

/**
 * Computes centrifugal pump suction hydraulics, local impeller-eye absolute pressure vs.
 * liquid vapour pressure Pv(T), Available vs. Required NPSH, and Thoma cavitation factor.
 */
export function solvePumpCavitation(
  suctionTankPressureKpa = P_STD / 1000,
  suctionLiftZM = 3.0,
  liquidTempC = 25,
  suctionPipeLossHfM = 1.2,
  flowRateLs = 50,
  pumpTotalHeadM = 35,
): PumpCavitationResult {
  const pTank = clamp(suctionTankPressureKpa, 30, 220);
  const zS = clamp(suctionLiftZM, -4, 9);
  const tempC = clamp(liquidTempC, 5, 96);
  const hfBase = clamp(suctionPipeLossHfM, 0, 5);
  const qLs = clamp(flowRateLs, 10, 120);
  const headM = clamp(pumpTotalHeadM, 10, 80);

  const rho = waterDensityKgM3(tempC);
  const gammaWaterKNM3 = (rho * G0) / 1000;
  const pvKpa = waterVaporPressureKpa(tempC);
  const pvHeadM = pvKpa / gammaWaterKNM3;

  // Suction pipe loss scales weakly with (Q / 50)^2 around nominal reference plus user hfBase
  const qNorm = qLs / 50;
  const hfTotalM = hfBase * (0.35 + 0.65 * qNorm * qNorm);

  // NPSHR models velocity head + local vane inlet acceleration pressure drop (~1.5 + 1.8*(Q/50)^2 m)
  const npshReqM = 1.4 + 1.8 * qNorm * qNorm;

  // Available NPSH at suction flange: P_tank/(rho*g) - Pv/(rho*g) - z_s - h_f,s
  const pTankHeadM = pTank / gammaWaterKNM3;
  const npshAvailM = pTankHeadM - pvHeadM - zS - hfTotalM;
  const npshMarginM = npshAvailM - npshReqM;

  // Flange absolute pressure & local minimum absolute pressure inside impeller eye
  const suctionFlangeAbsKpa = Math.max(0, (pTankHeadM - zS - hfTotalM) * gammaWaterKNM3);
  const impellerEyeMinAbsKpa = Math.max(
    0,
    (pTankHeadM - zS - hfTotalM - npshReqM) * gammaWaterKNM3,
  );

  const thomaSigma = npshAvailM / headM;
  const thomaCriticalSigma = npshReqM / headM;
  const maxAllowableSuctionLiftM = pTankHeadM - pvHeadM - hfTotalM - npshReqM;

  let cavitationRegime: CavitationRegime = 'safe';
  if (npshMarginM <= 0 || impellerEyeMinAbsKpa <= pvKpa + 0.2) {
    cavitationRegime = 'cavitating';
  } else if (npshMarginM < 1.2) {
    cavitationRegime = 'incipient';
  }

  // Streamline pressure profile from sump -> pipe -> flange -> eye min -> impeller -> discharge
  const dischargeAbsKpa = suctionFlangeAbsKpa + headM * gammaWaterKNM3;
  const streamlineProfile: StreamlinePressurePoint[] = [
    { stationIdx: 0, absPressureKpa: pTank },
    { stationIdx: 1, absPressureKpa: Math.max(0, (pTank + suctionFlangeAbsKpa) / 2) },
    { stationIdx: 2, absPressureKpa: suctionFlangeAbsKpa },
    { stationIdx: 3, absPressureKpa: Math.max(pvKpa * 0.4, impellerEyeMinAbsKpa) },
    { stationIdx: 4, absPressureKpa: suctionFlangeAbsKpa + headM * gammaWaterKNM3 * 0.35 },
    { stationIdx: 5, absPressureKpa: dischargeAbsKpa },
  ];

  // Sweep flow rate Q from 10 to 120 L/s
  const npshVsFlowCurve: NpshFlowPoint[] = [];
  for (let q = 10; q <= 120; q += 5) {
    const qR = q / 50;
    const hfQ = hfBase * (0.35 + 0.65 * qR * qR);
    npshVsFlowCurve.push({
      flowRateLs: q,
      npshAvailableM: pTankHeadM - pvHeadM - zS - hfQ,
      npshRequiredM: 1.4 + 1.8 * qR * qR,
    });
  }

  return {
    suctionTankPressureKpa: pTank,
    suctionLiftZM: zS,
    liquidTempC: tempC,
    suctionPipeLossHfM: hfTotalM,
    flowRateLs: qLs,
    pumpTotalHeadM: headM,
    waterDensityKgM3: rho,
    vaporPressureKpa: pvKpa,
    vaporHeadM: pvHeadM,
    suctionFlangeAbsKpa,
    impellerEyeMinAbsKpa,
    npshAvailableM: npshAvailM,
    npshRequiredM: npshReqM,
    npshMarginM,
    thomaSigma,
    thomaCriticalSigma,
    maxAllowableSuctionLiftM,
    cavitationRegime,
    streamlineProfile,
    npshVsFlowCurve,
  };
}
