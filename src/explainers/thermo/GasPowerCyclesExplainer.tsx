import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveGasCycle, type GasCycleType } from '@/physics/thermo/gasCycles';

interface GasCycleParams extends Record<string, number | boolean | string> {
  cycle: GasCycleType;
  ratio: number;
  tMaxK: number;
  gamma: number;
  etaMach: number;
  diagram: 'ts' | 'pv';
}

const SCHEMA: ParamSchema<GasCycleParams> = {
  cycle: { type: 'string', default: 'brayton', options: ['carnot', 'otto', 'brayton'] },
  ratio: { type: 'number', default: 12, min: 4, max: 24, step: 1 },
  tMaxK: { type: 'number', default: 1500, min: 900, max: 2200, step: 50 },
  gamma: { type: 'number', default: 1.4, min: 1.25, max: 1.66, step: 0.05 },
  etaMach: { type: 'number', default: 1.0, min: 0.72, max: 1.0, step: 0.02 },
  diagram: { type: 'string', default: 'ts', options: ['ts', 'pv'] },
};

const PRESETS: ScenarioPreset<GasCycleParams>[] = [
  {
    id: 'jet-brayton',
    label: 'Ideal Jet Brayton (r_p = 18)',
    params: { cycle: 'brayton', ratio: 18, tMaxK: 1650, gamma: 1.4, etaMach: 1.0 },
  },
  {
    id: 'real-brayton',
    label: 'Non-Ideal Brayton (η_c,t = 84%)',
    params: { cycle: 'brayton', ratio: 14, tMaxK: 1500, gamma: 1.4, etaMach: 0.84 },
  },
  {
    id: 'otto-engine',
    label: 'Spark-Ignition Otto (r_v = 10)',
    params: { cycle: 'otto', ratio: 10, tMaxK: 2000, gamma: 1.4, etaMach: 1.0 },
  },
  {
    id: 'carnot-limit',
    label: 'Carnot Benchmark (η = 1 − T_L/T_H)',
    params: { cycle: 'carnot', ratio: 8, tMaxK: 1500, gamma: 1.4, etaMach: 1.0 },
  },
];

