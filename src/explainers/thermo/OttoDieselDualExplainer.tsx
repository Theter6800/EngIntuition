import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveOttoDieselDual, type AirCycleComparisonMode } from '@/physics/thermo/ottoDieselDual';

interface OddParams extends Record<string, number | boolean | string> {
  mode: AirCycleComparisonMode;
  compressionRatio: number;
  qInKjKg: number;
}

const SCHEMA: ParamSchema<OddParams> = {
  mode: {
    type: 'string',
    default: 'sameCompression',
    options: ['sameCompression', 'samePeakPressure'],
  },
  compressionRatio: { type: 'number', default: 10, min: 6, max: 18, step: 1 },
  qInKjKg: { type: 'number', default: 1000, min: 400, max: 1600, step: 100 },
};

const PRESETS: ScenarioPreset<OddParams>[] = [
  {
    id: 'same-r-trap',
    label: 'Same r_v & q_in (η_Otto > η_Dual > η_Diesel)',
    params: { mode: 'sameCompression', compressionRatio: 10, qInKjKg: 1000 },
  },
  {
    id: 'same-pmax-real',
    label: 'Same P_max & q_in (η_Diesel > η_Dual > η_Otto)',
    params: { mode: 'samePeakPressure', compressionRatio: 8, qInKjKg: 900 },
  },
];

