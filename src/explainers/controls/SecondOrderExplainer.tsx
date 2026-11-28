import { useCallback, useEffect, useMemo, useState } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import type { PhysicsTone } from '@/components/ui/RegimeBadge';
import { ToggleControl } from '@/components/ui/ToggleControl';
import {
  InteractiveCanvas,
  type CanvasDrawContext,
  type CanvasPointerPos,
} from '@/components/viz/InteractiveCanvas';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { clampNumber } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { analyzeSecondOrderSystem, evaluateSecondOrderStep } from '@/physics/controls/secondOrder';

interface SecondOrderParams extends Record<string, number | boolean | string> {
  zeta: number;
  wn: number;
  animateMass: boolean;
}

const SCHEMA: ParamSchema<SecondOrderParams> = {
  zeta: { type: 'number', default: 0.25, min: 0.0, max: 2.0, step: 0.02 },
  wn: { type: 'number', default: 3.5, min: 0.5, max: 8.0, step: 0.1 },
  animateMass: { type: 'boolean', default: true },
};

const PRESETS: ScenarioPreset<SecondOrderParams>[] = [
  { id: 'undamped', label: 'Undamped (ζ = 0)', params: { zeta: 0.0, wn: 3.5 } },
  { id: 'underdamped', label: 'Underdamped (ζ = 0.25)', params: { zeta: 0.25, wn: 3.5 } },
  { id: 'optimal', label: 'Fast 5% Overshoot (ζ = 0.7)', params: { zeta: 0.7, wn: 4.0 } },
  { id: 'critical', label: 'Critically Damped (ζ = 1.0)', params: { zeta: 1.0, wn: 3.5 } },
  { id: 'overdamped', label: 'Overdamped (ζ = 1.6)', params: { zeta: 1.6, wn: 3.5 } },
];

const REGIME_META: Record<string, { label: string; tone: PhysicsTone }> = {
  undamped: { label: 'Undamped Sustained Oscillation (ζ = 0)', tone: 'critical' },
  underdamped: { label: 'Underdamped Oscillatory (0 < ζ < 1)', tone: 'signal' },
  critically_damped: {
    label: 'Critically Damped Fastest Non-Overshoot (ζ = 1)',
    tone: 'expansion',
  },
  overdamped: { label: 'Overdamped Sluggish Exponential (ζ > 1)', tone: 'shock' },
};

