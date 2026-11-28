/**
 * Pure TypeScript Bernoulli Venturi meter solver with viscous head-loss and cavitation check.
 * Zero React or DOM dependencies.
 */

import { FLUID_MEDIA, type FluidMediumId } from './boundaryLayer';

export interface VenturiInput {
  inletDiaMm: number;
  throatDiaMm: number;
  inletVelocityMs: number;
  inletPressureKpa: number;
  fluidId: FluidMediumId;
  lossCoeffK: number; // irreversible diffuser loss fraction of throat dynamic pressure
}

export interface VenturiSample {
  xNorm: number;
  diameterMm: number;
  velocityMs: number;
  idealPressureKpa: number;
  realPressureKpa: number;
}

export interface VenturiResult {
  areaRatio: number;
  throatVelocityMs: number;
  idealThroatPressureKpa: number;
  realThroatPressureKpa: number;
  idealDeltaPKpa: number;
  cavitating: boolean;
  massFlowKgS: number;
  samples: VenturiSample[];
}

export function venturiDiameterAtX(xNorm: number, dIn: number, dThroat: number): number {
  const x = Math.max(0, Math.min(1, xNorm));
  // Throat at x = 0.40
  if (x <= 0.4) {
    const s = x / 0.4;
    const blend = 0.5 * (1 - Math.cos(Math.PI * s));
    return dIn - (dIn - dThroat) * blend;
  }
  const s = (x - 0.4) / 0.6;
  const blend = 0.5 * (1 - Math.cos(Math.PI * s));
  return dThroat + (dIn - dThroat) * blend;
}

export function solveVenturi(input: VenturiInput, numSamples = 80): VenturiResult {
  const fluid = FLUID_MEDIA[input.fluidId];
  const rho = fluid.densityKgM3;
  const d1Mm = Math.max(20, input.inletDiaMm);
  const d2Mm = Math.max(10, Math.min(d1Mm - 2, input.throatDiaMm));
  const v1 = Math.max(0.2, input.inletVelocityMs);
  const p1Pa = input.inletPressureKpa * 1000;

  const areaRatio = Math.pow(d1Mm / d2Mm, 2);
  const v2 = v1 * areaRatio;
  const qThroatDynPa = 0.5 * rho * v2 * v2;

  const samples: VenturiSample[] = [];
  let minPressurePa = Infinity;

  for (let i = 0; i <= numSamples; i += 1) {
    const xNorm = i / numSamples;
    const dMm = venturiDiameterAtX(xNorm, d1Mm, d2Mm);
    const v = v1 * Math.pow(d1Mm / dMm, 2);
    const idealPa = p1Pa + 0.5 * rho * (v1 * v1 - v * v);

    // Irreversible loss grows primarily in the adverse-gradient diffuser (x > 0.4)
    const lossFrac = xNorm <= 0.4 ? (xNorm / 0.4) * 0.15 : 0.15 + ((xNorm - 0.4) / 0.6) * 0.85;
    const realPa = idealPa - input.lossCoeffK * lossFrac * qThroatDynPa;

    if (realPa < minPressurePa) minPressurePa = realPa;
    samples.push({
      xNorm,
      diameterMm: dMm,
      velocityMs: v,
      idealPressureKpa: idealPa / 1000,
      realPressureKpa: realPa / 1000,
    });
  }

  const throatSample = samples[Math.round(0.4 * numSamples)];
  const idealThroatPressureKpa = throatSample.idealPressureKpa;
  const realThroatPressureKpa = throatSample.realPressureKpa;
  const idealDeltaPKpa = input.inletPressureKpa - idealThroatPressureKpa;

  const cavitating = input.fluidId === 'water' && minPressurePa <= fluid.vaporPressurePa;

  const d1M = d1Mm / 1000;
  const massFlowKgS = rho * (0.25 * Math.PI * d1M * d1M) * v1;

  return {
    areaRatio,
    throatVelocityMs: v2,
    idealThroatPressureKpa,
    realThroatPressureKpa,
    idealDeltaPKpa,
    cavitating,
    massFlowKgS,
    samples,
  };
}
