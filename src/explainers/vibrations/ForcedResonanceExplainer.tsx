import { useEffect, useMemo, useState } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { ToggleControl } from '@/components/ui/ToggleControl';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import {
  forceTransmissibility,
  harmonicMagnification,
  solveSdofForcedVibration,
} from '@/physics/vibrations/sdofVibration';

interface ForcedParams extends Record<string, number | boolean | string> {
  freqRatio: number;
  zeta: number;
  plotMode: 'magnification' | 'transmissibility';
  animate: boolean;
}

const SCHEMA: ParamSchema<ForcedParams> = {
  freqRatio: { type: 'number', default: 1.0, min: 0.1, max: 3.0, step: 0.05 },
  zeta: { type: 'number', default: 0.15, min: 0.03, max: 1.0, step: 0.02 },
  plotMode: {
    type: 'string',
    default: 'magnification',
    options: ['magnification', 'transmissibility'],
  },
  animate: { type: 'boolean', default: true },
};

const PRESETS: ScenarioPreset<ForcedParams>[] = [
  {
    id: 'quasistatic',
    label: 'In-Phase Low Freq (r = 0.3)',
    params: { freqRatio: 0.3, zeta: 0.15 },
  },
  { id: 'resonance', label: 'Resonance (r = 1.0, φ = 90°)', params: { freqRatio: 1.0, zeta: 0.1 } },
  {
    id: 'crossover',
    label: 'Isolation Crossover (r = √2)',
    params: { freqRatio: 1.41, zeta: 0.25, plotMode: 'transmissibility' },
  },
  {
    id: 'isolated',
    label: 'Isolated Anti-Phase (r = 2.4)',
    params: { freqRatio: 2.4, zeta: 0.1, plotMode: 'transmissibility' },
  },
];

