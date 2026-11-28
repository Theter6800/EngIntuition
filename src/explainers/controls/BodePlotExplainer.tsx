import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import type { PhysicsTone } from '@/components/ui/RegimeBadge';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { ToggleControl } from '@/components/ui/ToggleControl';
import { Plot2D } from '@/components/viz/Plot2D';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { computeBodeAndMargins } from '@/physics/controls/frequencyResponse';

interface BodeParams extends Record<string, number | boolean | string> {
  gain: number;
  numIntegrators: '0' | '1' | '2';
  pole1: number;
  pole2: number;
  enableLeadZero: boolean;
  leadZero: number;
  delaySec: number;
}

const SCHEMA: ParamSchema<BodeParams> = {
  gain: { type: 'number', default: 3.0, min: 0.2, max: 20.0, step: 0.2 },
  numIntegrators: { type: 'string', default: '1', options: ['0', '1', '2'] },
  pole1: { type: 'number', default: -1.0, min: -10.0, max: -0.2, step: 0.2 },
  pole2: { type: 'number', default: -2.0, min: -15.0, max: -0.2, step: 0.2 },
  enableLeadZero: { type: 'boolean', default: false },
  leadZero: { type: 'number', default: -1.2, min: -8.0, max: -0.2, step: 0.2 },
  delaySec: { type: 'number', default: 0.0, min: 0.0, max: 0.5, step: 0.02 },
};

const PRESETS: ScenarioPreset<BodeParams>[] = [
  {
    id: 'type1-stable',
    label: 'Type-1 Stable (GM = 6 dB)',
    params: {
      gain: 3.0,
      numIntegrators: '1',
      pole1: -1.0,
      pole2: -2.0,
      enableLeadZero: false,
      delaySec: 0,
    },
  },
  {
    id: 'type1-unstable',
    label: 'Over-Gain Unstable (K = 10)',
    params: {
      gain: 10.0,
      numIntegrators: '1',
      pole1: -1.0,
      pole2: -2.0,
      enableLeadZero: false,
      delaySec: 0,
    },
  },
  {
    id: 'lead-comp',
    label: 'Lead Zero Stabilized',
    params: {
      gain: 10.0,
      numIntegrators: '1',
      pole1: -1.0,
      pole2: -2.0,
      enableLeadZero: true,
      leadZero: -1.4,
      delaySec: 0,
    },
  },
  {
    id: 'delay-erosion',
    label: 'Time-Delay Phase Erosion',
    params: {
      gain: 3.0,
      numIntegrators: '1',
      pole1: -1.0,
      pole2: -2.0,
      enableLeadZero: false,
      delaySec: 0.3,
    },
  },
];

