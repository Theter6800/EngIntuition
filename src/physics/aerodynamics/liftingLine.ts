export type WingPlanform = 'elliptic' | 'tapered';

export interface SpanStation {
  thetaRad: number;
  yNorm: number; // 2y / b in [-1, 1]
  chordNorm: number; // c(y) / c_avg
  gammaNorm: number; // Gamma(y) / (b * Vinf)
  gammaEllipticNorm: number; // Equal-CL elliptic reference
  clLocal: number;
  alphaInducedDeg: number;
  alphaGeomDeg: number;
}

export interface WingPolarPoint {
  alphaDeg: number;
  cl: number;
  cdTotal: number;
  cdInduced: number;
  lOverD: number;
}

export interface LiftingLineResult {
  planform: WingPlanform;
  aspectRatio: number;
  taperRatio: number;
  alphaRootDeg: number;
  twistDeg: number;
  cd0: number;
  cl: number;
  cdInduced: number;
  cdTotal: number;
  lOverD: number;
  maxLOverD: number;
  oswaldEfficiency: number;
  inducedDragFactorDelta: number;
  liftSlopePerRad: number;
  tipClRatio: number;
  stations: SpanStation[];
  dragPolar: WingPolarPoint[];
}

function solveLinearSystem(matrix: number[][], rhs: number[]): number[] {
  const n = rhs.length;
  const A = matrix.map((row) => [...row]);
  const b = [...rhs];

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let pivotVal = Math.abs(A[col][col]);
    for (let r = col + 1; r < n; r++) {
      const candidate = Math.abs(A[r][col]);
      if (candidate > pivotVal) {
        pivotVal = candidate;
        pivotRow = r;
      }
    }
    if (pivotRow !== col) {
      [A[col], A[pivotRow]] = [A[pivotRow], A[col]];
      [b[col], b[pivotRow]] = [b[pivotRow], b[col]];
    }

    const diag = Math.abs(A[col][col]) < 1e-12 ? 1e-12 : A[col][col];
    for (let r = col + 1; r < n; r++) {
      const factor = A[r][col] / diag;
      for (let c = col; c < n; c++) {
        A[r][c] -= factor * A[col][c];
      }
      b[r] -= factor * b[col];
    }
  }

  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let sum = b[r];
    for (let c = r + 1; c < n; c++) {
      sum -= A[r][c] * x[c];
    }
    x[r] = sum / (Math.abs(A[r][r]) < 1e-12 ? 1e-12 : A[r][r]);
  }
  return x;
}

function solveFourierCoefficients(
  planform: WingPlanform,
  aspectRatio: number,
  taperRatio: number,
  alphaRootDeg: number,
  twistDeg: number,
  nModes = 19,
): number[] {
  const matrix: number[][] = [];
  const rhs: number[] = [];

  for (let j = 0; j < nModes; j++) {
    const theta = ((j + 1) * Math.PI) / (nModes + 1);
    const sinT = Math.sin(theta);
    const absYNorm = Math.abs(Math.cos(theta));

    // b / c(y) = (4 / pi) * (b / c_avg) / sinT for elliptic, or exact tapered ratio
    let bOverC: number;
    if (planform === 'elliptic') {
      bOverC = (0.25 * Math.PI * aspectRatio) / Math.max(1e-4, sinT);
    } else {
      const lam = Math.max(0.15, Math.min(1.0, taperRatio));
      const cOverCAvg = (2 / (1 + lam)) * (1 - (1 - lam) * absYNorm);
      bOverC = aspectRatio / Math.max(1e-4, cOverCAvg);
    }

    const row: number[] = [];
    for (let n = 1; n <= nModes; n++) {
      const sinNT = Math.sin(n * theta);
      row.push(sinNT * ((2 * bOverC) / Math.PI + n / sinT));
    }
    matrix.push(row);

    const alphaLocalDeg = alphaRootDeg + absYNorm * twistDeg;
    rhs.push((alphaLocalDeg * Math.PI) / 180);
  }

  return solveLinearSystem(matrix, rhs);
}

/**
 * Solves Prandtl's Classical Lifting-Line Theory across elliptic and tapered/twisted 3D wings.
 */
