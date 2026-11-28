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
  generateThetaBetaCurve,
  solveObliqueShock,
  type ObliqueShockBranch,
} from '@/physics/compressible/obliqueShock';

interface ObliqueParams extends Record<string, number | boolean | string> {
  m1: number;
  thetaDeg: number;
  gamma: number;
  branch: ObliqueShockBranch;
}

const SCHEMA: ParamSchema<ObliqueParams> = {
  m1: { type: 'number', default: 2.4, min: 1.1, max: 6.0, step: 0.05 },
  thetaDeg: { type: 'number', default: 14, min: 0, max: 45, step: 0.5 },
  gamma: { type: 'number', default: 1.4, min: 1.2, max: 1.67, step: 0.01 },
  branch: { type: 'string', default: 'weak', options: ['weak', 'strong'] },
};

const PRESETS: ScenarioPreset<ObliqueParams>[] = [
  {
    id: 'weak-inlet',
    label: 'Supersonic Ramp (θ = 14°)',
    params: { m1: 2.4, thetaDeg: 14, gamma: 1.4, branch: 'weak' },
  },
  {
    id: 'strong-branch',
    label: 'Strong Shock Branch',
    params: { m1: 2.4, thetaDeg: 14, gamma: 1.4, branch: 'strong' },
  },
  {
    id: 'detached',
    label: 'Detached Bow Shock (θ > θ_max)',
    params: { m1: 2.0, thetaDeg: 28, gamma: 1.4, branch: 'weak' },
  },
  {
    id: 'hypersonic-wedge',
    label: 'Hypersonic M₁ = 5.0',
    params: { m1: 5.0, thetaDeg: 20, gamma: 1.4, branch: 'weak' },
  },
];

