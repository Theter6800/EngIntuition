/**
 * Pure TypeScript complex arithmetic and transfer-function evaluator
 * for frequency response, Bode, and Nyquist solvers.
 */

export interface Complex {
  re: number;
  im: number;
}

export function complex(re: number, im = 0): Complex {
  return { re, im };
}

export function fromPolar(magnitude: number, angleRad: number): Complex {
  return {
    re: magnitude * Math.cos(angleRad),
    im: magnitude * Math.sin(angleRad),
  };
}

export function cAdd(a: Complex, b: Complex): Complex {
  return { re: a.re + b.re, im: a.im + b.im };
}

export function cSub(a: Complex, b: Complex): Complex {
  return { re: a.re - b.re, im: a.im - b.im };
}

export function cMul(a: Complex, b: Complex): Complex {
  return {
    re: a.re * b.re - a.im * b.im,
    im: a.re * b.im + a.im * b.re,
  };
}

export function cDiv(a: Complex, b: Complex): Complex {
  const denom = b.re * b.re + b.im * b.im;
  if (denom === 0) {
    return { re: Number.NaN, im: Number.NaN };
  }
  return {
    re: (a.re * b.re + a.im * b.im) / denom,
    im: (a.im * b.re - a.re * b.im) / denom,
  };
}

export function cScale(a: Complex, k: number): Complex {
  return { re: a.re * k, im: a.im * k };
}

export function cConj(a: Complex): Complex {
  return { re: a.re, im: -a.im };
}

export function cAbs(a: Complex): number {
  return Math.hypot(a.re, a.im);
}

export function cArg(a: Complex): number {
  return Math.atan2(a.im, a.re);
}

export function cExp(z: Complex): Complex {
  const mag = Math.exp(z.re);
  return {
    re: mag * Math.cos(z.im),
    im: mag * Math.sin(z.im),
  };
}

/**
 * Evaluates polynomial P(s) = c[0]*s^n + c[1]*s^(n-1) + ... + c[n] using Horner's method.
 */
export function evalPolynomial(coeffsDescending: readonly number[], s: Complex): Complex {
  let acc: Complex = { re: 0, im: 0 };
  for (let i = 0; i < coeffsDescending.length; i += 1) {
    acc = cMul(acc, s);
    acc = { re: acc.re + coeffsDescending[i], im: acc.im };
  }
  return acc;
}

/**
 * Evaluates rational transfer function G(s) = N(s) / D(s) with optional pure time delay exp(-s * delaySec).
 */
export function evalTransferFunction(
  numDescending: readonly number[],
  denDescending: readonly number[],
  s: Complex,
  delaySec = 0,
): Complex {
  const numVal = evalPolynomial(numDescending, s);
  const denVal = evalPolynomial(denDescending, s);
  const base = cDiv(numVal, denVal);
  if (delaySec === 0) return base;
  return cMul(base, cExp(cScale(s, -delaySec)));
}
