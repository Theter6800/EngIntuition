export type VectorFieldKind = 'radialSource' | 'solidRotation' | 'freeVortex' | 'generalAffine';

export interface VectorFieldArrow {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface VectorCalculusResult {
  fieldKind: VectorFieldKind;
  strengthK: number;
  loopRadiusR: number;
  divergence: number;
  curlZ: number;
  isConservative: boolean;
  isIncompressible: boolean;
  fluxIntegral: number;
  circulationIntegral: number;
  arrows: VectorFieldArrow[];
}

export type RootFuncKind = 'cubicWellBehaved' | 'flatTangentTrap' | 'trigWave';

export interface NrStep {
  iter: number;
  x: number;
  fx: number;
  dfx: number;
  xNext: number;
}

export interface NumericalMethodsResult {
  funcKind: RootFuncKind;
  x0: number;
  nPanels: number;
  rootConverged: boolean;
  rootEst: number;
  nrSteps: NrStep[];
  exactIntegral: number;
  trapezoidalEst: number;
  simpsonEst: number;
  trapError: number;
  simpsonError: number;
  curve: Array<{ x: number; y: number }>;
}

export type DistKind = 'normal' | 'poisson' | 'binomial';

export interface ProbabilityDistResult {
  kind: DistKind;
  mean: number;
  stdDev: number;
  variance: number;
  cutoffX: number;
  zScore: number;
  pLessEqual: number;
  pGreater: number;
  bars: Array<{ x: number; pdf: number; inTail: boolean }>;
}

function normalPdf(x: number, mu: number, sigma: number): number {
  const z = (x - mu) / sigma;
  return Math.exp(-0.5 * z * z) / (sigma * Math.sqrt(2 * Math.PI));
}

function normalCdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  const p =
    d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z >= 0 ? 1 - p : p;
}

/**
 * Evaluates 2D vector field divergence, curl_z, Stokes circulation, and Gauss outward flux
 * over a closed circular boundary of radius R.
 */
export function solveVectorFieldCalculus(
  fieldKind: VectorFieldKind,
  strengthK: number,
  loopRadiusR: number,
  shearSkewC = 0.6,
): VectorCalculusResult {
  const k = strengthK;
  const r = Math.max(0.4, Math.min(2.4, loopRadiusR));
  const area = Math.PI * r * r;

  const evalField = (x: number, y: number): { vx: number; vy: number } => {
    if (fieldKind === 'radialSource') return { vx: k * x, vy: k * y };
    if (fieldKind === 'solidRotation') return { vx: -k * y, vy: k * x };
    if (fieldKind === 'freeVortex') {
      const r2 = Math.max(0.08, x * x + y * y);
      return { vx: (-k * y) / r2, vy: (k * x) / r2 };
    }
    return { vx: k * x + shearSkewC * y, vy: shearSkewC * x + 0.5 * k * y };
  };

  let divergence = 0;
  let curlZ = 0;
  if (fieldKind === 'radialSource') {
    divergence = 2 * k;
    curlZ = 0;
  } else if (fieldKind === 'solidRotation') {
    divergence = 0;
    curlZ = 2 * k;
  } else if (fieldKind === 'freeVortex') {
    divergence = 0;
    curlZ = 0; // irrotational everywhere outside r=0 singularity!
  } else {
    divergence = 1.5 * k;
    curlZ = 0; // symmetric matrix => dQ/dx - dP/dy = shearSkewC - shearSkewC = 0!
  }

  // Numerical Gauss Flux and Stokes Circulation around circle of radius r
  const nSeg = 90;
  const dTheta = (2 * Math.PI) / nSeg;
  let fluxIntegral = 0;
  let circulationIntegral = 0;
  for (let i = 0; i < nSeg; i++) {
    const th = (i + 0.5) * dTheta;
    const x = r * Math.cos(th);
    const y = r * Math.sin(th);
    const { vx, vy } = evalField(x, y);
    const nx = Math.cos(th);
    const ny = Math.sin(th);
    const tx = -Math.sin(th);
    const ty = Math.cos(th);
    fluxIntegral += (vx * nx + vy * ny) * r * dTheta;
    circulationIntegral += (vx * tx + vy * ty) * r * dTheta;
  }

  const arrows: VectorFieldArrow[] = [];
  for (let gx = -2; gx <= 2; gx += 0.8) {
    for (let gy = -2; gy <= 2; gy += 0.8) {
      if (Math.hypot(gx, gy) < 0.25) continue;
      const { vx, vy } = evalField(gx, gy);
      arrows.push({ x: gx, y: gy, vx, vy });
    }
  }

  void area;

  return {
    fieldKind,
    strengthK: k,
    loopRadiusR: r,
    divergence,
    curlZ,
    isConservative:
      fieldKind !== 'solidRotation' &&
      (fieldKind !== 'freeVortex' || Math.abs(circulationIntegral) < 1e-4),
    isIncompressible: Math.abs(divergence) < 1e-4,
    fluxIntegral,
    circulationIntegral,
    arrows,
  };
}

