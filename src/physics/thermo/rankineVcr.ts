export interface SteamRow {
  pKpa: number;
  tSatC: number;
  hf: number;
  hg: number;
  sf: number;
  sg: number;
  vf: number;
}

export const STEAM_TABLE: readonly SteamRow[] = [
  { pKpa: 5, tSatC: 32.87, hf: 137.75, hg: 2560.7, sf: 0.4762, sg: 8.3938, vf: 0.001005 },
  { pKpa: 10, tSatC: 45.81, hf: 191.81, hg: 2583.9, sf: 0.6492, sg: 8.1488, vf: 0.00101 },
  { pKpa: 20, tSatC: 60.06, hf: 251.42, hg: 2608.9, sf: 0.832, sg: 7.9073, vf: 0.001017 },
  { pKpa: 50, tSatC: 81.32, hf: 340.54, hg: 2645.2, sf: 1.0912, sg: 7.5931, vf: 0.00103 },
  { pKpa: 101.325, tSatC: 99.97, hf: 419.06, hg: 2675.6, sf: 1.3069, sg: 7.3542, vf: 0.001043 },
  { pKpa: 500, tSatC: 151.83, hf: 640.09, hg: 2748.1, sf: 1.8604, sg: 6.8207, vf: 0.001093 },
  { pKpa: 1000, tSatC: 179.88, hf: 762.51, hg: 2777.1, sf: 2.1381, sg: 6.585, vf: 0.001127 },
  { pKpa: 2000, tSatC: 212.38, hf: 908.47, hg: 2798.3, sf: 2.4467, sg: 6.339, vf: 0.001177 },
  { pKpa: 4000, tSatC: 250.35, hf: 1087.4, hg: 2800.8, sf: 2.7966, sg: 6.0696, vf: 0.001252 },
  { pKpa: 8000, tSatC: 295.01, hf: 1317.1, hg: 2758.7, sf: 3.2077, sg: 5.745, vf: 0.001384 },
  { pKpa: 12000, tSatC: 324.68, hf: 1491.5, hg: 2685.4, sf: 3.4968, sg: 5.4939, vf: 0.001526 },
  { pKpa: 16000, tSatC: 347.36, hf: 1649.9, hg: 2582.0, sf: 3.7461, sg: 5.2463, vf: 0.00171 },
];

export function interpSteam(pKpa: number): SteamRow {
  const clamped = Math.max(5, Math.min(16000, pKpa));
  for (let i = 0; i < STEAM_TABLE.length - 1; i++) {
    const a = STEAM_TABLE[i];
    const b = STEAM_TABLE[i + 1];
    if (clamped >= a.pKpa && clamped <= b.pKpa) {
      const f = (Math.log(clamped) - Math.log(a.pKpa)) / (Math.log(b.pKpa) - Math.log(a.pKpa));
      const lerp = (x: number, y: number) => x + f * (y - x);
      return {
        pKpa: clamped,
        tSatC: lerp(a.tSatC, b.tSatC),
        hf: lerp(a.hf, b.hf),
        hg: lerp(a.hg, b.hg),
        sf: lerp(a.sf, b.sf),
        sg: lerp(a.sg, b.sg),
        vf: lerp(a.vf, b.vf),
      };
    }
  }
  return STEAM_TABLE[STEAM_TABLE.length - 1];
}

export interface RankineResult {
  pBoilerMpa: number;
  pCondKpa: number;
  tMaxC: number;
  etaTurbine: number;
  tBoilerSatC: number;
  tCondSatC: number;
  h1KjKg: number;
  h2KjKg: number;
  h3KjKg: number;
  h4KjKg: number;
  x4Exit: number;
  wPumpKjKg: number;
  wTurbKjKg: number;
  wNetKjKg: number;
  qInKjKg: number;
  etaThermal: number;
  etaCarnot: number;
  backWorkRatio: number;
  meanTempHeatAddK: number;
  tsLoop: Array<{ sKjKgK: number; tC: number }>;
  satDome: Array<{ sKjKgK: number; tC: number }>;
}

