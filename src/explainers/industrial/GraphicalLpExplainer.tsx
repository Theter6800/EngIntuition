import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveGraphicalLp } from '@/physics/industrial/operationsResearch';

interface LpParams extends Record<string, number | boolean | string> {
  c1: number;
  c2: number;
  rhsMachine: number;
  rhsLabor: number;
  rhsMaterial: number;
}

const SCHEMA: ParamSchema<LpParams> = {
  c1: { type: 'number', default: 40, min: 10, max: 90, step: 5 },
  c2: { type: 'number', default: 30, min: 10, max: 90, step: 5 },
  rhsMachine: { type: 'number', default: 100, min: 40, max: 140, step: 10 },
  rhsLabor: { type: 'number', default: 80, min: 40, max: 140, step: 10 },
  rhsMaterial: { type: 'number', default: 60, min: 30, max: 100, step: 5 },
};

const PRESETS: ScenarioPreset<LpParams>[] = [
  {
    id: 'unique-vertex',
    label: 'Unique Optimum (40x₁ + 30x₂ → (40, 20))',
    params: { c1: 40, c2: 30, rhsMachine: 100, rhsLabor: 80, rhsMaterial: 60 },
  },
  {
    id: 'multiple-optima',
    label: 'Alternate Optima Edge (Slope Parallel to x₁+x₂)',
    params: { c1: 40, c2: 40, rhsMachine: 100, rhsLabor: 80, rhsMaterial: 60 },
  },
  {
    id: 'x2-dominant',
    label: 'High-Margin Product 2 (c₂ = 80)',
    params: { c1: 25, c2: 80, rhsMachine: 100, rhsLabor: 80, rhsMaterial: 60 },
  },
];