/**
 * Runs 6 iterations of Newton-Raphson root finding plus Trapezoidal and Simpson 1/3
 * definite integration over [0, 3] with exact analytic reference comparisons.
 */
export function solveNumericalMethods(
  funcKind: RootFuncKind,
  x0: number,
  nPanelsRaw: number,
): NumericalMethodsResult {
  // Enforce even panels for Simpson 1/3 rule
  const nPanels = Math.max(2, Math.min(16, Math.round(nPanelsRaw / 2) * 2));

  const evalF = (x: number): { f: number; df: number } => {
    if (funcKind === 'cubicWellBehaved') {
      return { f: x * x * x - 2 * x - 5, df: 3 * x * x - 2 };
    }
    if (funcKind === 'flatTangentTrap') {
      return { f: x * x * x - 3 * x + 1, df: 3 * x * x - 3 };
    }
    return { f: Math.sin(x) + 0.35 * x - 1.2, df: Math.cos(x) + 0.35 };
  };

  const nrSteps: NrStep[] = [];
  let curX = x0;
  for (let iter = 0; iter < 6; iter++) {
    const { f, df } = evalF(curX);
    const safeDf = Math.abs(df) < 1e-4 ? (df >= 0 ? 1e-4 : -1e-4) : df;
    const xNext = Math.max(-10, Math.min(10, curX - f / safeDf));
    nrSteps.push({ iter, x: curX, fx: f, dfx: df, xNext });
    curX = xNext;
  }

  const finalFx = Math.abs(evalF(curX).f);
  const rootConverged = finalFx < 1e-3;

  // Integration over [a, b] = [0, 2]
  const a = 0;
  const b = 2;
  const h = (b - a) / nPanels;
  let trapSum = 0.5 * (evalF(a).f + evalF(b).f);
  let simpSum = evalF(a).f + evalF(b).f;
  for (let i = 1; i < nPanels; i++) {
    const xi = a + i * h;
    const fi = evalF(xi).f;
    trapSum += fi;
    simpSum += (i % 2 === 1 ? 4 : 2) * fi;
  }
  const trapezoidalEst = h * trapSum;
  const simpsonEst = (h / 3) * simpSum;

  // Exact antiderivative on [0, 2]
  let exactIntegral = 0;
  if (funcKind === 'cubicWellBehaved') {
    // int(x^3 - 2x - 5) from 0 to 2 = 16/4 - 4 - 10 = -10
    exactIntegral = -10;
  } else if (funcKind === 'flatTangentTrap') {
    // int(x^3 - 3x + 1) from 0 to 2 = 4 - 6 + 2 = 0
    exactIntegral = 0;
  } else {
    // int(sin x + 0.35 x - 1.2) from 0 to 2 = (-cos 2 + 1) + 0.175*4 - 2.4
    exactIntegral = 1 - Math.cos(2) + 0.7 - 2.4;
  }

  const curve: Array<{ x: number; y: number }> = [];
  for (let x = -2.2; x <= 3.0 + 1e-6; x += 0.1) {
    curve.push({ x, y: evalF(x).f });
  }

  return {
    funcKind,
    x0,
    nPanels,
    rootConverged,
    rootEst: curX,
    nrSteps,
    exactIntegral,
    trapezoidalEst,
    simpsonEst,
    trapError: Math.abs(trapezoidalEst - exactIntegral),
    simpsonError: Math.abs(simpsonEst - exactIntegral),
    curve,
  };
}

