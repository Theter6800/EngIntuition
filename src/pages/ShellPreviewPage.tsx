import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { ToggleControl } from '@/components/ui/ToggleControl';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';

interface ShellPreviewParams extends Record<string, number | boolean | string> {
  damping: number;
  omegaN: number;
  showEnvelope: boolean;
  mode: 'step' | 'envelope';
}

const PREVIEW_SCHEMA: ParamSchema<ShellPreviewParams> = {
  damping: { type: 'number', default: 0.25, min: 0.05, max: 1.5, step: 0.05 },
  omegaN: { type: 'number', default: 3.0, min: 1.0, max: 8.0, step: 0.25 },
  showEnvelope: { type: 'boolean', default: true },
  mode: { type: 'string', default: 'step', options: ['step', 'envelope'] },
};

const PREVIEW_PRESETS: ScenarioPreset<ShellPreviewParams>[] = [
  {
    id: 'underdamped',
    label: 'Underdamped (ζ = 0.25)',
    params: { damping: 0.25, omegaN: 3.0 },
  },
  {
    id: 'critical',
    label: 'Critically Damped (ζ = 1.0)',
    params: { damping: 1.0, omegaN: 3.0 },
  },
  {
    id: 'fast',
    label: 'High-Bandwidth (ωn = 6)',
    params: { damping: 0.45, omegaN: 6.0 },
  },
];

