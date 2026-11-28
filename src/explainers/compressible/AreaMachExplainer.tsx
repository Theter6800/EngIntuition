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
  areaMachRatio,
  pressureRatioFromMach,
  solveMachFromAreaRatio,
  type AreaMachBranch,
} from '@/physics/compressible/isentropic';
import { stagnationTemperatureRatio } from '@/physics/compressible/gasDynamics';

interface AreaMachParams extends Record<string, number | boolean | string> {
  areaRatio: number;
  gamma: number;
  branch: AreaMachBranch;
}

const SCHEMA: ParamSchema<AreaMachParams> = {
  areaRatio: { type: 'number', default: 2.0, min: 1.0, max: 6.0, step: 0.05 },
  gamma: { type: 'number', default: 1.4, min: 1.2, max: 1.67, step: 0.01 },
  branch: { type: 'string', default: 'supersonic', options: ['subsonic', 'supersonic'] },
};

const PRESETS: ScenarioPreset<AreaMachParams>[] = [
  {
    id: 'sonic',
    label: 'Sonic Throat (A/A* = 1.0)',
    params: { areaRatio: 1.0, gamma: 1.4, branch: 'supersonic' },
  },
  {
    id: 'area-2',
    label: 'Classic A/A* = 2.0',
    params: { areaRatio: 2.0, gamma: 1.4, branch: 'supersonic' },
  },
  {
    id: 'subsonic-2',
    label: 'Subsonic Branch (A/A* = 2.0)',
    params: { areaRatio: 2.0, gamma: 1.4, branch: 'subsonic' },
  },
  {
    id: 'high-exp',
    label: 'Large Expansion (A/A* = 5.0)',
    params: { areaRatio: 5.0, gamma: 1.4, branch: 'supersonic' },
  },
];

