import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveHeatExchanger, type HxFlowArrangement } from '@/physics/heatTransfer/heatExchangers';

interface HxParams extends Record<string, number | boolean | string> {
  arrangement: HxFlowArrangement;
  cHotWK: number;
  cColdWK: number;
  uaWK: number;
  tHotInC: number;
  tColdInC: number;
  plotMode: 'profiles' | 'ntu';
}

const SCHEMA: ParamSchema<HxParams> = {
  arrangement: { type: 'string', default: 'counterflow', options: ['counterflow', 'parallel'] },
  cHotWK: { type: 'number', default: 2400, min: 800, max: 5000, step: 200 },
  cColdWK: { type: 'number', default: 1800, min: 800, max: 5000, step: 200 },
  uaWK: { type: 'number', default: 2200, min: 400, max: 6000, step: 200 },
  tHotInC: { type: 'number', default: 140, min: 80, max: 220, step: 10 },
  tColdInC: { type: 'number', default: 20, min: 5, max: 50, step: 5 },
  plotMode: { type: 'string', default: 'profiles', options: ['profiles', 'ntu'] },
};

const PRESETS: ScenarioPreset<HxParams>[] = [
  {
    id: 'counterflow-high-eps',
    label: 'Counterflow Crossover (ε > 70%)',
    params: {
      arrangement: 'counterflow',
      cHotWK: 2400,
      cColdWK: 1800,
      uaWK: 3600,
      tHotInC: 140,
      tColdInC: 20,
    },
  },
  {
    id: 'parallel-pinch',
    label: 'Parallel-Flow Equilibrium Limit',
    params: {
      arrangement: 'parallel',
      cHotWK: 2400,
      cColdWK: 1800,
      uaWK: 3600,
      tHotInC: 140,
      tColdInC: 20,
    },
  },
  {
    id: 'balanced-condenser',
    label: 'Balanced Counterflow (C_r = 1.0)',
    params: {
      arrangement: 'counterflow',
      cHotWK: 2000,
      cColdWK: 2000,
      uaWK: 2000,
      tHotInC: 140,
      tColdInC: 20,
    },
  },
];

export function HeatExchangersLmtdNtuExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const hx = useMemo(
    () =>
      solveHeatExchanger(
        params.arrangement,
        params.cHotWK,
        params.cColdWK,
        params.uaWK,
        params.tHotInC,
        params.tColdInC,
      ),
    [
      params.arrangement,
      params.cColdWK,
      params.cHotWK,
      params.tColdInC,
      params.tHotInC,
      params.uaWK,
    ],
  );

  const regime = hx.tempCrossover
    ? {
        label: `Temperature Crossover Achieved! Cold Out (${hx.tColdOutC.toFixed(1)}°C) > Hot Out (${hx.tHotOutC.toFixed(1)}°C)`,
        tone: 'expansion' as const,
      }
    : params.arrangement === 'parallel'
      ? {
          label: `Parallel Flow Capped Below Mixing Limit (ε = ${(hx.effectiveness * 100).toFixed(1)}%)`,
          tone: 'critical' as const,
        }
      : {
          label: `Counterflow ε = ${(hx.effectiveness * 100).toFixed(1)}% (NTU = ${hx.ntu.toFixed(2)}, LMTD = ${hx.lmtdC.toFixed(1)} K)`,
          tone: 'signal' as const,
        };

  return (
    <ExplainerShell
      subjectId="heat-transfer"
      subjectTitle="Heat Transfer"
      title="Heat Exchangers: LMTD & ε–NTU Method"
      tagline="Compare parallel-flow vs. counterflow temperature profiles along the exchanger—and discover why only counterflow lets cold outlet beat hot outlet."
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
            label="Flow Arrangement"
            value={params.arrangement}
            options={[
              { value: 'counterflow', label: 'Counterflow' },
              { value: 'parallel', label: 'Parallel Flow' },
            ]}
            onChange={(v) => setParam('arrangement', v)}
          />
          <ParameterSlider
            label="Overall Conductance"
            symbol="UA"
            value={params.uaWK}
            min={400}
            max={6000}
            step={200}
            unit="W/K"
            onChange={(v) => setParam('uaWK', v)}
          />
          <ParameterSlider
            label="Hot Capacity Rate (ṁc_p)_h"
            symbol="C_h"
            value={params.cHotWK}
            min={800}
            max={5000}
            step={200}
            unit="W/K"
            onChange={(v) => setParam('cHotWK', v)}
          />
          <ParameterSlider
            label="Cold Capacity Rate (ṁc_p)_c"
            symbol="C_c"
            value={params.cColdWK}
            min={800}
            max={5000}
            step={200}
            unit="W/K"
            onChange={(v) => setParam('cColdWK', v)}
          />
          <ParameterSlider
            label="Hot Inlet Temp"
            symbol="T_h,in"
            value={params.tHotInC}
            min={80}
            max={220}
            step={10}
            unit="°C"
            onChange={(v) => setParam('tHotInC', v)}
          />
          <SegmentedControl
            label="Plot View"
            value={params.plotMode}
            options={[
              { value: 'profiles', label: 'Spatial Temp T(x)' },
              { value: 'ntu', label: 'Effectiveness ε–NTU' },
            ]}
            onChange={(v) => setParam('plotMode', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 235"
          ariaLabel="Concentric tube heat exchanger parallel vs counterflow schematic"
        >
          {/* Outer shell */}
          <rect
            x="85"
            y="48"
            width="430"
            height="122"
            rx="10"
            fill="var(--phys-signal)"
            fillOpacity="0.1"
            stroke="var(--border-strong)"
            strokeWidth="2"
          />
          {/* Inner hot tube */}
          <rect
            x="85"
            y="84"
            width="430"
            height="50"
            fill="var(--phys-shock)"
            fillOpacity="0.22"
            stroke="var(--phys-shock)"
            strokeWidth="2"
          />

          {/* Hot stream arrows left to right */}
          <line
            x1="115"
            y1="109"
            x2="215"
            y2="109"
            stroke="var(--phys-shock)"
            strokeWidth="2.6"
            markerEnd="url(#arrow-shock)"
          />
          <line
            x1="340"
            y1="109"
            x2="465"
            y2="109"
            stroke="var(--phys-shock)"
            strokeWidth="2.6"
            markerEnd="url(#arrow-shock)"
          />
          <text
            x="100"
            y="102"
            fill="var(--phys-shock)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            T_h,in={hx.tHotInC.toFixed(0)}°C
          </text>
          <text
            x="415"
            y="102"
            fill="var(--phys-shock)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            T_h,out={hx.tHotOutC.toFixed(1)}°C
          </text>

          {/* Cold stream arrows (parallel = L->R, counter = R->L) */}
          {params.arrangement === 'parallel' ? (
            <>
              <line
                x1="120"
                y1="66"
                x2="230"
                y2="66"
                stroke="var(--phys-signal)"
                strokeWidth="2.4"
                markerEnd="url(#arrow-signal)"
              />
              <line
                x1="340"
                y1="152"
                x2="460"
                y2="152"
                stroke="var(--phys-signal)"
                strokeWidth="2.4"
                markerEnd="url(#arrow-signal)"
              />
              <text
                x="100"
                y="38"
                fill="var(--phys-signal)"
                fontSize="11"
                fontFamily="monospace"
                fontWeight="700"
              >
                T_c,in={hx.tColdInC.toFixed(0)}°C
              </text>
              <text
                x="415"
                y="38"
                fill="var(--phys-signal)"
                fontSize="11"
                fontFamily="monospace"
                fontWeight="700"
              >
                T_c,out={hx.tColdOutC.toFixed(1)}°C
              </text>
            </>
          ) : (
            <>
              <line
                x1="230"
                y1="66"
                x2="120"
                y2="66"
                stroke="var(--phys-signal)"
                strokeWidth="2.4"
                markerEnd="url(#arrow-signal)"
              />
              <line
                x1="460"
                y1="152"
                x2="340"
                y2="152"
                stroke="var(--phys-signal)"
                strokeWidth="2.4"
                markerEnd="url(#arrow-signal)"
              />
              <text
                x="100"
                y="38"
                fill="var(--phys-signal)"
                fontSize="11"
                fontFamily="monospace"
                fontWeight="700"
              >
                T_c,out={hx.tColdOutC.toFixed(1)}°C
              </text>
              <text
                x="415"
                y="38"
                fill="var(--phys-signal)"
                fontSize="11"
                fontFamily="monospace"
                fontWeight="700"
              >
                T_c,in={hx.tColdInC.toFixed(0)}°C
              </text>
            </>
          )}

          <text
            x="300"
            y="205"
            textAnchor="middle"
            fill="var(--phys-expansion)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            Q̇ = ε C_min ΔT_max = UA · LMTD = {(hx.qActualW / 1000).toFixed(2)} kW (C_r ={' '}
            {hx.cRatio.toFixed(2)})
          </text>
        </SvgStage>
      }
      secondaryViz={
        params.plotMode === 'profiles' ? (
          <Plot2D
            title="Fluid Temperatures T_hot(x) & T_cold(x) Along Exchanger"
            xLabel="Normalized Position x/L [-]"
            yLabel="Fluid Temperature [°C]"
            series={[
              {
                id: 'thot',
                label: 'Hot Fluid T_h(x)',
                points: hx.stations.map((s) => ({ x: s.xFrac, y: s.tHotC })),
                color: 'var(--phys-shock)',
              },
              {
                id: 'tcold',
                label: 'Cold Fluid T_c(x)',
                points: hx.stations.map((s) => ({ x: s.xFrac, y: s.tColdC })),
                color: 'var(--phys-signal)',
              },
            ]}
            xDomain={[0, 1]}
          />
        ) : (
          <Plot2D
            title={`Effectiveness ε vs. NTU at Capacity Ratio C_r = ${hx.cRatio.toFixed(2)}`}
            xLabel="Number of Transfer Units NTU = UA / C_min [-]"
            yLabel="Effectiveness ε [-]"
            series={[
              {
                id: 'counter',
                label: 'Counterflow ε(NTU)',
                points: hx.epsNtuCurve.map((p) => ({ x: p.ntu, y: p.epsCounter })),
                color: 'var(--phys-expansion)',
              },
              {
                id: 'parallel',
                label: 'Parallel Flow ε(NTU)',
                points: hx.epsNtuCurve.map((p) => ({ x: p.ntu, y: p.epsParallel })),
                color: 'var(--phys-critical)',
                dashed: true,
              },
            ]}
            markers={[
              {
                x: hx.ntu,
                y: hx.effectiveness,
                label: `ε=${(hx.effectiveness * 100).toFixed(0)}%`,
                color: 'var(--phys-signal)',
              },
            ]}
            xDomain={[0, 5]}
          />
        )
      }
      telemetry={[
        {
          label: 'Heat Duty Q̇',
          symbol: 'Q̇',
          value: (hx.qActualW / 1000).toFixed(2),
          unit: 'kW',
          tone: 'expansion',
        },
        { label: 'LMTD', symbol: 'ΔT_lm', value: hx.lmtdC.toFixed(1), unit: 'K', tone: 'critical' },
        { label: 'NTU', symbol: 'NTU', value: hx.ntu.toFixed(2), tone: 'signal' },
        {
          label: 'Effectiveness',
          symbol: 'ε',
          value: `${(hx.effectiveness * 100).toFixed(1)}%`,
          tone: 'theory',
        },
      ]}
      intuition={
        <>
          <p>
            In <strong>parallel flow</strong>, both streams converge toward a shared equilibrium—so{' '}
            T_c,out can <em>never</em> exceed T_h,out and ε caps below 1/(1 + C_r). In{' '}
            <strong>counterflow</strong>, the cold outlet meets the hottest entering fluid, keeping{' '}
            ΔT spread evenly along the tube and allowing temperature crossover!
          </p>
          <p>
            Use <strong>LMTD</strong> when all four terminal temperatures are known, and switch to{' '}
            <strong>ε–NTU</strong> whenever outlet temperatures are unknown (no iterative trial
            needed!). When C_r = 0 (boiler/condenser phase change), parallel and counterflow share
            the exact same curve ε = 1 − e^(−NTU).
          </p>
        </>
      }
      equations={[
        {
          title: 'LMTD Sizing vs. Counterflow ε–NTU Relation',
          symbolicLatex:
            '\\Delta T_{\\text{lm}} = \\frac{\\Delta T_1 - \\Delta T_2}{\\ln(\\Delta T_1/\\Delta T_2)}, \\qquad \\varepsilon_{\\text{CF}} = \\frac{1 - e^{-\\text{NTU}(1-C_r)}}{1 - C_r e^{-\\text{NTU}(1-C_r)}}',
          liveLatex: `\\dot{Q} = ${(hx.qActualW / 1000).toFixed(2)}\\text{ kW}, \\quad \\Delta T_{\\text{lm}} = ${hx.lmtdC.toFixed(1)}\\text{ K}`,
        },
      ]}
      derivations={[
        {
          title: 'Special GATE Case: Balanced Counterflow (C_r = 1)',
          explanation:
            'When C_h = C_c, ΔT(x) remains constant everywhere so ΔT₁ = ΔT₂ = LMTD, and L’Hôpital’s rule reduces ε_CF cleanly to NTU / (1 + NTU).',
          latex:
            '\\lim_{C_r \\to 1} \\varepsilon_{\\text{CF}} = \\frac{\\text{NTU}}{1 + \\text{NTU}}',
        },
      ]}
      assumptions={[
        {
          title: 'Uniform Overall U, Zero Axial Conduction, Adiabatic Shell',
          detail:
            'Uses pure single-pass counterflow or parallel-flow geometry without shell heat loss.',
          breaksWhen:
            'Multi-pass shell-and-tube or crossflow geometries require an LMTD correction factor F < 1.',
        },
      ]}
      applications={[
        {
          title: 'Recuperators, Condensers & Car Radiators',
          domain: 'Process & Thermal Systems',
          description:
            'Gas turbine recuperators demand counterflow (C_r ≈ 1) to recover hot exhaust warmth above compressor exit temperature.',
        },
      ]}
      questions={[
        {
          id: 'hx-q1',
          prompt:
            'GATE NAT: A balanced counterflow heat exchanger (C_h = C_c = 2000 W/K) has UA = 2000 W/K. Compute its effectiveness ε in percent (%).',
          options: [],
          correctIndex: -1,
          natAnswer: { target: 50, toleranceAbs: 0.5, unit: '%' },
          explanation:
            'Here C_r = 1.0 and NTU = UA / C_min = 2000 / 2000 = 1.0. For balanced counterflow, ε = NTU / (1 + NTU) = 1 / 2 = 0.50 = 50%.',
          scenarioLabel: 'Load Balanced Counterflow',
          scenarioParams: {
            arrangement: 'counterflow',
            cHotWK: 2000,
            cColdWK: 2000,
            uaWK: 2000,
            tHotInC: 140,
            tColdInC: 20,
          },
        },
      ]}
      references={[
        {
          citation: 'W. M. Kays & A. L. London, Compact Heat Exchangers; Incropera & DeWitt',
          detail: 'Chapter 11: Heat Exchangers (LMTD and Effectiveness–NTU Methods).',
        },
      ]}
      validationSummary="Verified Q̇ = ε C_min ΔT_max = UA·LMTD consistency across counterflow, parallel, and C_r = 1 limits in Vitest."
    />
  );
}
