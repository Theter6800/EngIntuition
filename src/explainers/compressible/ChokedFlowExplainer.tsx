import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { R_AIR_SPECIFIC } from '@/physics/core/constants';
import {
  criticalPressureRatio,
  solveConvergingNozzleFlow,
} from '@/physics/compressible/isentropic';

interface ChokedParams extends Record<string, number | boolean | string> {
  p0Kpa: number;
  t0K: number;
  pBackKpa: number;
  throatAreaCm2: number;
  gamma: number;
}

const SCHEMA: ParamSchema<ChokedParams> = {
  p0Kpa: { type: 'number', default: 250, min: 100, max: 800, step: 10 },
  t0K: { type: 'number', default: 300, min: 200, max: 1200, step: 10 },
  pBackKpa: { type: 'number', default: 100, min: 10, max: 800, step: 5 },
  throatAreaCm2: { type: 'number', default: 10, min: 1, max: 50, step: 1 },
  gamma: { type: 'number', default: 1.4, min: 1.2, max: 1.67, step: 0.01 },
};

const PRESETS: ScenarioPreset<ChokedParams>[] = [
  {
    id: 'unchoked',
    label: 'Unchoked Subsonic (Pb/P₀ = 0.80)',
    params: { p0Kpa: 250, t0K: 300, pBackKpa: 200, throatAreaCm2: 10, gamma: 1.4 },
  },
  {
    id: 'critical',
    label: 'Critical Threshold (Pb/P₀ ≈ 0.528)',
    params: { p0Kpa: 250, t0K: 300, pBackKpa: 132, throatAreaCm2: 10, gamma: 1.4 },
  },
  {
    id: 'choked-deep',
    label: 'Deeply Choked (Pb/P₀ = 0.20)',
    params: { p0Kpa: 250, t0K: 300, pBackKpa: 50, throatAreaCm2: 10, gamma: 1.4 },
  },
  {
    id: 'high-p0',
    label: 'High Reservoir Pressure (P₀ = 500 kPa)',
    params: { p0Kpa: 500, t0K: 300, pBackKpa: 100, throatAreaCm2: 10, gamma: 1.4 },
  },
];

