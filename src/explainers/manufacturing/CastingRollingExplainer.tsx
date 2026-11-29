import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveCastingAndRolling } from '@/physics/manufacturing/castingFormingMetrology';

interface CastParams extends Record<string, number | boolean | string> {
  volumeCm3: number;
  rollRadiusMm: number;
  muRoll: number;
  draftRequestedMm: number;
}

const SCHEMA: ParamSchema<CastParams> = {
  volumeCm3: { type: 'number', default: 1000, min: 200, max: 4000, step: 200 },
  rollRadiusMm: { type: 'number', default: 200, min: 100, max: 350, step: 25 },
  muRoll: { type: 'number', default: 0.12, min: 0.05, max: 0.3, step: 0.01 },
  draftRequestedMm: { type: 'number', default: 2.2, min: 0.5, max: 8.0, step: 0.3 },
};

const PRESETS: ScenarioPreset<CastParams>[] = [
  {
    id: 'healthy-rolling',
    label: 'Self-Biting Rolling (Δh ≤ μ²R)',
    params: { volumeCm3: 1000, rollRadiusMm: 200, muRoll: 0.12, draftRequestedMm: 2.2 },
  },
  {
    id: 'roll-skid',
    label: 'Strip Refuses Bite (Δh > μ²R!)',
    params: { volumeCm3: 1000, rollRadiusMm: 150, muRoll: 0.08, draftRequestedMm: 4.5 },
  },
];

