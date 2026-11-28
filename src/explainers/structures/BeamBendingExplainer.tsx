import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveBeamBending, type BeamSupportType } from '@/physics/structures/beamBending';

interface BeamParams extends Record<string, number | boolean | string> {
  supportType: BeamSupportType;
  lengthM: number;
  pointLoadKn: number;
  pointLoadFrac: number;
  udlKnPerM: number;
  eiMnM2: number;
}

const SCHEMA: ParamSchema<BeamParams> = {
  supportType: {
    type: 'string',
    default: 'simply_supported',
    options: ['simply_supported', 'cantilever'],
  },
  lengthM: { type: 'number', default: 5.0, min: 1.0, max: 10.0, step: 0.5 },
  pointLoadKn: { type: 'number', default: 20, min: 0, max: 60, step: 2 },
  pointLoadFrac: { type: 'number', default: 0.5, min: 0.1, max: 0.95, step: 0.05 },
  udlKnPerM: { type: 'number', default: 6, min: 0, max: 25, step: 1 },
  eiMnM2: { type: 'number', default: 8.0, min: 1.0, max: 30.0, step: 0.5 },
};

const PRESETS: ScenarioPreset<BeamParams>[] = [
  {
    id: 'ss-mid',
    label: 'Simply Supported Center Load',
    params: {
      supportType: 'simply_supported',
      lengthM: 5,
      pointLoadKn: 25,
      pointLoadFrac: 0.5,
      udlKnPerM: 0,
      eiMnM2: 8,
    },
  },
  {
    id: 'ss-combined',
    label: 'Combined Point + UDL',
    params: {
      supportType: 'simply_supported',
      lengthM: 6,
      pointLoadKn: 20,
      pointLoadFrac: 0.7,
      udlKnPerM: 8,
      eiMnM2: 8,
    },
  },
  {
    id: 'cantilever-wing',
    label: 'Cantilever Tip Load',
    params: {
      supportType: 'cantilever',
      lengthM: 4,
      pointLoadKn: 16,
      pointLoadFrac: 0.95,
      udlKnPerM: 4,
      eiMnM2: 8,
    },
  },
];