export function ChokedFlowExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const flow = useMemo(
    () =>
      solveConvergingNozzleFlow(
        params.p0Kpa * 1000,
        params.t0K,
        params.throatAreaCm2 * 1e-4,
        params.pBackKpa * 1000,
        params.gamma,
        R_AIR_SPECIFIC,
      ),
    [params.gamma, params.p0Kpa, params.pBackKpa, params.t0K, params.throatAreaCm2],
  );

  const curve = useMemo(() => {
    const pts = [];
    for (let i = 0; i <= 100; i += 1) {
      const ratio = i / 100;
      const r = solveConvergingNozzleFlow(
        params.p0Kpa * 1000,
        params.t0K,
        params.throatAreaCm2 * 1e-4,
        ratio * params.p0Kpa * 1000,
        params.gamma,
        R_AIR_SPECIFIC,
      );
      pts.push({
        x: ratio,
        y: r.chokedMassFlowKgS > 0 ? r.massFlowKgS / r.chokedMassFlowKgS : 0,
      });
    }
    return pts;
  }, [params.gamma, params.p0Kpa, params.t0K, params.throatAreaCm2]);

  const pbRatio = Math.min(1.5, flow.backPressureRatio);
  const mDotNorm = flow.chokedMassFlowKgS > 0 ? flow.massFlowKgS / flow.chokedMassFlowKgS : 0;
  const pCrit = criticalPressureRatio(params.gamma);

  const regime =
    flow.backPressureRatio >= 1
      ? { label: 'No Flow (Pb ≥ P₀)', tone: 'neutral' as const }
      : flow.choked
        ? {
            label: `CHOKED (M_exit = 1.00 • ṁ = ${flow.massFlowKgS.toFixed(3)} kg/s)`,
            tone: 'shock' as const,
          }
        : {
            label: `Unchoked Subsonic (M_exit = ${flow.exitMach.toFixed(3)})`,
            tone: 'signal' as const,
          };

  return (
    <ExplainerShell
      subjectId="compressible-flow"
      subjectTitle="Compressible Flow & Gas Dynamics"
      title="Choked Flow & Mass Flow Rate"
      tagline="Lower downstream back pressure and see why mass flow freezes once the throat reaches Mach 1."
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
            label="Back Pressure"
            symbol="Pb"
            value={params.pBackKpa}
            min={10}
            max={800}
            step={5}
            unit="kPa"
            precision={0}
            description={`Critical choking threshold: ${(params.p0Kpa * pCrit).toFixed(1)} kPa (Pb/P₀ = ${pCrit.toFixed(3)})`}
            onChange={(v) => setParam('pBackKpa', v)}
          />
          <ParameterSlider
            label="Reservoir Total Pressure"
            symbol="P₀"
            value={params.p0Kpa}
            min={100}
            max={800}
            step={10}
            unit="kPa"
            precision={0}
            description="Only raising P₀ (or lowering T₀ or enlarging A*) can increase choked mass flow."
            onChange={(v) => setParam('p0Kpa', v)}
          />
          <ParameterSlider
            label="Reservoir Total Temperature"
            symbol="T₀"
            value={params.t0K}
            min={200}
            max={1200}
            step={10}
            unit="K"
            precision={0}
            onChange={(v) => setParam('t0K', v)}
          />
          <ParameterSlider
            label="Throat Area"
            symbol="A*"
            value={params.throatAreaCm2}
            min={1}
            max={50}
            step={1}
            unit="cm²"
            precision={0}
            onChange={(v) => setParam('throatAreaCm2', v)}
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
          ariaLabel="Converging nozzle discharging to ambient back pressure"
        >
          {/* Reservoir tank */}
          <rect
            x="24"
            y="36"
            width="130"
            height="148"
            rx="10"
            fill="var(--bg-elevated)"
            stroke="var(--border-strong)"
            strokeWidth="2"
          />
          {/* Converging nozzle walls */}
          <path
            d="M 154 44 C 235 44, 275 82, 330 82 L 330 138 C 275 138, 235 176, 154 176 Z"
            fill="var(--bg-elevated)"
            fillOpacity="0.55"
            stroke="var(--border-strong)"
            strokeWidth="2"
          />
          {/* Ambient chamber */}
          <rect
            x="330"
            y="36"
            width="244"
            height="148"
            rx="8"
            fill={flow.choked ? 'var(--phys-shock)' : 'var(--phys-signal)'}
            fillOpacity="0.06"
            stroke="var(--border-subtle)"
            strokeDasharray="4 4"
          />

          {/* Sonic throat plane */}
          <line
            x1="330"
            y1="82"
            x2="330"
            y2="138"
            stroke={flow.choked ? 'var(--phys-shock)' : 'var(--phys-signal)'}
            strokeWidth={flow.choked ? 4 : 2}
          />

          {/* Flow arrows */}
          <line
            x1="168"
            y1="110"
            x2="316"
            y2="110"
            stroke="var(--phys-signal)"
            strokeWidth={2 + mDotNorm * 2.5}
            markerEnd="url(#arrow-signal)"
          />
          {flow.massFlowKgS > 0 && (
            <line
              x1="336"
              y1="110"
              x2="450"
              y2="110"
              stroke={flow.choked ? 'var(--phys-shock)' : 'var(--phys-signal)'}
              strokeWidth={2 + mDotNorm * 2.5}
              markerEnd={flow.choked ? 'url(#arrow-shock)' : 'url(#arrow-signal)'}
            />
          )}

          <text
            x="40"
            y="96"
            fill="var(--text-primary)"
            fontSize="12"
            fontFamily="monospace"
            fontWeight="600"
          >
            P₀ = {params.p0Kpa} kPa
          </text>
          <text x="40" y="116" fill="var(--text-secondary)" fontSize="11" fontFamily="monospace">
            T₀ = {params.t0K} K
          </text>

          <text
            x="330"
            y="68"
            textAnchor="middle"
            fill={flow.choked ? 'var(--phys-shock)' : 'var(--text-muted)'}
            fontSize="11"
            fontFamily="monospace"
            fontWeight="600"
          >
            {flow.choked ? 'SONIC THROAT (M=1)' : `M_exit = ${flow.exitMach.toFixed(2)}`}
          </text>

          <text x="400" y="64" fill="var(--text-primary)" fontSize="12" fontFamily="monospace">
            Pb = {params.pBackKpa} kPa
          </text>
          <text x="400" y="82" fill="var(--text-secondary)" fontSize="11" fontFamily="monospace">
            Pe = {(flow.exitPressurePa / 1000).toFixed(1)} kPa
          </text>
          <text
            x="355"
            y="162"
            fill="var(--phys-expansion)"
            fontSize="12"
            fontFamily="monospace"
            fontWeight="600"
          >
            ṁ = {flow.massFlowKgS.toFixed(3)} / {flow.chokedMassFlowKgS.toFixed(3)} kg/s
          </text>
        </SvgStage>
      }
      secondaryViz={
        <Plot2D
          title="Normalized Mass Flow Rate ṁ / ṁ_max vs. Back Pressure Ratio Pb / P₀"
          xLabel="Back Pressure Ratio Pb / P₀ [-]"
          yLabel="Normalized Mass Flow ṁ / ṁ_max [-]"
          series={[{ id: 'mdot', label: 'ṁ / ṁ_max', points: curve, color: 'var(--phys-signal)' }]}
          referenceLines={[
            {
              axis: 'x',
              value: pCrit,
              label: `Critical Pb/P₀=${pCrit.toFixed(3)}`,
              color: 'var(--phys-shock)',
            },
          ]}
          markers={[
            {
              x: Math.min(1, pbRatio),
              y: mDotNorm,
              label: flow.choked ? 'Choked Plateau' : `Unchoked (${(mDotNorm * 100).toFixed(0)}%)`,
              color: flow.choked ? 'var(--phys-shock)' : 'var(--phys-expansion)',
            },
          ]}
          xDomain={[0, 1]}
          yDomain={[0, 1.1]}
        />
      }
      telemetry={[
        {
          label: 'Mass Flow Rate',
          symbol: 'ṁ',
          value: flow.massFlowKgS.toFixed(4),
          unit: 'kg/s',
          tone: flow.choked ? 'shock' : 'signal',
          sublabel: `Max ṁ* = ${flow.chokedMassFlowKgS.toFixed(4)} kg/s`,
        },
        {
          label: 'Exit Mach',
          symbol: 'M_e',
          value: flow.exitMach.toFixed(3),
          tone: flow.choked ? 'shock' : 'signal',
        },
        {
          label: 'Exit Pressure',
          symbol: 'P_e',
          value: (flow.exitPressurePa / 1000).toFixed(1),
          unit: 'kPa',
          sublabel: flow.choked ? 'Pinned at P* (> Pb)' : 'Matches Pb',
        },
        {
          label: 'Back-P Ratio',
          symbol: 'Pb/P₀',
          value: flow.backPressureRatio.toFixed(3),
          tone: flow.choked ? 'shock' : 'expansion',
          sublabel: `Crit = ${pCrit.toFixed(3)}`,
        },
      ]}
      intuition={
        <>
          <p>
            Information about downstream ambient pressure Pb travels upstream at the local speed of
            sound <strong>a</strong>. When Pb drops low enough for the exit throat to hit{' '}
            <strong>M = 1 (V = a)</strong>, acoustic waves attempting to signal further pressure
            drops upstream are swept downstream at the exact same speed they travel!
          </p>
          <p>
            Consequently, the reservoir cannot "feel" any further drop in Pb below{' '}
            <strong>P* ≈ 0.5283 P₀</strong> (for air): exit pressure stays pinned at P*, and mass
            flow hits a hard plateau.
          </p>
        </>
      }
      equations={[
        {
          title: 'Choked Mass Flow Rate (Fliegner Formula)',
          symbolicLatex:
            '\\dot{m}_{\\max} = \\frac{P_0 A^*}{\\sqrt{T_0}}\\sqrt{\\frac{\\gamma}{R}}\\left(\\frac{2}{\\gamma+1}\\right)^{\\frac{\\gamma+1}{2(\\gamma-1)}}',
          liveLatex: `\\dot{m}_{\\max} = ${flow.chokedMassFlowKgS.toFixed(4)}\\text{ kg/s}, \\quad \\dot{m} = ${flow.massFlowKgS.toFixed(4)}\\text{ kg/s}`,
        },
        {
          title: 'Critical Choking Pressure Ratio',
          symbolicLatex:
            '\\frac{P^*}{P_0} = \\left(\\frac{2}{\\gamma+1}\\right)^{\\frac{\\gamma}{\\gamma-1}}',
          liveLatex: `\\frac{P^*}{P_0} = ${pCrit.toFixed(4)} \\;(${(params.p0Kpa * pCrit).toFixed(1)}\\text{ kPa})`,
        },
      ]}
      derivations={[
        {
          title: 'Continuity at Sonic Throat',
          explanation:
            'Write ṁ = ρ* A* a*. Substitute ρ* = P*/(R T*), a* = √(γ R T*), P*/P₀ = (2/(γ+1))^(γ/(γ−1)), and T*/T₀ = 2/(γ+1) to eliminate all local variables in favor of stagnation conditions.',
          latex:
            '\\dot{m}^* = \\rho^* A^* a^* = \\frac{P^*}{RT^*} A^* \\sqrt{\\gamma R T^*} = P_0 A^* \\sqrt{\\frac{\\gamma}{R T_0}}\\left(\\frac{2}{\\gamma+1}\\right)^{\\frac{\\gamma+1}{2(\\gamma-1)}}',
        },
      ]}
      assumptions={[
        {
          title: 'Quasi-1D Isentropic Converging Nozzle',
          detail: 'Zero wall friction, uniform cross-section properties, ideal gas.',
          breaksWhen: 'Sharp orifices have vena contracta discharge coefficients Cd < 1.',
        },
      ]}
      applications={[
        {
          title: 'Rocket & Gas Turbine Mass Metering',
          domain: 'Propulsion',
          description:
            'Sonic Venturi flowmeters choke deliberately so mass flow depends solely on upstream P₀ and T₀, immune to downstream pressure fluctuations.',
        },
      ]}
      questions={[
        {
          id: 'choke-q1',
          prompt:
            'A converging nozzle is already choked (Pb/P₀ = 0.30). If you halve back pressure Pb to 0.15 P₀ while holding P₀, T₀, and A* fixed, what happens to mass flow ṁ?',
          options: ['Doubles', 'Increases slightly', 'Stays strictly constant', 'Drops to zero'],
          correctIndex: 2,
          explanation:
            'Once M_exit = 1, downstream pressure drops cannot propagate upstream past the sonic plane; ṁ remains locked at ṁ_max.',
          scenarioLabel: 'Test Deeply Choked',
          scenarioParams: { p0Kpa: 250, pBackKpa: 50 },
        },
        {
          id: 'choke-q2',
          prompt:
            'How does doubling reservoir total temperature T₀ (at fixed P₀) affect choked mass flow rate?',
          options: [
            'Increases by √2',
            'Decreases by a factor of 1/√2 because density drops faster than acoustic speed rises',
            'Doubles',
            'Has no effect',
          ],
          correctIndex: 1,
          explanation:
            'Because ṁ* ∝ P₀ / √T₀, hotter gas is less dense (ρ ∝ 1/T₀) which outweighs faster speed of sound (a ∝ √T₀).',
          scenarioLabel: 'Test Hot Reservoir',
          scenarioParams: { p0Kpa: 250, t0K: 600, pBackKpa: 50 },
        },
      ]}
      references={[
        {
          citation: 'John D. Anderson, Modern Compressible Flow (4th ed.)',
          detail: 'Chapter 5: Quasi-one-dimensional flow and choked nozzles.',
        },
      ]}
      validationSummary="Verified critical pressure ratio 0.52828 (γ=1.4) and mass-flow plateau continuity in Vitest."
    />
  );
}
