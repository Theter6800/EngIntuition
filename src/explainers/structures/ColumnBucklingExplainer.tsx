import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import {
  columnModeShape,
  END_CONDITION_K,
  solveColumnBuckling,
  STRUCTURAL_MATERIALS,
  type ColumnEndCondition,
  type StructuralMaterialId,
} from '@/physics/structures/columnBuckling';

interface BucklingParams extends Record<string, number | boolean | string> {
  endCondition: ColumnEndCondition;
  materialId: StructuralMaterialId;
  lengthM: number;
  widthMm: number;
  depthMm: number;
  appliedLoadKn: number;
}

const SCHEMA: ParamSchema<BucklingParams> = {
  endCondition: {
    type: 'string',
    default: 'pinned_pinned',
    options: ['pinned_pinned', 'fixed_free', 'fixed_pinned', 'fixed_fixed'],
  },
  materialId: { type: 'string', default: 'steel', options: ['steel', 'aluminum', 'titanium'] },
  lengthM: { type: 'number', default: 3.0, min: 0.5, max: 8.0, step: 0.25 },
  widthMm: { type: 'number', default: 40, min: 15, max: 120, step: 5 },
  depthMm: { type: 'number', default: 80, min: 20, max: 150, step: 5 },
  appliedLoadKn: { type: 'number', default: 80, min: 5, max: 600, step: 5 },
};

const PRESETS: ScenarioPreset<BucklingParams>[] = [
  {
    id: 'slender-safe',
    label: 'Slender Pinned (Safe)',
    params: {
      endCondition: 'pinned_pinned',
      materialId: 'steel',
      lengthM: 3.0,
      widthMm: 40,
      depthMm: 80,
      appliedLoadKn: 60,
    },
  },
  {
    id: 'buckled-pinned',
    label: 'Euler Buckled (P > P_cr)',
    params: {
      endCondition: 'pinned_pinned',
      materialId: 'steel',
      lengthM: 3.5,
      widthMm: 35,
      depthMm: 80,
      appliedLoadKn: 120,
    },
  },
  {
    id: 'flagpole',
    label: 'Fixed–Free Flagpole (K = 2.0)',
    params: {
      endCondition: 'fixed_free',
      materialId: 'aluminum',
      lengthM: 2.5,
      widthMm: 40,
      depthMm: 80,
      appliedLoadKn: 30,
    },
  },
  {
    id: 'stubby-yield',
    label: 'Stubby Column (Yields First)',
    params: {
      endCondition: 'fixed_fixed',
      materialId: 'aluminum',
      lengthM: 0.6,
      widthMm: 50,
      depthMm: 60,
      appliedLoadKn: 860,
    },
  },
];