export function AreaMachExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const physics = useMemo(() => {
    const mSub = solveMachFromAreaRatio(params.areaRatio, params.gamma, 'subsonic');
    const mSup = solveMachFromAreaRatio(params.areaRatio, params.gamma, 'supersonic');
    const activeM = params.branch === 'subsonic' ? mSub : mSup;
    const pOverP0 = pressureRatioFromMach(activeM, params.gamma);
    const tOverT0 = 1 / stagnationTemperatureRatio(activeM, params.gamma);
    return { mSub, mSup, activeM, pOverP0, tOverT0 };
  }, [params.areaRatio, params.branch, params.gamma]);

  const curve = useMemo(() => {
    const pts = [];
    for (let i = 0; i <= 140; i += 1) {
      const m = 0.12 + (i / 140) * 4.38;
      pts.push({ x: m, y: areaMachRatio(m, params.gamma) });
    }
    return pts;
  }, [params.gamma]);

  // Visual half-height proportional to sqrt(areaRatio) in 2D cross-section
  const throatHalfH = 22;
  const stationHalfH = Math.min(72, throatHalfH * Math.sqrt(params.areaRatio));

  return (
    <ExplainerShell
      subjectId="compressible-flow"
      subjectTitle="Compressible Flow & Gas Dynamics"
      title="Area–Mach Number Relationship"
      tagline="See why every area ratio A/A* > 1 permits two exact isentropic solutions—one subsonic and one supersonic—separated at the sonic throat."
      regime={{
        label: `${params.branch === 'subsonic' ? 'Subsonic' : 'Supersonic'} Branch: M = ${physics.activeM.toFixed(3)}`,
        tone: params.branch === 'subsonic' ? 'signal' : 'expansion',
      }}
      presets={PRESETS}
      activePresetId={activePresetId}
      isDefault={isDefault}
      onSelectPreset={applyPreset}
      onReset={reset}
      onLoadScenario={setParams}
      controls={
        <>
          <ParameterSlider
            label="Area Ratio"
            symbol="A/A*"
            value={params.areaRatio}
            min={1.0}
            max={6.0}
            step={0.05}
            onChange={(v) => setParam('areaRatio', v)}
          />
          <SegmentedControl
            label="Highlighted Branch"
            value={params.branch}
            options={[
              { value: 'subsonic', label: `Subsonic (M=${physics.mSub.toFixed(2)})` },
              { value: 'supersonic', label: `Supersonic (M=${physics.mSup.toFixed(2)})` },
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
        <SvgStage
          viewBox="0 0 600 220"
          ariaLabel="Convergent-divergent duct showing dual subsonic and supersonic A/A* stations"
        >
          {/* Symmetric duct walls with throat at x=300 */}
          <path
            d={`M 60 ${110 - stationHalfH} Q 180 ${110 - stationHalfH}, 300 ${110 - throatHalfH} Q 420 ${110 - stationHalfH}, 540 ${110 - stationHalfH} L 540 ${110 + stationHalfH} Q 420 ${110 + stationHalfH}, 300 ${110 + throatHalfH} Q 180 ${110 + stationHalfH}, 60 ${110 + stationHalfH} Z`}
            fill="var(--bg-elevated)"
            fillOpacity="0.45"
            stroke="var(--border-strong)"
            strokeWidth="2"
          />

          {/* Subsonic station marker (left) */}
          <line
            x1="80"
            y1={110 - stationHalfH}
            x2="80"
            y2={110 + stationHalfH}
            stroke="var(--phys-signal)"
            strokeWidth={params.branch === 'subsonic' ? 4 : 2}
          />
          {/* Throat A* */}
          <line
            x1="300"
            y1={110 - throatHalfH}
            x2="300"
            y2={110 + throatHalfH}
            stroke="var(--phys-shock)"
            strokeWidth="3"
          />
          {/* Supersonic station marker (right) */}
          <line
            x1="520"
            y1={110 - stationHalfH}
            x2="520"
            y2={110 + stationHalfH}
            stroke="var(--phys-expansion)"
            strokeWidth={params.branch === 'supersonic' ? 4 : 2}
          />

          <line
            x1="100"
            y1="110"
            x2="500"
            y2="110"
            stroke="var(--phys-signal)"
            strokeWidth="2"
            markerEnd="url(#arrow-signal)"
          />

          <text
            x="80"
            y="28"
            textAnchor="middle"
            fill="var(--phys-signal)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="600"
          >
            Subsonic M = {physics.mSub.toFixed(3)}
          </text>
          <text
            x="300"
            y="28"
            textAnchor="middle"
            fill="var(--phys-shock)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="600"
          >
            Throat A* (M = 1.0)
          </text>
          <text
            x="520"
            y="28"
            textAnchor="middle"
            fill="var(--phys-expansion)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="600"
          >
            Supersonic M = {physics.mSup.toFixed(3)}
          </text>
          <text
            x="300"
            y="205"
            textAnchor="middle"
            fill="var(--text-secondary)"
            fontSize="11"
            fontFamily="monospace"
          >
            Same A/A* = {params.areaRatio.toFixed(2)} admits both M_sub and M_sup!
          </text>
        </SvgStage>
      }
      secondaryViz={
        <Plot2D
          title="Isentropic Area–Mach Curve A/A*(M)"
          xLabel="Mach Number M [-]"
          yLabel="Area Ratio A / A* [-]"
          series={[{ id: 'aa', label: 'A/A*(M)', points: curve, color: 'var(--phys-signal)' }]}
          referenceLines={[
            { axis: 'x', value: 1.0, label: 'M = 1 (Min A*)', color: 'var(--phys-shock)' },
            {
              axis: 'y',
              value: params.areaRatio,
              label: `A/A*=${params.areaRatio.toFixed(2)}`,
              color: 'var(--phys-theory)',
            },
          ]}
          markers={[
            {
              x: physics.mSub,
              y: params.areaRatio,
              label: `M_sub=${physics.mSub.toFixed(2)}`,
              color: 'var(--phys-signal)',
            },
            {
              x: Math.min(4.5, physics.mSup),
              y: params.areaRatio,
              label: `M_sup=${physics.mSup.toFixed(2)}`,
              color: 'var(--phys-expansion)',
            },
          ]}
          xDomain={[0, 4.5]}
          yDomain={[0, Math.max(7, params.areaRatio + 1)]}
        />
      }
      telemetry={[
        {
          label: 'Subsonic Root',
          symbol: 'M_sub',
          value: physics.mSub.toFixed(4),
          tone: 'signal',
        },
        {
          label: 'Supersonic Root',
          symbol: 'M_sup',
          value: physics.mSup.toFixed(4),
          tone: 'expansion',
        },
        {
          label: 'Active P/P₀',
          symbol: 'P/P₀',
          value: physics.pOverP0.toFixed(4),
          tone: 'shock',
          sublabel: `${params.branch} branch`,
        },
        {
          label: 'Active T/T₀',
          symbol: 'T/T₀',
          value: physics.tOverT0.toFixed(4),
        },
      ]}
      intuition={
        <>
          <p>
            From the area–velocity law <strong>dA/A = (M² − 1) dV/V</strong>, subsonic flow (M² − 1
            &lt; 0) speeds up when squeezed into a smaller area, whereas supersonic flow (M² − 1
            &gt; 0) drops density so rapidly as it accelerates that it actually needs a{' '}
            <strong>widening</strong> duct to speed up!
          </p>
          <p>
            Therefore, A/A* reaches a strict minimum of <strong>1.0 at M = 1</strong>, creating two
            mirroring branches for every A/A* &gt; 1.
          </p>
        </>
      }
      equations={[
        {
          title: 'Isentropic Area–Mach Relation',
          symbolicLatex:
            '\\left(\\frac{A}{A^*}\\right)^2 = \\frac{1}{M^2}\\left[\\frac{2}{\\gamma+1}\\left(1 + \\frac{\\gamma-1}{2}M^2\\right)\\right]^{\\frac{\\gamma+1}{\\gamma-1}}',
          liveLatex: `\\frac{A}{A^*} = ${params.areaRatio.toFixed(2)} \\implies M_{\\text{sub}} = ${physics.mSub.toFixed(4)},\\; M_{\\text{sup}} = ${physics.mSup.toFixed(4)}`,
        },
      ]}
      derivations={[
        {
          title: 'Area–Velocity Differential Relation',
          explanation:
            'Differentiate steady 1D continuity ln(ρAV) = const to get dρ/ρ + dA/A + dV/V = 0. Substitute Euler momentum dP = −ρV dV and isentropic a² = dP/dρ.',
          latex: '\\frac{dA}{A} = (M^2 - 1)\\frac{dV}{V}',
        },
      ]}
      assumptions={[
        {
          title: 'Isentropic Quasi-1D Streamtube',
          detail: 'Valid without shocks, heat addition, or boundary-layer blockage.',
          breaksWhen:
            'If a normal shock occurs inside the duct, A* increases downstream (A₂* > A₁*).',
        },
      ]}
      applications={[
        {
          title: 'Supersonic Wind Tunnel & Rocket Sizing',
          domain: 'Aerospace Testing',
          description:
            'Choosing test-section Mach M_test immediately sets the required throat-to-test-section area ratio A_test/A_t.',
        },
      ]}
      questions={[
        {
          id: 'am-q1',
          prompt:
            'To accelerate an already-supersonic stream from M = 1.5 to M = 2.5 isentropically, how must the duct area change?',
          options: [
            'The duct must converge (area decreases)',
            'The duct must diverge (area increases)',
            'The duct area must stay constant',
            'It is impossible isentropically',
          ],
          correctIndex: 1,
          explanation:
            'Since M > 1, dA/A = (M² − 1) dV/V > 0: density drops faster than velocity increases, requiring an expanding area.',
          scenarioLabel: 'Test A/A* = 2.0',
          scenarioParams: { areaRatio: 2.0, branch: 'supersonic' },
        },
      ]}
      references={[
        {
          citation: 'John D. Anderson, Modern Compressible Flow (4th ed.)',
          detail: 'Chapter 5: Area–velocity relation and Area–Mach number equations.',
        },
      ]}
      validationSummary="Verified Brent inversion of A/A*(M) on both subsonic and supersonic branches to ≤ 1e-8 residual in Vitest."
    />
  );
}