export function SecondOrderExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const [simTime, setSimTime] = useState(0.5);
  const [draggingPole, setDraggingPole] = useState(false);

  useEffect(() => {
    if (!params.animateMass) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      setSimTime((t) => (t + dt) % 6.0);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [params.animateMass]);

  const analysis = useMemo(
    () => analyzeSecondOrderSystem(params.zeta, params.wn, 1, 8, 240),
    [params.wn, params.zeta],
  );

  const liveY = useMemo(
    () => evaluateSecondOrderStep(simTime, params.zeta, params.wn, 1).y,
    [params.wn, params.zeta, simTime],
  );

  // s-plane bounds: Re in [-10, 2], Im in [-9, 9]
  const sBounds = useMemo(() => ({ reMin: -10, reMax: 2, imMin: -9, imMax: 9 }), []);

  const drawSPlane = useCallback(
    ({ ctx, width, height, palette }: CanvasDrawContext) => {
      const pad = 28;
      const pw = width - 2 * pad;
      const ph = height - 2 * pad;
      const toPx = (re: number, im: number) => ({
        x: pad + ((re - sBounds.reMin) / (sBounds.reMax - sBounds.reMin)) * pw,
        y: pad + (1 - (im - sBounds.imMin) / (sBounds.imMax - sBounds.imMin)) * ph,
      });

      ctx.fillStyle = palette.bgCanvas;
      ctx.fillRect(0, 0, width, height);

      // RHP instability shade
      const origin = toPx(0, 0);
      ctx.fillStyle = 'rgba(239, 68, 68, 0.08)';
      ctx.fillRect(origin.x, pad, pad + pw - origin.x, ph);

      // Axes
      ctx.strokeStyle = palette.borderStrong;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(pad, origin.y);
      ctx.lineTo(pad + pw, origin.y);
      ctx.moveTo(origin.x, pad);
      ctx.lineTo(origin.x, pad + ph);
      ctx.stroke();

      // Constant wn circle in LHP
      const rPxX = (params.wn / (sBounds.reMax - sBounds.reMin)) * pw;
      const rPxY = (params.wn / (sBounds.imMax - sBounds.imMin)) * ph;
      ctx.strokeStyle = palette.borderSubtle;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.ellipse(origin.x, origin.y, rPxX, rPxY, 0, Math.PI / 2, (3 * Math.PI) / 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw poles as bold X markers
      for (const pole of analysis.poles) {
        const p = toPx(pole.re, pole.im);
        ctx.strokeStyle = palette.shock;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(p.x - 6, p.y - 6);
        ctx.lineTo(p.x + 6, p.y + 6);
        ctx.moveTo(p.x - 6, p.y + 6);
        ctx.lineTo(p.x + 6, p.y - 6);
        ctx.stroke();

        // Radial vector from origin
        ctx.strokeStyle = palette.signal;
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(origin.x, origin.y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.fillStyle = palette.textMuted;
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.fillText('Drag pole in LHP!', pad + 6, pad + 14);
      ctx.fillText('jω', origin.x + 5, pad + 12);
      ctx.fillText('σ', pad + pw - 14, origin.y - 6);
      ctx.fillStyle = palette.critical;
      ctx.fillText('RHP', origin.x + 6, pad + ph - 8);
    },
    [analysis.poles, params.wn, sBounds],
  );

  const updateFromPointer = useCallback(
    (pos: CanvasPointerPos) => {
      const pad = 28;
      const pw = Math.max(10, pos.width - 2 * pad);
      const ph = Math.max(10, pos.height - 2 * pad);
      const re = sBounds.reMin + ((pos.x - pad) / pw) * (sBounds.reMax - sBounds.reMin);
      const im = sBounds.imMin + (1 - (pos.y - pad) / ph) * (sBounds.imMax - sBounds.imMin);

      const sigma = Math.min(0, re);
      const wn = clampNumber(Math.hypot(sigma, im), 0.5, 8.0);
      const zeta = clampNumber(-sigma / Math.max(0.1, wn), 0, 1.0);
      setParams({
        zeta: Number(zeta.toFixed(2)),
        wn: Number(wn.toFixed(1)),
      });
    },
    [sBounds, setParams],
  );

  // Spring coil SVG path helper
  const massCenterX = 180 + liveY * 72;
  const springEnd = massCenterX - 30;
  const coils = 7;
  const springPts = [`M 30 95`];
  for (let i = 1; i <= coils; i += 1) {
    const x = 30 + (i / (coils + 1)) * (springEnd - 30);
    const y = i % 2 === 0 ? 80 : 110;
    springPts.push(`L ${x.toFixed(1)} ${y}`);
  }
  springPts.push(`L ${springEnd.toFixed(1)} 95`);

  const stepSeries = analysis.trajectory.map((p) => ({ x: p.t, y: p.y }));
  const regimeInfo = REGIME_META[analysis.regime];

  return (
    <ExplainerShell
      subjectId="control-systems"
      subjectTitle="Control Systems"
      title="Second-Order System Response & Damping"
      tagline="Drag poles directly in the s-plane and watch damping ratio ζ and natural frequency ωn reshape overshoot, settling time, and physical spring motion."
      regime={regimeInfo}
      presets={PRESETS}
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
            value={params.zeta}
            min={0.0}
            max={2.0}
            step={0.02}
            description="ζ < 1: oscillatory; ζ = 1: critical; ζ > 1: sluggish overdamped."
            onChange={(v) => setParam('zeta', v)}
          />
          <ParameterSlider
            label="Undamped Natural Frequency"
            symbol="ωn"
            value={params.wn}
            min={0.5}
            max={8.0}
            step={0.1}
            unit="rad/s"
            precision={1}
            onChange={(v) => setParam('wn', v)}
          />
          <ToggleControl
            label="Animate Mass–Spring–Damper"
            checked={params.animateMass}
            onChange={(v) => setParam('animateMass', v)}
            description="Plays live unit-step displacement y(t) on the mechanical oscillator."
          />
        </>
      }
      primaryViz={
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <div
              className="mb-1.5 font-mono text-[11px] uppercase tracking-wider"
              style={{ color: 'var(--text-muted)' }}
            >
              Interactive s-Plane (Drag Poles)
            </div>
            <InteractiveCanvas
              height={220}
              ariaLabel="Interactive s-plane pole plot"
              draw={drawSPlane}
              onPointerDown={(pos) => {
                setDraggingPole(true);
                updateFromPointer(pos);
              }}
              onPointerMove={(pos) => {
                if (draggingPole) updateFromPointer(pos);
              }}
              onPointerUp={() => setDraggingPole(false)}
              onPointerLeave={() => setDraggingPole(false)}
            />
          </div>

          <div>
            <div
              className="mb-1.5 font-mono text-[11px] uppercase tracking-wider"
              style={{ color: 'var(--text-muted)' }}
            >
              Physical Mass–Spring–Damper (t = {simTime.toFixed(1)} s)
            </div>
            <SvgStage viewBox="0 0 360 190" ariaLabel="Mass spring damper physical analogy">
              {/* Wall */}
              <rect x="14" y="35" width="16" height="120" fill="var(--border-strong)" />
              {/* Spring */}
              <path
                d={springPts.join(' ')}
                fill="none"
                stroke="var(--phys-signal)"
                strokeWidth="2.4"
              />
              {/* Equilibrium dashed line (y = 1.0) */}
              <line
                x1={180 + 72}
                y1="28"
                x2={180 + 72}
                y2="165"
                stroke="var(--phys-expansion)"
                strokeDasharray="4 4"
                strokeWidth="1.5"
              />
              {/* Mass block */}
              <rect
                x={massCenterX - 30}
                y="65"
                width="60"
                height="60"
                rx="8"
                fill="var(--bg-elevated)"
                stroke="var(--phys-shock)"
                strokeWidth="2.5"
              />
              <text
                x={massCenterX}
                y="99"
                textAnchor="middle"
                fill="var(--text-primary)"
                fontSize="13"
                fontFamily="monospace"
                fontWeight="600"
              >
                m
              </text>
              <text
                x={180 + 72}
                y="20"
                textAnchor="middle"
                fill="var(--phys-expansion)"
                fontSize="10"
                fontFamily="monospace"
              >
                Setpoint y=1.0
              </text>
              <text
                x="20"
                y="176"
                fill="var(--text-secondary)"
                fontSize="11"
                fontFamily="monospace"
              >
                y(t) = {liveY.toFixed(3)}
              </text>
            </SvgStage>
          </div>
        </div>
      }
      secondaryViz={
        <Plot2D
          title="Unit Step Response y(t)"
          xLabel="Time t [s]"
          yLabel="Output y(t) [-]"
          series={[{ id: 'step', label: 'y(t)', points: stepSeries, color: 'var(--phys-signal)' }]}
          referenceLines={[
            { axis: 'y', value: 1.0, label: 'Target (1.0)', color: 'var(--phys-expansion)' },
            { axis: 'y', value: 1.02, color: 'var(--border-strong)' },
            { axis: 'y', value: 0.98, color: 'var(--border-strong)' },
          ]}
          markers={
            analysis.peakTimeS !== null && analysis.peakTimeS <= 8
              ? [
                  {
                    x: analysis.peakTimeS,
                    y: 1 + analysis.overshootPct / 100,
                    label: `Peak +${analysis.overshootPct.toFixed(1)}%`,
                    color: 'var(--phys-shock)',
                  },
                ]
              : []
          }
          xDomain={[0, 8]}
        />
      }
      telemetry={[
        {
          label: 'Max Overshoot',
          symbol: '%OS',
          value: analysis.overshootPct.toFixed(1),
          unit: '%',
          tone: analysis.overshootPct > 25 ? 'shock' : 'expansion',
        },
        {
          label: 'Peak Time',
          symbol: 't_p',
          value: analysis.peakTimeS !== null ? analysis.peakTimeS.toFixed(2) : 'None',
          unit: analysis.peakTimeS !== null ? 's' : undefined,
        },
        {
          label: '2% Settling Time',
          symbol: 't_s',
          value: analysis.settlingTime2PctS !== null ? analysis.settlingTime2PctS.toFixed(2) : '∞',
          unit: analysis.settlingTime2PctS !== null ? 's' : undefined,
          tone: 'signal',
          sublabel:
            params.zeta > 0
              ? `≈ 4/(ζωn) = ${(4 / (params.zeta * params.wn)).toFixed(2)}s`
              : 'Never settles',
        },
        {
          label: 'Poles s₁,₂',
          symbol: 'σ±jωd',
          value:
            analysis.wd !== null
              ? `${analysis.poles[0].re.toFixed(2)}±j${analysis.wd.toFixed(2)}`
              : `${analysis.poles[0].re.toFixed(2)}, ${analysis.poles[1].re.toFixed(2)}`,
          tone: 'theory',
        },
      ]}
      intuition={
        <>
          <p>
            Every pole coordinate in the s-plane maps directly to time-domain behavior: horizontal
            distance into the left-half plane <strong>σ = −ζωn</strong> sets exponential decay speed
            (settling time t_s ≈ 4/|σ|), while vertical height <strong>ωd = ωn√(1−ζ²)</strong> sets
            ringing frequency.
          </p>
          <p>
            The angle from the negative real axis obeys <strong>cos θ = ζ</strong>, meaning all
            poles along a fixed diagonal ray share the exact same percent overshoot!
          </p>
        </>
      }
      equations={[
        {
          title: 'Canonical Second-Order Plant',
          symbolicLatex: 'G(s) = \\frac{\\omega_n^2}{s^2 + 2\\zeta\\omega_n s + \\omega_n^2}',
          liveLatex: `G(s) = \\frac{${(params.wn * params.wn).toFixed(2)}}{s^2 + ${(2 * params.zeta * params.wn).toFixed(2)}s + ${(params.wn * params.wn).toFixed(2)}}`,
        },
        {
          title: 'Percent Overshoot & Peak Time (0 ≤ ζ < 1)',
          symbolicLatex:
            'M_p = e^{-\\frac{\\pi\\zeta}{\\sqrt{1-\\zeta^2}}} \\times 100\\%, \\qquad t_p = \\frac{\\pi}{\\omega_n\\sqrt{1-\\zeta^2}}',
          liveLatex: `M_p = ${analysis.overshootPct.toFixed(2)}\\%, \\qquad t_p = ${analysis.peakTimeS !== null ? analysis.peakTimeS.toFixed(3) + '\\text{ s}' : '\\text{None }(\\zeta \\ge 1)'}`,
        },
      ]}
      derivations={[
        {
          title: 'Inverse Laplace of Step Response',
          explanation:
            'Multiply G(s) by 1/s, complete the square in the denominator as (s + ζωn)² + ωd², and take the inverse Laplace transform to obtain the exponentially damped sinusoid.',
          latex:
            'y(t) = 1 - \\frac{e^{-\\zeta\\omega_n t}}{\\sqrt{1-\\zeta^2}}\\sin\\left(\\omega_d t + \\arccos\\zeta\\right)',
        },
      ]}
      assumptions={[
        {
          title: 'Pure Two-Pole System (No Finite Zeros)',
          detail: 'Assumes no numerator zero and no transport delay.',
          breaksWhen: 'Adding a left-half-plane zero near the dominant poles amplifies overshoot.',
        },
      ]}
      applications={[
        {
          title: 'Aircraft Short-Period Pitch Mode & Car Suspension',
          domain: 'Flight & Automotive',
          description:
            'Handling qualities specifications (MIL-STD-1797) require short-period damping ratios typically in ζ ∈ [0.35, 1.3] for crisp pilot control without oscillations.',
        },
      ]}
      questions={[
        {
          id: 'so-q1',
          prompt:
            'If you move complex poles straight vertically upward (increasing ωd while holding real part σ = −ζωn constant), what happens?',
          options: [
            'Settling time stays nearly constant while oscillation frequency and % overshoot increase',
            'Settling time gets much faster and overshoot drops',
            'The system becomes unstable',
            'Nothing changes in the step response',
          ],
          correctIndex: 0,
          explanation:
            'Holding σ = −ζωn fixed preserves decay envelope e^(σt) (and thus t_s ≈ 4/|σ|), while larger ωd reduces ζ and increases overshoot.',
          scenarioLabel: 'Load ζ = 0.25',
          scenarioParams: { zeta: 0.25, wn: 3.5 },
        },
      ]}
      references={[
        {
          citation: 'Katsuhiko Ogata, Modern Control Engineering (5th ed.)',
          detail: 'Chapter 5: Second-order transient response specifications.',
        },
      ]}
      validationSummary="Verified overshoot, peak time, and settling time formulas against Ogata closed-form relations in Vitest."
    />
  );
}
