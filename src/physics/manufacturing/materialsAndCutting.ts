export interface FeCPhaseResult {
  carbonPct: number;
  tempC: number;
  steelClass: 'Hypoeutectoid Steel' | 'Eutectoid Steel' | 'Hypereutectoid Steel' | 'Cast Iron';
  regionLabel: string;
  alphaFerritePct: number;
  cementitePct: number;
  austenitePct: number;
  liquidPct: number;
  proeutectoidPct: number;
  pearlitePct: number;
  proeutectoidPhase:
    'α-Ferrite' | 'Fe₃C Cementite' | 'None (100% Pearlite)' | 'Ledeburite + Cementite';
}

export interface MerchantCuttingResult {
  rakeDeg: number;
  frictionDeg: number;
  muFriction: number;
  chipRatioR: number;
  shearAngleDeg: number;
  merchantOptimalPhiDeg: number;
  shearForceN: number;
  resultantForceN: number;
  cuttingForceFcN: number;
  thrustForceFtN: number;
  frictionForceFN: number;
  normalForceNN: number;
  cuttingVelocityMMin: number;
  taylorExponentN: number;
  taylorToolLifeMin: number;
  specificEnergyJMm3: number;
  phiCurve: Array<{ phiDeg: number; fcN: number }>;
}

/**
 * Computes Iron-Carbon (Fe-Fe3C) Lever Rule phase fractions and room-temperature microconstituents
 * (eutectoid at 0.76 wt% C, 727 C; eutectic at 4.3 wt% C, 1147 C).
 */
export function solveFeCarbonDiagram(carbonPct: number, tempC: number): FeCPhaseResult {
  const c = Math.max(0.02, Math.min(4.5, carbonPct));
  const t = Math.max(400, Math.min(1550, tempC));

  const cEutectoid = 0.76;
  const cMaxFerrite = 0.022;
  const cMaxAustenite = 2.11;
  const cEutectic = 4.3;
  const cCementite = 6.67;

  const steelClass =
    c > cMaxAustenite
      ? 'Cast Iron'
      : Math.abs(c - cEutectoid) < 0.03
        ? 'Eutectoid Steel'
        : c < cEutectoid
          ? 'Hypoeutectoid Steel'
          : 'Hypereutectoid Steel';

  // Microconstituents just below 727 C
  let proeutectoidPct = 0;
  let pearlitePct = 0;
  let proeutectoidPhase: FeCPhaseResult['proeutectoidPhase'] = 'None (100% Pearlite)';

  if (c <= cMaxFerrite) {
    proeutectoidPct = 100;
    pearlitePct = 0;
    proeutectoidPhase = 'α-Ferrite';
  } else if (c < cEutectoid - 0.015) {
    proeutectoidPct = ((cEutectoid - c) / (cEutectoid - cMaxFerrite)) * 100;
    pearlitePct = 100 - proeutectoidPct;
    proeutectoidPhase = 'α-Ferrite';
  } else if (c <= cEutectoid + 0.015) {
    proeutectoidPct = 0;
    pearlitePct = 100;
    proeutectoidPhase = 'None (100% Pearlite)';
  } else if (c <= cMaxAustenite) {
    proeutectoidPct = ((c - cEutectoid) / (cCementite - cEutectoid)) * 100;
    pearlitePct = 100 - proeutectoidPct;
    proeutectoidPhase = 'Fe₃C Cementite';
  } else {
    proeutectoidPhase = 'Ledeburite + Cementite';
    proeutectoidPct = ((c - cMaxAustenite) / (cCementite - cMaxAustenite)) * 100;
    pearlitePct = 100 - proeutectoidPct;
  }

  let alphaFerritePct = 0;
  let cementitePct = 0;
  let austenitePct = 0;
  let liquidPct = 0;
  let regionLabel = 'α-Ferrite + Fe₃C (Pearlite + Proeutectoid)';

  if (t < 727) {
    alphaFerritePct = ((cCementite - c) / (cCementite - 0.008)) * 100;
    cementitePct = 100 - alphaFerritePct;
    regionLabel = 'Sub-Eutectoid Solid (α-Ferrite + Fe₃C)';
  } else if (t <= 1147) {
    // Approximate A3 line (912 -> 727 across 0 -> 0.76) and Acm line (727 -> 1147 across 0.76 -> 2.11)
    const cA3 =
      c <= cEutectoid ? Math.max(0.02, 0.76 * ((912 - Math.min(912, t)) / (912 - 727))) : 0;
    const cAcm = 0.76 + (2.11 - 0.76) * ((t - 727) / (1147 - 727));
    if (c < cA3) {
      austenitePct = ((c - cMaxFerrite) / Math.max(1e-3, cA3 - cMaxFerrite)) * 100;
      austenitePct = Math.max(0, Math.min(100, austenitePct));
      alphaFerritePct = 100 - austenitePct;
      regionLabel = 'Intercritical Dual-Phase (α + γ)';
    } else if (c <= cAcm) {
      austenitePct = 100;
      regionLabel = 'Single-Phase Austenite (γ)';
    } else {
      austenitePct = ((cCementite - c) / (cCementite - cAcm)) * 100;
      cementitePct = 100 - austenitePct;
      regionLabel = 'γ-Austenite + Fe₃C';
    }
  } else {
    // Liquid / Mushy zone: Liquidus approximated from 1538 C (0%) -> 1147 C (4.3%) -> 1250 C (5%)
    const tLiq =
      c <= cEutectic ? 1538 - ((1538 - 1147) * c) / cEutectic : 1147 + (c - cEutectic) * 140;
    if (t >= tLiq) {
      liquidPct = 100;
      regionLabel = '100% Molten Liquid (L)';
    } else if (c <= cEutectic) {
      const cSolidus = Math.min(2.11, (2.11 * (1538 - t)) / (1538 - 1147));
      const cLiquidus = (cEutectic * (1538 - t)) / (1538 - 1147);
      if (c <= cSolidus) {
        austenitePct = 100;
        regionLabel = 'Single-Phase Austenite (γ)';
      } else {
        liquidPct = ((c - cSolidus) / Math.max(1e-3, cLiquidus - cSolidus)) * 100;
        liquidPct = Math.max(0, Math.min(100, liquidPct));
        austenitePct = 100 - liquidPct;
        regionLabel = 'Mushy Zone (γ + Liquid)';
      }
    } else {
      liquidPct = ((cCementite - c) / (cCementite - cEutectic)) * 100;
      cementitePct = 100 - liquidPct;
      regionLabel = 'Liquid + Primary Fe₃C';
    }
  }

  return {
    carbonPct: c,
    tempC: t,
    steelClass,
    regionLabel,
    alphaFerritePct,
    cementitePct,
    austenitePct,
    liquidPct,
    proeutectoidPct,
    pearlitePct,
    proeutectoidPhase,
  };
}