export function GraphicalLpExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const lp = useMemo(
    () =>
      solveGraphicalLp(
        params.c1,
        params.c2,
        params.rhsMachine,
        params.rhsLabor,
        params.rhsMaterial,
      ),
    [params.c1, params.c2, params.rhsLabor, params.rhsMachine, params.rhsMaterial],
  );

  const regime = lp.isUniqueOptimum
    ? {
        label: `Unique Corner Optimum: (x₁*, x₂*) = (${lp.optX1.toFixed(1)}, ${lp.optX2.toFixed(1)}), Z* = ${lp.optZ.toFixed(0)}`,
        tone: 'expansion' as const,
      }
    : {
        label: `ALTERNATE / INFINITE OPTIMA: Objective Parallel to Active Constraint Edge! (Z* = ${lp.optZ.toFixed(0)})`,
        tone: 'critical' as const,
      };

  // Map x1, x2 in [0, 90] onto SVG plot area
  const x0 = 90;
  const y0 = 195;
  const sc = 3.2;
  const mapX = (x: number) => x0 + x * sc;
  const mapY = (y: number) => y0 - y * sc;

  const polyPts = lp.vertices
    .map((v) => `${mapX(v.x1).toFixed(1)},${mapY(v.x2).toFixed(1)}`)
    .join(' ');

  return (
    <ExplainerShell
      subjectId="industrial-engineering"
      subjectTitle="Industrial Engineering & OR"
      title="Graphical Linear Programming & Simplex Corner Sensitivity"
      tagline="Sweep objective profit weights c₁, c₂ and resource limits to see why LP optima always sit at feasible polygon corners—or span a whole edge for alternate optima."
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
            label="Profit Coeff c₁"
            symbol="c₁"
            value={params.c1}
            min={10}
            max={90}
            step={5}
            onChange={(v) => setParam('c1', v)}
          />
          <ParameterSlider
            label="Profit Coeff c₂"
            symbol="c₂"
            value={params.c2}
            min={10}
            max={90}
            step={5}
            onChange={(v) => setParam('c2', v)}
          />
          <ParameterSlider
            label="Machine Hrs (2x₁+x₂ ≤ R₁)"
            symbol="R₁"
            value={params.rhsMachine}
            min={40}
            max={140}
            step={10}
            onChange={(v) => setParam('rhsMachine', v)}
          />
          <ParameterSlider
            label="Labor Hrs (x₁+2x₂ ≤ R₂)"
            symbol="R₂"
            value={params.rhsLabor}
            min={40}
            max={140}
            step={10}
            onChange={(v) => setParam('rhsLabor', v)}
          />
          <ParameterSlider
            label="Material Cap (x₁+x₂ ≤ R₃)"
            symbol="R₃"
            value={params.rhsMaterial}
            min={30}
            max={100}
            step={5}
            onChange={(v) => setParam('rhsMaterial', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 235"
          ariaLabel="2D feasible polygon with extreme corners and highlighted optimum"
        >
          <line x1={x0} y1={y0} x2="430" y2={y0} stroke="var(--border-strong)" strokeWidth="2" />
          <line x1={x0} y1={y0} x2={x0} y2="26" stroke="var(--border-strong)" strokeWidth="2" />

          {/* Feasible polygon */}
          <polygon
            points={polyPts}
            fill="var(--phys-signal)"
            fillOpacity="0.22"
            stroke="var(--phys-signal)"
            strokeWidth="2.2"
          />

          {/* Extreme corner points */}
          {lp.vertices.map((v, i) => (
            <g key={i}>
              <circle
                cx={mapX(v.x1)}
                cy={mapY(v.x2)}
                r={v.isOptimal ? 6.5 : 4}
                fill={v.isOptimal ? 'var(--phys-expansion)' : 'var(--phys-theory)'}
              />
              {v.isOptimal && (
                <text
                  x={mapX(v.x1) + 10}
                  y={mapY(v.x2) - 6}
                  fill="var(--phys-expansion)"
                  fontSize="11"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  Z*={v.zObj.toFixed(0)} @ ({v.x1.toFixed(0)}, {v.x2.toFixed(0)})
                </text>
              )}
            </g>
          ))}

          {/* Right table of feasible vertices */}
          <rect
            x="415"
            y="28"
            width="168"
            height="175"
            rx="8"
            fill="var(--bg-surface)"
            stroke="var(--border-subtle)"
            strokeWidth="1.5"
          />
          <text
            x="428"
            y="50"
            fill="var(--text-primary)"
            fontSize="10"
            fontFamily="monospace"
            fontWeight="700"
          >
            Corner Vertices (Z)
          </text>
          {lp.vertices.slice(0, 5).map((v, idx) => (
            <text
              key={idx}
              x="428"
              y={74 + idx * 24}
              fill={v.isOptimal ? 'var(--phys-expansion)' : 'var(--text-muted)'}
              fontSize="10"
              fontFamily="monospace"
              fontWeight={v.isOptimal ? '700' : '400'}
            >
              ({v.x1.toFixed(0)}, {v.x2.toFixed(0)}) → Z={v.zObj.toFixed(0)}
            </text>
          ))}
        </SvgStage>
      }
      secondaryViz={undefined}
      telemetry={[
        { label: 'Optimal Z*', symbol: 'Z*', value: lp.optZ.toFixed(0), tone: 'expansion' },
        { label: 'Optimal x₁*', symbol: 'x₁*', value: lp.optX1.toFixed(1), tone: 'signal' },
        { label: 'Optimal x₂*', symbol: 'x₂*', value: lp.optX2.toFixed(1), tone: 'theory' },
        {
          label: 'Solution Type',
          symbol: 'BFS',
          value: lp.isUniqueOptimum ? 'Unique' : 'Alternate',
          tone: lp.isUniqueOptimum ? 'expansion' : 'critical',
        },
      ]}
      intuition={
        <>
          <p>
            Every Simplex iteration walks exclusively along{' '}
            <strong>vertices (Basic Feasible Solutions)</strong> of a convex polygon because linear
            contours are straight parallel lines—they can only maximize against a corner (or along a
            whole flat edge when slope matches a binding line!).
          </p>
          <p>
            Look for <strong>Shadow Price (Dual Value)</strong>: nudging a <em>binding</em>{' '}
            constraint expands Z* directly, whereas increasing a loose <em>slack</em> constraint
            adds zero extra profit!
          </p>
        </>
      }
      equations={[
        {
          title: 'Primal Linear Program & Iso-Profit Slope',
          symbolicLatex: '\\max Z = c_1 x_1 + c_2 x_2, \\qquad \\text{Slope} = -\\frac{c_1}{c_2}',
          liveLatex: `Z^* = ${params.c1}(${lp.optX1.toFixed(1)}) + ${params.c2}(${lp.optX2.toFixed(1)}) = ${lp.optZ.toFixed(0)}`,
        },
      ]}
      derivations={[
        {
          title: 'Detecting Alternate (Multiple) Optima Immediately',
          explanation:
            'Whenever c₁/c₂ matches the ratio a_i/b_i of a binding constraint (here c₁ = c₂ matches x₁ + x₂ ≤ 60), two adjacent vertices tie at maximum Z*.',
          latex:
            '\\frac{c_1}{c_2} = \\frac{a_i}{b_i} \\implies \\text{Infinite Optimal Edge Solutions}',
        },
      ]}
      assumptions={[
        {
          title: 'Linearity, Certainty & Non-Negative Divisibility',
          detail: 'Allows fractional optimal decisions x₁*, x₂* ≥ 0.',
          breaksWhen: 'Integer batch counts require Branch-and-Bound Integer Programming (ILP).',
        },
      ]}
      applications={[
        {
          title: 'Product Mix Optimization & Factory Resource Scheduling',
          domain: 'Operations Research',
          description:
            'Guides manufacturing plants on whether buying extra machine hours vs. raw material expands net profit.',
        },
      ]}
      questions={[
        {
          id: 'lp-q1',
          prompt:
            'GATE NAT: Maximize Z = 40x₁ + 30x₂ subject to 2x₁ + x₂ ≤ 100, x₁ + 2x₂ ≤ 80, x₁ + x₂ ≤ 60, and x₁, x₂ ≥ 0. Compute maximum objective value Z*.',
          options: [],
          correctIndex: -1,
          natAnswer: { target: 2200, toleranceAbs: 5 },
          explanation:
            'Corner vertices are (0,0), (50,0), (40,20), (20,40), (0,40). At (40,20), Z = 40(40) + 30(20) = 2200.',
          scenarioLabel: 'Load Unique Vertex (40, 20)',
          scenarioParams: { c1: 40, c2: 30, rhsMachine: 100, rhsLabor: 80, rhsMaterial: 60 },
        },
      ]}
      references={[
        {
          citation: 'Hamdy A. Taha, Operations Research (GATE Standard)',
          detail: 'Chapters 2–3: Graphical LP, Simplex Extreme Points & Sensitivity.',
        },
      ]}
      validationSummary="Verified convex half-plane vertex enumeration and alternate-optima edge detection in Vitest."
    />
  );
}