export function CastingRollingExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const cr = useMemo(
    () =>
      solveCastingAndRolling(
        params.volumeCm3,
        params.rollRadiusMm,
        params.muRoll,
        params.draftRequestedMm,
      ),
    [params.draftRequestedMm, params.muRoll, params.rollRadiusMm, params.volumeCm3],
  );

  const regime = cr.canBiteWithoutPush
    ? {
        label: `Self-Biting Rolling OK (Δh = ${cr.draftRequestedMm.toFixed(1)} ≤ Δh_max = ${cr.draftMaxMm.toFixed(2)} mm) • Riser Sphere Slowest`,
        tone: 'expansion' as const,
      }
    : {
        label: `SLIP REJECTION! Requested Draft ${cr.draftRequestedMm.toFixed(1)} > Max μ²R = ${cr.draftMaxMm.toFixed(2)} mm`,
        tone: 'shock' as const,
      };

  const maxT = Math.max(1, cr.tSolidSphereMin);

  return (
    <ExplainerShell
      subjectId="manufacturing-materials"
      subjectTitle="Manufacturing & Engineering Materials"
      title="Casting Solidification (Chvorinov’s Rule) & Metal Rolling"
      tagline="Rank equal-volume Sphere, Cylinder, and Cube solidification times via (V/A)² for riser design—and check whether friction μ pulls thick strips into rolling mills without pushing."
      regime={regime}
      presets={PRESETS}
      activePresetId={activePresetId}
      isDefault={isDefault}
      onSelectPreset={applyPreset}
      onReset={reset}
      onLoadScenario={setParams}
      controls={
        <>
          <ParameterSlider
            label="Casting Volume"
            symbol="V"
            value={params.volumeCm3}
            min={200}
            max={4000}
            step={200}
            unit="cm³"
            onChange={(v) => setParam('volumeCm3', v)}
          />
          <ParameterSlider
            label="Roll Radius"
            symbol="R"
            value={params.rollRadiusMm}
            min={100}
            max={350}
            step={25}
            unit="mm"
            onChange={(v) => setParam('rollRadiusMm', v)}
          />
          <ParameterSlider
            label="Roll–Strip Friction"
            symbol="μ"
            value={params.muRoll}
            min={0.05}
            max={0.3}
            step={0.01}
            precision={2}
            onChange={(v) => setParam('muRoll', v)}
          />
          <ParameterSlider
            label="Target Thickness Draft"
            symbol="Δh"
            value={params.draftRequestedMm}
            min={0.5}
            max={8.0}
            step={0.3}
            unit="mm"
            precision={1}
            onChange={(v) => setParam('draftRequestedMm', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 235"
          ariaLabel="Equal-volume casting solidification time bars and rolling bite comparison"
        >
          {[
            {
              name: 'Sphere (Lowest A)',
              t: cr.tSolidSphereMin,
              y: 50,
              col: 'var(--phys-expansion)',
            },
            { name: 'Cylinder (D=H)', t: cr.tSolidCylinderMin, y: 100, col: 'var(--phys-signal)' },
            {
              name: 'Cube (Sharp Corners)',
              t: cr.tSolidCubeMin,
              y: 150,
              col: 'var(--phys-critical)',
            },
          ].map((row) => {
            const w = Math.max(18, (row.t / maxT) * 260);
            return (
              <g key={row.name}>
                <text
                  x="24"
                  y={row.y + 5}
                  fill={row.col}
                  fontSize="11"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  {row.name}
                </text>
                <rect
                  x="200"
                  y={row.y - 11}
                  width={w}
                  height="22"
                  rx="4"
                  fill={row.col}
                  fillOpacity="0.82"
                />
                <text
                  x={208 + w}
                  y={row.y + 5}
                  fill="var(--text-primary)"
                  fontSize="11"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  t_s = {row.t.toFixed(1)} min
                </text>
              </g>
            );
          })}
          <text
            x="24"
            y="205"
            fill={cr.canBiteWithoutPush ? 'var(--phys-expansion)' : 'var(--phys-shock)'}
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            Rolling Bite: α = {cr.biteAngleDeg.toFixed(2)}° vs α_max = atan(μ) ={' '}
            {cr.maxBiteAngleDeg.toFixed(2)}° • Max Draft μ²R = {cr.draftMaxMm.toFixed(2)} mm
          </text>
        </SvgStage>
      }
      secondaryViz={undefined}
      telemetry={[
        {
          label: 'Sphere Freeze',
          symbol: 't_sph',
          value: cr.tSolidSphereMin.toFixed(1),
          unit: 'min',
          tone: 'expansion',
        },
        {
          label: 'Cube Freeze',
          symbol: 't_cub',
          value: cr.tSolidCubeMin.toFixed(1),
          unit: 'min',
          tone: 'critical',
        },
        {
          label: 'Max Draft',
          symbol: 'Δh_max',
          value: cr.draftMaxMm.toFixed(2),
          unit: 'mm',
          tone: cr.canBiteWithoutPush ? 'signal' : 'shock',
        },
        {
          label: 'Bite Angle',
          symbol: 'α',
          value: cr.biteAngleDeg.toFixed(2),
          unit: 'deg',
          tone: 'theory',
        },
      ]}
      intuition={
        <>
          <p>
            Chvorinov’s rule states solidification time scales with <strong>modulus (V/A)²</strong>.
            To prevent shrinkage cavities, a riser must solidify <em>last</em>—so for the same
            volume of molten metal, minimize surface area:{' '}
            <strong>Sphere &gt; Cylinder (D=H) &gt; Cube</strong>!
          </p>
          <p>
            In flat rolling, horizontal friction μ cosα must beat the backward pinch N sinα:{' '}
            <strong>tan α ≤ μ ⇒ Δh_max = μ² R</strong>. Bigger rolls or slightly rougher surfaces
            enable deeper single-pass thickness reductions!
          </p>
        </>
      }
      equations={[
        {
          title: 'Chvorinov’s Solidification Time & Rolling Draft Limit',
          symbolicLatex:
            't_s = C_m\\left(\\frac{V}{A}\\right)^2, \\qquad \\Delta h_{\\max} = \\mu^2 R, \\qquad \\tan\\alpha_{\\max} = \\mu',
          liveLatex: `\\Delta h_{\\max} = ${params.muRoll.toFixed(2)}^2 \\times ${params.rollRadiusMm} = ${cr.draftMaxMm.toFixed(2)}\\text{ mm}`,
        },
      ]}
      derivations={[
        {
          title: 'Optimum Cylinder Riser Aspect Ratio H = D',
          explanation:
            'Minimizing surface area A = 2πr² + 2πrh at fixed V = πr²h gives H = D (or H = D/2 if insulated top), yielding modulus M = D/6.',
          latex: '\\frac{dA}{dr}\\bigg|_{V=\\pi r^2 h} = 0 \\implies H = D',
        },
      ]}
      assumptions={[
        {
          title: 'Uniform Mold Constant C_m & Zero Elastic Roll Flattening',
          detail: 'Uses pure sand-mold diffusivity C_m = 2 min/cm² and rigid rolls of radius R.',
          breaksWhen:
            'Thin cold-rolled foil flattens rolls elastically (Hitchcock larger effective R′).',
        },
      ]}
      applications={[
        {
          title: 'Sand-Casting Riser Sizing & Hot Steel Strip Mills',
          domain: 'Primary Manufacturing',
          description:
            'Foundries keep riser modulus 1.2× casting modulus so shrinkage voids migrate safely into the cut-off riser.',
        },
      ]}
      questions={[
        {
          id: 'cr-roll-q1',
          prompt:
            'GATE NAT: A rolling mill with roll radius R = 200 mm and coefficient of friction μ = 0.10 rolls metal strip. Compute maximum possible thickness reduction Δh_max (in mm) in one pass without pushing.',
          options: [],
          correctIndex: -1,
          natAnswer: { target: 2.0, toleranceAbs: 0.05, unit: 'mm' },
          explanation: 'Δh_max = μ² R = (0.10)² × 200 = 0.01 × 200 = 2.00 mm.',
          scenarioLabel: 'Load Healthy Rolling',
          scenarioParams: {
            volumeCm3: 1000,
            rollRadiusMm: 200,
            muRoll: 0.12,
            draftRequestedMm: 2.2,
          },
        },
      ]}
      references={[
        {
          citation: 'Serope Kalpakjian; P. N. Rao, Manufacturing Technology Vol. 1',
          detail: 'Chapters 5 & 13: Foundry Solidification & Bulk Deformation Rolling.',
        },
      ]}
      validationSummary="Verified Sphere > Cylinder > Cube solidification ranking and Δh_max = μ²R limit in Vitest."
    />
  );
}
