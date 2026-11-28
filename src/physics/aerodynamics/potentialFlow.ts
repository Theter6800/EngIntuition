export type PotentialFlowMode = 'cylinder' | 'airfoil';

export interface FlowPoint {
  x: number;
  y: number;
}

export interface SurfacePressurePoint {
  sFrac: number;
  angleDeg: number;
  cpUpper: number;
  cpLower: number;
}

export interface PotentialFlowResult {
  mode: PotentialFlowMode;
  vInfMs: number;
  alphaDeg: number;
  camberPct: number;
  thicknessPct: number;
  gammaActual: number;
  gammaKutta: number;
  gammaRatio: number;
  liftPerSpanNpm: number;
  cl: number;
  stagnationCount: number;
  stagnationPoints: FlowPoint[];
  bodyContour: FlowPoint[];
  streamlines: FlowPoint[][];
  cpPlot: SurfacePressurePoint[];
}

interface Complex {
  re: number;
  im: number;
}

const RHO_SEA_LEVEL = 1.225;

function cAdd(a: Complex, b: Complex): Complex {
  return { re: a.re + b.re, im: a.im + b.im };
}

function cSub(a: Complex, b: Complex): Complex {
  return { re: a.re - b.re, im: a.im - b.im };
}

function cMul(a: Complex, b: Complex): Complex {
  return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re };
}

function cDiv(a: Complex, b: Complex): Complex {
  const denom = Math.max(1e-12, b.re * b.re + b.im * b.im);
  return {
    re: (a.re * b.re + a.im * b.im) / denom,
    im: (a.im * b.re - a.re * b.im) / denom,
  };
}

function cAbs(a: Complex): number {
  return Math.hypot(a.re, a.im);
}

/**
 * Conformal map z(zeta) = zeta + b^2 / zeta when b > 0, or pure identity z = zeta for cylinder (b = 0).
 */
function mapZetaToZ(zeta: Complex, b: number): Complex {
  if (b <= 0) return zeta;
  const b2OverZeta = cDiv({ re: b * b, im: 0 }, zeta);
  return cAdd(zeta, b2OverZeta);
}

/**
 * Complex velocity dW/dzeta in the circle zeta-plane:
 *   dW/dzeta = Vinf*e^{-i alpha} - Vinf*R^2*e^{i alpha} / w^2 + i*Gamma / (2*pi*w)
 */
function circleComplexVelocity(
  zeta: Complex,
  zeta0: Complex,
  radius: number,
  vInf: number,
  alphaRad: number,
  gamma: number,
): Complex {
  const w = cSub(zeta, zeta0);
  const w2 = cMul(w, w);
  const freeTerm: Complex = {
    re: vInf * Math.cos(alphaRad),
    im: -vInf * Math.sin(alphaRad),
  };
  const doubletNum: Complex = {
    re: vInf * radius * radius * Math.cos(alphaRad),
    im: vInf * radius * radius * Math.sin(alphaRad),
  };
  const doubletTerm = cDiv(doubletNum, w2);
  const vortexTerm = cDiv({ re: 0, im: gamma / (2 * Math.PI) }, w);
  return cAdd(cSub(freeTerm, doubletTerm), vortexTerm);
}

/**
 * Computes potential flow around a rotating circular cylinder (Magnus effect) or
 * Joukowsky airfoil with adjustable circulation ratio relative to the Kutta condition.
 */
