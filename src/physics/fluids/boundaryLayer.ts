/**
 * Pure TypeScript flat-plate boundary layer solver (Blasius laminar & Prandtl turbulent).
 * Zero React or DOM dependencies.
 */

export type FluidMediumId = 'air' | 'water' | 'oil';

export interface FluidProperties {
  id: FluidMediumId;
  label: string;
  densityKgM3: number;
  kinematicViscosityM2S: number;
  vaporPressurePa: number;
}

export const FLUID_MEDIA: Record<FluidMediumId, FluidProperties> = {
  air: {
    id: 'air',
    label: 'Air (20 °C, 1 atm)',
    densityKgM3: 1.204,
    kinematicViscosityM2S: 1.516e-5,
    vaporPressurePa: 0,
  },
  water: {
    id: 'water',
    label: 'Water (20 °C)',
    densityKgM3: 998.2,
    kinematicViscosityM2S: 1.004e-6,
    vaporPressurePa: 2338,
  },
  oil: {
    id: 'oil',
    label: 'SAE 30 Oil (20 °C)',
    densityKgM3: 890,
    kinematicViscosityM2S: 3.2e-4,
    vaporPressurePa: 10,
  },
};

export interface BoundaryLayerSample {
  xM: number;
  reX: number;
  deltaLaminarMm: number;
  deltaTurbulentMm: number;
  deltaActiveMm: number;
  cfActive: number;
  isTurbulent: boolean;
}

export interface BoundaryLayerResult {
  reL: number;
  transitionXM: number;
  deltaEndMm: number;
  probeReX: number;
  probeIsTurbulent: boolean;
  probeDeltaMm: number;
  probeDisplacementMm: number;
  probeMomentumMm: number;
  probeCf: number;
  dragCoeffTotal: number;
  samples: BoundaryLayerSample[];
  velocityProfile: Array<{ yOverDelta: number; uLam: number; uTurb: number }>;
}

export function blasiusDeltaM(xM: number, reX: number): number {
  return reX > 1 ? (5.0 * xM) / Math.sqrt(reX) : 0;
}

export function turbulentDeltaM(xM: number, reX: number): number {
  return reX > 1 ? (0.37 * xM) / Math.pow(reX, 0.2) : 0;
}

export function solveBoundaryLayer(
  uInfMs: number,
  plateLengthM: number,
  fluidId: FluidMediumId,
  reCrit = 500_000,
  probeXFrac = 0.75,
  samplesCount = 100,
): BoundaryLayerResult {
  const fluid = FLUID_MEDIA[fluidId];
  const U = Math.max(0.1, uInfMs);
  const L = Math.max(0.1, plateLengthM);
  const nu = fluid.kinematicViscosityM2S;

  const reL = (U * L) / nu;
  const transitionXM = Math.min(L, (reCrit * nu) / U);

  const samples: BoundaryLayerSample[] = [];
  for (let i = 1; i <= samplesCount; i += 1) {
    const x = (i / samplesCount) * L;
    const reX = (U * x) / nu;
    const dLam = blasiusDeltaM(x, reX) * 1000;
    const dTurb = turbulentDeltaM(x, reX) * 1000;
    const isTurb = reX >= reCrit;
    const cfLam = 0.664 / Math.sqrt(reX);
    const cfTurb = 0.0592 / Math.pow(reX, 0.2);

    samples.push({
      xM: x,
      reX,
      deltaLaminarMm: dLam,
      deltaTurbulentMm: dTurb,
      deltaActiveMm: isTurb ? dTurb : dLam,
      cfActive: isTurb ? cfTurb : cfLam,
      isTurbulent: isTurb,
    });
  }

  const xProbe = Math.max(0.02 * L, Math.min(L, probeXFrac * L));
  const probeReX = (U * xProbe) / nu;
  const probeIsTurbulent = probeReX >= reCrit;
  const probeDeltaM = probeIsTurbulent
    ? turbulentDeltaM(xProbe, probeReX)
    : blasiusDeltaM(xProbe, probeReX);
  const probeDeltaMm = probeDeltaM * 1000;

  // Displacement and momentum thicknesses:
  // Laminar Blasius: delta* = 1.721/5 * delta, theta = 0.664/5 * delta
  // Turbulent 1/7th: delta* = delta/8, theta = 7/72 * delta
  const probeDisplacementMm = probeIsTurbulent ? probeDeltaMm / 8 : (1.721 / 5.0) * probeDeltaMm;
  const probeMomentumMm = probeIsTurbulent ? (7 / 72) * probeDeltaMm : (0.664 / 5.0) * probeDeltaMm;
  const probeCf = probeIsTurbulent ? 0.0592 / Math.pow(probeReX, 0.2) : 0.664 / Math.sqrt(probeReX);

  const dragCoeffTotal =
    reL <= reCrit
      ? 1.328 / Math.sqrt(reL)
      : 0.074 / Math.pow(reL, 0.2) - (1742 * (reCrit / 500_000)) / reL;

  const velocityProfile = Array.from({ length: 41 }, (_, idx) => {
    const eta = idx / 40; // y / delta
    const uLam = Math.sin(0.5 * Math.PI * eta);
    const uTurb = Math.pow(eta, 1 / 7);
    return { yOverDelta: eta, uLam, uTurb };
  });

  return {
    reL,
    transitionXM,
    deltaEndMm: samples[samples.length - 1]?.deltaActiveMm ?? 0,
    probeReX,
    probeIsTurbulent,
    probeDeltaMm,
    probeDisplacementMm,
    probeMomentumMm,
    probeCf,
    dragCoeffTotal: Math.max(1e-5, dragCoeffTotal),
    samples,
    velocityProfile,
  };
}