export function solveLiftingLine(
  planform: WingPlanform,
  aspectRatio: number,
  taperRatio: number,
  alphaRootDeg: number,
  twistDeg: number,
  cd0: number,
): LiftingLineResult {
  const ar = Math.max(3, Math.min(20, aspectRatio));
  const lam = planform === 'elliptic' ? 1.0 : Math.max(0.15, Math.min(1.0, taperRatio));
  const safeCd0 = Math.max(0.005, Math.min(0.06, cd0));

  const aCoeffs = solveFourierCoefficients(planform, ar, lam, alphaRootDeg, twistDeg, 19);
  const a1 = aCoeffs[0];
  const cl = Math.PI * ar * a1;

  let sumNAn2 = 0;
  let delta = 0;
  for (let i = 0; i < aCoeffs.length; i++) {
    const n = i + 1;
    const an = aCoeffs[i];
    sumNAn2 += n * an * an;
    if (n >= 2 && Math.abs(a1) > 1e-8) {
      delta += n * Math.pow(an / a1, 2);
    }
  }

  const cdInduced = Math.PI * ar * sumNAn2;
  const oswaldEfficiency = Math.abs(a1) > 1e-8 ? 1 / (1 + delta) : 1.0;
  const cdTotal = safeCd0 + cdInduced;
  const lOverD = cl / Math.max(1e-6, cdTotal);
  const maxLOverD = 0.5 * Math.sqrt((Math.PI * oswaldEfficiency * ar) / safeCd0);

  // Compute spanwise distributions across 37 points (y/b/2 from -0.98 to +0.98)
  const nPlot = 37;
  const stations: SpanStation[] = [];
  for (let i = 0; i < nPlot; i++) {
    const theta = 0.08 + (i / (nPlot - 1)) * (Math.PI - 0.16);
    const sinT = Math.sin(theta);
    const yNorm = -Math.cos(theta);
    const absYNorm = Math.abs(yNorm);

    const chordNorm =
      planform === 'elliptic' ? (4 / Math.PI) * sinT : (2 / (1 + lam)) * (1 - (1 - lam) * absYNorm);

    let sumSin = 0;
    let sumNSin = 0;
    for (let k = 0; k < aCoeffs.length; k++) {
      const n = k + 1;
      const sinNT = Math.sin(n * theta);
      sumSin += aCoeffs[k] * sinNT;
      sumNSin += n * aCoeffs[k] * sinNT;
    }

    const gammaNorm = 2 * sumSin;
    const gammaEllipticNorm = 2 * a1 * sinT;
    const clLocal = (2 * ar * gammaNorm) / Math.max(1e-4, chordNorm);
    const alphaInducedDeg = ((sumNSin / sinT) * 180) / Math.PI;
    const alphaGeomDeg = alphaRootDeg + absYNorm * twistDeg;

    stations.push({
      thetaRad: theta,
      yNorm,
      chordNorm,
      gammaNorm,
      gammaEllipticNorm,
      clLocal,
      alphaInducedDeg,
      alphaGeomDeg,
    });
  }

  const rootCl = stations[Math.floor(nPlot / 2)].clLocal;
  const tipCl = stations[nPlot - 1].clLocal;
  const tipClRatio = Math.abs(rootCl) > 1e-6 ? tipCl / rootCl : 1;

  // Compute overall 3D lift-curve slope dCL/dalpha around operating AoA
  const aCoeffsPlus = solveFourierCoefficients(planform, ar, lam, alphaRootDeg + 1, twistDeg, 19);
  const clPlus = Math.PI * ar * aCoeffsPlus[0];
  const liftSlopePerRad = ((clPlus - cl) * 180) / Math.PI;

  const dragPolar: WingPolarPoint[] = [];
  for (let a = -2; a <= 14; a += 1) {
    const c = solveFourierCoefficients(planform, ar, lam, a, twistDeg, 15);
    const clP = Math.PI * ar * c[0];
    let sum2 = 0;
    for (let k = 0; k < c.length; k++) {
      sum2 += (k + 1) * c[k] * c[k];
    }
    const cdI = Math.PI * ar * sum2;
    const cdT = safeCd0 + cdI;
    dragPolar.push({
      alphaDeg: a,
      cl: clP,
      cdTotal: cdT,
      cdInduced: cdI,
      lOverD: clP / cdT,
    });
  }

  return {
    planform,
    aspectRatio: ar,
    taperRatio: lam,
    alphaRootDeg,
    twistDeg,
    cd0: safeCd0,
    cl,
    cdInduced,
    cdTotal,
    lOverD,
    maxLOverD,
    oswaldEfficiency,
    inducedDragFactorDelta: delta,
    liftSlopePerRad,
    tipClRatio,
    stations,
    dragPolar,
  };
}