export function ShellPreviewPage() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({
      schema: PREVIEW_SCHEMA,
      presets: PREVIEW_PRESETS,
    });

  const curves = useMemo(() => {
    const zeta = params.damping;
    const wn = params.omegaN;
    const pts = [];
    const envUpper = [];
    const tMax = 4;
    for (let i = 0; i <= 160; i += 1) {
      const t = (i / 160) * tMax;
      let y = 1;
      if (zeta < 1) {
        const wd = wn * Math.sqrt(1 - zeta * zeta);
        const phi = Math.atan2(Math.sqrt(1 - zeta * zeta), zeta);
        y = 1 - (Math.exp(-zeta * wn * t) / Math.sqrt(1 - zeta * zeta)) * Math.sin(wd * t + phi);
      } else if (Math.abs(zeta - 1) < 1e-6) {
        y = 1 - Math.exp(-wn * t) * (1 + wn * t);
      } else {
        const s1 = -zeta * wn + wn * Math.sqrt(zeta * zeta - 1);
        const s2 = -zeta * wn - wn * Math.sqrt(zeta * zeta - 1);
        y = 1 + (s2 * Math.exp(s1 * t) - s1 * Math.exp(s2 * t)) / (s1 - s2);
      }
      pts.push({ x: t, y });
      envUpper.push({ x: t, y: 1 + Math.exp(-zeta * wn * t) });
    }
    return { pts, envUpper };
  }, [params.damping, params.omegaN]);

  const regime =
    params.damping < 1
      ? { label: 'Underdamped', tone: 'signal' as const }
      : Math.abs(params.damping - 1) < 0.03
        ? { label: 'Critically Damped', tone: 'expansion' as const }
        : { label: 'Overdamped', tone: 'shock' as const };

  const series = [
    { id: 'response', label: 'y(t)', points: curves.pts, color: 'var(--phys-signal)' },
    ...(params.showEnvelope || params.mode === 'envelope'
      ? [
          {
            id: 'env',
            label: 'Decay Envelope',
            points: curves.envUpper,
            color: 'var(--phys-theory)',
            dashed: true,
          },
        ]
      : []),
  ];

  const peakPt = curves.pts.reduce((best, p) => (p.y > best.y ? p : best), curves.pts[0]);

  return (
    <ExplainerShell
      subjectId="control-systems"
      subjectTitle="Control Systems"
      title="Explainer Shell Architecture Preview"
      tagline="Phase 1 integration preview verifying URL-synced sliders, SvgStage, Plot2D, KaTeX, and PracticeQuiz."
      regime={regime}
      presets={PREVIEW_PRESETS}
      activePresetId={activePresetId}
      isDefault={isDefault}
      onSelectPreset={applyPreset}
      onReset={reset}
      onLoadScenario={setParams}
      controls={
        <>
          <ParameterSlider
            label="Damping Ratio"
            symbol="ζ"
            value={params.damping}
            min={0.05}
            max={1.5}
            step={0.05}
            onChange={(v) => setParam('damping', v)}
          />
          <ParameterSlider
            label="Natural Frequency"
            symbol="ωn"
            value={params.omegaN}
            min={1.0}
            max={8.0}
            step={0.25}
            unit="rad/s"
            onChange={(v) => setParam('omegaN', v)}
          />
          <SegmentedControl
            label="Overlay Mode"
            value={params.mode}
            options={[
              { value: 'step', label: 'Step Focus' },
              { value: 'envelope', label: 'Envelope Focus' },
            ]}
            onChange={(v) => setParam('mode', v)}
          />
          <ToggleControl
            label="Show Exponential Envelope"
            checked={params.showEnvelope}
            onChange={(v) => setParam('showEnvelope', v)}
            badge="Visual Aid"
            description="Overlays 1 + exp(−ζωn t) to illustrate how damping controls decay rate."
          />
        </>
      }
      primaryViz={
        <SvgStage viewBox="0 0 560 150" ariaLabel="Oscillator schematic preview">
          <line x1="40" y1="75" x2="170" y2="75" stroke="var(--border-strong)" strokeWidth="3" />
          <rect
            x={210 + (peakPt.y - 1) * 40}
            y="45"
            width="80"
            height="60"
            rx="8"
            fill="var(--bg-elevated)"
            stroke="var(--phys-signal)"
            strokeWidth="2.5"
          />
          <line
            x1="310"
            y1="75"
            x2="470"
            y2="75"
            stroke="var(--phys-expansion)"
            strokeWidth="2.5"
            markerEnd="url(#arrow-expansion)"
          />
          <text x="40" y="30" fill="var(--text-secondary)" fontSize="12" fontFamily="monospace">
            Shell Primitive Check • ζ={params.damping.toFixed(2)} • ωn={params.omegaN.toFixed(2)}
          </text>
        </SvgStage>
      }
      secondaryViz={
        <Plot2D
          title="Unit Step Response"
          xLabel="Time t [s]"
          yLabel="Amplitude y(t)"
          series={series}
          referenceLines={[
            { axis: 'y', value: 1, label: 'Setpoint', color: 'var(--phys-expansion)' },
          ]}
          markers={[{ x: peakPt.x, y: peakPt.y, label: `Peak ${peakPt.y.toFixed(2)}` }]}
          xDomain={[0, 4]}
        />
      }
      telemetry={[
        { label: 'Damping Ratio', symbol: 'ζ', value: params.damping.toFixed(2), tone: 'signal' },
        { label: 'Natural Freq', symbol: 'ωn', value: params.omegaN.toFixed(2), unit: 'rad/s' },
        {
          label: 'Peak Value',
          symbol: 'y_max',
          value: peakPt.y.toFixed(3),
          tone: peakPt.y > 1.2 ? 'shock' : 'expansion',
        },
        { label: 'Peak Time', symbol: 't_p', value: peakPt.x.toFixed(2), unit: 's' },
      ]}
      intuition={
        <p>
          This preview route verifies the complete <code>ExplainerShell</code> stack before the 15
          domain-specific physics modules begin in Phase 2. Try dragging sliders and clicking{' '}
          <strong>Share State</strong>—all non-default parameters sync directly to the URL query
          string.
        </p>
      }
      equations={[
        {
          title: 'Canonical Second-Order Transfer Function',
          symbolicLatex: 'G(s) = \\frac{\\omega_n^2}{s^2 + 2\\zeta\\omega_n s + \\omega_n^2}',
          liveLatex: `G(s) = \\frac{${(params.omegaN * params.omegaN).toFixed(2)}}{s^2 + ${(2 * params.damping * params.omegaN).toFixed(2)}s + ${(params.omegaN * params.omegaN).toFixed(2)}}`,
        },
      ]}
      derivations={[
        {
          title: 'Characteristic Roots',
          explanation:
            'Setting the denominator polynomial to zero determines pole locations in the s-plane.',
          latex: 's_{1,2} = -\\zeta\\omega_n \\pm \\omega_n\\sqrt{\\zeta^2 - 1}',
        },
      ]}
      assumptions={[
        {
          title: 'Linear Time-Invariant System',
          detail: 'Assumes constant parameters and no actuator saturation.',
          breaksWhen: 'Physical actuators hit rate or amplitude limits.',
        },
      ]}
      applications={[
        {
          title: 'Framework Smoke Verification',
          domain: 'Architecture',
          description:
            'Confirms mobile/desktop responsive layout, KaTeX, Canvas DPR scaling, and URL persistence.',
        },
      ]}
      questions={[
        {
          id: 'preview-q1',
          prompt:
            'Which damping ratio eliminates oscillatory overshoot while remaining as fast as possible without oscillation?',
          options: ['ζ = 0.0', 'ζ = 0.25', 'ζ = 1.0', 'ζ = 2.0'],
          correctIndex: 2,
          explanation:
            'Critical damping (ζ = 1.0) places repeated real poles at −ωn, eliminating overshoot without sluggish overdamped drag.',
          scenarioLabel: 'Load ζ = 1.0',
          scenarioParams: { damping: 1.0, omegaN: 3.0 },
        },
      ]}
      references={[
        {
          citation: 'Ogata, Modern Control Engineering (5th ed.)',
          detail: 'Chapter 5: Transient and Steady-State Response Analyses.',
        },
      ]}
      validationSummary="Phase 1 UI & numerical core smoke verification."
    />
  );
}