/**
 * Solves Orthogonal Metal Cutting (Merchant's Circle Force Analysis) + Taylor Tool Life VT^n = C.
 */
export function solveMerchantCutting(
  rakeDeg: number,
  frictionDeg: number,
  chipRatioR: number,
  cuttingVelocityMMin = 90,
  taylorExponentN = 0.25,
  tauShearMpa = 420,
): MerchantCuttingResult {
  const alphaRad = (rakeDeg * Math.PI) / 180;
  const betaRad = (frictionDeg * Math.PI) / 180;
  const muFriction = Math.tan(betaRad);
  const rc = Math.max(0.2, Math.min(0.85, chipRatioR));

  const phiRad = Math.atan((rc * Math.cos(alphaRad)) / Math.max(1e-4, 1 - rc * Math.sin(alphaRad)));
  const shearAngleDeg = (phiRad * 180) / Math.PI;
  const merchantOptimalPhiDeg = 45 + 0.5 * rakeDeg - 0.5 * frictionDeg;

  // Uncut chip thickness t = 0.25 mm, width b = 3.0 mm
  const areaShearMm2 = 0.25 * 3.0;
  const evalAtPhi = (pRad: number) => {
    const fs = (tauShearMpa * areaShearMm2) / Math.max(0.15, Math.sin(pRad));
    const denomCos = Math.max(0.15, Math.cos(pRad + betaRad - alphaRad));
    const rForce = fs / denomCos;
    const fc = rForce * Math.cos(betaRad - alphaRad);
    const ft = rForce * Math.sin(betaRad - alphaRad);
    return { fs, rForce, fc, ft };
  };

  const cur = evalAtPhi(phiRad);
  const fFrict = cur.rForce * Math.sin(betaRad);
  const nNorm = cur.rForce * Math.cos(betaRad);

  // Taylor tool life VT^n = C calibrated to C = 250 m/min * min^n
  const v = Math.max(20, cuttingVelocityMMin);
  const nExp = Math.max(0.1, Math.min(0.5, taylorExponentN));
  const cTaylor = 220;
  const taylorToolLifeMin = Math.pow(cTaylor / v, 1 / nExp);

  // Specific cutting energy u_c = Fc / (b * t) [N/mm^2 = J/cm^3 => /1000 for J/mm^3]
  const specificEnergyJMm3 = cur.fc / areaShearMm2 / 1000;

  const phiCurve: Array<{ phiDeg: number; fcN: number }> = [];
  for (let pd = 12; pd <= 50; pd += 2) {
    phiCurve.push({ phiDeg: pd, fcN: evalAtPhi((pd * Math.PI) / 180).fc });
  }

  return {
    rakeDeg,
    frictionDeg,
    muFriction,
    chipRatioR: rc,
    shearAngleDeg,
    merchantOptimalPhiDeg,
    shearForceN: cur.fs,
    resultantForceN: cur.rForce,
    cuttingForceFcN: cur.fc,
    thrustForceFtN: cur.ft,
    frictionForceFN: fFrict,
    normalForceNN: nNorm,
    cuttingVelocityMMin: v,
    taylorExponentN: nExp,
    taylorToolLifeMin,
    specificEnergyJMm3,
    phiCurve,
  };
}
