import { useCallback, useEffect, useMemo, useState } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { ToggleControl } from '@/components/ui/ToggleControl';
import { InteractiveCanvas, type CanvasDrawContext } from '@/components/viz/InteractiveCanvas';
import { Plot2D } from '@/components/viz/Plot2D';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveFourierSeries, type FourierWaveformId } from '@/physics/math/fourierSeries';

interface FourierParams extends Record<string, number | boolean | string> {
  waveform: FourierWaveformId;
  harmonicsN: number;
  plotMode: 'waveform' | 'spectrum';
  animatePhasors: boolean;
}

const SCHEMA: ParamSchema<FourierParams> = {
  waveform: {
    type: 'string',
    default: 'square',
    options: ['square', 'sawtooth', 'triangle', 'rectified'],
  },
  harmonicsN: { type: 'number', default: 7, min: 1, max: 45, step: 1 },
  plotMode: { type: 'string', default: 'waveform', options: ['waveform', 'spectrum'] },
  animatePhasors: { type: 'boolean', default: true },
};

const PRESETS: ScenarioPreset<FourierParams>[] = [
  { id: 'sq-3', label: 'Square (N = 3)', params: { waveform: 'square', harmonicsN: 3 } },
  {
    id: 'sq-gibbs',
    label: 'Square Gibbs Spike (N = 35)',
    params: { waveform: 'square', harmonicsN: 35 },
  },
  { id: 'saw-15', label: 'Sawtooth (N = 15)', params: { waveform: 'sawtooth', harmonicsN: 15 } },
  {
    id: 'tri-9',
    label: 'Triangle Fast Decay (N = 9)',
    params: { waveform: 'triangle', harmonicsN: 9 },
  },
  {
    id: 'rect-10',
    label: 'Rectified |sin| (N = 10)',
    params: { waveform: 'rectified', harmonicsN: 10 },
  },
];

