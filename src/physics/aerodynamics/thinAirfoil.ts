export interface AirfoilSample {
  xFrac: number;
  xUpper: number;
  yUpper: number;
  xLower: number;
  yLower: number;
  yCamber: number;
  deltaCp: number;
}

export interface ClAlphaPoint {
  alphaDeg: number;
  cl: number;
}

export interface ThinAirfoilResult {
  camberFrac: number;
  camberPosFrac: number;
  thicknessFrac: number;
  alphaDeg: number;
  mach: number;
  betaPG: number;
  a0: number;
  a1: number;
  a2: number;
  alphaZeroLiftDeg: number;
  cl: number;
  cmQuarterChord: number;
  cmLeadingEdge: number;
  xCpFrac: number | null;
  liftSlopePerRad: number;
  samples: AirfoilSample[];
  clAlphaCurve: ClAlphaPoint[];
}

function nacaCamber(x: number, m: number, p: number): { z: number; dzdx: number } {
  if (m <= 1e-7) return { z: 0, dzdx: 0 };
  const pc = Math.max(0.05, Math.min(0.95, p));
  if (x < pc) {
    return {
      z: (m / (pc * pc)) * (2 * pc * x - x * x),
      dzdx: ((2 * m) / (pc * pc)) * (pc - x),
    };
  }
  const oneMinusP = 1 - pc;
  return {
    z: (m / (oneMinusP * oneMinusP)) * (1 - 2 * pc + 2 * pc * x - x * x),
    dzdx: ((2 * m) / (oneMinusP * oneMinusP)) * (pc - x),
  };
}

function nacaHalfThickness(x: number, t: number): number {
  const xc = Math.max(0, Math.min(1, x));
  return (
    5 *
    t *
    (0.2969 * Math.sqrt(xc) -
      0.126 * xc -
      0.3516 * xc * xc +
      0.2843 * xc * xc * xc -
      0.1036 * xc * xc * xc * xc)
  );
}

/**
 * Solves NACA 4-digit Thin Airfoil Theory via Glauert Fourier expansion
 * with optional subsonic Prandtl-Glauert compressibility correction.
 */
export function solveThinAirfoil(
  camberPct: number,
  camberPosTenths: number,
  thicknessPct: number,
  alphaDeg: number,
  mach = 0,
): ThinAirfoilResult {
  const m = Math.max(0, Math.min(0.09, camberPct / 100));
  const p = Math.max(0.1, Math.min(0.7, camberPosTenths / 10));
  const t = Math.max(0.04, Math.min(0.24, thicknessPct / 100));
  const safeMach = Math.max(0, Math.min(0.75, mach));
  const betaPG = Math.sqrt(Math.max(0.2, 1 - safeMach * safeMach));
  const alphaRad = (alphaDeg * Math.PI) / 180;

  // Gauss-Chebyshev midpoint quadrature over theta in (0, pi)
  const nQuad = 240;
  const maxMode = 8;
  let intDz = 0;
  const aModes = new Array<number>(maxMode + 1).fill(0);

  for (let k = 0; k < nQuad; k++) {
    const theta = ((k + 0.5) * Math.PI) / nQuad;
    const x = 0.5 * (1 - Math.cos(theta));
    const { dzdx } = nacaCamber(x, m, p);
    intDz += dzdx / nQuad;
    for (let n = 1; n <= maxMode; n++) {
      aModes[n] += (2 * dzdx * Math.cos(n * theta)) / nQuad;
    }
  }

  const a0 = alphaRad - intDz;
  const a1 = aModes[1];
  const a2 = aModes[2];

  const alphaZeroLiftRad = intDz - 0.5 * a1;
  const alphaZeroLiftDeg = (alphaZeroLiftRad * 180) / Math.PI;

  const clInc = 2 * Math.PI * (a0 + 0.5 * a1);
  const cmQuarterInc = -0.25 * Math.PI * (a1 - a2);

  const cl = clInc / betaPG;
  const cmQuarterChord = cmQuarterInc / betaPG;
  const cmLeadingEdge = -0.25 * cl + cmQuarterChord;
  const xCpFrac = Math.abs(cl) > 1e-4 ? 0.25 - cmQuarterChord / cl : null;

  const nSamples = 65;
  const samples: AirfoilSample[] = [];
  for (let i = 0; i < nSamples; i++) {
    // Cosine-clustered spacing along chord for crisp leading edge geometry
    const beta = (i / (nSamples - 1)) * Math.PI;
    const xFrac = 0.5 * (1 - Math.cos(beta));
    const { z: yCamber, dzdx } = nacaCamber(xFrac, m, p);
    const yt = nacaHalfThickness(xFrac, t);
    const phiSurf = Math.atan(dzdx);

    const xUpper = xFrac - yt * Math.sin(phiSurf);
    const yUpper = yCamber + yt * Math.cos(phiSurf);
    const xLower = xFrac + yt * Math.sin(phiSurf);
    const yLower = yCamber - yt * Math.cos(phiSurf);

    // Clamp interior theta slightly away from 0 and pi for finite loading display
    const thetaCp = Math.max(0.14, Math.min(Math.PI - 0.04, beta));
    const sinT = Math.sin(thetaCp);
    let dCpInc = 4 * a0 * ((1 + Math.cos(thetaCp)) / sinT);
    for (let n = 1; n <= maxMode; n++) {
      dCpInc += 4 * aModes[n] * Math.sin(n * thetaCp);
    }

    samples.push({
      xFrac,
      xUpper,
      yUpper,
      xLower,
      yLower,
      yCamber,
      deltaCp: i === nSamples - 1 ? 0 : dCpInc / betaPG,
    });
  }

  const liftSlopePerRad = (2 * Math.PI) / betaPG;
  const clAlphaCurve: ClAlphaPoint[] = [];
  for (let a = -8; a <= 14; a += 1) {
    const aRad = (a * Math.PI) / 180;
    clAlphaCurve.push({
      alphaDeg: a,
      cl: liftSlopePerRad * (aRad - alphaZeroLiftRad),
    });
  }

  return {
    camberFrac: m,
    camberPosFrac: p,
    thicknessFrac: t,
    alphaDeg,
    mach: safeMach,
    betaPG,
    a0,
    a1,
    a2,
    alphaZeroLiftDeg,
    cl,
    cmQuarterChord,
    cmLeadingEdge,
    xCpFrac,
    liftSlopePerRad,
    samples,
    clAlphaCurve,
  };
}