export function ForcedResonanceExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const [omegaT, setOmegaT] = useState(0);

  useEffect(() => {
    if (!params.animate) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      setOmegaT((a) => (a + dt * (1.5 + params.freqRatio * 1.8)) % (2 * Math.PI));
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [params.animate, params.freqRatio]);

  const wn = 10;
  const forced = useMemo(
    () => solveSdofForcedVibration(1, wn * wn, params.zeta, params.freqRatio * wn, 100),
    [params.freqRatio, params.zeta],
  );

  const refCurve = useMemo(() => {
    const pts = [];
    for (let i = 0; i <= 150; i += 1) {
      const r = (i / 150) * 3.0;
      pts.push({
        x: r,
        y:
          params.plotMode === 'magnification'
            ? Math.min(18, harmonicMagnification(r, 0.05))
            : Math.min(18, forceTransmissibility(r, 0.5)),
      });
    }
    return pts;
  }, [params.plotMode]);

  const phiRad = (forced.phaseDeg * Math.PI) / 180;
  const forceNorm = Math.cos(omegaT);
  const dispNorm = Math.cos(omegaT - phiRad);
  const visualAmp = Math.min(58, 16 * forced.magnification);
  const massX = 215 + dispNorm * visualAmp;

  // Phasor circle center (470, 110)
  const pCx = 470;
  const pCy = 110;
  const pR = 54;
  const fVecX = pCx + pR * Math.cos(omegaT);
  const fVecY = pCy - pR * Math.sin(omegaT);
  const xR = Math.min(62, 16 + forced.magnification * 12);
  const xVecX = pCx + xR * Math.cos(omegaT - phiRad);
  const xVecY = pCy - xR * Math.sin(omegaT - phiRad);

  const regime =
    Math.abs(params.freqRatio - 1) < 0.1
      ? {
          label: `RESONANCE (M = ${forced.magnification.toFixed(2)}×, φ ≈ 90°)`,
          tone: 'critical' as const,
          pulse: true,
        }
      : params.freqRatio < 1
        ? {
            label: `Stiffness-Controlled (φ = ${forced.phaseDeg.toFixed(0)}°)`,
            tone: 'signal' as const,
          }
        : params.freqRatio > Math.SQRT2
          ? {
              label: `Isolation Zone (TR = ${forced.transmissibility.toFixed(2)} < 1)`,
              tone: 'expansion' as const,
            }
          : {
              label: `Mass-Controlled Amplification (φ = ${forced.phaseDeg.toFixed(0)}°)`,
              tone: 'shock' as const,
            };

  return (
    <ExplainerShell
      subjectId="mechanical-vibrations"
      subjectTitle="Mechanical Vibrations"
      title="Forced Harmonic Vibration & Resonance"
      tagline="Sweep forcing frequency across resonance and watch phase lag flip from 0° in-phase to 90° quadrature to 180° isolation."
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
            label="Frequency Ratio"
            symbol="r = ω/ωn"
            value={params.freqRatio}
            min={0.1}
            max={3.0}
            step={0.05}
            description="r = 1: resonance; r > √2 ≈ 1.414: vibration isolation (TR < 1)."
            onChange={(v) => setParam('freqRatio', v)}
          />
          <ParameterSlider
            label="Damping Ratio"
            symbol="ζ"
            value={params.zeta}
            min={0.03}
            max={1.0}
            step={0.02}
            description="Suppresses resonance peak (1/(2ζ))—but actually hurts isolation for r > √2!"
            onChange={(v) => setParam('zeta', v)}
          />
          <SegmentedControl
            label="Response Curve"
            value={params.plotMode}
            options={[
              { value: 'magnification', label: 'Magnification M(r)' },
              { value: 'transmissibility', label: 'Transmissibility TR(r)' },
            ]}
            onChange={(v) => setParam('plotMode', v)}
          />
          <ToggleControl
            label="Animate Driven Oscillator & Phasors"
            checked={params.animate}
            onChange={(v) => setParam('animate', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 215"
          ariaLabel="Driven harmonic oscillator and rotating phasor diagram"
        >
          <rect x="20" y="45" width="14" height="120" fill="var(--border-strong)" />
          <line
            x1="34"
            y1="105"
            x2={massX - 30}
            y2="105"
            stroke="var(--phys-signal)"
            strokeWidth="2.5"
          />
          <line
            x1="215"
            y1="35"
            x2="215"
            y2="175"
            stroke="var(--border-strong)"
            strokeDasharray="4 4"
          />

          <rect
            x={massX - 30}
            y="72"
            width="60"
            height="66"
            rx="8"
            fill="var(--bg-elevated)"
            stroke="var(--phys-signal)"
            strokeWidth="2.5"
          />
          <text
            x={massX}
            y="109"
            textAnchor="middle"
            fill="var(--text-primary)"
            fontSize="12"
            fontFamily="monospace"
            fontWeight="600"
          >
            x(t)
          </text>

          {/* Harmonic Force arrow acting on mass */}
          <line
            x1={massX + 34}
            y1="105"
            x2={massX + 34 + forceNorm * 45}
            y2="105"
            stroke="var(--phys-shock)"
            strokeWidth="3"
            markerEnd="url(#arrow-shock)"
          />
          <text
            x="38"
            y="30"
            fill="var(--phys-shock)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="600"
          >
            F(t) = F₀cos(ωt) vs. x(t) = Xcos(ωt − φ)
          </text>

          {/* Phasor circle */}
          <circle
            cx={pCx}
            cy={pCy}
            r={pR}
            fill="none"
            stroke="var(--border-strong)"
            strokeDasharray="3 3"
          />
          <line
            x1={pCx}
            y1={pCy}
            x2={fVecX}
            y2={fVecY}
            stroke="var(--phys-shock)"
            strokeWidth="2.5"
            markerEnd="url(#arrow-shock)"
          />
          <line
            x1={pCx}
            y1={pCy}
            x2={xVecX}
            y2={xVecY}
            stroke="var(--phys-signal)"
            strokeWidth="2.5"
            markerEnd="url(#arrow-signal)"
          />
          <text
            x={pCx}
            y="26"
            textAnchor="middle"
            fill="var(--text-muted)"
            fontSize="11"
            fontFamily="monospace"
          >
            Rotating Phasors (Lag φ = {forced.phaseDeg.toFixed(1)}°)
          </text>
          <text
            x={pCx}
            y="192"
            textAnchor="middle"
            fill="var(--text-secondary)"
            fontSize="11"
            fontFamily="monospace"
          >
            Amber: Force F | Blue: Displacement X
          </text>
        </SvgStage>
      }
      secondaryViz={
        <Plot2D
          title={
            params.plotMode === 'magnification'
              ? 'Dynamic Magnification Factor M(r) = X / (F₀/k)'
              : 'Force / Base Transmissibility TR(r) — Crossover at r = √2'
          }
          xLabel="Frequency Ratio r = ω / ωn [-]"
          yLabel={
            params.plotMode === 'magnification' ? 'Magnification M [-]' : 'Transmissibility TR [-]'
          }
          series={[
            {
              id: 'active',
              label: `Active (ζ = ${params.zeta.toFixed(2)})`,
              points: forced.sweep.map((p) => ({
                x: p.r,
                y: params.plotMode === 'magnification' ? p.magnification : p.transmissibility,
              })),
              color: 'var(--phys-signal)',
            },
            {
              id: 'ref',
              label:
                params.plotMode === 'magnification'
                  ? 'Light Damping (ζ=0.05)'
                  : 'Heavy Damping (ζ=0.50)',
              points: refCurve,
              color: 'var(--phys-theory)',
              dashed: true,
            },
          ]}
          referenceLines={[
            { axis: 'x', value: 1.0, label: 'r = 1', color: 'var(--phys-critical)' },
            ...(params.plotMode === 'transmissibility'
              ? [
                  {
                    axis: 'x' as const,
                    value: Math.SQRT2,
                    label: 'r = √2',
                    color: 'var(--phys-expansion)',
                  },
                  {
                    axis: 'y' as const,
                    value: 1.0,
                    label: 'TR = 1',
                    color: 'var(--phys-expansion)',
                  },
                ]
              : []),
          ]}
          markers={[
            {
              x: params.freqRatio,
              y:
                params.plotMode === 'magnification'
                  ? forced.magnification
                  : forced.transmissibility,
              label: `${params.plotMode === 'magnification' ? forced.magnification.toFixed(2) : forced.transmissibility.toFixed(2)}×`,
              color: 'var(--phys-shock)',
            },
          ]}
          xDomain={[0, 3.0]}
          yDomain={[0, Math.min(12, Math.max(4, (forced.resonantPeakMag ?? 3) + 1))]}
        />
      }
      telemetry={[
        {
          label: 'Magnification',
          symbol: 'M',
          value: forced.magnification.toFixed(3),
          unit: '×',
          tone: forced.magnification > 2 ? 'critical' : 'signal',
        },
        {
          label: 'Phase Lag',
          symbol: 'φ',
          value: forced.phaseDeg.toFixed(1),
          unit: 'deg',
          tone: 'shock',
        },
        {
          label: 'Transmissibility',
          symbol: 'TR',
          value: forced.transmissibility.toFixed(3),
          tone: forced.transmissibility < 1 ? 'expansion' : 'shock',
          sublabel: forced.transmissibility < 1 ? 'Isolated (< 1)' : 'Amplified (> 1)',
        },
        {
          label: 'Peak Mag',
          symbol: 'M_max',
          value: forced.resonantPeakMag !== null ? forced.resonantPeakMag.toFixed(2) : '1.00',
          unit: '×',
          sublabel: forced.resonantPeakR
            ? `at r = ${forced.resonantPeakR.toFixed(2)}`
            : 'No resonance peak',
        },
      ]}
      intuition={
        <>
          <p>
            Why does resonance peak when forcing hits ω ≈ ωn? Look at the phasors: at r = 1, the
            spring force (−kx) and inertia force (+mω²x) cancel each other out identically, leaving
            the driving force F₀{' '}
            <strong>90° ahead of displacement—meaning perfectly in-phase with velocity!</strong>{' '}
            Every single push adds net positive work until damping dissipation balances it.
          </p>
          <p>
            In <strong>Transmissibility TR(r)</strong> mode, notice that every damping curve passes
            through <strong>TR = 1 at r = √2</strong>. Above r = √2, lower damping actually gives{' '}
            <em>better</em> vibration isolation because damper force cωX grows with frequency!
          </p>
        </>
      }
      equations={[
        {
          title: 'Magnification Factor, Phase Lag & Transmissibility',
          symbolicLatex:
            'M = \\frac{1}{\\sqrt{(1-r^2)^2 + (2\\zeta r)^2}}, \\quad \\tan\\phi = \\frac{2\\zeta r}{1 - r^2}, \\quad T_R = \\frac{\\sqrt{1 + (2\\zeta r)^2}}{\\sqrt{(1-r^2)^2 + (2\\zeta r)^2}}',
          liveLatex: `M = ${forced.magnification.toFixed(3)}, \\quad \\phi = ${forced.phaseDeg.toFixed(1)}^\\circ, \\quad T_R = ${forced.transmissibility.toFixed(3)}`,
        },
      ]}
      derivations={[
        {
          title: 'Complex Phasor Steady-State Solution',
          explanation:
            'Substitute x(t) = Re{X e^(jωt)} into mẍ + cẋ + kx = F₀ e^(jωt) to obtain X = (F₀/k) / [(1 − r²) + j(2ζr)].',
          latex: '\\frac{X}{F_0/k} = \\frac{1}{(1 - r^2) + j(2\\zeta r)}',
        },
      ]}
      assumptions={[
        {
          title: 'Steady-State Harmonic Response',
          detail: 'Shows steady-state particular integral after initial free transients decay.',
          breaksWhen:
            'Near r = 1 with very small ζ, beating transients take many cycles to reach steady amplitude.',
        },
      ]}
      applications={[
        {
          title: 'Engine Mounts & Optical Table Isolation',
          domain: 'Mechanical Design',
          description:
            'Mounts are sized soft enough that operating speed satisfies r = ω/ωn > 2–3 (well into the TR < 1 zone) with modest damping.',
        },
      ]}
      questions={[
        {
          id: 'res-q1',
          prompt:
            'When isolating an engine operating at r = ω/ωn = 2.4, how does increasing viscous damping ζ affect transmitted force?',
          options: [
            'Decreases transmitted force at all frequencies',
            'Increases transmitted force (worsens isolation) because r > √2',
            'Has zero effect on transmissibility',
            'Causes resonance',
          ],
          correctIndex: 1,
          explanation:
            'For r > √2, all TR curves invert across the TR(√2)=1 pivot: extra damping transmits high-frequency velocity directly to the foundation.',
          scenarioLabel: 'Test Isolation r = 2.4',
          scenarioParams: { freqRatio: 2.4, zeta: 0.1, plotMode: 'transmissibility' },
        },
      ]}
      references={[
        {
          citation: 'Singiresu S. Rao, Mechanical Vibrations (6th ed.)',
          detail: 'Chapter 3: Harmonically Excited Vibration & Transmissibility.',
        },
      ]}
      validationSummary="Verified M(1) = 1/(2ζ), φ(1) = 90°, and TR(√2, ζ) = 1.0 across ζ ∈ [0.05, 1.0] in Vitest."
    />
  );
}