export function solvePotentialFlow(
  mode: PotentialFlowMode,
  vInfMs: number,
  alphaDeg: number,
  camberPct: number,
  thicknessPct: number,
  gammaRatio: number,
): PotentialFlowResult {
  const vInf = Math.max(1, Math.min(80, vInfMs));
  const safeAlphaDeg = mode === 'cylinder' ? 0 : Math.max(-12, Math.min(18, alphaDeg));
  const alphaRad = (safeAlphaDeg * Math.PI) / 180;

  // Circle parameters in zeta-plane
  const b = mode === 'cylinder' ? 0 : 1.0;
  const eps = mode === 'cylinder' ? 0 : Math.max(0.03, Math.min(0.18, thicknessPct / 130));
  const delta = mode === 'cylinder' ? 0 : Math.max(-0.12, Math.min(0.16, (camberPct / 100) * 2));
  const zeta0: Complex = mode === 'cylinder' ? { re: 0, im: 0 } : { re: -eps, im: delta };
  const radius = mode === 'cylinder' ? 1.0 : Math.hypot(b + eps, delta);

  const beta = mode === 'cylinder' ? 0 : Math.atan2(delta, b + eps);
  // Threshold / reference circulation:
  //   Cylinder: Gamma_crit = 4*pi*Vinf*R (stagnation points coalesce at bottom)
  //   Airfoil: Gamma_Kutta = 4*pi*Vinf*R*sin(alpha + beta)
  const gammaRef =
    mode === 'cylinder'
      ? 4 * Math.PI * vInf * radius
      : 4 * Math.PI * vInf * radius * Math.sin(alphaRad + beta);

  const gammaActual =
    mode === 'airfoil' && Math.abs(gammaRef) < 1e-6
      ? (gammaRatio - 1) * 4 * Math.PI * vInf * radius * 0.15
      : gammaRatio * gammaRef;

  // Body contour and surface Cp
  const nBody = 120;
  const bodyRaw: Complex[] = [];
  for (let i = 0; i <= nBody; i++) {
    const phi = (i / nBody) * 2 * Math.PI;
    const zeta: Complex = {
      re: zeta0.re + radius * Math.cos(phi),
      im: zeta0.im + radius * Math.sin(phi),
    };
    bodyRaw.push(mapZetaToZ(zeta, b));
  }

  let minX = Infinity;
  let maxX = -Infinity;
  for (const pt of bodyRaw) {
    if (pt.re < minX) minX = pt.re;
    if (pt.re > maxX) maxX = pt.re;
  }
  const chordRaw = Math.max(1e-6, maxX - minX);
  const scale = mode === 'cylinder' ? 1.0 : 2.0 / chordRaw;
  const xCenter = 0.5 * (minX + maxX);

  const normalizeZ = (pt: Complex): FlowPoint => ({
    x: (pt.re - xCenter) * scale,
    y: pt.im * scale,
  });

  const bodyContour = bodyRaw.map(normalizeZ);

  // Compute stagnation points on the circle or detached below
  const sinArg = -gammaActual / (4 * Math.PI * vInf * radius);
  const stagnationPoints: FlowPoint[] = [];
  if (Math.abs(sinArg) <= 1) {
    const thetaRel1 = Math.asin(sinArg);
    const thetaRel2 = Math.PI - thetaRel1;
    for (const thetaRel of [thetaRel1, thetaRel2]) {
      const phi = thetaRel + alphaRad;
      const zetaStag: Complex = {
        re: zeta0.re + radius * Math.cos(phi),
        im: zeta0.im + radius * Math.sin(phi),
      };
      stagnationPoints.push(normalizeZ(mapZetaToZ(zetaStag, b)));
    }
  } else {
    // Detached off-body stagnation point (cylinder when |gammaRatio| > 1)
    const s = Math.abs(sinArg);
    const rFactor = s + Math.sqrt(s * s - 1);
    const phiDetached = (sinArg < 0 ? -Math.PI / 2 : Math.PI / 2) + alphaRad;
    const zetaDet: Complex = {
      re: zeta0.re + radius * rFactor * Math.cos(phiDetached),
      im: zeta0.im + radius * rFactor * Math.sin(phiDetached),
    };
    stagnationPoints.push(normalizeZ(mapZetaToZ(zetaDet, b)));
  }

  // Trace streamlines in circle zeta-plane via RK2 and map to z-plane
  const streamlines: FlowPoint[][] = [];
  const ySeeds = [-2.0, -1.5, -1.05, -0.68, -0.36, -0.14, 0.0, 0.14, 0.36, 0.68, 1.05, 1.5, 2.0];
  const ds = 0.085;
  const maxSteps = 145;

  for (const y0 of ySeeds) {
    const startAngleOffset = -alphaRad;
    const xStart = -4.2;
    let zeta: Complex = {
      re: xStart * Math.cos(startAngleOffset) + y0 * Math.sin(startAngleOffset),
      im: -xStart * Math.sin(startAngleOffset) + y0 * Math.cos(startAngleOffset),
    };
    const pts: FlowPoint[] = [];

    for (let step = 0; step < maxSteps; step++) {
      const rel = cSub(zeta, zeta0);
      const rRel = cAbs(rel);
      if (rRel < radius * 1.015) {
        const pushScale = (radius * 1.015) / Math.max(1e-6, rRel);
        zeta = {
          re: zeta0.re + rel.re * pushScale,
          im: zeta0.im + rel.im * pushScale,
        };
      }
      const mapped = normalizeZ(mapZetaToZ(zeta, b));
      pts.push(mapped);
      if (mapped.x > 3.6 || Math.abs(mapped.y) > 3.4) break;

      const dw1 = circleComplexVelocity(zeta, zeta0, radius, vInf, alphaRad, gammaActual);
      const v1: Complex = { re: dw1.re, im: -dw1.im };
      const spd1 = cAbs(v1);
      if (spd1 < 1e-4) break;
      const mid: Complex = {
        re: zeta.re + 0.5 * ds * (v1.re / spd1),
        im: zeta.im + 0.5 * ds * (v1.im / spd1),
      };
      const dw2 = circleComplexVelocity(mid, zeta0, radius, vInf, alphaRad, gammaActual);
      const v2: Complex = { re: dw2.re, im: -dw2.im };
      const spd2 = cAbs(v2);
      if (spd2 < 1e-4) break;

      zeta = {
        re: zeta.re + ds * (v2.re / spd2),
        im: zeta.im + ds * (v2.im / spd2),
      };
    }

    if (pts.length > 4) {
      streamlines.push(pts);
    }
  }

  // Compute upper vs lower Cp along chordwise / angular parameter
  const cpPlot: SurfacePressurePoint[] = [];
  const nCp = 40;
  for (let i = 1; i < nCp; i++) {
    const phiTop = Math.PI - (i / nCp) * Math.PI; // pi (LE) -> 0 (TE)
    const phiBot = Math.PI + (i / nCp) * Math.PI; // pi (LE) -> 2pi (TE)

    const evalCp = (phi: number): number => {
      const zeta: Complex = {
        re: zeta0.re + radius * Math.cos(phi),
        im: zeta0.im + radius * Math.sin(phi),
      };
      const dwDzeta = circleComplexVelocity(zeta, zeta0, radius, vInf, alphaRad, gammaActual);
      let spdZ = cAbs(dwDzeta);
      if (b > 0) {
        const zetaSq = cMul(zeta, zeta);
        const dzDzeta = cSub({ re: 1, im: 0 }, cDiv({ re: b * b, im: 0 }, zetaSq));
        const jac = Math.max(0.06, cAbs(dzDzeta));
        spdZ = spdZ / jac;
      }
      return Math.max(-5, Math.min(1, 1 - (spdZ / vInf) * (spdZ / vInf)));
    };

    cpPlot.push({
      sFrac: i / nCp,
      angleDeg: (i / nCp) * 180,
      cpUpper: evalCp(phiTop),
      cpLower: evalCp(phiBot),
    });
  }

  const refChordOrDiameter = mode === 'cylinder' ? 2 * radius : chordRaw;
  const liftPerSpanNpm = RHO_SEA_LEVEL * vInf * gammaActual;
  const cl = (2 * gammaActual) / (vInf * refChordOrDiameter);

  return {
    mode,
    vInfMs: vInf,
    alphaDeg: safeAlphaDeg,
    camberPct,
    thicknessPct,
    gammaActual,
    gammaKutta: gammaRef,
    gammaRatio,
    liftPerSpanNpm,
    cl,
    stagnationCount: stagnationPoints.length,
    stagnationPoints,
    bodyContour,
    streamlines,
    cpPlot,
  };
}
