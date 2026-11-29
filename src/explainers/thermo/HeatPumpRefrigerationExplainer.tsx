import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveReversedCycle, type ReversedCycleMode } from '@/physics/thermo/refrigerationHeatPump';

interface HpParams extends Record<string, number | boolean | string> {
  mode: ReversedCycleMode;
  tColdC: number;
  tHotC: number;
  wInputKw: number;
  etaSecondLaw: number;
}

const SCHEMA: ParamSchema<HpParams> = {
  mode: { type: 'string', default: 'heatPump', options: ['heatPump', 'refrigerator'] },
  tColdC: { type: 'number', default: 2, min: -28, max: 18, step: 2 },
  tHotC: { type: 'number', default: 24, min: 14, max: 58, step: 2 },
  wInputKw: { type: 'number', default: 2.0, min: 0.5, max: 5.0, step: 0.5 },
  etaSecondLaw: { type: 'number', default: 0.45, min: 0.25, max: 0.85, step: 0.05 },
};

const PRESETS: ScenarioPreset<HpParams>[] = [
  {
    id: 'mild-hp',
    label: 'Mild Winter Air Heat Pump (2°C → 24°C)',
    params: { mode: 'heatPump', tColdC: 2, tHotC: 24, wInputKw: 2.0, etaSecondLaw: 0.45 },
  },
  {
    id: 'arctic-cold',
    label: 'Extreme Cold (−22°C Outdoor)',
    params: { mode: 'heatPump', tColdC: -22, tHotC: 24, wInputKw: 2.0, etaSecondLaw: 0.4 },
  },
  {
    id: 'kitchen-fridge',
    label: 'Kitchen Refrigerator (−18°C → 24°C)',
    params: { mode: 'refrigerator', tColdC: -18, tHotC: 24, wInputKw: 1.0, etaSecondLaw: 0.45 },
  },
];

export function HeatPumpRefrigerationExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const rc = useMemo(
    () =>
      solveReversedCycle(
        params.mode,
        params.tColdC,
        params.tHotC,
        params.wInputKw,
        params.etaSecondLaw,
      ),
    [params.etaSecondLaw, params.mode, params.tColdC, params.tHotC, params.wInputKw],
  );

  const activeCop = params.mode === 'heatPump' ? rc.copActualHp : rc.copActualRefrig;
  const activeCarnotCop = params.mode === 'heatPump' ? rc.copCarnotHp : rc.copCarnotRefrig;

  const regime =
    params.mode === 'heatPump'
      ? {
          label: `Heat Pump COP = ${rc.copActualHp.toFixed(2)} (${rc.copActualHp.toFixed(1)}× more heat than a 1.00 COP resistance coil)`,
          tone: rc.copActualHp > 2.2 ? ('expansion' as const) : ('critical' as const),
        }
      : {
          label: `Refrigerator COP_R = ${rc.copActualRefrig.toFixed(2)} (Cooling ${rc.qColdExtractedKw.toFixed(2)} kW per ${params.wInputKw.toFixed(1)} kW)`,
          tone: 'signal' as const,
        };

  return (
    <ExplainerShell
      subjectId="thermodynamics"
      subjectTitle="Thermodynamics"
      title="Heat Pumps, Refrigerators & Carnot COP Limits"
      tagline="Move heat uphill with work Ẇ_in: see why Heat Pump COP = COP_R + 1 beats resistive heaters, and why freezing outdoor air slashes capacity."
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
            label="Application Mode"
            value={params.mode}
            options={[
              { value: 'heatPump', label: 'Heat Pump (Warm Q_H)' },
              { value: 'refrigerator', label: 'Refrigerator (Cool Q_L)' },
            ]}
            onChange={(v) => setParam('mode', v)}
          />
          <ParameterSlider
            label={params.mode === 'heatPump' ? 'Outdoor Cold Air' : 'Freezer / Evaporator'}
            symbol="T_C"
            value={params.tColdC}
            min={-28}
            max={18}
            step={2}
            unit="°C"
            onChange={(v) => setParam('tColdC', v)}
          />
          <ParameterSlider
            label={params.mode === 'heatPump' ? 'Indoor Condenser' : 'Kitchen Ambient'}
            symbol="T_H"
            value={params.tHotC}
            min={14}
            max={58}
            step={2}
            unit="°C"
            onChange={(v) => setParam('tHotC', v)}
          />
          <ParameterSlider
            label="Compressor Work Input"
            symbol="Ẇ_in"
            value={params.wInputKw}
            min={0.5}
            max={5.0}
            step={0.5}
            unit="kW"
            precision={1}
            onChange={(v) => setParam('wInputKw', v)}
          />
          <ParameterSlider
            label="Real Fraction of Carnot"
            symbol="η_II"
            value={params.etaSecondLaw}
            min={0.25}
            max={0.85}
            step={0.05}
            precision={2}
            onChange={(v) => setParam('etaSecondLaw', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 245"
          ariaLabel="Reversed cycle heat pump energy flow Q_H = Q_L + W_in"
        >
          {/* Cold reservoir */}
          <rect
            x="65"
            y="160"
            width="170"
            height="58"
            rx="8"
            fill="var(--bg-surface)"
            stroke="var(--phys-signal)"
            strokeWidth="2"
          />
          <text
            x="150"
            y="184"
            textAnchor="middle"
            fill="var(--phys-signal)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            Cold T_C = {rc.tColdC.toFixed(0)}°C ({rc.tColdK.toFixed(0)} K)
          </text>
          <text
            x="150"
            y="203"
            textAnchor="middle"
            fill="var(--text-primary)"
            fontSize="10"
            fontFamily="monospace"
          >
            Extracted Q̇_L = {rc.qColdExtractedKw.toFixed(2)} kW
          </text>

          {/* Center Compressor / Cycle */}
          <circle
            cx="300"
            cy="122"
            r="40"
            fill="var(--bg-elevated)"
            stroke="var(--phys-critical)"
            strokeWidth="2.4"
          />
          <text
            x="300"
            y="117"
            textAnchor="middle"
            fill="var(--text-primary)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            COP {activeCop.toFixed(2)}
          </text>
          <text
            x="300"
            y="135"
            textAnchor="middle"
            fill="var(--phys-critical)"
            fontSize="10"
            fontFamily="monospace"
          >
            Ẇ = {rc.wInputKw.toFixed(1)} kW
          </text>

          {/* Work arrow into compressor */}
          <line
            x1="455"
            y1="122"
            x2="345"
            y2="122"
            stroke="var(--phys-critical)"
            strokeWidth="2.8"
            markerEnd="url(#arrow-critical)"
          />
          <text
            x="508"
            y="116"
            textAnchor="middle"
            fill="var(--phys-critical)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            Electric Ẇ_in
          </text>
          <text
            x="508"
            y="134"
            textAnchor="middle"
            fill="var(--phys-critical)"
            fontSize="11"
            fontFamily="monospace"
          >
            {rc.wInputKw.toFixed(1)} kW
          </text>

          {/* Warm reservoir */}
          <rect
            x="65"
            y="24"
            width="170"
            height="58"
            rx="8"
            fill="var(--bg-surface)"
            stroke="var(--phys-shock)"
            strokeWidth="2"
          />
          <text
            x="150"
            y="48"
            textAnchor="middle"
            fill="var(--phys-shock)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            Warm T_H = {rc.tHotC.toFixed(0)}°C ({rc.tHotK.toFixed(0)} K)
          </text>
          <text
            x="150"
            y="67"
            textAnchor="middle"
            fill="var(--text-primary)"
            fontSize="10"
            fontFamily="monospace"
          >
            Delivered Q̇_H = {rc.qHotDeliveredKw.toFixed(2)} kW
          </text>

          {/* Heat pumping arrows */}
          <path
            d="M 215 160 Q 255 150 266 138"
            fill="none"
            stroke="var(--phys-signal)"
            strokeWidth="2.5"
            markerEnd="url(#arrow-signal)"
          />
          <path
            d="M 268 102 Q 250 82 238 66"
            fill="none"
            stroke="var(--phys-shock)"
            strokeWidth="3"
            markerEnd="url(#arrow-shock)"
          />

          {/* Energy identity label */}
          <text
            x="300"
            y="226"
            textAnchor="middle"
            fill="var(--phys-expansion)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            1st Law Balance: Q̇_H ({rc.qHotDeliveredKw.toFixed(2)} kW) = Q̇_L (
            {rc.qColdExtractedKw.toFixed(2)} kW) + Ẇ_in ({rc.wInputKw.toFixed(1)} kW)
          </text>
        </SvgStage>
      }
      secondaryViz={
        <Plot2D
          title={`Carnot vs. Real ${params.mode === 'heatPump' ? 'Heat Pump' : 'Refrigerator'} COP Across Cold Source Temp T_C`}
          xLabel="Cold Space Temperature T_C [°C]"
          yLabel="Coefficient of Performance (COP)"
          series={[
            {
              id: 'carnot-cop',
              label: 'Carnot Theoretical Max COP',
              points: rc.sweep.map((p) => ({ x: p.tColdC, y: p.copCarnot })),
              color: 'var(--phys-theory)',
              dashed: true,
            },
            {
              id: 'real-cop',
              label: `Real Cycle (η_II = ${(params.etaSecondLaw * 100).toFixed(0)}%)`,
              points: rc.sweep.map((p) => ({ x: p.tColdC, y: p.copReal })),
              color: 'var(--phys-expansion)',
            },
          ]}
          markers={[
            {
              x: params.tColdC,
              y: activeCop,
              label: `COP=${activeCop.toFixed(2)}`,
              color: 'var(--phys-signal)',
            },
          ]}
          referenceLines={
            params.mode === 'heatPump'
              ? [
                  {
                    axis: 'y',
                    value: 1.0,
                    label: 'Resistance Heater (COP=1)',
                    color: 'var(--phys-shock)',
                  },
                ]
              : undefined
          }
          xDomain={[-30, 20]}
        />
      }
      telemetry={[
        {
          label: 'Real COP',
          symbol: params.mode === 'heatPump' ? 'COP_HP' : 'COP_R',
          value: activeCop.toFixed(2),
          tone: 'expansion',
        },
        {
          label: 'Carnot Max COP',
          symbol: 'COP_C',
          value: activeCarnotCop.toFixed(2),
          tone: 'theory',
        },
        {
          label: 'Warm Heat Out',
          symbol: 'Q̇_H',
          value: rc.qHotDeliveredKw.toFixed(2),
          unit: 'kW',
          tone: 'shock',
        },
        {
          label: 'Cold Heat In',
          symbol: 'Q̇_L',
          value: rc.qColdExtractedKw.toFixed(2),
          unit: 'kW',
          tone: 'signal',
        },
      ]}
      intuition={
        <>
          <p>
            A heat pump does <strong>not create heat</strong> from electricity—it uses work Ẇ_in to
            pick up free thermal energy Q̇_L outside and dump <strong>both</strong> Q̇_L + Ẇ_in
            indoors! Even at 0°C outdoors, 1 kW of compressor power routinely moves 2–4 kW into your
            home (<strong>COP 3–5</strong> vs. 1.0 for space heaters).
          </p>
          <p>
            Notice why efficiency collapses in severe winters: Carnot’s ceiling is inversely
            proportional to temperature lift <strong>T_H − T_C</strong>, so widening the gap from 20
            K to 46 K slashes COP in half. Meanwhile, real cycles reach ~35–55% of Carnot due to
            finite coil ΔT and irreversible expansion-valve throttling.
          </p>
        </>
      }
      equations={[
        {
          title: 'Carnot Heat Pump & Refrigerator COP Limits',
          symbolicLatex:
            '\\text{COP}_{R,\\text{Carnot}} = \\frac{T_C}{T_H - T_C}, \\qquad \\text{COP}_{\\text{HP,Carnot}} = \\frac{T_H}{T_H - T_C} = \\text{COP}_R + 1',
          liveLatex: `\\text{COP}_{\\text{real}} = ${activeCop.toFixed(2)} \\le \\text{COP}_{\\text{Carnot}} = ${activeCarnotCop.toFixed(2)}`,
        },
      ]}
      derivations={[
        {
          title: 'Why Reversible COP_HP Always Exceeds COP_R by Exactly 1',
          explanation:
            'First Law states Q̇_H = Q̇_L + Ẇ_in; dividing every term by Ẇ_in yields Q̇_H/Ẇ_in = Q̇_L/Ẇ_in + 1 immediately.',
          latex:
            '\\text{COP}_{\\text{HP}} = \\frac{\\dot{Q}_H}{\\dot{W}_{\\text{in}}} = \\frac{\\dot{Q}_L + \\dot{W}_{\\text{in}}}{\\dot{W}_{\\text{in}}} = \\text{COP}_R + 1',
        },
      ]}
      assumptions={[
        {
          title: 'Endo-Reversible / Constant-η_II Vapor Compression Scaling',
          detail:
            'Uses absolute Kelvin reservoirs (T_K = T_°C + 273.15) and constant 2nd-law fraction η_II.',
          breaksWhen:
            'Frosting on outdoor evaporator coils below 0°C adds periodic defrost cycles that further reduce real winter seasonal COP.',
        },
      ]}
      applications={[
        {
          title: 'Building Decarbonization & Cryogenic Cooling',
          domain: 'HVAC & Thermal Systems',
          description:
            'Moving from resistive furnaces (COP = 1) to cold-climate inverter heat pumps (COP ≈ 2.5–4.0) cuts primary heating energy demand by 60–75%.',
        },
      ]}
      questions={[
        {
          id: 'hp-q1',
          prompt:
            'Why does leaving a kitchen refrigerator door open in a sealed insulated room actually warm the room up instead of cooling it?',
          options: [
            'The evaporator cools the room air by Q̇_L, while the condenser dumps Q̇_H = Q̇_L + Ẇ_in back into the exact same room—leaving net +Ẇ_in heating!',
            'The refrigerant freezes inside the pipes',
            'Second-Law COP drops below 0',
            'Cold air sinks permanently below the floor',
          ],
          correctIndex: 0,
          explanation:
            'By First Law applied to the room boundary, electrical power Ẇ_in crosses into the room continuously, raising total room internal energy.',
          scenarioLabel: 'Inspect Refrigerator Energy Balance',
          scenarioParams: {
            mode: 'refrigerator',
            tColdC: -18,
            tHotC: 24,
            wInputKw: 1.0,
            etaSecondLaw: 0.45,
          },
        },
      ]}
      references={[
        {
          citation: 'Yunus A. Çengel & Michael A. Boles, Thermodynamics: An Engineering Approach',
          detail: 'Chapters 6 & 11: The Second Law, Carnot Refrigerators, and Heat Pumps.',
        },
      ]}
      validationSummary="Verified Q̇_H = Q̇_L + Ẇ_in energy conservation and COP_HP = COP_R + 1 Kelvin identity in Vitest."
    />
  );
}
