/**
 * Pure TypeScript Euler–Johnson column buckling and slenderness solver.
 * Zero React or DOM dependencies.
 */

export type ColumnEndCondition = 'pinned_pinned' | 'fixed_free' | 'fixed_pinned' | 'fixed_fixed';

export type StructuralMaterialId = 'steel' | 'aluminum' | 'titanium';

export interface StructuralMaterial {
  id: StructuralMaterialId;
  label: string;
  modulusGpa: number;
  yieldStrengthMpa: number;
}

export const STRUCTURAL_MATERIALS: Record<StructuralMaterialId, StructuralMaterial> = {
  steel: { id: 'steel', label: 'Structural Steel (A36)', modulusGpa: 200, yieldStrengthMpa: 250 },
  aluminum: { id: 'aluminum', label: 'Aluminum 6061-T6', modulusGpa: 68.9, yieldStrengthMpa: 276 },
  titanium: { id: 'titanium', label: 'Ti-6Al-4V', modulusGpa: 114, yieldStrengthMpa: 880 },
};

export const END_CONDITION_K: Record<ColumnEndCondition, { label: string; kFactor: number }> = {
  pinned_pinned: { label: 'Pinned–Pinned (K = 1.0)', kFactor: 1.0 },
  fixed_free: { label: 'Fixed–Free Flagpole (K = 2.0)', kFactor: 2.0 },
  fixed_pinned: { label: 'Fixed–Pinned (K = 0.7)', kFactor: 0.7 },
  fixed_fixed: { label: 'Fixed–Fixed (K = 0.5)', kFactor: 0.5 },
};

export interface ColumnBucklingInput {
  endCondition: ColumnEndCondition;
  materialId: StructuralMaterialId;
  lengthM: number;
  sectionWidthMm: number; // rectangular b x h with b <= h => weak axis I = h*b^3 / 12
  sectionDepthMm: number;
  appliedLoadKn: number;
}

export interface ColumnCurvePoint {
  slenderness: number;
  eulerStressMpa: number;
  designCapMpa: number; // min(Yield, Euler) or Johnson-Euler composite
}

export interface ColumnBucklingResult {
  kFactor: number;
  effectiveLengthM: number;
  areaMm2: number;
  iMinMm4: number;
  gyrationRadiusMm: number;
  slendernessRatio: number;
  transitionSlenderness: number;
  eulerCriticalLoadKn: number;
  eulerCriticalStressMpa: number;
  appliedStressMpa: number;
  yieldLoadKn: number;
  governingMode: 'safe' | 'buckled' | 'yielded';
  safetyFactor: number;
  curve: ColumnCurvePoint[];
}

export function columnModeShape(xNorm: number, endCondition: ColumnEndCondition): number {
  const s = Math.max(0, Math.min(1, xNorm));
  if (endCondition === 'pinned_pinned') {
    return Math.sin(Math.PI * s);
  }
  if (endCondition === 'fixed_free') {
    return 1 - Math.cos(0.5 * Math.PI * s);
  }
  if (endCondition === 'fixed_fixed') {
    return 0.5 * (1 - Math.cos(2 * Math.PI * s));
  }
  // Fixed at s=0, pinned at s=1: approximate first mode matching y(0)=y'(0)=y(1)=0
  return Math.sin(Math.PI * s) * Math.sin(0.5 * Math.PI * s) * 1.3;
}

export function solveColumnBuckling(input: ColumnBucklingInput): ColumnBucklingResult {
  const mat = STRUCTURAL_MATERIALS[input.materialId];
  const kFactor = END_CONDITION_K[input.endCondition].kFactor;
  const L = Math.max(0.2, input.lengthM);
  const b = Math.max(10, Math.min(input.sectionWidthMm, input.sectionDepthMm));
  const h = Math.max(10, Math.max(input.sectionWidthMm, input.sectionDepthMm));

  const areaMm2 = b * h;
  const iMinMm4 = (h * Math.pow(b, 3)) / 12;
  const gyrationRadiusMm = Math.sqrt(iMinMm4 / areaMm2);

  const effectiveLengthM = kFactor * L;
  const slendernessRatio = (effectiveLengthM * 1000) / gyrationRadiusMm;

  const E_MPa = mat.modulusGpa * 1000;
  const iMinM4 = iMinMm4 * 1e-12;
  const E_Pa = mat.modulusGpa * 1e9;
  const eulerCriticalLoadKn =
    (Math.PI * Math.PI * E_Pa * iMinM4) / (effectiveLengthM * effectiveLengthM) / 1000;

  const eulerCriticalStressMpa =
    (Math.PI * Math.PI * E_MPa) / (slendernessRatio * slendernessRatio);

  const appliedStressMpa = (input.appliedLoadKn * 1000) / areaMm2; // (kN*1000 N)/mm^2 = MPa
  const yieldLoadKn = (mat.yieldStrengthMpa * areaMm2) / 1000;

  // Transition slenderness where Euler stress == Yield/2 (Johnson parabola boundary)
  const transitionSlenderness = Math.sqrt((2 * Math.PI * Math.PI * E_MPa) / mat.yieldStrengthMpa);

  const effectiveLimitKn = Math.min(eulerCriticalLoadKn, yieldLoadKn);
  const safetyFactor = input.appliedLoadKn > 1e-6 ? effectiveLimitKn / input.appliedLoadKn : 99;

  let governingMode: 'safe' | 'buckled' | 'yielded' = 'safe';
  if (input.appliedLoadKn >= yieldLoadKn && yieldLoadKn <= eulerCriticalLoadKn) {
    governingMode = 'yielded';
  } else if (input.appliedLoadKn >= eulerCriticalLoadKn) {
    governingMode = 'buckled';
  } else if (input.appliedLoadKn >= yieldLoadKn) {
    governingMode = 'yielded';
  }

  const maxSlendernessPlot = Math.max(220, slendernessRatio * 1.25);
  const curve: ColumnCurvePoint[] = [];
  for (let i = 0; i <= 110; i += 1) {
    const lam = 15 + (i / 110) * (maxSlendernessPlot - 15);
    const sEuler = Math.min(mat.yieldStrengthMpa * 2.2, (Math.PI * Math.PI * E_MPa) / (lam * lam));
    const sJohnson =
      lam < transitionSlenderness
        ? mat.yieldStrengthMpa *
          (1 - (mat.yieldStrengthMpa * lam * lam) / (4 * Math.PI * Math.PI * E_MPa))
        : (Math.PI * Math.PI * E_MPa) / (lam * lam);
    curve.push({
      slenderness: lam,
      eulerStressMpa: sEuler,
      designCapMpa: Math.max(0, sJohnson),
    });
  }

  return {
    kFactor,
    effectiveLengthM,
    areaMm2,
    iMinMm4,
    gyrationRadiusMm,
    slendernessRatio,
    transitionSlenderness,
    eulerCriticalLoadKn,
    eulerCriticalStressMpa,
    appliedStressMpa,
    yieldLoadKn,
    governingMode,
    safetyFactor,
    curve,
  };
}