export function ColumnBucklingExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const col = useMemo(
    () =>
      solveColumnBuckling({
        endCondition: params.endCondition,
        materialId: params.materialId,
        lengthM: params.lengthM,
        sectionWidthMm: params.widthMm,
        sectionDepthMm: params.depthMm,
        appliedLoadKn: params.appliedLoadKn,
      }),
    [
      params.appliedLoadKn,
      params.depthMm,
      params.endCondition,
      params.lengthM,
      params.materialId,
      params.widthMm,
    ],
  );

  const mat = STRUCTURAL_MATERIALS[params.materialId];

  // Vertical column SVG: base at y = 205, top at y = 45, centerline x = 220
  const baseY = 205;
  const topY = 45;
  const cx = 220;
  const amp =
    col.governingMode === 'buckled'
      ? Math.min(48, 18 + (params.appliedLoadKn / Math.max(1, col.eulerCriticalLoadKn) - 1) * 35)
      : 4;

  const modePath = Array.from({ length: 41 }, (_, i) => {
    const s = i / 40;
    const y = baseY - s * (baseY - topY);
    const dx = amp * columnModeShape(s, params.endCondition);
    return `${i === 0 ? 'M' : 'L'} ${(cx + dx).toFixed(1)} ${y.toFixed(1)}`;
  }).join(' ');

  const topDx = amp * columnModeShape(1, params.endCondition);

  const regime =
    col.governingMode === 'buckled'
      ? {
          label: `ELASTIC BUCKLING (P = ${params.appliedLoadKn} kN ≥ P_cr = ${col.eulerCriticalLoadKn.toFixed(1)} kN)`,
          tone: 'critical' as const,
          pulse: true,
        }
      : col.governingMode === 'yielded'
        ? {
            label: `COMPRESSION YIELDING (σ = ${col.appliedStressMpa.toFixed(0)} ≥ σY = ${mat.yieldStrengthMpa} MPa)`,
            tone: 'shock' as const,
          }
        : {
            label: `Stable Column (SF = ${col.safetyFactor.toFixed(2)})`,
            tone: 'expansion' as const,
          };

  return (
    <ExplainerShell
      subjectId="structural-mechanics"
      subjectTitle="Structural Mechanics & Strength of Materials"
      title="Euler Column Buckling & Slenderness"
      tagline="Watch end boundary conditions scale effective length Le = KL and discover why slender columns buckle elastically far below material yield strength."
      regime={regime}
      presets={PRESETS}
      activePresetId={activePresetId}
      isDefault={isDefault}
      onSelectPreset={applyPreset}
      onReset={reset}
      onLoadScenario={setParams}
      controls={
        <>
          <SegmentedControl
            label="End Boundary Conditions"
            value={params.endCondition}
            options={[
              { value: 'pinned_pinned', label: 'Pin–Pin (K=1)' },
              { value: 'fixed_free', label: 'Fix–Free (K=2)' },
              { value: 'fixed_pinned', label: 'Fix–Pin (0.7)' },
              { value: 'fixed_fixed', label: 'Fix–Fix (0.5)' },
            ]}
            onChange={(v) => setParam('endCondition', v)}
          />
          <SegmentedControl
            label="Column Material"
            value={params.materialId}
            options={[
              { value: 'steel', label: 'Steel (200 GPa)' },
              { value: 'aluminum', label: 'Al 6061 (69)' },
              { value: 'titanium', label: 'Ti-6Al-4V (114)' },
            ]}
            onChange={(v) => setParam('materialId', v)}
          />
          <ParameterSlider
            label="Applied Axial Load"
            symbol="P"
            value={params.appliedLoadKn}
            min={5}
            max={600}
            step={5}
            unit="kN"
            precision={0}
            onChange={(v) => setParam('appliedLoadKn', v)}
          />
          <ParameterSlider
            label="Column Length"
            symbol="L"
            value={params.lengthM}
            min={0.5}
            max={8.0}
            step={0.25}
            unit="m"
            precision={2}
            description={`Effective length Le = K·L = ${col.effectiveLengthM.toFixed(2)} m`}
            onChange={(v) => setParam('lengthM', v)}
          />
          <ParameterSlider
            label="Section Thickness (Weak Axis)"
            symbol="b"
            value={params.widthMm}
            min={15}
            max={120}
            step={5}
            unit="mm"
            precision={0}
            description="Buckling always occurs about the minimum moment-of-inertia axis!"
            onChange={(v) => setParam('widthMm', v)}
          />
          <ParameterSlider
            label="Section Depth"
            symbol="h"
            value={params.depthMm}
            min={20}
            max={150}
            step={5}
            unit="mm"
            precision={0}
            onChange={(v) => setParam('depthMm', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage viewBox="0 0 600 235" ariaLabel="Buckling mode shape of axially loaded column">
          {/* Reference centerline */}
          <line
            x1={cx}
            y1={topY}
            x2={cx}
            y2={baseY}
            stroke="var(--border-strong)"
            strokeDasharray="4 4"
          />
          {/* Buckled column centerline */}
          <path
            d={modePath}
            fill="none"
            stroke={
              col.governingMode === 'buckled'
                ? 'var(--phys-critical)'
                : col.governingMode === 'yielded'
                  ? 'var(--phys-shock)'
                  : 'var(--phys-signal)'
            }
            strokeWidth="7"
            strokeLinecap="round"
          />

          {/* Base support graphic */}
          {params.endCondition === 'pinned_pinned' ? (
            <polygon
              points={`${cx},${baseY} ${cx - 12},${baseY + 18} ${cx + 12},${baseY + 18}`}
              fill="var(--phys-expansion)"
            />
          ) : (
            <rect x={cx - 28} y={baseY} width="56" height="10" fill="var(--border-strong)" />
          )}

          {/* Top support graphic */}
          {params.endCondition === 'fixed_fixed' && (
            <rect x={cx - 24} y={topY - 8} width="48" height="8" fill="var(--border-strong)" />
          )}
          {(params.endCondition === 'pinned_pinned' || params.endCondition === 'fixed_pinned') && (
            <circle cx={cx} cy={topY} r="6" fill="var(--phys-expansion)" />
          )}

          {/* Axial load arrow */}
          <line
            x1={cx + topDx}
            y1="8"
            x2={cx + topDx}
            y2={topY - 6}
            stroke="var(--phys-shock)"
            strokeWidth="3"
            markerEnd="url(#arrow-shock)"
          />
          <text
            x={cx + topDx + 10}
            y="24"
            fill="var(--phys-shock)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="600"
          >
            P = {params.appliedLoadKn} kN
          </text>

          {/* Summary card inside SVG */}
          <text x="330" y="55" fill="var(--text-muted)" fontSize="11" fontFamily="monospace">
            {END_CONDITION_K[params.endCondition].label}
          </text>
          <text
            x="330"
            y="82"
            fill="var(--phys-signal)"
            fontSize="12"
            fontFamily="monospace"
            fontWeight="600"
          >
            Euler P_cr = {col.eulerCriticalLoadKn.toFixed(1)} kN
          </text>
          <text x="330" y="102" fill="var(--phys-expansion)" fontSize="12" fontFamily="monospace">
            Yield Load P_Y = {col.yieldLoadKn.toFixed(1)} kN
          </text>
          <text x="330" y="128" fill="var(--text-secondary)" fontSize="11" fontFamily="monospace">
            Slenderness Le/r = {col.slendernessRatio.toFixed(1)}
          </text>
          <text x="330" y="148" fill="var(--text-secondary)" fontSize="11" fontFamily="monospace">
            Transition λc = {col.transitionSlenderness.toFixed(1)}
          </text>
          <text x="330" y="176" fill="var(--text-muted)" fontSize="11" fontFamily="monospace">
            {col.slendernessRatio > col.transitionSlenderness
              ? 'Slender Regime → Elastic Euler Governs'
              : 'Intermediate/Stubby → Yielding/Johnson Governs'}
          </text>
        </SvgStage>
      }
      secondaryViz={
        <Plot2D
          title="Critical Stress σ_cr vs. Slenderness Ratio Le/r (Euler Curve & Yield Cap)"
          xLabel="Slenderness Ratio Le / r [-]"
          yLabel="Critical Stress σ_cr [MPa]"
          series={[
            {
              id: 'euler',
              label: 'Euler Hyperbola π²E/(Le/r)²',
              points: col.curve.map((p) => ({ x: p.slenderness, y: p.eulerStressMpa })),
              color: 'var(--phys-theory)',
              dashed: true,
            },
            {
              id: 'johnson',
              label: 'Johnson–Euler Design Curve',
              points: col.curve.map((p) => ({ x: p.slenderness, y: p.designCapMpa })),
              color: 'var(--phys-signal)',
            },
          ]}
          referenceLines={[
            {
              axis: 'y',
              value: mat.yieldStrengthMpa,
              label: `Yield σY = ${mat.yieldStrengthMpa} MPa`,
              color: 'var(--phys-expansion)',
            },
          ]}
          markers={[
            {
              x: col.slendernessRatio,
              y: Math.min(mat.yieldStrengthMpa * 2.1, col.appliedStressMpa),
              label: `Applied (${col.slendernessRatio.toFixed(0)}, ${col.appliedStressMpa.toFixed(0)} MPa)`,
              color:
                col.governingMode === 'safe' ? 'var(--phys-expansion)' : 'var(--phys-critical)',
            },
          ]}
        />
      }
      telemetry={[
        {
          label: 'Euler Critical Load',
          symbol: 'P_cr',
          value: col.eulerCriticalLoadKn.toFixed(1),
          unit: 'kN',
          tone: 'signal',
        },
        {
          label: 'Slenderness Ratio',
          symbol: 'Le/r',
          value: col.slendernessRatio.toFixed(1),
          tone: 'shock',
          sublabel: `r = ${col.gyrationRadiusMm.toFixed(1)} mm`,
        },
        {
          label: 'Applied Stress',
          symbol: 'P/A',
          value: col.appliedStressMpa.toFixed(1),
          unit: 'MPa',
          tone: col.governingMode === 'safe' ? 'expansion' : 'critical',
        },
        {
          label: 'Safety Factor',
          symbol: 'SF',
          value: col.safetyFactor.toFixed(2),
          tone: col.safetyFactor < 1 ? 'critical' : col.safetyFactor < 1.5 ? 'shock' : 'expansion',
        },
      ]}
      intuition={
        <>
          <p>
            Unlike tensile bars—where higher-strength steel directly doubles load capacity—pure
            Euler buckling depends only on <strong>stiffness E and geometry I / (KL)²</strong>,
            never on yield strength σY! Replacing mild A36 steel with ultra-high-strength tool steel
            barely changes buckling load if Young’s modulus E ≈ 200 GPa stays the same.
          </p>
          <p>
            Boundary constraints reshape the half-wavelength of buckling: clamping both ends (K =
            0.5) makes a column <strong>4× stronger</strong> than pinned–pinned (K = 1) and{' '}
            <strong>16× stronger</strong> than a cantilevered flagpole (K = 2)!
          </p>
        </>
      }
      equations={[
        {
          title: 'Euler Critical Buckling Load & Stress',
          symbolicLatex:
            'P_{\\text{cr}} = \\frac{\\pi^2 E I_{\\min}}{(K L)^2}, \\qquad \\sigma_{\\text{cr}} = \\frac{\\pi^2 E}{(L_e / r)^2}',
          liveLatex: `P_{\\text{cr}} = ${col.eulerCriticalLoadKn.toFixed(2)}\\text{ kN}, \\quad \\sigma_{\\text{cr}} = ${col.eulerCriticalStressMpa.toFixed(1)}\\text{ MPa}`,
        },
      ]}
      derivations={[
        {
          title: 'Eigenvalue of Beam-Column Differential Equation',
          explanation:
            "Under axial compression P, deflected column equilibrium gives EI y'' + P y = 0. Nontrivial sine modes exist only at eigenvalues P_n = n²π²EI / L², with the fundamental mode n = 1 governing failure.",
          latex:
            '\\frac{d^2 y}{dx^2} + \\frac{P}{EI}y = 0 \\implies P_{\\text{cr}} = \\frac{\\pi^2 E I}{L_e^2}',
        },
      ]}
      assumptions={[
        {
          title: 'Perfectly Straight Concentric Elastic Column',
          detail: 'Assumes zero initial crookedness and zero load eccentricity.',
          breaksWhen:
            'Real imperfections trigger gradual nonlinear lateral bowing well before P_cr.',
        },
      ]}
      applications={[
        {
          title: 'Rocket Interstage Stringers & Landing Gear Struts',
          domain: 'Aerospace Structures',
          description:
            'Thin launch-vehicle skin-stringers fail predominantly by buckling rather than material yielding, driving closed-hat and hollow-tube sections to maximize radius of gyration r.',
        },
      ]}
      questions={[
        {
          id: 'buck-q1',
          prompt:
            'You change a steel column’s ends from Fixed–Free flagpole (K = 2.0) to Pinned–Pinned (K = 1.0) without changing its length or cross-section. How does Euler critical load P_cr change?',
          options: [
            'Increases by 2×',
            'Increases by 4× because P_cr ∝ 1/K²',
            'Decreases by 2×',
            'Stays unchanged',
          ],
          correctIndex: 1,
          explanation:
            'Halving effective length K from 2.0 to 1.0 increases P_cr = π²EI/(KL)² by 2² = 4×!',
          scenarioLabel: 'Test Flagpole K = 2',
          scenarioParams: {
            endCondition: 'fixed_free',
            lengthM: 2.5,
            widthMm: 40,
            depthMm: 80,
            appliedLoadKn: 30,
          },
        },
      ]}
      references={[
        {
          citation: 'Beer, Johnston, DeWolf & Mazurek, Mechanics of Materials (8th ed.)',
          detail: 'Chapter 10: Columns, Euler buckling, and effective length factors.',
        },
      ]}
      validationSummary="Verified 1/K² scaling across pinned–pinned, fixed–free, and fixed–fixed end conditions in Vitest."
    />
  );
}