export function BodePlotExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const numIntegrators = Number(params.numIntegrators) as 0 | 1 | 2;

  const bode = useMemo(
    () =>
      computeBodeAndMargins(
        {
          gain: params.gain,
          numIntegrators,
          realPoles: [params.pole1, params.pole2],
          realZeros: params.enableLeadZero ? [params.leadZero] : [],
          delaySec: params.delaySec,
        },
        0.05,
        80,
        240,
      ),
    [
      numIntegrators,
      params.delaySec,
      params.enableLeadZero,
      params.gain,
      params.leadZero,
      params.pole1,
      params.pole2,
    ],
  );

  const magSeries = bode.points.map((p) => ({ x: p.omega, y: p.magDb }));
  const phaseSeries = bode.points.map((p) => ({ x: p.omega, y: p.phaseDeg }));

  const hintTone: Record<string, PhysicsTone> = {
    stable: 'expansion',
    marginal: 'shock',
    unstable: 'critical',
    indeterminate: 'neutral',
  };

  const regimeLabel =
    bode.closedLoopStableHint === 'stable'
      ? `Closed-Loop Stable (PM = ${bode.phaseMarginDeg !== null ? bode.phaseMarginDeg.toFixed(1) + '°' : '∞'}, GM = ${bode.gainMarginDb !== null ? bode.gainMarginDb.toFixed(1) + ' dB' : '∞'})`
      : bode.closedLoopStableHint === 'unstable'
        ? `Closed-Loop Unstable (PM = ${bode.phaseMarginDeg?.toFixed(1) ?? '—'}°)`
        : 'Marginally Stable / Boundary';

  const zeroLatex = params.enableLeadZero ? `(s + ${Math.abs(params.leadZero).toFixed(1)})` : '';
  const delayLatex = params.delaySec > 0 ? `e^{-${params.delaySec.toFixed(2)}s}` : '';
  const sPowLatex = numIntegrators === 0 ? '' : numIntegrators === 1 ? 's' : 's^2';

  return (
    <ExplainerShell
      subjectId="control-systems"
      subjectTitle="Control Systems"
      title="Bode Plots & Stability Margins"
      tagline="Shape open-loop magnitude and unwrapped phase across decades of frequency—and see how pure time delay erodes phase margin."
      regime={{
        label: regimeLabel,
        tone: hintTone[bode.closedLoopStableHint] ?? 'signal',
        pulse: bode.closedLoopStableHint === 'unstable',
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
            label="Open-Loop Gain"
            symbol="K"
            value={params.gain}
            min={0.2}
            max={20.0}
            step={0.2}
            description="Shifts magnitude up/down uniformly by 20 log₁₀(K) dB without changing phase."
            onChange={(v) => setParam('gain', v)}
          />
          <SegmentedControl
            label="Integrators at Origin (1/sᵐ)"
            value={params.numIntegrators}
            options={[
              { value: '0', label: 'Type 0 (m=0)' },
              { value: '1', label: 'Type 1 (1/s)' },
              { value: '2', label: 'Type 2 (1/s²)' },
            ]}
            onChange={(v) => setParam('numIntegrators', v)}
          />
          <ParameterSlider
            label="Real Pole 1"
            symbol="p₁"
            value={params.pole1}
            min={-10}
            max={-0.2}
            step={0.2}
            unit="rad/s"
            precision={1}
            onChange={(v) => setParam('pole1', v)}
          />
          <ParameterSlider
            label="Real Pole 2"
            symbol="p₂"
            value={params.pole2}
            min={-15}
            max={-0.2}
            step={0.2}
            unit="rad/s"
            precision={1}
            onChange={(v) => setParam('pole2', v)}
          />
          <ToggleControl
            label="Add Lead Compensator Zero"
            checked={params.enableLeadZero}
            onChange={(v) => setParam('enableLeadZero', v)}
            description="Adds +20 dB/dec magnitude boost and up to +90° phase lead."
          />
          {params.enableLeadZero && (
            <ParameterSlider
              label="Zero Location"
              symbol="z₁"
              value={params.leadZero}
              min={-8}
              max={-0.2}
              step={0.2}
              unit="rad/s"
              precision={1}
              onChange={(v) => setParam('leadZero', v)}
            />
          )}
          <ParameterSlider
            label="Transport / Time Delay"
            symbol="Td"
            value={params.delaySec}
            min={0}
            max={0.5}
            step={0.02}
            unit="s"
            precision={2}
            description="Leaves magnitude |e^(−jωTd)| = 1 unchanged while subtracting ω·Td radians of phase!"
            onChange={(v) => setParam('delaySec', v)}
          />
        </>
      }
      primaryViz={
        <Plot2D
          title="Bode Magnitude |L(jω)| [dB]"
          xLabel="Frequency ω [rad/s] (log scale)"
          yLabel="Magnitude [dB]"
          xScale="log"
          xDomain={[0.05, 80]}
          series={[
            { id: 'mag', label: '|L(jω)| dB', points: magSeries, color: 'var(--phys-signal)' },
          ]}
          referenceLines={[
            { axis: 'y', value: 0, label: '0 dB (|L|=1)', color: 'var(--phys-expansion)' },
            ...(bode.gainCrossoverRadS !== null
              ? [
                  {
                    axis: 'x' as const,
                    value: bode.gainCrossoverRadS,
                    label: `ω_gc`,
                    color: 'var(--phys-expansion)',
                  },
                ]
              : []),
            ...(bode.phaseCrossoverRadS !== null
              ? [
                  {
                    axis: 'x' as const,
                    value: bode.phaseCrossoverRadS,
                    label: `ω_pc`,
                    color: 'var(--phys-shock)',
                  },
                ]
              : []),
          ]}
          markers={[
            ...(bode.gainCrossoverRadS !== null
              ? [
                  {
                    x: bode.gainCrossoverRadS,
                    y: 0,
                    label: `ω_gc=${bode.gainCrossoverRadS.toFixed(2)}`,
                    color: 'var(--phys-expansion)',
                  },
                ]
              : []),
            ...(bode.phaseCrossoverRadS !== null && bode.gainMarginDb !== null
              ? [
                  {
                    x: bode.phaseCrossoverRadS,
                    y: -bode.gainMarginDb,
                    label: `GM=${bode.gainMarginDb.toFixed(1)}dB`,
                    color: 'var(--phys-shock)',
                  },
                ]
              : []),
          ]}
          height={235}
        />
      }
      secondaryViz={
        <Plot2D
          title="Bode Phase ∠L(jω) [deg, unwrapped]"
          xLabel="Frequency ω [rad/s] (log scale)"
          yLabel="Phase [deg]"
          xScale="log"
          xDomain={[0.05, 80]}
          series={[
            { id: 'phase', label: '∠L(jω)', points: phaseSeries, color: 'var(--phys-theory)' },
          ]}
          referenceLines={[
            {
              axis: 'y',
              value: -180,
              label: '−180° Stability Limit',
              color: 'var(--phys-critical)',
            },
            ...(bode.gainCrossoverRadS !== null
              ? [
                  {
                    axis: 'x' as const,
                    value: bode.gainCrossoverRadS,
                    color: 'var(--phys-expansion)',
                  },
                ]
              : []),
            ...(bode.phaseCrossoverRadS !== null
              ? [{ axis: 'x' as const, value: bode.phaseCrossoverRadS, color: 'var(--phys-shock)' }]
              : []),
          ]}
          markers={[
            ...(bode.gainCrossoverRadS !== null && bode.phaseMarginDeg !== null
              ? [
                  {
                    x: bode.gainCrossoverRadS,
                    y: bode.phaseMarginDeg - 180,
                    label: `PM=${bode.phaseMarginDeg.toFixed(1)}°`,
                    color: 'var(--phys-expansion)',
                  },
                ]
              : []),
            ...(bode.phaseCrossoverRadS !== null
              ? [
                  {
                    x: bode.phaseCrossoverRadS,
                    y: -180,
                    label: `ω_pc=${bode.phaseCrossoverRadS.toFixed(2)}`,
                    color: 'var(--phys-shock)',
                  },
                ]
              : []),
          ]}
          height={225}
        />
      }
      telemetry={[
        {
          label: 'Phase Margin',
          symbol: 'PM',
          value: bode.phaseMarginDeg !== null ? bode.phaseMarginDeg.toFixed(1) : '∞',
          unit: bode.phaseMarginDeg !== null ? 'deg' : undefined,
          tone:
            bode.phaseMarginDeg !== null && bode.phaseMarginDeg < 0
              ? 'critical'
              : bode.phaseMarginDeg !== null && bode.phaseMarginDeg < 30
                ? 'shock'
                : 'expansion',
        },
        {
          label: 'Gain Margin',
          symbol: 'GM',
          value: bode.gainMarginDb !== null ? bode.gainMarginDb.toFixed(2) : '∞',
          unit: bode.gainMarginDb !== null ? 'dB' : undefined,
          tone: bode.gainMarginDb !== null && bode.gainMarginDb < 0 ? 'critical' : 'signal',
          sublabel:
            bode.gainMarginLinear !== null && Number.isFinite(bode.gainMarginLinear)
              ? `×${bode.gainMarginLinear.toFixed(2)} linear`
              : undefined,
        },
        {
          label: 'Gain Crossover',
          symbol: 'ω_gc',
          value: bode.gainCrossoverRadS !== null ? bode.gainCrossoverRadS.toFixed(3) : 'None',
          unit: bode.gainCrossoverRadS !== null ? 'rad/s' : undefined,
        },
        {
          label: 'Phase Crossover',
          symbol: 'ω_pc',
          value: bode.phaseCrossoverRadS !== null ? bode.phaseCrossoverRadS.toFixed(3) : 'None',
          unit: bode.phaseCrossoverRadS !== null ? 'rad/s' : undefined,
        },
      ]}
      intuition={
        <>
          <p>
            Negative feedback turns unstable when a loop signal returns at{' '}
            <strong>180° phase lag with gain ≥ 1 (0 dB)</strong>—turning negative feedback into
            self-reinforcing positive feedback!
          </p>
          <p>
            <strong>Phase Margin (PM)</strong> measures how many degrees of phase lag remain at the
            0 dB crossover ω_gc before hitting −180°. <strong>Gain Margin (GM)</strong> measures how
            much extra gain (in dB) you can add before 0 dB reaches ω_pc. Notice why{' '}
            <strong>time delay Td</strong> is so dangerous: it leaves magnitude untouched while
            linearly eroding phase by −ω·Td!
          </p>
        </>
      }
      equations={[
        {
          title: 'Open-Loop Transfer Function',
          symbolicLatex: `L(s) = \\frac{${params.gain.toFixed(1)}\\,${zeroLatex}${delayLatex}}{${sPowLatex}(s + ${Math.abs(params.pole1).toFixed(1)})(s + ${Math.abs(params.pole2).toFixed(1)})}`,
        },
        {
          title: 'Stability Margin Definitions',
          symbolicLatex:
            '\\text{PM} = 180^\\circ + \\angle L(j\\omega_{gc}), \\qquad \\text{GM}_{\\text{dB}} = -20\\log_{10}|L(j\\omega_{pc})|',
          liveLatex: `\\text{PM} = ${bode.phaseMarginDeg !== null ? bode.phaseMarginDeg.toFixed(1) + '^\\circ' : '\\infty'}, \\qquad \\text{GM} = ${bode.gainMarginDb !== null ? bode.gainMarginDb.toFixed(2) + '\\text{ dB}' : '\\infty'}`,
        },
      ]}
      derivations={[
        {
          title: 'Logarithmic Factorization of Magnitude & Phase',
          explanation:
            'Evaluating L(jω) in dB converts multiplication/division into simple addition/subtraction of straight-line asymptotes: each integrator contributes −20 dB/dec, each real pole bends slope by −20 dB/dec at |p|, and each zero bends +20 dB/dec.',
          latex:
            '20\\log_{10}|L(j\\omega)| = 20\\log_{10}K + \\sum 20\\log_{10}|j\\omega - z_i| - \\sum 20\\log_{10}|j\\omega - p_k|',
        },
      ]}
      assumptions={[
        {
          title: 'Minimum-Phase Open-Loop Stable Margin Interpretation',
          detail:
            'Positive GM & PM imply closed-loop stability when L(s) has no RHP poles (P = 0).',
          breaksWhen:
            'If the open-loop plant has RHP poles (P > 0) or non-monotonic crossings, you must use the full Nyquist criterion.',
        },
      ]}
      applications={[
        {
          title: 'Flight Control Law Robustness Specs',
          domain: 'Aerospace GNC',
          description:
            'MIL-DTL-9490 typically requires ≥ 6 dB Gain Margin and ≥ 45° Phase Margin across all flight conditions and actuator delays.',
        },
      ]}
      questions={[
        {
          id: 'bode-q1',
          prompt:
            'For L(s) = K / (s(s+1)(s+2)), what is the exact phase crossover frequency ω_pc and critical gain K_crit?',
          options: [
            'ω_pc = 1 rad/s, K_crit = 2',
            'ω_pc = √2 ≈ 1.414 rad/s, K_crit = 6',
            'ω_pc = 2 rad/s, K_crit = 4',
            'ω_pc = 3 rad/s, K_crit = 12',
          ],
          correctIndex: 1,
          explanation:
            'Phase hits −180° when arctan(ω) + arctan(ω/2) = 90°, giving ω² = 2 (ω_pc = √2) and |L(j√2)| = K/6, so GM = 0 dB at K = 6.',
          scenarioLabel: 'Load Type-1 Stable',
          scenarioParams: { gain: 3, numIntegrators: '1', pole1: -1, pole2: -2, delaySec: 0 },
        },
      ]}
      references={[
        {
          citation: 'Katsuhiko Ogata, Modern Control Engineering (5th ed.)',
          detail: 'Chapter 7: Frequency-Response Analysis, Bode diagrams, and relative stability.',
        },
      ]}
      validationSummary="Verified analytical crossover ω_pc = √2 rad/s and GM = 2.0 (6.02 dB) at K=3 for K/(s(s+1)(s+2)) in Vitest."
    />
  );
}
