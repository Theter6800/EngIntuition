import { useCallback, useEffect, useMemo, useState } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { ToggleControl } from '@/components/ui/ToggleControl';
import { InteractiveCanvas, type CanvasDrawContext } from '@/components/viz/InteractiveCanvas';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import type { TransferFunctionSpec } from '@/physics/controls/frequencyResponse';
import { analyzeNyquist } from '@/physics/controls/nyquist';

type NyquistPlantId = 'type1_third' | 'type0_third' | 'unstable_rhp' | 'type2';

interface NyquistParams extends Record<string, number | boolean | string> {
  plantId: NyquistPlantId;
  gain: number;
  delaySec: number;
  zoomCritical: boolean;
  animateOmega: boolean;
}

const SCHEMA: ParamSchema<NyquistParams> = {
  plantId: {
    type: 'string',
    default: 'type1_third',
    options: ['type1_third', 'type0_third', 'unstable_rhp', 'type2'],
  },
  gain: { type: 'number', default: 3.0, min: 0.2, max: 14.0, step: 0.2 },
  delaySec: { type: 'number', default: 0.0, min: 0.0, max: 0.4, step: 0.02 },
  zoomCritical: { type: 'boolean', default: false },
  animateOmega: { type: 'boolean', default: true },
};

const PRESETS: ScenarioPreset<NyquistParams>[] = [
  {
    id: 'type1-stable',
    label: 'Type-1 Stable (N=0, P=0 → Z=0)',
    params: { plantId: 'type1_third', gain: 3.0, delaySec: 0, zoomCritical: true },
  },
  {
    id: 'type1-unstable',
    label: 'Type-1 Unstable (N=2, P=0 → Z=2)',
    params: { plantId: 'type1_third', gain: 10.0, delaySec: 0, zoomCritical: true },
  },
  {
    id: 'rhp-stabilized',
    label: 'Stabilize RHP Pole (N=−1, P=1 → Z=0)',
    params: { plantId: 'unstable_rhp', gain: 2.4, delaySec: 0, zoomCritical: false },
  },
  {
    id: 'rhp-fails',
    label: 'Low Gain Fails RHP (N=0, P=1 → Z=1)',
    params: { plantId: 'unstable_rhp', gain: 0.6, delaySec: 0, zoomCritical: false },
  },
];

const PLANT_SPECS: Record<
  NyquistPlantId,
  { label: string; latex: string; build: (gain: number, delaySec: number) => TransferFunctionSpec }
> = {
  type1_third: {
    label: 'Type-1: K / (s(s+1)(s+2))',
    latex: 'L(s) = \\frac{K}{s(s+1)(s+2)}',
    build: (gain, delaySec) => ({
      gain,
      numIntegrators: 1,
      realPoles: [-1, -2],
      realZeros: [],
      delaySec,
    }),
  },
  type0_third: {
    label: 'Type-0: K / ((s+1)(s+2)(s+3))',
    latex: 'L(s) = \\frac{K}{(s+1)(s+2)(s+3)}',
    build: (gain, delaySec) => ({
      gain,
      numIntegrators: 0,
      realPoles: [-1, -2, -3],
      realZeros: [],
      delaySec,
    }),
  },
  unstable_rhp: {
    label: 'Unstable Plant (P=1): K / (s − 1)',
    latex: 'L(s) = \\frac{K}{s - 1}',
    build: (gain, delaySec) => ({
      gain,
      numIntegrators: 0,
      realPoles: [1],
      realZeros: [],
      delaySec,
    }),
  },
  type2: {
    label: 'Type-2 Lead: K(s+1) / (s²(s+4))',
    latex: 'L(s) = \\frac{K(s+1)}{s^2(s+4)}',
    build: (gain, delaySec) => ({
      gain,
      numIntegrators: 2,
      realPoles: [-4],
      realZeros: [-1],
      delaySec,
    }),
  },
};