function factorial(n: number): number {
  let res = 1;
  for (let i = 2; i <= n; i++) res *= i;
  return res;
}

function nCk(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  return factorial(n) / (factorial(k) * factorial(n - k));
}

/**
 * Computes Normal, Poisson, or Binomial probability distribution metrics and cumulative tail P(X <= cutoff).
 */
export function solveProbabilityDistribution(
  kind: DistKind,
  paramA: number,
  paramB: number,
  cutoffX: number,
): ProbabilityDistResult {
  const bars: ProbabilityDistResult['bars'] = [];

  if (kind === 'normal') {
    const mu = paramA;
    const sigma = Math.max(0.4, paramB);
    const zScore = (cutoffX - mu) / sigma;
    const pLessEqual = normalCdf(zScore);
    for (let x = mu - 3.5 * sigma; x <= mu + 3.5 * sigma + 1e-6; x += sigma * 0.2) {
      bars.push({ x, pdf: normalPdf(x, mu, sigma), inTail: x <= cutoffX });
    }
    return {
      kind,
      mean: mu,
      stdDev: sigma,
      variance: sigma * sigma,
      cutoffX,
      zScore,
      pLessEqual,
      pGreater: 1 - pLessEqual,
      bars,
    };
  }

  if (kind === 'poisson') {
    const lambda = Math.max(0.5, Math.min(12, paramA));
    const maxK = Math.max(14, Math.ceil(lambda + 4 * Math.sqrt(lambda)));
    const kCut = Math.floor(cutoffX);
    let pLessEqual = 0;
    for (let k = 0; k <= maxK; k++) {
      const pk = (Math.exp(-lambda) * Math.pow(lambda, k)) / factorial(k);
      const inTail = k <= kCut;
      if (inTail) pLessEqual += pk;
      bars.push({ x: k, pdf: pk, inTail });
    }
    const sigma = Math.sqrt(lambda);
    return {
      kind,
      mean: lambda,
      stdDev: sigma,
      variance: lambda,
      cutoffX: kCut,
      zScore: (kCut - lambda) / sigma,
      pLessEqual: Math.min(1, pLessEqual),
      pGreater: Math.max(0, 1 - pLessEqual),
      bars,
    };
  }

  // Binomial(n, p)
  const n = Math.max(4, Math.min(18, Math.round(paramA)));
  const p = Math.max(0.05, Math.min(0.95, paramB));
  const kCut = Math.floor(cutoffX);
  let pLessEqual = 0;
  for (let k = 0; k <= n; k++) {
    const pk = nCk(n, k) * Math.pow(p, k) * Math.pow(1 - p, n - k);
    const inTail = k <= kCut;
    if (inTail) pLessEqual += pk;
    bars.push({ x: k, pdf: pk, inTail });
  }
  const mean = n * p;
  const variance = n * p * (1 - p);
  const stdDev = Math.sqrt(variance);
  return {
    kind,
    mean,
    stdDev,
    variance,
    cutoffX: kCut,
    zScore: (kCut - mean) / Math.max(1e-4, stdDev),
    pLessEqual: Math.min(1, pLessEqual),
    pGreater: Math.max(0, 1 - pLessEqual),
    bars,
  };
}