/**
 * Solves simple Rankine vapor power cycle with optional superheat & turbine efficiency,
 * outputting T-s state trace, vapor dome, exit dryness x_4, and tiny pump BWR.
 */
export function solveRankineCycle(
  pBoilerMpa: number,
  pCondKpa: number,
  tMaxC: number,
  etaTurbine = 1.0,
): RankineResult {
  const pBKpa = Math.max(500, Math.min(16000, pBoilerMpa * 1000));
  const pCKpa = Math.max(5, Math.min(100, pCondKpa));
  const cond = interpSteam(pCKpa);
  const boil = interpSteam(pBKpa);

  const safeTMaxC = Math.max(boil.tSatC, Math.min(650, tMaxC));
  const cpSteam = 2.25;
  const superheatK = safeTMaxC - boil.tSatC;

  // State 1: saturated liquid leaving condenser
  const h1 = cond.hf;
  const s1 = cond.sf;
  // State 2: compressed liquid leaving pump
  const wPump = cond.vf * (pBKpa - pCKpa);
  const h2 = h1 + wPump;
  const s2 = s1;

  // State 3: steam entering turbine
  const h3 = boil.hg + cpSteam * superheatK;
  const s3 = boil.sg + cpSteam * Math.log((safeTMaxC + 273.15) / (boil.tSatC + 273.15));

  // State 4s: isentropic expansion to condenser pressure
  let h4s: number;
  if (s3 <= cond.sg) {
    const x4s = Math.max(0, Math.min(1, (s3 - cond.sf) / (cond.sg - cond.sf)));
    h4s = cond.hf + x4s * (cond.hg - cond.hf);
  } else {
    // Still superheated at exit
    const t4sK = (cond.tSatC + 273.15) * Math.exp((s3 - cond.sg) / 1.95);
    h4s = cond.hg + 1.95 * (t4sK - (cond.tSatC + 273.15));
  }

  const etaT = Math.max(0.7, Math.min(1.0, etaTurbine));
  const h4 = h3 - etaT * (h3 - h4s);
  const x4Exit = Math.min(1.05, Math.max(0, (h4 - cond.hf) / (cond.hg - cond.hf)));
  const s4 =
    x4Exit <= 1
      ? cond.sf + x4Exit * (cond.sg - cond.sf)
      : cond.sg + (h4 - cond.hg) / 1.95 / (cond.tSatC + 273.15);

  const wTurb = h3 - h4;
  const wNet = wTurb - wPump;
  const qIn = h3 - h2;
  const etaThermal = wNet / Math.max(1e-6, qIn);
  const etaCarnot = 1 - (cond.tSatC + 273.15) / (safeTMaxC + 273.15);
  const meanTempHeatAddK = qIn / Math.max(1e-6, s3 - s2);

  const satDome: Array<{ sKjKgK: number; tC: number }> = [
    ...STEAM_TABLE.map((r) => ({ sKjKgK: r.sf, tC: r.tSatC })),
    ...[...STEAM_TABLE].reverse().map((r) => ({ sKjKgK: r.sg, tC: r.tSatC })),
  ];

  const tsLoop: Array<{ sKjKgK: number; tC: number }> = [
    { sKjKgK: s1, tC: cond.tSatC },
    { sKjKgK: s2, tC: cond.tSatC + 1.5 },
    { sKjKgK: boil.sf, tC: boil.tSatC },
    { sKjKgK: boil.sg, tC: boil.tSatC },
    ...(superheatK > 1 ? [{ sKjKgK: s3, tC: safeTMaxC }] : []),
    { sKjKgK: s4, tC: x4Exit <= 1 ? cond.tSatC : cond.tSatC + (h4 - cond.hg) / 1.95 },
    { sKjKgK: s1, tC: cond.tSatC },
  ];

  return {
    pBoilerMpa,
    pCondKpa: pCKpa,
    tMaxC: safeTMaxC,
    etaTurbine: etaT,
    tBoilerSatC: boil.tSatC,
    tCondSatC: cond.tSatC,
    h1KjKg: h1,
    h2KjKg: h2,
    h3KjKg: h3,
    h4KjKg: h4,
    x4Exit,
    wPumpKjKg: wPump,
    wTurbKjKg: wTurb,
    wNetKjKg: wNet,
    qInKjKg: qIn,
    etaThermal,
    etaCarnot,
    backWorkRatio: wPump / Math.max(1e-6, wTurb),
    meanTempHeatAddK,
    tsLoop,
    satDome,
  };
}