export function NyquistExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const [tracerFrac, setTracerFrac] = useState(0.35);

  useEffect(() => {
    if (!params.animateOmega) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      setTracerFrac((f) => (f + dt * 0.18) % 1);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [params.animateOmega]);

  const plantCfg = PLANT_SPECS[params.plantId];
  const spec = useMemo(
    () => plantCfg.build(params.gain, params.delaySec),
    [params.delaySec, params.gain, plantCfg],
  );
  const nyq = useMemo(() => analyzeNyquist(spec, 0.02, 80, 220), [spec]);

  const tracerIdx = Math.min(
    nyq.positiveBranch.length - 1,
    Math.floor(tracerFrac * nyq.positiveBranch.length),
  );
  const tracerPt = nyq.positiveBranch[tracerIdx];

  const drawSPlaneDContour = useCallback(
    ({ ctx, width, height, palette }: CanvasDrawContext) => {
      ctx.fillStyle = palette.bgCanvas;
      ctx.fillRect(0, 0, width, height);

      const cx = width * 0.48;
      const cy = height * 0.5;
      const scale = Math.min(width, height) * 0.11;

      // RHP shading
      ctx.fillStyle = 'rgba(239, 68, 68, 0.08)';
      ctx.fillRect(cx, 12, width - cx - 12, height - 24);

      // Axes
      ctx.strokeStyle = palette.borderStrong;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(16, cy);
      ctx.lineTo(width - 16, cy);
      ctx.moveTo(cx, 16);
      ctx.lineTo(cx, height - 16);
      ctx.stroke();

      // D-contour semicircle in RHP
      const rArc = Math.min(width - cx - 22, height * 0.42);
      ctx.strokeStyle = palette.signal;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy - rArc);
      ctx.lineTo(cx, cy + rArc);
      ctx.arc(cx, cy, rArc, Math.PI / 2, -Math.PI / 2, true);
      ctx.stroke();

      // Poles (including integrators)
      const allPoles = [...Array.from({ length: spec.numIntegrators }, () => 0), ...spec.realPoles];
      for (const p of allPoles) {
        const px = cx + p * scale;
        const py = cy;
        ctx.strokeStyle = p > 0 ? palette.critical : palette.shock;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(px - 5, py - 5);
        ctx.lineTo(px + 5, py + 5);
        ctx.moveTo(px - 5, py + 5);
        ctx.lineTo(px + 5, py - 5);
        ctx.stroke();
      }

      // Synced omega tracer on +j*omega axis (compressed visually)
      if (tracerPt) {
        const yOff = Math.min(rArc, Math.log1p(tracerPt.omega) * scale * 0.9);
        ctx.fillStyle = palette.expansion;
        ctx.beginPath();
        ctx.arc(cx, cy - yOff, 5, 0, 2 * Math.PI);
        ctx.fill();
      }

      ctx.fillStyle = palette.textMuted;
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.fillText('s-Plane D-Contour', 14, 18);
      ctx.fillStyle = palette.critical;
      ctx.fillText(`RHP Poles P = ${nyq.openLoopRhpPolesP}`, cx + 8, height - 14);
    },
    [nyq.openLoopRhpPolesP, spec.numIntegrators, spec.realPoles, tracerPt],
  );

  const drawNyquistPlane = useCallback(
    (zoomMode: boolean) =>
      ({ ctx, width, height, palette }: CanvasDrawContext) => {
        ctx.fillStyle = palette.bgCanvas;
        ctx.fillRect(0, 0, width, height);

        const maxExtent = zoomMode ? 2.6 : 4.5;
        const centerXVal = zoomMode ? -0.65 : -0.35;
        const scale = Math.min(width, height) / (2 * maxExtent);
        const toPx = (re: number, im: number) => ({
          x: width * 0.5 + (re - centerXVal) * scale,
          y: height * 0.5 - im * scale,
        });

        const origin = toPx(0, 0);
        // Axes
        ctx.strokeStyle = palette.borderStrong;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(10, origin.y);
        ctx.lineTo(width - 10, origin.y);
        ctx.moveTo(origin.x, 10);
        ctx.lineTo(origin.x, height - 10);
        ctx.stroke();

        // Unit circle |G| = 1
        ctx.strokeStyle = palette.borderSubtle;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(origin.x, origin.y, scale, 0, 2 * Math.PI);
        ctx.stroke();
        ctx.setLineDash([]);

        const drawBranch = (
          pts: readonly { re: number; im: number }[],
          color: string,
          dashed: boolean,
        ) => {
          ctx.strokeStyle = color;
          ctx.lineWidth = 2.2;
          ctx.setLineDash(dashed ? [5, 4] : []);
          ctx.beginPath();
          let started = false;
          for (const pt of pts) {
            if (!Number.isFinite(pt.re) || !Number.isFinite(pt.im)) continue;
            // Clip huge asymptote points cleanly
            if (Math.hypot(pt.re, pt.im) > 50) {
              started = false;
              continue;
            }
            const p = toPx(pt.re, pt.im);
            if (!started) {
              ctx.moveTo(p.x, p.y);
              started = true;
            } else {
              ctx.lineTo(p.x, p.y);
            }
          }
          ctx.stroke();
          ctx.setLineDash([]);
        };

        drawBranch(nyq.negativeBranch, palette.theory, true);
        drawBranch(nyq.positiveBranch, palette.signal, false);

        // Critical point (-1, 0)
        const crit = toPx(-1, 0);
        ctx.strokeStyle = palette.critical;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(crit.x - 6, crit.y);
        ctx.lineTo(crit.x + 6, crit.y);
        ctx.moveTo(crit.x, crit.y - 6);
        ctx.lineTo(crit.x, crit.y + 6);
        ctx.stroke();
        ctx.fillStyle = palette.critical;
        ctx.font = '600 11px "JetBrains Mono", monospace';
        ctx.fillText('(-1,0)', crit.x - 18, crit.y + 16);

        // Synced omega tracer
        if (tracerPt && Math.hypot(tracerPt.re, tracerPt.im) <= 50) {
          const tp = toPx(tracerPt.re, tracerPt.im);
          ctx.fillStyle = palette.expansion;
          ctx.beginPath();
          ctx.arc(tp.x, tp.y, 5, 0, 2 * Math.PI);
          ctx.fill();
        }

        ctx.fillStyle = palette.textMuted;
        ctx.font = '11px "JetBrains Mono", monospace';
        ctx.fillText(zoomMode ? 'G(s)-Plane (Critical Zoom)' : 'G(s)-Plane Nyquist Locus', 12, 18);
      },
    [nyq.negativeBranch, nyq.positiveBranch, tracerPt],
  );

  const regime = nyq.nearCriticalPass
    ? { label: 'Marginally Stable (Passes Through −1 + 0j)', tone: 'shock' as const }
    : nyq.closedLoopStable
      ? {
          label: `Closed-Loop Stable: Z = N(${nyq.encirclementsN}) + P(${nyq.openLoopRhpPolesP}) = 0`,
          tone: 'expansion' as const,
        }
      : {
          label: `Unstable (${nyq.closedLoopRhpPolesZ} RHP Closed-Loop Poles)`,
          tone: 'critical' as const,
          pulse: true,
        };

  return (
    <ExplainerShell
      subjectId="control-systems"
      subjectTitle="Control Systems"
      title="Nyquist Stability Criterion"
      tagline="Map the clockwise s-plane D-contour into the complex G(s)-plane and verify closed-loop stability—even for open-loop unstable plants—via Z = N + P."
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
            label="Open-Loop Plant L(s)"
            value={params.plantId}
            options={[
              { value: 'type1_third', label: 'Type 1' },
              { value: 'type0_third', label: 'Type 0' },
              { value: 'unstable_rhp', label: 'P=1 Unstable' },
              { value: 'type2', label: 'Type 2' },
            ]}
            onChange={(v) => setParam('plantId', v)}
          />
          <ParameterSlider
            label="Loop Gain"
            symbol="K"
            value={params.gain}
            min={0.2}
            max={14.0}
            step={0.2}
            onChange={(v) => setParam('gain', v)}
          />
          <ParameterSlider
            label="Pure Time Delay"
            symbol="Td"
            value={params.delaySec}
            min={0}
            max={0.4}
            step={0.02}
            unit="s"
            precision={2}
            description="Spirals the Nyquist locus inward around the origin, creating extra encirclements."
            onChange={(v) => setParam('delaySec', v)}
          />
          <ToggleControl
            label="Zoom Around Critical Point (−1, 0)"
            checked={params.zoomCritical}
            onChange={(v) => setParam('zoomCritical', v)}
          />
          <ToggleControl
            label="Animate Synced Frequency Tracer (ω)"
            checked={params.animateOmega}
            onChange={(v) => setParam('animateOmega', v)}
          />
        </>
      }
      primaryViz={
        <div className="grid gap-3 md:grid-cols-12">
          <div className="md:col-span-5">
            <InteractiveCanvas
              height={270}
              ariaLabel="s-plane D-contour and open-loop poles"
              draw={drawSPlaneDContour}
            />
          </div>
          <div className="md:col-span-7">
            <InteractiveCanvas
              height={270}
              ariaLabel="Nyquist G(s)-plane contour around (-1, 0)"
              draw={drawNyquistPlane(params.zoomCritical)}
            />
          </div>
        </div>
      }
      telemetry={[
        {
          label: 'CW Encirclements',
          symbol: 'N',
          value: String(nyq.encirclementsN),
          tone: nyq.encirclementsN > 0 ? 'shock' : nyq.encirclementsN < 0 ? 'expansion' : 'signal',
          sublabel: 'N < 0 means CCW!',
        },
        {
          label: 'Open-Loop RHP Poles',
          symbol: 'P',
          value: String(nyq.openLoopRhpPolesP),
          tone: nyq.openLoopRhpPolesP > 0 ? 'critical' : 'neutral',
        },
        {
          label: 'Closed-Loop RHP Poles',
          symbol: 'Z = N+P',
          value: String(nyq.closedLoopRhpPolesZ),
          tone: nyq.closedLoopStable ? 'expansion' : 'critical',
          sublabel: nyq.closedLoopStable ? 'Stable (Z = 0)' : 'Unstable (Z > 0)',
        },
        {
          label: 'Tracer ω',
          symbol: 'ω',
          value: tracerPt ? tracerPt.omega.toFixed(2) : '0.00',
          unit: 'rad/s',
        },
      ]}
      intuition={
        <>
          <p>
            Bode margin rules assume the open-loop plant itself has no unstable poles (P = 0). The{' '}
            <strong>Nyquist Criterion</strong> handles <em>any</em> system using Cauchy’s Argument
            Principle: sweeping s clockwise around the entire right-half plane maps 1 + L(s) around
            the origin—equivalently mapping L(s) around <strong>−1 + 0j</strong>!
          </p>
          <p>
            Try the <strong>Stabilize RHP Pole</strong> preset: L(s) = K/(s−1) starts with P = 1
            unstable pole. Raising K &gt; 1 forces L(s) to loop around −1{' '}
            <strong>counter-clockwise once (N = −1)</strong>, yielding Z = −1 + 1 = 0 stable
            closed-loop poles!
          </p>
        </>
      }
      equations={[
        {
          title: 'Nyquist Stability Criterion (Cauchy Argument Principle)',
          symbolicLatex: 'Z = N + P',
          liveLatex: `Z = N(${nyq.encirclementsN}) + P(${nyq.openLoopRhpPolesP}) = ${nyq.closedLoopRhpPolesZ} \\;(${nyq.closedLoopStable ? '\\text{Stable}' : '\\text{Unstable}'})`,
        },
        {
          title: 'Selected Open-Loop Plant',
          symbolicLatex: plantCfg.latex,
        },
      ]}
      derivations={[
        {
          title: 'Why −1 + 0j Is the Critical Point',
          explanation:
            'Closed-loop poles are zeros of 1 + L(s) = 0, which is identical to L(s) = −1. Any clockwise encirclement of 0 by 1 + L(s) equals a clockwise encirclement of −1 + 0j by L(s).',
          latex: '1 + L(s) = 0 \\iff L(s) = -1 + 0j',
        },
      ]}
      assumptions={[
        {
          title: 'Indented D-Contour Around Origin Poles',
          detail: 'Uses small semicircular indentation ε = 0.05 rad/s around poles at s = 0.',
          breaksWhen:
            'If an open-loop pole sits on jω ≠ 0 without indentation, the locus shoots to ∞.',
        },
      ]}
      applications={[
        {
          title: 'Unstable Rocket Pitch & Magnetic Levitation',
          domain: 'Aerospace & Mechatronics',
          description:
            'Open-loop unstable vehicles (P > 0) rely on Nyquist encirclement design to guarantee closed-loop stability even with sensor/actuator phase delays.',
        },
      ]}
      questions={[
        {
          id: 'nyq-q1',
          prompt:
            'An open-loop system has P = 1 unstable right-half-plane pole. For the closed-loop system to be stable (Z = 0), what must the Nyquist plot do?',
          options: [
            'Not encircle (−1, 0) at all (N = 0)',
            'Encircle (−1, 0) once clockwise (N = +1)',
            'Encircle (−1, 0) once counter-clockwise (N = −1)',
            'Pass directly through (−1, 0)',
          ],
          correctIndex: 2,
          explanation:
            'From Z = N + P = 0 with P = 1, we require N = −1 (one net counter-clockwise encirclement of −1 + 0j).',
          scenarioLabel: 'Load RHP Stabilized Case',
          scenarioParams: { plantId: 'unstable_rhp', gain: 2.4, delaySec: 0 },
        },
      ]}
      references={[
        {
          citation: 'Katsuhiko Ogata, Modern Control Engineering (5th ed.)',
          detail: 'Chapter 7: Nyquist stability criterion and encirclement analysis.',
        },
      ]}
      validationSummary="Verified Z = N + P across stable, over-gain unstable, and open-loop-unstable stabilized systems in Vitest."
    />
  );
}
