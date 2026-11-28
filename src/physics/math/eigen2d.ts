/**
 * Pure TypeScript 2x2 linear algebra eigenvalue, eigenvector, and matrix geometry solver.
 * Zero React or DOM dependencies.
 */

export interface Matrix2x2 {
  a11: number;
  a12: number;
  a21: number;
  a22: number;
}

export interface Vec2 {
  x: number;
  y: number;
}

export interface Eigen2DResult {
  trace: number;
  determinant: number;
  discriminant: number;
  hasRealEigenvalues: boolean;
  /** Real eigenvalues (or real part when complex) */
  lambda1Re: number;
  lambda1Im: number;
  lambda2Re: number;
  lambda2Im: number;
  /** Unit real eigenvectors if discriminant >= 0 */
  eigenvector1: Vec2 | null;
  eigenvector2: Vec2 | null;
  /** Characteristic polynomial p(lambda) = lambda^2 - trace*lambda + det */
  charPolyCurve: Array<{ lambda: number; pValue: number }>;
  transformedUnitCircle: Vec2[];
}

function findUnitEigenvector(m: Matrix2x2, lambda: number, fallback: Vec2): Vec2 {
  const r1x = m.a11 - lambda;
  const r1y = m.a12;
  const r2x = m.a21;
  const r2y = m.a22 - lambda;

  const n1 = Math.hypot(r1x, r1y);
  const n2 = Math.hypot(r2x, r2y);

  if (n1 < 1e-10 && n2 < 1e-10) {
    return fallback;
  }

  const [rx, ry, norm] = n1 >= n2 ? [r1x, r1y, n1] : [r2x, r2y, n2];
  return { x: -ry / norm, y: rx / norm };
}

export function applyMatrix2x2(m: Matrix2x2, v: Vec2): Vec2 {
  return {
    x: m.a11 * v.x + m.a12 * v.y,
    y: m.a21 * v.x + m.a22 * v.y,
  };
}

export function solveEigen2D(m: Matrix2x2): Eigen2DResult {
  const trace = m.a11 + m.a22;
  const determinant = m.a11 * m.a22 - m.a12 * m.a21;
  const discriminant = trace * trace - 4 * determinant;
  const hasRealEigenvalues = discriminant >= -1e-10;

  let lambda1Re: number;
  let lambda1Im = 0;
  let lambda2Re: number;
  let lambda2Im = 0;
  let eigenvector1: Vec2 | null = null;
  let eigenvector2: Vec2 | null = null;

  if (hasRealEigenvalues) {
    const sq = Math.sqrt(Math.max(0, discriminant));
    lambda1Re = 0.5 * (trace + sq);
    lambda2Re = 0.5 * (trace - sq);
    eigenvector1 = findUnitEigenvector(m, lambda1Re, { x: 1, y: 0 });
    eigenvector2 = findUnitEigenvector(m, lambda2Re, { x: 0, y: 1 });
  } else {
    const sq = Math.sqrt(-discriminant);
    lambda1Re = 0.5 * trace;
    lambda2Re = 0.5 * trace;
    lambda1Im = 0.5 * sq;
    lambda2Im = -0.5 * sq;
  }

  const span = Math.max(4, Math.abs(lambda1Re) + 2, Math.abs(lambda2Re) + 2);
  const charPolyCurve = [];
  for (let i = 0; i <= 100; i += 1) {
    const lam = -span + (i / 100) * (2 * span);
    charPolyCurve.push({
      lambda: lam,
      pValue: lam * lam - trace * lam + determinant,
    });
  }

  const transformedUnitCircle: Vec2[] = [];
  for (let i = 0; i <= 72; i += 1) {
    const theta = (i / 72) * 2 * Math.PI;
    transformedUnitCircle.push(applyMatrix2x2(m, { x: Math.cos(theta), y: Math.sin(theta) }));
  }

  return {
    trace,
    determinant,
    discriminant,
    hasRealEigenvalues,
    lambda1Re,
    lambda1Im,
    lambda2Re,
    lambda2Im,
    eigenvector1,
    eigenvector2,
    charPolyCurve,
    transformedUnitCircle,
  };
}