export function BeamBendingExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const beam = useMemo(
    () =>
      solveBeamBending({
        supportType: params.supportType,
        lengthM: params.lengthM,
        pointLoadKn: params.pointLoadKn,
        pointLoadFrac: params.pointLoadFrac,
        udlKnPerM: params.udlKnPerM,
        eiMnM2: params.eiMnM2,
        sectionHeightMm: 240,
        inertiaCm4: 4000,
      }),
    [
      params.eiMnM2,
      params.lengthM,
      params.pointLoadFrac,
      params.pointLoadKn,
      params.supportType,
      params.udlKnPerM,
    ],
  );

  // SVG coordinates: x in [70, 520], neutral beam at y = 95
  const xStart = 70;
  const xEnd = 520;
  const beamY = 95;
  const maxD = Math.max(0.01, Math.abs(beam.maxDeflectionMm));
  const visualScale = Math.min(48, Math.max(8, maxD * 0.65)) / maxD;

  const deflPath = beam.samples
    .map((s, idx) => {
      const px = xStart + (s.xM / params.lengthM) * (xEnd - xStart);
      const py = beamY + s.deflectionMm * visualScale;
      return `${idx === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`;
    })
    .join(' ');

  const loadX = xStart + params.pointLoadFrac * (xEnd - xStart);

  return (
    <ExplainerShell
      subjectId="structural-mechanics"
      subjectTitle="Structural Mechanics & Strength of Materials"
      title="Beam Bending, Shear & Moment Diagrams"
      tagline="Connect applied loads directly to Shear V(x), Bending Moment M(x), and the deflected elastic curve—seeing why M peaks wherever V = 0."
      regime={{
        label: `M_max = ${beam.maxAbsMomentKnm.toFixed(1)} kN·m @ x = ${beam.maxMomentLocationM.toFixed(2)} m`,
        tone: beam.maxBendingStressMpa > 200 ? 'critical' : 'signal',
      }}
      presets={PRESETS}
      activePresetId={activePresetId}
      isDefault={isDefault}
      onSelectPreset={applyPreset}
      onReset={reset}
      onLoadScenario={setParams}
      controls={
        <>
          <SegmentedControl
            label="Support Boundary Condition"
            value={params.supportType}
            options={[
              { value: 'simply_supported', label: 'Simply Supported' },
              { value: 'cantilever', label: 'Cantilever' },
            ]}
            onChange={(v) => setParam('supportType', v)}
          />
          <ParameterSlider
            label="Beam Span"
            symbol="L"
            value={params.lengthM}
            min={1.0}
            max={10.0}
            step={0.5}
            unit="m"
            precision={1}
            onChange={(v) => setParam('lengthM', v)}
          />
          <ParameterSlider
            label="Point Load"
            symbol="P"
            value={params.pointLoadKn}
            min={0}
            max={60}
            step={2}
            unit="kN"
            precision={0}
            onChange={(v) => setParam('pointLoadKn', v)}
          />
          <ParameterSlider
            label="Point Load Position"
            symbol="a/L"
            value={params.pointLoadFrac}
            min={0.1}
            max={0.95}
            step={0.05}
            onChange={(v) => setParam('pointLoadFrac', v)}
          />
          <ParameterSlider
            label="Distributed Load"
            symbol="w"
            value={params.udlKnPerM}
            min={0}
            max={25}
            step={1}
            unit="kN/m"
            precision={0}
            onChange={(v) => setParam('udlKnPerM', v)}
          />
          <ParameterSlider
            label="Flexural Rigidity"
            symbol="EI"
            value={params.eiMnM2}
            min={1.0}
            max={30.0}
            step={0.5}
            unit="MN·m²"
            precision={1}
            onChange={(v) => setParam('eiMnM2', v)}
          />
        </>
      }
      primaryViz={
        <div className="space-y-3">
          <SvgStage viewBox="0 0 600 185" ariaLabel="Loaded beam and deflected elastic curve">
            {/* Reference undeformed beam */}
            <line
              x1={xStart}
              y1={beamY}
              x2={xEnd}
              y2={beamY}
              stroke="var(--border-strong)"
              strokeDasharray="5 4"
              strokeWidth="1.5"
            />
            {/* Deflected curve */}
            <path
              d={deflPath}
              fill="none"
              stroke="var(--phys-signal)"
              strokeWidth="5"
              strokeLinecap="round"
            />

            {/* Supports */}
            {params.supportType === 'cantilever' ? (
              <rect
                x={xStart - 14}
                y={beamY - 38}
                width="14"
                height="76"
                fill="var(--border-strong)"
              />
            ) : (
              <>
                <polygon
                  points={`${xStart},${beamY + 2} ${xStart - 11},${beamY + 20} ${xStart + 11},${beamY + 20}`}
                  fill="var(--phys-expansion)"
                />
                <polygon
                  points={`${xEnd},${beamY + 2} ${xEnd - 11},${beamY + 20} ${xEnd + 11},${beamY + 20}`}
                  fill="var(--phys-expansion)"
                />
              </>
            )}

            {/* Distributed load arrows */}
            {params.udlKnPerM > 0 && (
              <g>
                <line
                  x1={xStart}
                  y1="36"
                  x2={xEnd}
                  y2="36"
                  stroke="var(--phys-theory)"
                  strokeWidth="2"
                />
                {Array.from({ length: 9 }, (_, i) => {
                  const ax = xStart + (i / 8) * (xEnd - xStart);
                  return (
                    <line
                      key={i}
                      x1={ax}
                      y1="36"
                      x2={ax}
                      y2="78"
                      stroke="var(--phys-theory)"
                      strokeWidth="1.4"
                      markerEnd="url(#arrow-signal)"
                    />
                  );
                })}
              </g>
            )}

            {/* Point load arrow */}
            {params.pointLoadKn > 0 && (
              <g>
                <line
                  x1={loadX}
                  y1="22"
                  x2={loadX}
                  y2="82"
                  stroke="var(--phys-shock)"
                  strokeWidth="3.2"
                  markerEnd="url(#arrow-shock)"
                />
                <text
                  x={loadX + 6}
                  y="28"
                  fill="var(--phys-shock)"
                  fontSize="11"
                  fontFamily="monospace"
                  fontWeight="600"
                >
                  P = {params.pointLoadKn} kN
                </text>
              </g>
            )}

            <text x="20" y="166" fill="var(--phys-expansion)" fontSize="11" fontFamily="monospace">
              R_L = {beam.reactionLeftKn.toFixed(1)} kN
              {params.supportType === 'simply_supported'
                ? ` | R_R = ${beam.reactionRightKn.toFixed(1)} kN`
                : ` | M_wall = ${beam.wallMomentKnm.toFixed(1)} kN·m`}
            </text>
            <text
              x="390"
              y="166"
              fill="var(--phys-signal)"
              fontSize="11"
              fontFamily="monospace"
              fontWeight="600"
            >
              Max Defl δ = {beam.maxDeflectionMm.toFixed(2)} mm
            </text>
          </SvgStage>

          <Plot2D
            title="Shear Force Diagram V(x)"
            xLabel="Position x [m]"
            yLabel="Shear V [kN]"
            series={[
              {
                id: 'shear',
                label: 'V(x)',
                points: beam.samples.map((s) => ({ x: s.xM, y: s.shearKn })),
                color: 'var(--phys-shock)',
              },
            ]}
            referenceLines={[{ axis: 'y', value: 0, color: 'var(--border-strong)' }]}
            xDomain={[0, params.lengthM]}
            height={190}
          />
        </div>
      }
      secondaryViz={
        <Plot2D
          title="Bending Moment Diagram M(x) — Extremum Occurs Where V(x) = dM/dx = 0"
          xLabel="Position x [m]"
          yLabel="Moment M [kN·m]"
          series={[
            {
              id: 'moment',
              label: 'M(x)',
              points: beam.samples.map((s) => ({ x: s.xM, y: s.momentKnm })),
              color: 'var(--phys-signal)',
            },
          ]}
          referenceLines={[{ axis: 'y', value: 0, color: 'var(--border-strong)' }]}
          markers={[
            {
              x: beam.maxMomentLocationM,
              y:
                beam.samples.find((s) => Math.abs(s.xM - beam.maxMomentLocationM) < 0.1)
                  ?.momentKnm ?? beam.maxAbsMomentKnm,
              label: `|M|_max=${beam.maxAbsMomentKnm.toFixed(1)}`,
              color: 'var(--phys-expansion)',
            },
          ]}
          xDomain={[0, params.lengthM]}
          height={215}
        />
      }
      telemetry={[
        {
          label: 'Max Shear |V|',
          symbol: '|V|_max',
          value: beam.maxAbsShearKn.toFixed(1),
          unit: 'kN',
          tone: 'shock',
        },
        {
          label: 'Max Moment |M|',
          symbol: '|M|_max',
          value: beam.maxAbsMomentKnm.toFixed(1),
          unit: 'kN·m',
          tone: 'signal',
        },
        {
          label: 'Max Deflection',
          symbol: 'δ_max',
          value: beam.maxDeflectionMm.toFixed(2),
          unit: 'mm',
          tone: 'expansion',
        },
        {
          label: 'Peak Stress (Ref)',
          symbol: 'σ_max',
          value: beam.maxBendingStressMpa.toFixed(1),
          unit: 'MPa',
          sublabel: 'h=240mm, I=4000cm⁴',
        },
      ]}
      intuition={
        <>
          <p>
            Shear and bending moment obey differential calculus: <strong>dV/dx = −w(x)</strong> and{' '}
            <strong>dM/dx = V(x)</strong>. A point load P drops shear V(x) vertically by P—creating
            a sharp kink in M(x)—while a uniform distributed load tilts V(x) linearly and curves
            M(x) parabolically!
          </p>
          <p>
            Whenever shear V(x) crosses zero, the slope of M(x) is zero—pinpointing the exact
            critical cross-section of maximum bending stress σ = My/I.
          </p>
        </>
      }
      equations={[
        {
          title: 'Euler–Bernoulli Beam & Differential Equilibrium',
          symbolicLatex:
            'EI\\frac{d^4 v}{dx^4} = w(x), \\quad \\frac{dM}{dx} = V(x), \\quad \\sigma(y) = -\\frac{M y}{I}',
          liveLatex: `|M|_{\\max} = ${beam.maxAbsMomentKnm.toFixed(2)}\\text{ kN}\\cdot\\text{m}, \\quad \\delta_{\\max} = ${beam.maxDeflectionMm.toFixed(2)}\\text{ mm}`,
        },
      ]}
      derivations={[
        {
          title: 'Plane Sections Remain Plane → Flexure Formula',
          explanation:
            'Pure bending curves the neutral axis with curvature κ = 1/ρ = M/(EI). Axial strain varies linearly as ε = −y/ρ, yielding linear stress σ = −My/I.',
          latex:
            '\\frac{1}{\\rho} = \\frac{M}{EI} \\implies \\sigma = E\\varepsilon = -\\frac{My}{I}',
        },
      ]}
      assumptions={[
        {
          title: 'Euler–Bernoulli Slender Beam',
          detail: 'Neglects transverse shear deformation (valid for span-to-depth L/h > ~10).',
          breaksWhen: 'Short deep beams require Timoshenko shear correction.',
        },
      ]}
      applications={[
        {
          title: 'Aircraft Wing Spar Sizing',
          domain: 'Aerospace Structures',
          description:
            'A wing acts as a cantilever beam carrying distributed aerodynamic lift; maximum bending moment and root skin thickness peak at the wing-fuselage root.',
        },
      ]}
      questions={[
        {
          id: 'beam-q1',
          prompt:
            'In a cantilever beam carrying a tip load P, if you double the span L while keeping P and EI constant, by what factor does tip deflection δ = PL³/(3EI) grow?',
          options: ['2×', '4×', '8×', '16×'],
          correctIndex: 2,
          explanation:
            'Deflection scales with L³, so doubling cantilever length multiplies tip deflection by 2³ = 8×!',
          scenarioLabel: 'Load Cantilever Case',
          scenarioParams: {
            supportType: 'cantilever',
            lengthM: 4,
            pointLoadKn: 16,
            pointLoadFrac: 0.95,
            udlKnPerM: 0,
          },
        },
      ]}
      references={[
        {
          citation: 'Beer, Johnston, DeWolf & Mazurek, Mechanics of Materials (8th ed.)',
          detail: 'Chapters 4, 5 & 9: Pure bending, V-M diagrams, and beam deflections.',
        },
      ]}
      validationSummary="Verified PL³/(48EI) midspan and wL⁴/(8EI) cantilever analytical deflections to ≤ 1e-6 in Vitest."
    />
  );
}
