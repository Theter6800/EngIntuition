import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveEntropyExergy } from '@/physics/thermo/entropyExergy';

interface ExergyParams extends Record<string, number | boolean | string> {
  tSourceK: number;
  tDeadStateK: number;
  deltaTGapK: number;
  etaSecondLawEngine: number;
}

const SCHEMA: ParamSchema<ExergyParams> = {
  tSourceK: { type: 'number', default: 1200, min: 600, max: 1800, step: 50 },
  tDeadStateK: { type: 'number', default: 300, min: 260, max: 330, step: 10 },
  deltaTGapK: { type: 'number', default: 350, min: 25, max: 900, step: 25 },
  etaSecondLawEngine: { type: 'number', default: 0.85, min: 0.4, max: 1.0, step: 0.05 },
};

const PRESETS: ScenarioPreset<ExergyParams>[] = [
  {
    id: 'curzon-optimal',
    label: 'Endoreversible Max Power (T_w = √(T_H·T₀))',
    params: { tSourceK: 1200, tDeadStateK: 300, deltaTGapK: 600, etaSecondLawEngine: 1.0 },
  },
  {
    id: 'tight-hx',
    label: 'Small HX ΔT = 100 K (High η, Low Q̇)',
    params: { tSourceK: 1200, tDeadStateK: 300, deltaTGapK: 100, etaSecondLawEngine: 0.9 },
  },
  {
    id: 'wasteful-drop',
    label: 'Large ΔT Drop (Severe Exergy Destruction)',
    params: { tSourceK: 1400, tDeadStateK: 300, deltaTGapK: 850, etaSecondLawEngine: 0.65 },
  },
];

