/**
 * Pure TypeScript root-finding algorithms with zero framework/DOM dependencies.
 */

export interface RootOptions {
  tol?: number;
  maxIter?: number;
}

export interface RootResult {
  root: number;
  iterations: number;
  residual: number;
  converged: boolean;
}

const DEFAULT_TOL = 1e-10;
const DEFAULT_MAX_ITER = 100;

/**
 * Bracketed bisection method on [a, b] where f(a) and f(b) have opposite signs.
 */
export function bisect(
  fn: (x: number) => number,
  a: number,
  b: number,
  options: RootOptions = {},
): RootResult {
  const tol = options.tol ?? DEFAULT_TOL;
  const maxIter = options.maxIter ?? DEFAULT_MAX_ITER;

  let lo = a;
  let hi = b;
  let fLo = fn(lo);
  let fHi = fn(hi);

  if (!Number.isFinite(fLo) || !Number.isFinite(fHi)) {
    throw new Error(`bisect: non-finite function evaluation at bracket [${a}, ${b}]`);
  }
  if (Math.abs(fLo) <= tol) {
    return { root: lo, iterations: 0, residual: fLo, converged: true };
  }
  if (Math.abs(fHi) <= tol) {
    return { root: hi, iterations: 0, residual: fHi, converged: true };
  }
  if (fLo * fHi > 0) {
    throw new Error(
      `bisect: function must have opposite signs at bracket endpoints [${a}, ${b}] (got f(a)=${fLo}, f(b)=${fHi})`,
    );
  }

  let mid = 0.5 * (lo + hi);
  let fMid = fn(mid);
  let iter = 0;

  while (iter < maxIter && 0.5 * Math.abs(hi - lo) > tol) {
    iter += 1;
    mid = 0.5 * (lo + hi);
    fMid = fn(mid);

    if (Math.abs(fMid) <= tol) {
      return { root: mid, iterations: iter, residual: fMid, converged: true };
    }

    if (fLo * fMid < 0) {
      hi = mid;
      fHi = fMid;
    } else {
      lo = mid;
      fLo = fMid;
    }
  }

  mid = 0.5 * (lo + hi);
  fMid = fn(mid);
  return {
    root: mid,
    iterations: iter,
    residual: fMid,
    converged: 0.5 * Math.abs(hi - lo) <= tol || Math.abs(fMid) <= tol,
  };
}

/**
 * Brent–Dekker root-finding algorithm combining bisection, secant, and inverse quadratic
 * interpolation for superlinear convergence with guaranteed bracket safety.
 */
export function brentSolve(
  fn: (x: number) => number,
  lower: number,
  upper: number,
  options: RootOptions = {},
): RootResult {
  const tol = options.tol ?? DEFAULT_TOL;
  const maxIter = options.maxIter ?? DEFAULT_MAX_ITER;

  let a = lower;
  let b = upper;
  let fa = fn(a);
  let fb = fn(b);

  if (!Number.isFinite(fa) || !Number.isFinite(fb)) {
    throw new Error(`brentSolve: non-finite evaluation on [${lower}, ${upper}]`);
  }
  if (Math.abs(fa) === 0) {
    return { root: a, iterations: 0, residual: fa, converged: true };
  }
  if (Math.abs(fb) === 0) {
    return { root: b, iterations: 0, residual: fb, converged: true };
  }
  if (fa * fb > 0) {
    throw new Error(
      `brentSolve: bracket [${lower}, ${upper}] does not straddle a root (f(a)=${fa}, f(b)=${fb})`,
    );
  }

  if (Math.abs(fa) < Math.abs(fb)) {
    [a, b] = [b, a];
    [fa, fb] = [fb, fa];
  }

  let c = a;
  let fc = fa;
  let mflag = true;
  let d = 0;

  for (let iter = 1; iter <= maxIter; iter += 1) {
    if (Math.abs(fb) <= tol || Math.abs(b - a) <= tol) {
      return { root: b, iterations: iter - 1, residual: fb, converged: true };
    }

    let s: number;
    if (fa !== fc && fb !== fc) {
      // Inverse quadratic interpolation
      s =
        (a * fb * fc) / ((fa - fb) * (fa - fc)) +
        (b * fa * fc) / ((fb - fa) * (fb - fc)) +
        (c * fa * fb) / ((fc - fa) * (fc - fb));
    } else {
      // Secant step
      s = b - (fb * (b - a)) / (fb - fa);
    }

    const cond1 = (s - (3 * a + b) / 4) * (s - b) >= 0;
    const cond2 = mflag && Math.abs(s - b) >= 0.5 * Math.abs(b - c);
    const cond3 = !mflag && Math.abs(s - b) >= 0.5 * Math.abs(c - d);
    const cond4 = mflag && Math.abs(b - c) < tol;
    const cond5 = !mflag && Math.abs(c - d) < tol;

    if (cond1 || cond2 || cond3 || cond4 || cond5 || !Number.isFinite(s)) {
      s = 0.5 * (a + b);
      mflag = true;
    } else {
      mflag = false;
    }

    const fs = fn(s);
    d = c;
    c = b;
    fc = fb;

    if (fa * fs < 0) {
      b = s;
      fb = fs;
    } else {
      a = s;
      fa = fs;
    }

    if (Math.abs(fa) < Math.abs(fb)) {
      [a, b] = [b, a];
      [fa, fb] = [fb, fa];
    }

    if (Math.abs(fb) <= tol || Math.abs(b - a) <= tol) {
      return { root: b, iterations: iter, residual: fb, converged: true };
    }
  }

  return { root: b, iterations: maxIter, residual: fb, converged: false };
}

export interface NewtonOptions extends RootOptions {
  bracket?: [number, number];
  maxStep?: number;
}

/**
 * Newton–Raphson solver with optional step limiting and bracketed Brent fallback.
 */
export function newtonRaphson(
  fn: (x: number) => number,
  dfn: (x: number) => number,
  x0: number,
  options: NewtonOptions = {},
): RootResult {
  const tol = options.tol ?? DEFAULT_TOL;
  const maxIter = options.maxIter ?? 50;
  let x = x0;

  for (let iter = 1; iter <= maxIter; iter += 1) {
    const fx = fn(x);
    if (!Number.isFinite(fx)) break;
    if (Math.abs(fx) <= tol) {
      return { root: x, iterations: iter - 1, residual: fx, converged: true };
    }

    const dfx = dfn(x);
    if (!Number.isFinite(dfx) || Math.abs(dfx) < 1e-14) break;

    let step = fx / dfx;
    if (options.maxStep !== undefined && Math.abs(step) > options.maxStep) {
      step = Math.sign(step) * options.maxStep;
    }

    const nextX = x - step;
    if (options.bracket && (nextX < options.bracket[0] || nextX > options.bracket[1])) {
      break;
    }

    if (Math.abs(nextX - x) <= tol) {
      const fNext = fn(nextX);
      if (Math.abs(fNext) <= Math.max(tol, 1e-8)) {
        return { root: nextX, iterations: iter, residual: fNext, converged: true };
      }
    }
    x = nextX;
  }

  if (options.bracket) {
    return brentSolve(fn, options.bracket[0], options.bracket[1], {
      tol,
      maxIter: options.maxIter ?? DEFAULT_MAX_ITER,
    });
  }

  const finalFx = fn(x);
  return {
    root: x,
    iterations: maxIter,
    residual: finalFx,
    converged: Number.isFinite(finalFx) && Math.abs(finalFx) <= tol,
  };
}