export function OttoDieselDualExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const cmp = useMemo(
    () => solveOttoDieselDual(params.mode, params.compressionRatio, params.qInKjKg),
    [params.compressionRatio, params.mode, params.qInKjKg],
  );

  const barMaxW = 280;
  const regime = {
    label: cmp.rankingText,
    tone: params.mode === 'sameCompression' ? ('signal' as const) : ('expansion' as const),
  };

  return (
    <ExplainerShell
      subjectId="thermodynamics"
      subjectTitle="Thermodynamics"
      title="Otto vs. Diesel vs. Dual Cycle Comparison (GATE Trap)"
      tagline="Flip between identical compression ratio r_v and identical peak cylinder pressure P_max to see why the thermal efficiency ranking reverses completely."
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
            label="GATE Comparison Constraint"
            value={params.mode}
            options={[
              { value: 'sameCompression', label: 'Same r_v & Q_in' },
              { value: 'samePeakPressure', label: 'Same P_max & Q_in' },
            ]}
            onChange={(v) => setParam('mode', v)}
          />
          <ParameterSlider
            label={
              params.mode === 'sameCompression' ? 'Shared Compression Ratio' : 'Otto Baseline r_v'
            }
            symbol="r_v"
            value={params.compressionRatio}
            min={6}
            max={18}
            step={1}
            onChange={(v) => setParam('compressionRatio', v)}
          />
          <ParameterSlider
            label="Heat Added per kg"
            symbol="q_in"
            value={params.qInKjKg}
            min={400}
            max={1600}
            step={100}
            unit="kJ/kg"
            onChange={(v) => setParam('qInKjKg', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 225"
          ariaLabel="Side-by-side Otto, Dual, and Diesel thermal efficiency bars"
        >
          {[
            { row: cmp.otto, y: 52, color: 'var(--phys-signal)' },
            { row: cmp.dual, y: 112, color: 'var(--phys-critical)' },
            { row: cmp.diesel, y: 172, color: 'var(--phys-expansion)' },
          ].map(({ row, y, color }) => {
            const w = Math.max(12, Math.min(barMaxW, row.etaThermal * barMaxW * 1.25));
            return (
              <g key={row.name}>
                <text
                  x="28"
                  y={y + 6}
                  fill={color}
                  fontSize="12"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  {row.name.padEnd(7)} (r={row.compressionRatio.toFixed(1)})
                </text>
                <rect
                  x="170"
                  y={y - 12}
                  width={w}
                  height="24"
                  rx="5"
                  fill={color}
                  fillOpacity="0.82"
                />
                <text
                  x={178 + w}
                  y={y + 5}
                  fill="var(--text-primary)"
                  fontSize="11"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  {(row.etaThermal * 100).toFixed(1)}% • Pmax={row.pMaxBar.toFixed(0)}bar
                </text>
              </g>
            );
          })}
          <text
            x="16"
            y="22"
            fill="var(--text-primary)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="600"
          >
            {cmp.rankingText}
          </text>
        </SvgStage>
      }
      secondaryViz={
        <Plot2D
          title="Overlaid T–s Loops (Higher Mean Heat-Addition Temperature = Higher Efficiency)"
          xLabel="Specific Entropy Change s − s₁ [kJ/(kg·K)]"
          yLabel="Temperature T [K]"
          series={[
            {
              id: 'otto-ts',
              label: `Otto (η=${(cmp.otto.etaThermal * 100).toFixed(1)}%)`,
              points: cmp.otto.tsLoop.map((p) => ({ x: p.sRel, y: p.tK })),
              color: 'var(--phys-signal)',
            },
            {
              id: 'dual-ts',
              label: `Dual (η=${(cmp.dual.etaThermal * 100).toFixed(1)}%)`,
              points: cmp.dual.tsLoop.map((p) => ({ x: p.sRel, y: p.tK })),
              color: 'var(--phys-critical)',
              dashed: true,
            },
            {
              id: 'diesel-ts',
              label: `Diesel (η=${(cmp.diesel.etaThermal * 100).toFixed(1)}%)`,
              points: cmp.diesel.tsLoop.map((p) => ({ x: p.sRel, y: p.tK })),
              color: 'var(--phys-expansion)',
            },
          ]}
        />
      }
      telemetry={[
        {
          label: 'Otto η_th',
          symbol: 'η_Otto',
          value: `${(cmp.otto.etaThermal * 100).toFixed(1)}%`,
          tone: 'signal',
        },
        {
          label: 'Dual η_th',
          symbol: 'η_Dual',
          value: `${(cmp.dual.etaThermal * 100).toFixed(1)}%`,
          tone: 'critical',
        },
        {
          label: 'Diesel η_th',
          symbol: 'η_Diesel',
          value: `${(cmp.diesel.etaThermal * 100).toFixed(1)}%`,
          tone: 'expansion',
        },
        {
          label: 'Diesel Cut-Off',
          symbol: 'r_c',
          value: cmp.diesel.cutoffRatio.toFixed(2),
          tone: 'theory',
        },
      ]}
      intuition={
        <>
          <p>
            Always read the constraint carefully in GATE! At the{' '}
            <strong>same compression ratio r_v</strong> and same heat input q_in, Otto dumps all
            q_in at constant volume (lowest entropy rise, highest peak T, lowest q_out), beating
            Dual and Diesel: <strong>η_Otto &gt; η_Dual &gt; η_Diesel</strong>.
          </p>
          <p>
            However, engines are mechanically limited by{' '}
            <strong>peak cylinder pressure P_max</strong>. If you fix P_max and q_in instead, Diesel
            can compress far higher before adding heat—so it rejects less heat and flips the order
            cleanly: <strong>η_Diesel &gt; η_Dual &gt; η_Otto</strong>!
          </p>
        </>
      }
      equations={[
        {
          title: 'Diesel Cycle Efficiency with Cut-Off Ratio r_c = V₃/V₂',
          symbolicLatex:
            '\\eta_{\\text{Diesel}} = 1 - \\frac{1}{r_v^{\\gamma - 1}}\\left[\\frac{r_c^\\gamma - 1}{\\gamma(r_c - 1)}\\right], \\qquad \\frac{r_c^\\gamma - 1}{\\gamma(r_c - 1)} > 1',
          liveLatex: `\\eta_{\\text{Otto}} = ${(cmp.otto.etaThermal * 100).toFixed(1)}\\%, \\quad \\eta_{\\text{Diesel}} = ${(cmp.diesel.etaThermal * 100).toFixed(1)}\\%`,
        },
      ]}
      derivations={[
        {
          title: 'Why Cut-Off Penalty Exceeds 1',
          explanation:
            'By Taylor expansion around r_c = 1, (r_c^γ − 1)/[γ(r_c − 1)] = 1 + (γ−1)(r_c−1)/2 + ... > 1, proving Diesel loses efficiency to Otto at identical r_v.',
          latex: 'r_c > 1 \\implies \\eta_{\\text{Diesel}}(r_v, r_c) < \\eta_{\\text{Otto}}(r_v)',
        },
      ]}
      assumptions={[
        {
          title: 'Cold Air-Standard Constant Specific Heats (γ = 1.4)',
          detail: 'Treats working fluid as dry air undergoing internally reversible processes.',
          breaksWhen:
            'Real fuel knock prevents spark-ignition Otto engines from running Diesel r_v ≈ 18.',
        },
      ]}
      applications={[
        {
          title: 'Why Heavy Trucks Run Compression-Ignition Diesel',
          domain: 'IC Engines',
          description:
            'Without spark auto-ignition knock, Diesels run r_v ≈ 16–22 and stay within P_max structural bounds, beating gasoline Otto efficiency.',
        },
      ]}
      questions={[
        {
          id: 'odd-q1',
          prompt:
            'For the SAME maximum pressure P_max and SAME heat rejection / heat addition in air-standard cycles, what is the correct efficiency order?',
          options: [
            'η_Otto > η_Dual > η_Diesel',
            'η_Diesel > η_Dual > η_Otto',
            'η_Dual > η_Otto > η_Diesel',
            'All three have equal efficiency',
          ],
          correctIndex: 1,
          explanation:
            'At fixed P_max and Q_in, Diesel operates at the largest compression ratio r_v, yielding higher mean heat-addition temperature and highest efficiency.',
          scenarioLabel: 'Verify Same P_max Constraint',
          scenarioParams: { mode: 'samePeakPressure', compressionRatio: 8, qInKjKg: 900 },
        },
      ]}
      references={[
        {
          citation: 'P. K. Nag, Engineering Thermodynamics (GATE Standard Reference)',
          detail: 'Chapter 12: Gas Power Cycles — Comparison of Otto, Diesel, and Dual Cycles.',
        },
      ]}
      validationSummary="Verified efficiency order reversal between same-r_v and same-P_max constraints in Vitest."
    />
  );
}