export function EntropyExergyExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const ex = useMemo(
    () =>
      solveEntropyExergy(
        params.tSourceK,
        params.tDeadStateK,
        params.deltaTGapK,
        0.5,
        params.etaSecondLawEngine,
      ),
    [params.deltaTGapK, params.etaSecondLawEngine, params.tDeadStateK, params.tSourceK],
  );

  const wBarTot = 300;
  const xSourceSafe = Math.max(1e-3, ex.exergySourceKw);
  const wUsefulPx = Math.max(4, (ex.wActualKw / xSourceSafe) * wBarTot);
  const xHxPx = Math.max(2, (ex.exergyDestHxKw / xSourceSafe) * wBarTot);
  const xEngPx = Math.max(0, wBarTot - wUsefulPx - xHxPx);

  const nearCurzon = Math.abs(ex.tWarmK - ex.tCurzonOptimalK) < 65;
  const regime = nearCurzon
    ? {
        label: `Near Curzon–Ahlborn Peak Power (η_CA = ${(ex.etaCurzonAhlborn * 100).toFixed(1)}% at T_w* = ${ex.tCurzonOptimalK.toFixed(0)} K)`,
        tone: 'expansion' as const,
      }
    : ex.exergyDestTotalKw > ex.wActualKw
      ? {
          label: `Exergy Destruction Exceeds Work Output (Ṡ_gen = ${ex.sGenTotalKwK.toFixed(3)} kW/K)`,
          tone: 'shock' as const,
        }
      : {
          label: `Second-Law Useful Work ${(100 * (ex.wActualKw / xSourceSafe)).toFixed(0)}% of Source Exergy`,
          tone: 'signal' as const,
        };

  return (
    <ExplainerShell
      subjectId="thermodynamics"
      subjectTitle="Thermodynamics"
      title="Entropy Generation, Exergy Destruction & Finite-Time Power"
      tagline="See why dropping heat across a temperature gap ΔT destroys real mechanical work potential (Ẋ_dest = T₀ Ṡ_gen)—and why finite-time power peaks at Curzon–Ahlborn."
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
            label="Heat Source Temp"
            symbol="T_H"
            value={params.tSourceK}
            min={600}
            max={1800}
            step={50}
            unit="K"
            onChange={(v) => setParam('tSourceK', v)}
          />
          <ParameterSlider
            label="HX Temperature Drop"
            symbol="ΔT_gap"
            value={params.deltaTGapK}
            min={25}
            max={900}
            step={25}
            unit="K"
            onChange={(v) => setParam('deltaTGapK', v)}
          />
          <ParameterSlider
            label="Engine 2nd-Law Eff."
            symbol="η_II"
            value={params.etaSecondLawEngine}
            min={0.4}
            max={1.0}
            step={0.05}
            precision={2}
            onChange={(v) => setParam('etaSecondLawEngine', v)}
          />
          <ParameterSlider
            label="Dead-State Ambient"
            symbol="T₀"
            value={params.tDeadStateK}
            min={260}
            max={330}
            step={10}
            unit="K"
            onChange={(v) => setParam('tDeadStateK', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 245"
          ariaLabel="Exergy waterfall from heat source through HX temperature drop to engine work"
        >
          {/* Heat flow boxes: Source TH -> HX gap -> Engine Tw -> Ambient T0 */}
          <rect
            x="35"
            y="42"
            width="125"
            height="62"
            rx="8"
            fill="var(--bg-surface)"
            stroke="var(--phys-shock)"
            strokeWidth="2"
          />
          <text
            x="97"
            y="67"
            textAnchor="middle"
            fill="var(--phys-shock)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            Furnace T_H = {ex.tSourceK.toFixed(0)} K
          </text>
          <text
            x="97"
            y="88"
            textAnchor="middle"
            fill="var(--text-primary)"
            fontSize="10"
            fontFamily="monospace"
          >
            Q̇ = {ex.qDotKw.toFixed(0)} kW
          </text>

          <line
            x1="162"
            y1="73"
            x2="232"
            y2="73"
            stroke="var(--phys-critical)"
            strokeWidth="2.5"
            markerEnd="url(#arrow-critical)"
          />
          <text
            x="197"
            y="61"
            textAnchor="middle"
            fill="var(--phys-critical)"
            fontSize="10"
            fontFamily="monospace"
          >
            ΔT={ex.deltaTGapK.toFixed(0)}K
          </text>

          <rect
            x="236"
            y="42"
            width="135"
            height="62"
            rx="8"
            fill="var(--bg-surface)"
            stroke="var(--phys-signal)"
            strokeWidth="2"
          />
          <text
            x="303"
            y="67"
            textAnchor="middle"
            fill="var(--phys-signal)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            Engine T_w = {ex.tWarmK.toFixed(0)} K
          </text>
          <text
            x="303"
            y="88"
            textAnchor="middle"
            fill="var(--text-primary)"
            fontSize="10"
            fontFamily="monospace"
          >
            η_th = {(ex.etaThermalActual * 100).toFixed(1)}%
          </text>

          <line
            x1="373"
            y1="73"
            x2="442"
            y2="73"
            stroke="var(--phys-expansion)"
            strokeWidth="2.8"
            markerEnd="url(#arrow-expansion)"
          />
          <rect
            x="445"
            y="42"
            width="120"
            height="62"
            rx="8"
            fill="var(--bg-surface)"
            stroke="var(--phys-expansion)"
            strokeWidth="2"
          />
          <text
            x="505"
            y="67"
            textAnchor="middle"
            fill="var(--phys-expansion)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            Shaft Power Ẇ
          </text>
          <text
            x="505"
            y="88"
            textAnchor="middle"
            fill="var(--phys-expansion)"
            fontSize="12"
            fontFamily="monospace"
            fontWeight="700"
          >
            {ex.wActualKw.toFixed(1)} kW
          </text>

          {/* Exergy Destruction Gouy-Stodola Bar */}
          <text
            x="55"
            y="146"
            fill="var(--text-primary)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            Gouy–Stodola Exergy Balance: Ẋ_source ({ex.exergySourceKw.toFixed(1)} kW) = Ẇ_act + T₀
            Ṡ_gen
          </text>
          <rect
            x="55"
            y="160"
            width={wUsefulPx}
            height="26"
            rx="4"
            fill="var(--phys-expansion)"
            fillOpacity="0.88"
          />
          <rect
            x={55 + wUsefulPx}
            y="160"
            width={xHxPx}
            height="26"
            fill="var(--phys-critical)"
            fillOpacity="0.82"
          />
          <rect
            x={55 + wUsefulPx + xHxPx}
            y="160"
            width={xEngPx}
            height="26"
            rx="4"
            fill="var(--phys-shock)"
            fillOpacity="0.82"
          />

          <text x="55" y="206" fill="var(--phys-expansion)" fontSize="10" fontFamily="monospace">
            ■ Useful Ẇ: {ex.wActualKw.toFixed(1)} kW
          </text>
          <text x="205" y="206" fill="var(--phys-critical)" fontSize="10" fontFamily="monospace">
            ■ HX Loss Ẋ_HX: {ex.exergyDestHxKw.toFixed(1)} kW
          </text>
          <text x="385" y="206" fill="var(--phys-shock)" fontSize="10" fontFamily="monospace">
            ■ Engine Loss: {ex.exergyDestEngineKw.toFixed(1)} kW
          </text>
          <text x="55" y="226" fill="var(--phys-theory)" fontSize="10" fontFamily="monospace">
            Endoreversible Peak Power T_w* = √(T_H·T₀) = {ex.tCurzonOptimalK.toFixed(0)} K (η_CA ={' '}
            {(ex.etaCurzonAhlborn * 100).toFixed(1)}%)
          </text>
        </SvgStage>
      }
      secondaryViz={
        <Plot2D
          title="Curzon–Ahlborn Finite-Time Trade-Off: Power Output Ẇ vs. Working Temperature T_w"
          xLabel="Working Heat-Addition Temperature T_w [K]"
          yLabel="Shaft Power Output Ẇ [kW]"
          series={[
            {
              id: 'power',
              label: 'Actual Power Ẇ(T_w)',
              points: ex.sweep.map((p) => ({ x: p.tWarmK, y: p.powerKw })),
              color: 'var(--phys-expansion)',
            },
            {
              id: 'xdest',
              label: 'Exergy Destroyed Ẋ_dest [kW]',
              points: ex.sweep.map((p) => ({ x: p.tWarmK, y: p.xDestKw })),
              color: 'var(--phys-shock)',
              dashed: true,
            },
          ]}
          markers={[
            {
              x: ex.tWarmK,
              y: ex.wActualKw,
              label: `Ẇ=${ex.wActualKw.toFixed(0)}kW`,
              color: 'var(--phys-signal)',
            },
          ]}
          referenceLines={[
            {
              axis: 'x',
              value: ex.tCurzonOptimalK,
              label: `T_w*=${ex.tCurzonOptimalK.toFixed(0)}K`,
              color: 'var(--phys-theory)',
            },
          ]}
        />
      }
      telemetry={[
        {
          label: 'Actual Work Ẇ',
          symbol: 'Ẇ',
          value: ex.wActualKw.toFixed(1),
          unit: 'kW',
          tone: 'expansion',
        },
        {
          label: 'Entropy Gen.',
          symbol: 'Ṡ_gen',
          value: ex.sGenTotalKwK.toFixed(3),
          unit: 'kW/K',
          tone: 'shock',
        },
        {
          label: 'Exergy Destroyed',
          symbol: 'Ẋ_dest',
          value: ex.exergyDestTotalKw.toFixed(1),
          unit: 'kW',
          tone: 'critical',
        },
        {
          label: 'Curzon–Ahlborn η',
          symbol: 'η_CA',
          value: `${(ex.etaCurzonAhlborn * 100).toFixed(1)}%`,
          tone: 'theory',
        },
      ]}
      intuition={
        <>
          <p>
            First-Law energy is always conserved—heat is still heat even when it drops from a 1200 K
            flame into 600 K steam—yet its <strong>ability to do mechanical work (Exergy)</strong>{' '}
            drops dramatically. Every irreversible temperature drop generates entropy{' '}
            <strong>Ṡ_gen = Q̇(1/T_w − 1/T_H) &gt; 0</strong> and permanently destroys{' '}
            <strong>Ẋ_dest = T₀ Ṡ_gen</strong> watts of shaft work.
          </p>
          <p>
            Yet Carnot’s limit (ΔT → 0) gives zero heat flux and zero watts! With finite heat
            exchanger conductance Q̇ = UA(T_H − T_w), true maximum power occurs midway at the{' '}
            <strong>Curzon–Ahlborn geometric mean T_w* = √(T_H T₀)</strong>, giving efficiency{' '}
            <strong>η_CA = 1 − √(T₀/T_H)</strong>—uncannily close to real power plants.
          </p>
        </>
      }
      equations={[
        {
          title: 'Gouy–Stodola Theorem & Curzon–Ahlborn Efficiency',
          symbolicLatex:
            '\\dot{X}_{\\text{dest}} = T_0 \\dot{S}_{\\text{gen}} = \\dot{W}_{\\text{rev}} - \\dot{W}_{\\text{act}}, \\qquad \\eta_{\\text{CA}} = 1 - \\sqrt{\\frac{T_0}{T_H}}',
          liveLatex: `\\dot{X}_{\\text{dest}} = ${ex.tDeadStateK.toFixed(0)} \\times ${ex.sGenTotalKwK.toFixed(3)} = ${ex.exergyDestTotalKw.toFixed(1)}\\text{ kW}`,
        },
      ]}
      derivations={[
        {
          title: 'Maximizing Endoreversible Power Ẇ = UA(T_H − T_w)(1 − T₀/T_w)',
          explanation:
            'Setting dẆ/dT_w = 0 balances rising Carnot factor (1 − T₀/T_w) against shrinking heat transfer rate (T_H − T_w), yielding T_w* = √(T_H T₀) directly.',
          latex:
            '\\frac{d}{dT_w}\\left[(T_H - T_w)\\left(1 - \\frac{T_0}{T_w}\\right)\\right] = 0 \\implies T_w^* = \\sqrt{T_H T_0}',
        },
      ]}
      assumptions={[
        {
          title: 'Steady-State Linear Heat Conductance (UA)',
          detail: 'Uses constant ambient dead state T₀ and Newtonian conduction Q̇ = UA ΔT.',
          breaksWhen: 'High-temperature radiation scales as T_H⁴ − T_w⁴ rather than linear ΔT.',
        },
      ]}
      applications={[
        {
          title: 'Combined-Cycle Gas + Steam Plants (CCGT)',
          domain: 'Thermal Power Engineering',
          description:
            'Matching gas-turbine exhaust (~850 K) directly into a steam bottoming boiler minimizes ΔT_gap exergy destruction—pushing net plant efficiency past 62%.',
        },
      ]}
      questions={[
        {
          id: 'ex-q1',
          prompt:
            'If ambient dead-state T₀ = 300 K and furnace heat source is T_H = 1200 K, at what working temperature T_w* does an endoreversible engine deliver maximum power?',
          options: ['300 K', '600 K (√(1200 × 300))', '750 K (arithmetic mean)', '1200 K'],
          correctIndex: 1,
          explanation:
            'Curzon–Ahlborn power peaks at the geometric mean T_w* = √(T_H·T₀) = √360,000 = 600 K, giving η_CA = 1 − √(300/1200) = 50%.',
          scenarioLabel: 'Load Endoreversible Peak',
          scenarioParams: {
            tSourceK: 1200,
            tDeadStateK: 300,
            deltaTGapK: 600,
            etaSecondLawEngine: 1.0,
          },
        },
      ]}
      references={[
        {
          citation:
            'F. L. Curzon & B. Ahlborn (1975); Adrian Bejan, Entropy Generation Minimization',
          detail: 'Efficiency of a Carnot Engine at Maximum Power Output (Am. J. Phys. 43, 22).',
        },
      ]}
      validationSummary="Verified Gouy–Stodola Ẋ_dest = T₀ Ṡ_gen conservation and Curzon–Ahlborn T_w* = √(T_H T₀) exact peak in Vitest."
    />
  );
}