export function FourierSeriesExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const [theta0, setTheta0] = useState(0);

  useEffect(() => {
    if (!params.animatePhasors) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      setTheta0((a) => (a + dt * 1.4) % (2 * Math.PI));
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [params.animatePhasors]);

  const fourier = useMemo(
    () => solveFourierSeries(params.waveform, params.harmonicsN, 260),
    [params.harmonicsN, params.waveform],
  );

  // Rotating epicycle stack + wave trace canvas
  const drawEpicycles = useCallback(
    ({ ctx, width, height, palette }: CanvasDrawContext) => {
      ctx.fillStyle = palette.bgCanvas;
      ctx.fillRect(0, 0, width, height);

      const epiCenterX = Math.min(135, width * 0.24);
      const midY = height * 0.52;
      const yScale = height * 0.3;

      let cx = epiCenterX;
      let cy = midY - fourier.dcOffset * yScale;

      // Sum rotating harmonic phasors whose vertical projection reproduces DC + sum(a_n cos + b_n sin)
      for (const h of fourier.harmonics) {
        if (h.amplitude < 1e-4) continue;
        const rPx = h.amplitude * yScale;
        ctx.strokeStyle = palette.borderStrong;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy, rPx, 0, 2 * Math.PI);
        ctx.stroke();

        const angle = h.n * theta0;
        // Projection on Y axis: -(an*cos + bn*sin) since canvas +Y is downward
        const dx = h.an * Math.sin(angle) - h.bn * Math.cos(angle);
        const dy = -(h.an * Math.cos(angle) + h.bn * Math.sin(angle));
        const nx = cx + dx * yScale;
        const ny = cy + dy * yScale;

        ctx.strokeStyle = h.n === 1 ? palette.shock : palette.signal;
        ctx.lineWidth = h.n <= 3 ? 2 : 1.2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(nx, ny);
        ctx.stroke();

        cx = nx;
        cy = ny;
      }

      // Connector line from phasor tip to wave start
      const waveStartX = Math.max(epiCenterX + 105, width * 0.44);
      const waveW = width - waveStartX - 18;
      ctx.strokeStyle = palette.expansion;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(waveStartX, cy);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = palette.shock;
      ctx.beginPath();
      ctx.arc(cx, cy, 4.5, 0, 2 * Math.PI);
      ctx.fill();

      // Reconstructed wave moving rightward from phase theta0
      ctx.strokeStyle = palette.signal;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      const pts = 180;
      for (let i = 0; i <= pts; i += 1) {
        const frac = i / pts;
        const th = theta0 - frac * 2 * Math.PI;
        let val = fourier.dcOffset;
        for (const h of fourier.harmonics) {
          val += h.an * Math.cos(h.n * th) + h.bn * Math.sin(h.n * th);
        }
        const px = waveStartX + frac * waveW;
        const py = midY - val * yScale;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      ctx.fillStyle = palette.textMuted;
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.fillText(`Rotating Harmonics (N = ${fourier.maxHarmonicN}) → Wave Synthesis`, 12, 18);
    },
    [fourier, theta0],
  );

  return (
    <ExplainerShell
      subjectId="engineering-math"
      subjectTitle="Engineering Mathematics"
      title="Fourier Series & Gibbs Phenomenon"
      tagline="Stack rotating harmonic phasors to reconstruct non-sinusoidal signals—and see why discontinuous jumps preserve a ~9% Gibbs overshoot forever."
      regime={{
        label:
          fourier.gibbsOvershootPct > 1
            ? `N = ${fourier.maxHarmonicN} Harmonics • Gibbs Overshoot +${fourier.gibbsOvershootPct.toFixed(2)}%`
            : `N = ${fourier.maxHarmonicN} Harmonics • Smooth Continuous Convergence`,
        tone: fourier.gibbsOvershootPct > 1 ? 'shock' : 'expansion',
      }}
      presets={PRESETS}
      activePresetId={activePresetId}
      isDefault={isDefault}
      onSelectPreset={applyPreset}
      onReset={reset}
      onLoadScenario={setParams}
      controls={
        <>
          <SegmentedControl
            label="Target Periodic Waveform"
            value={params.waveform}
            options={[
              { value: 'square', label: 'Square' },
              { value: 'sawtooth', label: 'Sawtooth' },
              { value: 'triangle', label: 'Triangle' },
              { value: 'rectified', label: '|sin(θ)|' },
            ]}
            onChange={(v) => setParam('waveform', v)}
          />
          <ParameterSlider
            label="Harmonic Terms"
            symbol="N"
            value={params.harmonicsN}
            min={1}
            max={45}
            step={1}
            precision={0}
            onChange={(v) => setParam('harmonicsN', v)}
          />
          <SegmentedControl
            label="Secondary Plot"
            value={params.plotMode}
            options={[
              { value: 'waveform', label: 'Partial Sum vs. Exact' },
              { value: 'spectrum', label: 'Harmonic Spectrum |cn|' },
            ]}
            onChange={(v) => setParam('plotMode', v)}
          />
          <ToggleControl
            label="Animate Rotating Phasor Chain"
            checked={params.animatePhasors}
            onChange={(v) => setParam('animatePhasors', v)}
          />
        </>
      }
      primaryViz={
        <InteractiveCanvas
          height={240}
          ariaLabel="Rotating Fourier epicycle phasors tracing wave"
          draw={drawEpicycles}
        />
      }
      secondaryViz={
        params.plotMode === 'waveform' ? (
          <Plot2D
            title={`Partial Sum S_${fourier.maxHarmonicN}(θ) vs. Exact Target`}
            xLabel="Phase θ [rad]"
            yLabel="Amplitude [-]"
            series={[
              {
                id: 'approx',
                label: `Partial Sum (N=${fourier.maxHarmonicN})`,
                points: fourier.samples.map((s) => ({ x: s.theta, y: s.approx })),
                color: 'var(--phys-signal)',
              },
              {
                id: 'exact',
                label: 'Exact Target',
                points: fourier.samples.map((s) => ({ x: s.theta, y: s.exact })),
                color: 'var(--phys-expansion)',
                dashed: true,
              },
            ]}
            xDomain={[-Math.PI, Math.PI]}
            height={225}
          />
        ) : (
          <Plot2D
            title="Harmonic Amplitude Spectrum |c_n| vs. Harmonic Index n"
            xLabel="Harmonic Order n"
            yLabel="Amplitude |c_n|"
            series={[
              {
                id: 'spec',
                label: 'Harmonic Magnitude',
                points: fourier.harmonics.map((h) => ({ x: h.n, y: h.amplitude })),
                color: 'var(--phys-theory)',
              },
            ]}
            height={225}
          />
        )
      }
      telemetry={[
        { label: 'Harmonics N', symbol: 'N', value: String(fourier.maxHarmonicN), tone: 'signal' },
        {
          label: 'RMS Error',
          symbol: 'L² err',
          value: fourier.rmsError.toFixed(4),
          tone: 'expansion',
        },
        { label: 'Peak Partial Sum', symbol: 'max S_N', value: fourier.peakApprox.toFixed(4) },
        {
          label: 'Gibbs Overshoot',
          symbol: 'OS',
          value:
            fourier.gibbsOvershootPct > 0 ? `+${fourier.gibbsOvershootPct.toFixed(2)}%` : '0.00%',
          tone: fourier.gibbsOvershootPct > 1 ? 'shock' : 'expansion',
        },
      ]}
      intuition={
        <>
          <p>
            Smooth continuous waveforms like the <strong>Triangle wave</strong> have coefficients
            decaying rapidly as 1/n², so just 5–7 harmonics match the target closely.
          </p>
          <p>
            Discontinuous signals like the <strong>Square wave</strong> decay slowly as 1/n and
            exhibit the <strong>Wilbraham–Gibbs phenomenon</strong>: no matter how large N gets, the
            ringing spike next to the jump never drops below ~<strong>8.95%</strong> of the step
            height—it merely squeezes closer to the discontinuity!
          </p>
        </>
      }
      equations={[
        {
          title: 'Trigonometric Fourier Series',
          symbolicLatex:
            'S_N(\\theta) = \\frac{a_0}{2} + \\sum_{n=1}^{N}\\left(a_n\\cos n\\theta + b_n\\sin n\\theta\\right)',
        },
      ]}
      derivations={[
        {
          title: 'L² Orthogonality Projection',
          explanation:
            'Because sin(mθ) and cos(nθ) are mutually orthogonal over [−π, π], multiplying f(θ) by sin(nθ) and integrating isolates each harmonic coefficient uniquely.',
          latex: 'b_n = \\frac{1}{\\pi}\\int_{-\\pi}^{\\pi} f(\\theta)\\sin(n\\theta)\\,d\\theta',
        },
      ]}
      assumptions={[
        {
          title: 'Dirichlet Piecewise-Smooth Periodic Signal',
          detail: 'Converges to the midpoint ½(f(θ⁻)+f(θ⁺)) at jump discontinuities.',
          breaksWhen: 'Aperiodic signals require the continuous Fourier Transform instead.',
        },
      ]}
      applications={[
        {
          title: 'PWM Motor Drives & Structural Harmonic Analysis',
          domain: 'Controls & Vibrations',
          description:
            'Inverter square waves inject 3rd, 5th, and 7th harmonics that can excite mechanical resonances unless filtered.',
        },
      ]}
      questions={[
        {
          id: 'four-q1',
          prompt:
            'Why do Triangle wave Fourier coefficients decay much faster (1/n²) than Square wave coefficients (1/n)?',
          options: [
            'Triangle waves have higher frequency',
            'Triangle waves are continuous (jumps appear only in the derivative), requiring far less high-frequency energy',
            'Square waves have even harmonics only',
            'Triangle waves have zero RMS value',
          ],
          correctIndex: 1,
          explanation:
            'Smoother signals need weaker high-frequency terms: 1/n for jumps, 1/n² for continuous corner kinks, and exponential decay for analytic curves.',
          scenarioLabel: 'Compare Triangle N = 9',
          scenarioParams: { waveform: 'triangle', harmonicsN: 9 },
        },
      ]}
      references={[
        {
          citation: 'Erwin Kreyszig, Advanced Engineering Mathematics (10th ed.)',
          detail: 'Chapter 11: Fourier Analysis.',
        },
      ]}
      validationSummary="Verified triangle wave L² convergence and ~8.95% Wilbraham–Gibbs square overshoot in Vitest."
    />
  );
}