export function ObliqueShockExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const shock = useMemo(
    () => solveObliqueShock(params.m1, params.thetaDeg, params.gamma, params.branch),
    [params.branch, params.gamma, params.m1, params.thetaDeg],
  );

  const curve = useMemo(
    () => generateThetaBetaCurve(params.m1, params.gamma),
    [params.gamma, params.m1],
  );

  const regime = shock.attached
    ? shock.status === 'mach_wave'
      ? {
          label: `Weak Mach Wave (β = μ = ${shock.betaDeg?.toFixed(1)}°)`,
          tone: 'expansion' as const,
        }
      : {
          label: `Attached ${params.branch === 'weak' ? 'Weak' : 'Strong'} Shock (β = ${shock.betaDeg?.toFixed(1)}°)`,
          tone: params.branch === 'strong' ? ('critical' as const) : ('shock' as const),
        }
    : {
        label: `Detached Curved Bow Shock (θ > θ_max = ${shock.thetaMaxDeg.toFixed(1)}°)`,
        tone: 'critical' as const,
        pulse: true,
      };

  // Wedge & shock geometry in SVG (apex at (180, 175))
  const apexX = 180;
  const apexY = 175;
  const wedgeLen = 300;
  const thetaRad = (params.thetaDeg * Math.PI) / 180;
  const wedgeTopX = apexX + wedgeLen * Math.cos(thetaRad);
  const wedgeTopY = apexY - wedgeLen * Math.sin(thetaRad);

  const shockLen = 290;
  const betaRad = ((shock.betaDeg ?? 80) * Math.PI) / 180;
  const shockEndX = apexX + shockLen * Math.cos(betaRad);
  const shockEndY = apexY - shockLen * Math.sin(betaRad);

  return (
    <ExplainerShell
      subjectId="compressible-flow"
      subjectTitle="Compressible Flow & Gas Dynamics"
      title="Oblique Shock Visualization"
      tagline="Turn supersonic flow into a wedge and track weak vs. strong solutions along the θ-β-M polar until shock detachment."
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
            label="Upstream Mach Number"
            symbol="M₁"
            value={params.m1}
            min={1.1}
            max={6.0}
            step={0.05}
            onChange={(v) => setParam('m1', v)}
          />
          <ParameterSlider
            label="Wedge Deflection Angle"
            symbol="θ"
            value={params.thetaDeg}
            min={0}
            max={45}
            step={0.5}
            unit="deg"
            precision={1}
            description={`Detachment limit at M₁=${params.m1.toFixed(2)} is θ_max = ${shock.thetaMaxDeg.toFixed(1)}°.`}
            onChange={(v) => setParam('thetaDeg', v)}
          />
          <SegmentedControl
            label="θ-β-M Solution Branch"
            value={params.branch}
            options={[
              { value: 'weak', label: 'Weak (Typical)' },
              { value: 'strong', label: 'Strong (High Back-P)' },
            ]}
            onChange={(v) => setParam('branch', v)}
          />
          <ParameterSlider
            label="Heat Capacity Ratio"
            symbol="γ"
            value={params.gamma}
            min={1.2}
            max={1.67}
            step={0.01}
            onChange={(v) => setParam('gamma', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage viewBox="0 0 600 225" ariaLabel="2D supersonic wedge and oblique shock schematic">
          {/* Symmetry axis */}
          <line
            x1="20"
            y1={apexY}
            x2="580"
            y2={apexY}
            stroke="var(--border-strong)"
            strokeDasharray="5 4"
            strokeWidth="1.2"
          />

          {/* Wedge body */}
          <polygon
            points={`${apexX},${apexY} ${wedgeTopX},${wedgeTopY} ${wedgeTopX},${apexY}`}
            fill="var(--bg-elevated)"
            stroke="var(--border-strong)"
            strokeWidth="2"
          />

          {/* Incoming freestream arrows */}
          {[75, 115, 152].map((y) => (
            <line
              key={y}
              x1="30"
              y1={y}
              x2="135"
              y2={y}
              stroke="var(--phys-signal)"
              strokeWidth="2"
              markerEnd="url(#arrow-signal)"
            />
          ))}

          {shock.attached && shock.betaDeg !== null ? (
            <>
              {/* Attached oblique shock */}
              <line
                x1={apexX}
                y1={apexY}
                x2={shockEndX}
                y2={shockEndY}
                stroke={params.branch === 'strong' ? 'var(--phys-critical)' : 'var(--phys-shock)'}
                strokeWidth="3"
              />
              {/* Deflected streamline parallel to wedge */}
              {params.thetaDeg > 0 && (
                <line
                  x1={apexX + 55}
                  y1={apexY - 55 * Math.tan(betaRad)}
                  x2={apexX + 55 + 115 * Math.cos(thetaRad)}
                  y2={apexY - 55 * Math.tan(betaRad) - 115 * Math.sin(thetaRad)}
                  stroke="var(--phys-expansion)"
                  strokeWidth="2.2"
                  markerEnd="url(#arrow-expansion)"
                />
              )}
              <text
                x={Math.min(460, shockEndX + 8)}
                y={Math.max(24, shockEndY + 10)}
                fill="var(--phys-shock)"
                fontSize="11"
                fontFamily="monospace"
                fontWeight="600"
              >
                β = {shock.betaDeg.toFixed(1)}°
              </text>
            </>
          ) : (
            <>
              {/* Detached curved bow shock */}
              <path
                d={`M ${apexX - 30} ${apexY} Q ${apexX - 24} ${apexY - 75} ${apexX + 110} ${apexY - 145}`}
                fill="none"
                stroke="var(--phys-critical)"
                strokeWidth="3.5"
              />
              <text
                x="155"
                y="32"
                fill="var(--phys-critical)"
                fontSize="12"
                fontFamily="monospace"
                fontWeight="600"
              >
                DETACHED BOW SHOCK (θ = {params.thetaDeg.toFixed(1)}° &gt; θ_max ={' '}
                {shock.thetaMaxDeg.toFixed(1)}°)
              </text>
            </>
          )}

          <text
            x="26"
            y="42"
            fill="var(--phys-signal)"
            fontSize="12"
            fontFamily="monospace"
            fontWeight="600"
          >
            M₁ = {params.m1.toFixed(2)}
          </text>
          <text
            x={Math.min(470, wedgeTopX - 80)}
            y={apexY - 8}
            fill="var(--text-secondary)"
            fontSize="11"
            fontFamily="monospace"
          >
            θ = {params.thetaDeg.toFixed(1)}°
          </text>
        </SvgStage>
      }
      secondaryViz={
        <Plot2D
          title={`θ-β-M Diagram at M₁ = ${params.m1.toFixed(2)}`}
          xLabel="Deflection Angle θ [deg]"
          yLabel="Shock Wave Angle β [deg]"
          series={[
            {
              id: 'weak',
              label: 'Weak Shock Branch',
              points: curve.weak.map((p) => ({ x: p.thetaDeg, y: p.betaDeg })),
              color: 'var(--phys-signal)',
            },
            {
              id: 'strong',
              label: 'Strong Shock Branch',
              points: curve.strong.map((p) => ({ x: p.thetaDeg, y: p.betaDeg })),
              color: 'var(--phys-shock)',
              dashed: true,
            },
          ]}
          referenceLines={[
            {
              axis: 'x',
              value: shock.thetaMaxDeg,
              label: `θ_max=${shock.thetaMaxDeg.toFixed(1)}°`,
              color: 'var(--phys-critical)',
            },
          ]}
          markers={
            shock.attached && shock.betaDeg !== null
              ? [
                  {
                    x: params.thetaDeg,
                    y: shock.betaDeg,
                    label: `(${params.thetaDeg.toFixed(1)}°, ${shock.betaDeg.toFixed(1)}°)`,
                    color: 'var(--phys-expansion)',
                  },
                ]
              : []
          }
          xDomain={[0, Math.max(30, Math.ceil(shock.thetaMaxDeg + 6))]}
          yDomain={[0, 95]}
        />
      }
      telemetry={[
        {
          label: 'Shock Angle',
          symbol: 'β',
          value: shock.betaDeg !== null ? shock.betaDeg.toFixed(2) : 'Detached',
          unit: shock.betaDeg !== null ? 'deg' : undefined,
          tone: shock.attached ? 'shock' : 'critical',
        },
        {
          label: 'Downstream Mach',
          symbol: 'M₂',
          value: shock.M2 !== null ? shock.M2.toFixed(3) : 'Mixed',
          tone: shock.M2 !== null && shock.M2 > 1 ? 'signal' : 'critical',
          sublabel:
            shock.M2 !== null ? (shock.M2 > 1 ? 'Supersonic' : 'Subsonic') : 'Subsonic pocket',
        },
        {
          label: 'Pressure Ratio',
          symbol: 'P₂/P₁',
          value: shock.p2OverP1 !== null ? shock.p2OverP1.toFixed(3) : '—',
          tone: 'shock',
        },
        {
          label: 'Max Deflection',
          symbol: 'θ_max',
          value: shock.thetaMaxDeg.toFixed(2),
          unit: 'deg',
          sublabel: `at β = ${shock.betaAtMaxThetaDeg.toFixed(1)}°`,
        },
      ]}
      intuition={
        <>
          <p>
            An oblique shock is simply a <strong>normal shock viewed obliquely</strong>: only the
            velocity component normal to the wave (Mₙ₁ = M₁ sin β) decelerates across the shock,
            while tangential velocity stays unchanged—turning the streamline smoothly along the
            wedge wall by θ.
          </p>
          <p>
            Because tangential velocity remains large, the weak-shock branch usually leaves{' '}
            <strong>M₂ &gt; 1 (supersonic)</strong> with far smaller total-pressure loss than a
            normal shock! If you turn the wedge past θ_max, no attached straight shock exists and a
            curved <strong>detached bow shock</strong> stands off ahead of the nose.
          </p>
        </>
      }
      equations={[
        {
          title: 'θ–β–M Relation',
          symbolicLatex:
            '\\tan\\theta = 2\\cot\\beta\\,\\frac{M_1^2\\sin^2\\beta - 1}{M_1^2(\\gamma + \\cos 2\\beta) + 2}',
          liveLatex:
            shock.attached && shock.betaDeg !== null
              ? `M_1 = ${params.m1.toFixed(2)},\\;\\theta = ${params.thetaDeg.toFixed(1)}^\\circ \\implies \\beta = ${shock.betaDeg.toFixed(2)}^\\circ`
              : `\\theta = ${params.thetaDeg.toFixed(1)}^\\circ > \\theta_{\\max} = ${shock.thetaMaxDeg.toFixed(2)}^\\circ \\;(\\text{Detached})`,
        },
        {
          title: 'Normal Mach Decomposition',
          symbolicLatex:
            'M_{n1} = M_1\\sin\\beta, \\qquad M_2 = \\frac{M_{n2}}{\\sin(\\beta - \\theta)}',
          liveLatex:
            shock.Mn1 !== null && shock.M2 !== null
              ? `M_{n1} = ${shock.Mn1.toFixed(3)} \\to M_{n2} = ${shock.Mn2?.toFixed(3)} \\implies M_2 = ${shock.M2.toFixed(3)}`
              : undefined,
        },
      ]}
      derivations={[
        {
          title: 'Tangential Velocity Conservation Across Shock',
          explanation:
            'Across an oblique plane wave at angle β, pressure acts strictly perpendicular to the shock front. Tangential momentum is conserved (u_t1 = u_t2), while normal momentum and continuity satisfy the 1D normal shock relations for Mₙ₁ = M₁ sin β.',
          latex:
            '\\frac{\\tan(\\beta - \\theta)}{\\tan\\beta} = \\frac{u_{n2}}{u_{n1}} = \\frac{\\rho_1}{\\rho_2} = \\frac{2 + (\\gamma-1)M_1^2\\sin^2\\beta}{(\\gamma+1)M_1^2\\sin^2\\beta}',
        },
      ]}
      assumptions={[
        {
          title: 'Inviscid Steady 2D Planar Wedge',
          detail: 'Neglects boundary-layer displacement and 3D conical relief.',
          breaksWhen:
            '3D cones allow higher deflection θ_max before detachment than 2D wedges at the same M₁.',
        },
      ]}
      applications={[
        {
          title: 'Multi-Shock Supersonic Engine Inlets',
          domain: 'Propulsion',
          description:
            'Concorde and F-15 variable ramps use 2–3 weak oblique shocks instead of one normal shock to recover >90% total pressure instead of <72%.',
        },
        {
          title: 'Blunt Re-entry Capsules',
          domain: 'Hypersonics',
          description:
            'Apollo and Crew Dragon deliberately use blunt noses (θ > θ_max) to force a detached bow shock that radiates heat away into the gas layer.',
        },
      ]}
      questions={[
        {
          id: 'ob-q1',
          prompt:
            'Which parameter directly governs the pressure jump P₂/P₁ and entropy loss across an oblique shock?',
          options: [
            'Total upstream Mach M₁ alone',
            'Normal Mach component Mₙ₁ = M₁ sin β',
            'Tangential Mach component M₁ cos β',
            'Wedge length',
          ],
          correctIndex: 1,
          explanation:
            'Tangential velocity crosses the shock untouched; all Rankine–Hugoniot compression and entropy loss depend exclusively on Mₙ₁ = M₁ sin β.',
          scenarioLabel: 'Load M₁ = 2.4, θ = 14°',
          scenarioParams: { m1: 2.4, thetaDeg: 14, branch: 'weak' },
        },
        {
          id: 'ob-q2',
          prompt: 'If M₁ = 2.0 (θ_max ≈ 23°) and you set a wedge angle of θ = 28°, what happens?',
          options: [
            'Flow stays supersonic everywhere with β = 45°',
            'The shock detaches and forms a curved bow shock ahead of the wedge',
            'Flow reverses direction',
            'Pressure drops across the wedge',
          ],
          correctIndex: 1,
          explanation:
            'No straight attached shock solution exists for θ > θ_max, so a detached curved bow shock forms with a subsonic pocket near the nose.',
          scenarioLabel: 'Load Detached Case',
          scenarioParams: { m1: 2.0, thetaDeg: 28, branch: 'weak' },
        },
      ]}
      references={[
        {
          citation: 'John D. Anderson, Modern Compressible Flow (4th ed.)',
          detail: 'Chapter 4: Oblique Shock and Expansion Waves.',
        },
        {
          citation: 'NACA Report 1135',
          detail: 'Charts for oblique shock wave angles and pressure ratios.',
        },
      ]}
      validationSummary="θ-β-M weak/strong roots and detachment angles verified against NACA 1135 in Vitest."
    />
  );
}
