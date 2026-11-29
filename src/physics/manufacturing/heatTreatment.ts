export type HeatTreatmentType =
  'full-annealing' | 'normalising' | 'oil-quench' | 'water-quench' | 'quench-temper';

export interface TreatmentSnapshot {
  treatment: HeatTreatmentType;
  label: string;
  medium: string;
  austenitisingTempC: number;
  austenitisingRule: string;
  coolingRateCS: number; // nominal cooling rate around pearlite nose (~550 C)
  undercoolingC: number;
  pearliteSpacingUm: number | null; // null if negligible pearlite (e.g., water quench)
  pearliteFracPct: number;
  proeutectoidFracPct: number;
  bainiteFracPct: number;
  martensiteFracPct: number;
  dominantMicrostructure: string;
  utsMpa: number;
  yieldMpa: number;
  hardnessHb: number;
  ductilityPct: number;
  toughnessIndex: number; // relative index 0..100
}

export interface CctPoint {
  log10Time: number;
  tempC: number;
}

export interface TemperPoint {
  temperTempC: number;
  utsMpa: number;
  hardnessHb: number;
  toughnessIndex: number;
}

export interface HeatTreatmentResult {
  carbonPct: number;
  steelClass: 'Hypoeutectoid Steel' | 'Eutectoid Steel' | 'Hypereutectoid Steel';
  a1TempC: number;
  upperCritTempC: number; // A3 for hypo, A1 for eutectoid, Acm for hyper
  msTempC: number;
  mfTempC: number;
  cctNoseLogTime: number; // log10(t_nose in seconds)
  selected: TreatmentSnapshot;
  annealedBaseline: TreatmentSnapshot;
  allTreatments: TreatmentSnapshot[];
  cctStartCurve: CctPoint[];
  cctFinishCurve: CctPoint[];
  selectedCoolingPath: CctPoint[];
  annealedCoolingPath: CctPoint[];
  temperingCurve: TemperPoint[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function criticalTemperatures(carbonPct: number): {
  a1TempC: number;
  upperCritTempC: number;
  steelClass: HeatTreatmentResult['steelClass'];
} {
  const a1TempC = 727;
  if (carbonPct < 0.74) {
    const frac = (0.76 - carbonPct) / (0.76 - 0.022);
    return {
      a1TempC,
      upperCritTempC: 727 + (912 - 727) * frac,
      steelClass: 'Hypoeutectoid Steel',
    };
  }
  if (carbonPct <= 0.78) {
    return {
      a1TempC,
      upperCritTempC: 727,
      steelClass: 'Eutectoid Steel',
    };
  }
  const acm = 727 + ((carbonPct - 0.76) / (2.11 - 0.76)) * (1147 - 727);
  return {
    a1TempC,
    upperCritTempC: acm,
    steelClass: 'Hypereutectoid Steel',
  };
}

function evaluateTreatmentSnapshot(
  treatment: HeatTreatmentType,
  carbonPct: number,
  temperTempC: number,
  a1TempC: number,
  upperCritTempC: number,
  noseTimeS: number,
): TreatmentSnapshot {
  const isHyper = carbonPct > 0.78;
  const isHypo = carbonPct < 0.74;

  // Equilibrium Lever Rule microconstituent baseline
  let eqProFrac = 0;
  let eqPearliteFrac = 100;
  if (isHypo) {
    eqProFrac = ((0.76 - carbonPct) / (0.76 - 0.022)) * 100;
    eqPearliteFrac = 100 - eqProFrac;
  } else if (isHyper) {
    eqProFrac = ((carbonPct - 0.76) / (6.67 - 0.76)) * 100;
    eqPearliteFrac = 100 - eqProFrac;
  }

  // Carbon hardenable factor increases martensite retention on oil/fast quenches
  const hardenability = clamp(0.35 + carbonPct * 0.55, 0.35, 1.0);

  let label = '';
  let medium = '';
  let austTempC = upperCritTempC + 40;
  let austRule = '';
  let coolingRateCS = 0.05;
  let undercoolingC = 14;
  let pearliteSpacingUm: number | null = 0.85;
  let pearliteFracPct = eqPearliteFrac;
  let proeutectoidFracPct = eqProFrac;
  let bainiteFracPct = 0;
  let martensiteFracPct = 0;
  let dominantMicrostructure = '';

  // Base annealed mechanical profile scaling cleanly with carbonPct
  const cClamped = clamp(carbonPct, 0.15, 1.3);
  const annealedUts = 360 + cClamped * 420; // ~528 MPa at 0.40% C
  const annealedYield = 220 + cClamped * 240;
  const annealedHb = 105 + cClamped * 125;
  const annealedDuctility = clamp(34 - cClamped * 19, 8, 32);
  const annealedToughness = clamp(68 - Math.max(0, cClamped - 0.5) * 26, 30, 74);

  let utsMpa = annealedUts;
  let yieldMpa = annealedYield;
  let hardnessHb = annealedHb;
  let ductilityPct = annealedDuctility;
  let toughnessIndex = annealedToughness;

  if (treatment === 'full-annealing') {
    label = 'Full Annealing';
    medium = 'Furnace Cool';
    coolingRateCS = 0.05;
    undercoolingC = 14;
    pearliteSpacingUm = 0.85;
    austTempC = isHyper ? a1TempC + 40 : upperCritTempC + 40;
    austRule = isHyper
      ? 'A₁ + 40 °C (avoids coarse grain-boundary cementite network)'
      : 'A₃ + 40 °C (full austenitization before slow furnace cool)';
    dominantMicrostructure = isHypo
      ? 'Proeutectoid α-Ferrite + Coarse Pearlite'
      : isHyper
        ? 'Coarse Pearlite + Spheroidal/Proeutectoid Fe₃C'
        : '100% Coarse Lamellar Pearlite';
  } else if (treatment === 'normalising') {
    label = 'Normalising';
    medium = 'Still Air Cool';
    coolingRateCS = 1.6;
    undercoolingC = 48;
    pearliteSpacingUm = 0.25;
    austTempC = upperCritTempC + 55;
    austRule = isHyper
      ? 'A_cm + 55 °C (dissolves continuous Fe₃C network, then refines grains)'
      : 'A₃ + 55 °C (finer prior austenite & denser nucleation in air)';

    // Faster air cooling suppresses a fraction of proeutectoid phase & halves/thirds lamellae spacing
    proeutectoidFracPct = eqProFrac * 0.78;
    pearliteFracPct = 100 - proeutectoidFracPct;

    utsMpa = annealedUts * 1.22 + 35;
    yieldMpa = annealedYield * 1.28 + 30;
    hardnessHb = annealedHb * 1.24 + 12;
    ductilityPct = annealedDuctility * 0.82;
    toughnessIndex = clamp(annealedToughness + 6, 35, 82);
    dominantMicrostructure = isHypo
      ? 'Refined Ferrite + Fine Pearlite'
      : isHyper
        ? 'Fine Pearlite + Dispersed Thin Fe₃C'
        : '100% Fine Lamellar Pearlite';
  } else if (treatment === 'oil-quench') {
    label = 'Oil Quenching';
    medium = 'Agitated Oil Bath';
    coolingRateCS = 28;
    undercoolingC = 180;
    pearliteSpacingUm = 0.09;
    austTempC = isHyper ? a1TempC + 35 : upperCritTempC + 35;
    austRule = isHyper ? 'A₁ + 35 °C (intercritical quench)' : 'A₃ + 35 °C';

    const critFactor = clamp((28 * noseTimeS) / 16, 0.25, 0.92);
    martensiteFracPct = clamp(35 + 48 * hardenability * critFactor, 30, 82);
    bainiteFracPct = (100 - martensiteFracPct) * 0.65;
    pearliteFracPct = 100 - martensiteFracPct - bainiteFracPct;
    proeutectoidFracPct = 0;

    utsMpa = annealedUts * (1.55 + 0.35 * hardenability);
    yieldMpa = annealedYield * (1.8 + 0.35 * hardenability);
    hardnessHb = annealedHb * (1.85 + 0.35 * hardenability);
    ductilityPct = clamp(annealedDuctility * 0.38, 3.5, 13);
    toughnessIndex = clamp(42 - cClamped * 14, 18, 45);
    dominantMicrostructure = 'Martensite + Bainite / Very Fine Pearlite';
  } else if (treatment === 'water-quench') {
    label = 'Water Quenching (As-Quenched)';
    medium = 'Water / Brine Quench';
    coolingRateCS = 180;
    undercoolingC = 320;
    pearliteSpacingUm = null;
    austTempC = isHyper ? a1TempC + 35 : upperCritTempC + 35;
    austRule = isHyper ? 'A₁ + 35 °C (retain undissolved carbides)' : 'A₃ + 35 °C';

    martensiteFracPct = clamp(92 + cClamped * 4, 92, 99);
    bainiteFracPct = 100 - martensiteFracPct;
    pearliteFracPct = 0;
    proeutectoidFracPct = 0;

    utsMpa = 950 + cClamped * 950;
    yieldMpa = 780 + cClamped * 820;
    hardnessHb = clamp(340 + cClamped * 320, 360, 710);
    ductilityPct = clamp(5.5 - cClamped * 3.8, 0.8, 5.0);
    toughnessIndex = clamp(18 - cClamped * 10, 4, 20);
    dominantMicrostructure = 'Supersaturated BCT Martensite (High Hardness, Brittle)';
  } else {
    label = `Quench & Temper (${Math.round(temperTempC)} °C)`;
    medium = `Water Quench + Reheat ${Math.round(temperTempC)} °C`;
    coolingRateCS = 180;
    undercoolingC = 320;
    pearliteSpacingUm = null;
    austTempC = isHyper ? a1TempC + 35 : upperCritTempC + 35;
    austRule = 'Quench past CCT nose, then temper below A₁';

    martensiteFracPct = 96;
    bainiteFracPct = 4;
    pearliteFracPct = 0;
    proeutectoidFracPct = 0;

    const quenchUts = 950 + cClamped * 950;
    const quenchHb = clamp(340 + cClamped * 320, 360, 710);
    const tFrac = clamp((temperTempC - 200) / (650 - 200), 0, 1);

    // Higher tempering temperature softens martensite & precipitates fine Fe3C while boosting toughness
    utsMpa = quenchUts * (0.9 - 0.36 * tFrac);
    yieldMpa = utsMpa * (0.86 - 0.08 * tFrac);
    hardnessHb = quenchHb * (0.9 - 0.44 * tFrac);
    ductilityPct = clamp(4.5 + tFrac * (annealedDuctility * 0.65), 4, 22);
    toughnessIndex = clamp(32 + tFrac * 56, 30, 92);
    dominantMicrostructure = 'Tempered Martensite (α-Ferrite + Fine Dispersed Carbides)';
  }

  return {
    treatment,
    label,
    medium,
    austenitisingTempC: austTempC,
    austenitisingRule: austRule,
    coolingRateCS,
    undercoolingC,
    pearliteSpacingUm,
    pearliteFracPct,
    proeutectoidFracPct,
    bainiteFracPct,
    martensiteFracPct,
    dominantMicrostructure,
    utsMpa,
    yieldMpa,
    hardnessHb,
    ductilityPct,
    toughnessIndex,
  };
}

function buildCoolingPath(austTempC: number, coolingRateCS: number): CctPoint[] {
  // Newtonian-like quench trajectory mapped against log10(time [s]) from log10(t) = -0.3 to 4.4
  const pts: CctPoint[] = [];
  const logStart = -0.3;
  const logEnd = 4.4;
  // Time constant scaled so high coolingRateCS drops faster on log axis
  const tauS = 260 / Math.max(0.02, coolingRateCS);

  for (let i = 0; i <= 48; i++) {
    const logT = logStart + (logEnd - logStart) * (i / 48);
    const tSec = Math.pow(10, logT);
    const tempC = 40 + (austTempC - 40) * Math.exp(-tSec / tauS);
    pts.push({ log10Time: logT, tempC });
  }
  return pts;
}

/**
 * Computes Steel Heat Treatment transformation physics (CCT curve, critical temperatures,
 * pearlite interlamellar refinement, and mechanical property comparison across treatments).
 */
export function solveHeatTreatment(
  treatment: HeatTreatmentType,
  carbonPct: number,
  temperTempC = 450,
): HeatTreatmentResult {
  const c = clamp(carbonPct, 0.15, 1.3);
  const tTemp = clamp(temperTempC, 200, 650);
  const { a1TempC, upperCritTempC, steelClass } = criticalTemperatures(c);

  const msTempC = clamp(539 - 423 * c, 150, 480);
  const mfTempC = Math.max(25, msTempC - 215);

  // Higher carbon shifts CCT nose right (slower critical cooling rate / longer nose time)
  const cctNoseLogTime = clamp(0.15 + c * 0.85, 0.25, 1.25);
  const noseTimeS = Math.pow(10, cctNoseLogTime);

  const treatments: HeatTreatmentType[] = [
    'full-annealing',
    'normalising',
    'oil-quench',
    'quench-temper',
    'water-quench',
  ];

  const allTreatments = treatments.map((tr) =>
    evaluateTreatmentSnapshot(tr, c, tTemp, a1TempC, upperCritTempC, noseTimeS),
  );
  const annealedBaseline = allTreatments[0];
  const selected = allTreatments.find((s) => s.treatment === treatment) ?? annealedBaseline;

  // Build C-shaped CCT Pearlite Start (Ps) and Finish (Pf) curves around ~550 C nose
  const cctStartCurve: CctPoint[] = [];
  const cctFinishCurve: CctPoint[] = [];
  for (let i = 0; i <= 32; i++) {
    const temp = 280 + (715 - 280) * (i / 32);
    const norm = (temp - 540) / 170;
    const cShift = 1.45 * norm * norm + (temp > 670 ? Math.pow((temp - 670) / 35, 2) : 0);
    cctStartCurve.push({ log10Time: cctNoseLogTime + cShift, tempC: temp });
    cctFinishCurve.push({ log10Time: cctNoseLogTime + 0.9 + cShift * 1.05, tempC: temp });
  }

  const selectedCoolingPath = buildCoolingPath(selected.austenitisingTempC, selected.coolingRateCS);
  const annealedCoolingPath = buildCoolingPath(
    annealedBaseline.austenitisingTempC,
    annealedBaseline.coolingRateCS,
  );

  const temperingCurve: TemperPoint[] = [];
  for (let tt = 200; tt <= 650; tt += 25) {
    const snap = evaluateTreatmentSnapshot(
      'quench-temper',
      c,
      tt,
      a1TempC,
      upperCritTempC,
      noseTimeS,
    );
    temperingCurve.push({
      temperTempC: tt,
      utsMpa: snap.utsMpa,
      hardnessHb: snap.hardnessHb,
      toughnessIndex: snap.toughnessIndex,
    });
  }

  return {
    carbonPct: c,
    steelClass,
    a1TempC,
    upperCritTempC,
    msTempC,
    mfTempC,
    cctNoseLogTime,
    selected,
    annealedBaseline,
    allTreatments,
    cctStartCurve,
    cctFinishCurve,
    selectedCoolingPath,
    annealedCoolingPath,
    temperingCurve,
  };
}