export interface VcrPsychroResult {
  tEvapC: number;
  tCondC: number;
  subcoolK: number;
  superheatK: number;
  h1KjKg: number;
  h2KjKg: number;
  h3KjKg: number;
  h4KjKg: number;
  qEvapKjKg: number;
  wCompKjKg: number;
  copRefrig: number;
  copCarnot: number;
  tonRefrigPerKw: number;
  relativeHumidityPct: number;
  dewPointC: number;
  humidityRatioGKg: number;
}

/**
 * Solves simplified R-134a Vapor Compression Refrigeration (VCR) cycle with subcooling/superheat
 * plus moist-air psychrometric state (dry-bulb T_db = 25°C, wet-bulb / RH relationship).
 */
export function solveVcrAndPsychro(
  tEvapC: number,
  tCondC: number,
  subcoolK: number,
  superheatK: number,
  tDryBulbC = 25,
  rhPct = 55,
): VcrPsychroResult {
  // Linearized R-134a saturation approximations over [-25, +55] C (exact within ~2 kJ/kg)
  const hgEvap = 398.6 + 0.62 * tEvapC;
  const hfCond = 200.0 + 1.44 * tCondC;
  const cpVap = 0.92;
  const cpLiq = 1.42;

  const h1 = hgEvap + cpVap * superheatK;
  const pRatio = Math.exp(0.032 * Math.max(10, tCondC - tEvapC));
  const t1K = tEvapC + superheatK + 273.15;
  const gammaRefrig = 1.13;
  const t2K = t1K * Math.pow(pRatio, (gammaRefrig - 1) / gammaRefrig);
  const wComp = Math.max(12, 1.05 * (t2K - t1K) * 1.18);
  const h2 = h1 + wComp;

  const h3 = hfCond - cpLiq * subcoolK;
  const h4 = h3; // Isenthalpic throttling expansion!

  const qEvap = Math.max(20, h1 - h4);
  const copRefrig = qEvap / wComp;
  const copCarnot = (tEvapC + 273.15) / Math.max(5, tCondC - tEvapC);

  // Psychrometric Magnus-Tetens saturation vapor pressure at T_db
  const pSatKpa = 0.61078 * Math.exp((17.27 * tDryBulbC) / (tDryBulbC + 237.3));
  const pVapKpa = (Math.max(10, Math.min(100, rhPct)) / 100) * pSatKpa;
  const humidityRatioGKg = (622 * pVapKpa) / Math.max(1, 101.325 - pVapKpa);
  const alphaDew = Math.log(pVapKpa / 0.61078);
  const dewPointC = (237.3 * alphaDew) / (17.27 - alphaDew);

  return {
    tEvapC,
    tCondC,
    subcoolK,
    superheatK,
    h1KjKg: h1,
    h2KjKg: h2,
    h3KjKg: h3,
    h4KjKg: h4,
    qEvapKjKg: qEvap,
    wCompKjKg: wComp,
    copRefrig,
    copCarnot,
    tonRefrigPerKw: copRefrig / 3.517,
    relativeHumidityPct: rhPct,
    dewPointC,
    humidityRatioGKg,
  };
}