export function GasPowerCyclesExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const cyc = useMemo(
    () =>
      solveGasCycle(params.cycle, params.ratio, params.tMaxK, 300, params.gamma, params.etaMach),
    [params.cycle, params.etaMach, params.gamma, params.ratio, params.tMaxK],
  );

  // Energy flow Sankey bar widths (total Qin = 260 px)
  const wWorkPx = Math.max(8, Math.min(252, (cyc.wNetKjKg / Math.max(1, cyc.qInKjKg)) * 260));
  const wOutPx = Math.max(8, 260 - wWorkPx);

  const regime =
    params.cycle === 'carnot'
      ? {
          label: `Carnot Reversible Limit (η = ${(cyc.etaCycle * 100).toFixed(1)}% = 1 − T_L/T_H)`,
          tone: 'theory' as const,
        }
      : cyc.wNetKjKg <= 20
        ? {
            label: 'Near Zero Net Work (Compressor Consumes Nearly All Turbine Work!)',
            tone: 'shock' as const,
          }
        : {
            label: `${params.cycle.toUpperCase()} Cycle: η = ${(cyc.etaCycle * 100).toFixed(1)}% (Carnot Ceiling ${(cyc.etaCarnot * 100).toFixed(1)}%)`,
            tone:
              cyc.etaCycle / cyc.etaCarnot > 0.65 ? ('expansion' as const) : ('critical' as const),
          };

  return (
    <ExplainerShell
      subjectId="thermodynamics"
      subjectTitle="Thermodynamics"
      title="Ideal Gas Power Cycles: Carnot, Otto & Brayton"
      tagline="Compare P–v mechanical work loops with T–s thermodynamic quality—and watch how compressor/turbine irreversibility collapses net work."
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
            label="Power Cycle"
            value={params.cycle}
            options={[
              { value: 'brayton', label: 'Brayton (Turbine)' },
              { value: 'otto', label: 'Otto (Piston)' },
              { value: 'carnot', label: 'Carnot (Ideal)' },
            ]}
            onChange={(v) => setParam('cycle', v)}
          />
          <ParameterSlider
            label={params.cycle === 'brayton' ? 'Pressure Ratio P₂/P₁' : 'Compression Ratio V₁/V₂'}
            symbol={params.cycle === 'brayton' ? 'r_p' : 'r_v'}
            value={params.ratio}
            min={4}
            max={24}
            step={1}
            onChange={(v) => setParam('ratio', v)}
          />
          <ParameterSlider
            label="Peak Cycle Temp"
            symbol="T₃ (T_max)"
            value={params.tMaxK}
            min={900}
            max={2200}
            step={50}
            unit="K"
            onChange={(v) => setParam('tMaxK', v)}
          />
          {params.cycle === 'brayton' && (
            <ParameterSlider
              label="Turbomachinery Isentropic Eff."
              symbol="η_c, η_t"
              value={params.etaMach}
              min={0.72}
              max={1.0}
              step={0.02}
              precision={2}
              onChange={(v) => setParam('etaMach', v)}
            />
          )}
          <ParameterSlider
            label="Specific Heat Ratio"
            symbol="γ"
            value={params.gamma}
            min={1.25}
            max={1.66}
            step={0.05}
            precision={2}
            onChange={(v) => setParam('gamma', v)}
          />
          <SegmentedControl
            label="Thermodynamic Plane"
            value={params.diagram}
            options={[
              { value: 'ts', label: 'T–s Diagram' },
              { value: 'pv', label: 'P–v Diagram' },
            ]}
            onChange={(v) => setParam('diagram', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 245"
          ariaLabel="4-process power cycle engine flow and Sankey efficiency"
        >
          {/* 4-Node thermodynamic station loop */}
          {[
            {
              x: 115,
              y: 120,
              label: cyc.states[0].state,
              temp: `${cyc.states[0].tK.toFixed(0)} K`,
              color: 'var(--phys-signal)',
            },
            {
              x: 245,
              y: 55,
              label: cyc.states[1].state,
              temp: `${cyc.states[1].tK.toFixed(0)} K`,
              color: 'var(--phys-critical)',
            },
            {
              x: 410,
              y: 55,
              label: cyc.states[2].state,
              temp: `${cyc.states[2].tK.toFixed(0)} K`,
              color: 'var(--phys-shock)',
            },
            {
              x: 485,
              y: 120,
              label: cyc.states[3].state,
              temp: `${cyc.states[3].tK.toFixed(0)} K`,
              color: 'var(--phys-theory)',
            },
          ].map((node, i) => (
            <g key={i}>
              <rect
                x={node.x - 52}
                y={node.y - 22}
                width="104"
                height="44"
                rx="8"
                fill="var(--bg-surface)"
                stroke={node.color}
                strokeWidth="2"
              />
              <text
                x={node.x}
                y={node.y - 3}
                textAnchor="middle"
                fill="var(--text-primary)"
                fontSize="10"
                fontFamily="monospace"
                fontWeight="700"
              >
                {node.label}
              </text>
              <text
                x={node.x}
                y={node.y + 13}
                textAnchor="middle"
                fill={node.color}
                fontSize="11"
                fontFamily="monospace"
              >
                {node.temp}
              </text>
            </g>
          ))}

          {/* Connecting arrows */}
          <line
            x1="158"
            y1="98"
            x2="195"
            y2="75"
            stroke="var(--phys-critical)"
            strokeWidth="2"
            markerEnd="url(#arrow-critical)"
          />
          <line
            x1="297"
            y1="55"
            x2="355"
            y2="55"
            stroke="var(--phys-shock)"
            strokeWidth="2.4"
            markerEnd="url(#arrow-shock)"
          />
          <text
            x="326"
            y="42"
            textAnchor="middle"
            fill="var(--phys-shock)"
            fontSize="10"
            fontFamily="monospace"
            fontWeight="700"
          >
            +Q_in ({cyc.qInKjKg.toFixed(0)} kJ/kg)
          </text>
          <line
            x1="452"
            y1="77"
            x2="474"
            y2="96"
            stroke="var(--phys-expansion)"
            strokeWidth="2.4"
            markerEnd="url(#arrow-expansion)"
          />

          {/* First-Law Heat-to-Work Split Bar */}
          <text
            x="55"
            y="182"
            fill="var(--text-primary)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            First-Law Split: Q_in = W_net ({cyc.wNetKjKg.toFixed(0)} kJ/kg) + Q_out (
            {cyc.qOutKjKg.toFixed(0)} kJ/kg)
          </text>
          <rect
            x="55"
            y="194"
            width={wWorkPx}
            height="24"
            rx="4"
            fill="var(--phys-expansion)"
            fillOpacity="0.85"
          />
          <rect
            x={55 + wWorkPx}
            y="194"
            width={wOutPx}
            height="24"
            rx="4"
            fill="var(--phys-shock)"
            fillOpacity="0.45"
          />
          <text
            x={55 + wWorkPx * 0.5}
            y="210"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="10"
            fontFamily="monospace"
            fontWeight="700"
          >
            η={(cyc.etaCycle * 100).toFixed(1)}%
          </text>
          <text x="345" y="210" fill="var(--text-primary)" fontSize="11" fontFamily="monospace">
            vs Carnot {(cyc.etaCarnot * 100).toFixed(1)}%
          </text>
        </SvgStage>
      }
      secondaryViz={
        params.diagram === 'ts' ? (
          <Plot2D
            title="Temperature–Entropy (T–s) Diagram — Enclosed Loop Area = Net Work w_net"
            xLabel="Specific Entropy Change s − s₁ [kJ/(kg·K)]"
            yLabel="Absolute Temperature T [K]"
            series={[
              {
                id: 'ts-loop',
                label: `${params.cycle.toUpperCase()} Cycle Loop`,
                points: cyc.loopPoints.map((pt) => ({ x: pt.sKjKgK, y: pt.tK })),
                color: 'var(--phys-shock)',
              },
            ]}
            markers={cyc.states.map((st, idx) => ({
              x: st.sKjKgK,
              y: st.tK,
              label: `${idx + 1}`,
              color: 'var(--phys-signal)',
            }))}
            referenceLines={[
              { axis: 'y', value: cyc.tMaxK, label: 'T_H (Carnot)', color: 'var(--phys-theory)' },
            ]}
          />
        ) : (
          <Plot2D
            title="Pressure–Volume (P–v) Diagram — Mechanical Expansion vs. Compression Work"
            xLabel="Specific Volume v [m³/kg]"
            yLabel="Pressure P [kPa]"
            series={[
              {
                id: 'pv-loop',
                label: `${params.cycle.toUpperCase()} Cycle Loop`,
                points: cyc.loopPoints.map((pt) => ({ x: pt.vM3Kg, y: pt.pKpa })),
                color: 'var(--phys-signal)',
              },
            ]}
            markers={cyc.states.map((st, idx) => ({
              x: st.vM3Kg,
              y: st.pKpa,
              label: `${idx + 1}`,
              color: 'var(--phys-expansion)',
            }))}
          />
        )
      }
      telemetry={[
        {
          label: 'Thermal Eff.',
          symbol: 'η_th',
          value: `${(cyc.etaCycle * 100).toFixed(1)}%`,
          tone: 'expansion',
        },
        {
          label: 'Carnot Ceiling',
          symbol: 'η_C',
          value: `${(cyc.etaCarnot * 100).toFixed(1)}%`,
          tone: 'theory',
        },
        {
          label: 'Net Spec. Work',
          symbol: 'w_net',
          value: cyc.wNetKjKg.toFixed(0),
          unit: 'kJ/kg',
          tone: 'signal',
        },
        {
          label: 'Back-Work Ratio',
          symbol: 'BWR',
          value: `${(cyc.backWorkRatio * 100).toFixed(1)}%`,
          tone: cyc.backWorkRatio > 0.65 ? 'shock' : 'critical',
        },
      ]}
      intuition={
        <>
          <p>
            On a <strong>T–s diagram</strong>, reversible heat added is the area under the upper
            curve and net cycle work is the <strong>enclosed area</strong> of the loop. That
            explains instantly why Carnot’s rectangle is unbeatable between the same T_min and
            T_max: real cycles add heat along rising curves (T_2 → T_3) below T_max, wasting
            potential Carnot area!
          </p>
          <p>
            Notice the huge difference in <strong>Back-Work Ratio (BWR)</strong>: piston Otto
            compressors consume only ~15–25% of expansion work, whereas Brayton gas-turbine
            compressors eat 40–70% of turbine work—so small drops in compressor/turbine efficiency
            rapidly starve net jet or power output.
          </p>
        </>
      }
      equations={[
        {
          title: 'Ideal Carnot, Otto, and Brayton Thermal Efficiencies',
          symbolicLatex:
            '\\eta_{\\text{Carnot}} = 1 - \\frac{T_{\\min}}{T_{\\max}}, \\qquad \\eta_{\\text{Otto}} = 1 - r_v^{1-\\gamma}, \\qquad \\eta_{\\text{Brayton}} = 1 - r_p^{-(\\gamma-1)/\\gamma}',
          liveLatex: `\\eta_{\\text{cycle}} = ${(cyc.etaCycle * 100).toFixed(1)}\\% \\le \\eta_{\\text{Carnot}} = ${(cyc.etaCarnot * 100).toFixed(1)}\\%`,
        },
      ]}
      derivations={[
        {
          title: 'Brayton Pressure-Ratio vs. Fixed-T_max Trade-Off',
          explanation:
            'Raising pressure ratio r_p improves ideal Brayton efficiency, yet pushes compressor exit T₂ toward metallurgical limit T₃—shrinking w_net toward zero past optimal r_p*!',
          latex: 'T_2 = T_1 r_p^{(\\gamma-1)/\\gamma}, \\qquad q_{\\text{in}} = c_p(T_3 - T_2)',
        },
      ]}
      assumptions={[
        {
          title: 'Cold Air-Standard Ideal Gas (Constant cp, cv)',
          detail: 'Uses ideal gas law Pv = RT with constant specific heat ratio γ.',
          breaksWhen:
            'Real combustion gases exhibit temperature-dependent specific heats and chemical dissociation above 1800 K.',
        },
      ]}
      applications={[
        {
          title: 'Jet Engine Core Pressure Ratios & Knock Limits',
          domain: 'Gas Turbines & IC Engines',
          description:
            'Modern high-bypass turbofans push core r_p > 40 for Brayton efficiency, while gasoline Otto engines cap r_v ~ 10–12 to prevent auto-ignition knock.',
        },
      ]}
      questions={[
        {
          id: 'gc-q1',
          prompt:
            'In an ideal air-standard Brayton cycle (T₁ = 300 K, T₃ = 1500 K, η_mach = 1.0), what happens to net specific work w_net if pressure ratio r_p is pushed all the way until T₂ = T₃?',
          options: [
            'w_net reaches maximum power',
            'w_net drops to zero even as Carnot-matching efficiency approaches peak',
            'Thermal efficiency drops to zero first',
            'Turbine exhaust drops below 100 K',
          ],
          correctIndex: 1,
          explanation:
            'At T₂ = T₃, compression already reaches peak temperature so zero heat can be added without exceeding metallurgical limits—leaving w_net = 0.',
          scenarioLabel: 'Inspect Jet Brayton Cycle',
          scenarioParams: { cycle: 'brayton', ratio: 18, tMaxK: 1650, gamma: 1.4, etaMach: 1.0 },
        },
      ]}
      references={[
        {
          citation: 'Yunus A. Çengel & Michael A. Boles, Thermodynamics: An Engineering Approach',
          detail: 'Chapters 8–9: Exergy and Gas Power Cycles (Carnot, Otto, Brayton).',
        },
      ]}
      validationSummary="Verified exact Carnot 1−T_L/T_H, Otto 1−r_v^(1−γ), and Brayton 1−r_p^(−(γ−1)/γ) laws in Vitest."
    />
  );
}
