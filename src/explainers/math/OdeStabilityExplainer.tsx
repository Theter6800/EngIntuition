import { useCallback, useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { ToggleControl } from '@/components/ui/ToggleControl';
import { InteractiveCanvas, type CanvasDrawContext } from '@/components/viz/InteractiveCanvas';
import { Plot2D } from '@/components/viz/Plot2D';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import {
  analyzeOdeStability,
  rk4AmplificationFactor,
  type OdeBenchmarkId,
} from '@/physics/math/odeStability';

interface OdeStabParams extends Record<string, number | boolean | string> {
  odeId: OdeBenchmarkId;
  rateOrFreq: number;
  dt: number;
  showEuler: boolean;
  showRk4: boolean;
}

const SCHEMA: ParamSchema<OdeStabParams> = {
  odeId: { type: 'string', default: 'decay', options: ['decay', 'oscillator'] },
  rateOrFreq: { type: 'number', default: 2.0, min: 0.5, max: 5.0, step: 0.25 },
  dt: { type: 'number', default: 0.4, min: 0.05, max: 1.6, step: 0.05 },
  showEuler: { type: 'boolean', default: true },
  showRk4: { type: 'boolean', default: true },
};

const PRESETS: ScenarioPreset<OdeStabParams>[] = [
  {
    id: 'decay-acc',
    label: 'Accurate Small Step (λΔt=0.4)',
    params: { odeId: 'decay', rateOrFreq: 2, dt: 0.2 },
  },
  {
    id: 'decay-osc',
    label: 'Euler Oscillates (λΔt=1.6)',
    params: { odeId: 'decay', rateOrFreq: 2, dt: 0.8 },
  },
  {
    id: 'euler-blowup',
    label: 'Euler Blows Up, RK4 Stable (λΔt=2.4)',
    params: { odeId: 'decay', rateOrFreq: 2, dt: 1.2 },
  },
  {
    id: 'osc-euler-fail',
    label: 'Oscillator: Euler Spirals Out',
    params: { odeId: 'oscillator', rateOrFreq: 2, dt: 0.3 },
  },
];

export function OdeStabilityExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const sim = useMemo(
    () =>
      analyzeOdeStability({
        odeId: params.odeId,
        rateOrFreq: params.rateOrFreq,
        dt: params.dt,
        tEnd: 8.0,
      }),
    [params.dt, params.odeId, params.rateOrFreq],
  );

  // Stability region plot in complex z = lambda*dt plane
  const drawStabilityPlane = useCallback(
    ({ ctx, width, height, palette }: CanvasDrawContext) => {
      ctx.fillStyle = palette.bgCanvas;
      ctx.fillRect(0, 0, width, height);

      // Re(z) in [-3.8, 1.2], Im(z) in [-3.4, 3.4]
      const reMin = -3.8;
      const reMax = 1.2;
      const imMax = 3.4;
      const toPx = (re: number, im: number) => ({
        x: ((re - reMin) / (reMax - reMin)) * width,
        y: (1 - (im + imMax) / (2 * imMax)) * height,
      });

      // Shade RK4 stability region |R(z)| <= 1 cleanly on coarse pixel grid
      const stepPx = 4;
      for (let py = 0; py < height; py += stepPx) {
        const im = imMax - (py / height) * (2 * imMax);
        for (let px = 0; px < width; px += stepPx) {
          const re = reMin + (px / width) * (reMax - reMin);
          if (rk4AmplificationFactor(re, im) <= 1) {
            ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
            ctx.fillRect(px, py, stepPx, stepPx);
          }
        }
      }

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

      // Forward Euler stability disk |1 + z| <= 1 (centered at -1, radius 1)
      const cEuler = toPx(-1, 0);
      const rx = width / (reMax - reMin);
      const ry = height / (2 * imMax);
      ctx.strokeStyle = palette.shock;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.ellipse(cEuler.x, cEuler.y, rx, ry, 0, 0, 2 * Math.PI);
      ctx.stroke();
      ctx.setLineDash([]);

      // Operating point(s) z
      const pts =
        params.odeId === 'decay'
          ? [{ re: -params.rateOrFreq * params.dt, im: 0 }]
          : [
              { re: 0, im: params.rateOrFreq * params.dt },
              { re: 0, im: -params.rateOrFreq * params.dt },
            ];

      for (const pt of pts) {
        const p = toPx(pt.re, pt.im);
        ctx.fillStyle = sim.rk4Stable ? palette.expansion : palette.critical;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 5.5, 0, 2 * Math.PI);
        ctx.fill();
      }

      ctx.fillStyle = palette.textMuted;
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.fillText('Complex z = λ·Δt Stability Regions', 12, 18);
      ctx.fillStyle = palette.signal;
      ctx.fillText('Blue Fill: RK4 |R(z)|≤1', 12, height - 28);
      ctx.fillStyle = palette.shock;
      ctx.fillText('Dashed Circle: Euler |1+z|≤1', 12, height - 12);
    },
    [params.dt, params.odeId, params.rateOrFreq, sim.rk4Stable],
  );

  const regime = !sim.rk4Stable
    ? {
        label: 'BOTH EULER & RK4 UNSTABLE (Step Δt Too Large!)',
        tone: 'critical' as const,
        pulse: true,
      }
    : !sim.eulerStable
      ? { label: 'Forward Euler Unstable, RK4 Stable!', tone: 'shock' as const }
      : { label: 'Both Solvers Inside Stability Region', tone: 'expansion' as const };

  return (
    <ExplainerShell
      subjectId="engineering-math"
      subjectTitle="Engineering Mathematics"
      title="Numerical ODE Solvers & Stability (Euler vs. RK4)"
      tagline="Compare Forward Euler and 4th-order Runge–Kutta in time and in the complex z = λΔt stability plane—exposing why explicit Euler always blows up on oscillators."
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
            label="Benchmark ODE"
            value={params.odeId}
            options={[
              { value: 'decay', label: "Decay y' = −λy" },
              { value: 'oscillator', label: "Oscillator y''+ω²y=0" },
            ]}
            onChange={(v) => setParam('odeId', v)}
          />
          <ParameterSlider
            label={params.odeId === 'decay' ? 'Decay Rate λ' : 'Frequency ω'}
            symbol={params.odeId === 'decay' ? 'λ' : 'ω'}
            value={params.rateOrFreq}
            min={0.5}
            max={5.0}
            step={0.25}
            unit="s⁻¹"
            onChange={(v) => setParam('rateOrFreq', v)}
          />
          <ParameterSlider
            label="Time Step Size"
            symbol="Δt"
            value={params.dt}
            min={0.05}
            max={1.6}
            step={0.05}
            unit="s"
            description={`Dimensionless |z| = ${(params.rateOrFreq * params.dt).toFixed(2)} (Euler limit: 2.0 on decay, 0 on oscillator!)`}
            onChange={(v) => setParam('dt', v)}
          />
          <ToggleControl
            label="Show Forward Euler (1st Order)"
            checked={params.showEuler}
            onChange={(v) => setParam('showEuler', v)}
          />
          <ToggleControl
            label="Show RK4 (4th Order)"
            checked={params.showRk4}
            onChange={(v) => setParam('showRk4', v)}
          />
        </>
      }
      primaryViz={
        <Plot2D
          title="Time-Domain Integration vs. Exact Analytical Solution"
          xLabel="Time t [s]"
          yLabel="State y(t)"
          series={[
            {
              id: 'exact',
              label: 'Exact Analytical',
              points: sim.series.map((p) => ({ x: p.t, y: p.exact })),
              color: 'var(--phys-expansion)',
              dashed: true,
            },
            ...(params.showEuler
              ? [
                  {
                    id: 'euler',
                    label: 'Forward Euler (O(Δt))',
                    points: sim.series.map((p) => ({ x: p.t, y: p.euler })),
                    color: 'var(--phys-shock)',
                  },
                ]
              : []),
            ...(params.showRk4
              ? [
                  {
                    id: 'rk4',
                    label: 'RK4 (O(Δt⁴))',
                    points: sim.series.map((p) => ({ x: p.t, y: p.rk4 })),
                    color: 'var(--phys-signal)',
                  },
                ]
              : []),
          ]}
          xDomain={[0, 8]}
          height={250}
        />
      }
      secondaryViz={
        <InteractiveCanvas
          height={230}
          ariaLabel="Complex z-plane stability regions for Euler and RK4"
          draw={drawStabilityPlane}
        />
      }
      telemetry={[
        {
          label: 'Euler |1 + z|',
          symbol: '|R_E|',
          value: sim.eulerAmplification.toFixed(3),
          tone: sim.eulerStable ? 'expansion' : 'critical',
          sublabel: sim.eulerStable ? '≤ 1 (Stable)' : '> 1 (Blows up!)',
        },
        {
          label: 'RK4 |R(z)|',
          symbol: '|R_4|',
          value: sim.rk4Amplification.toFixed(4),
          tone: sim.rk4Stable ? 'signal' : 'critical',
        },
        {
          label: 'Euler Max Error',
          symbol: 'e_E',
          value: sim.eulerMaxAbsError.toFixed(3),
          tone: 'shock',
        },
        {
          label: 'RK4 Max Error',
          symbol: 'e_4',
          value: sim.rk4MaxAbsError.toFixed(4),
          tone: 'expansion',
        },
      ]}
      intuition={
        <>
          <p>
            Every explicit ODE solver multiplies the exact solution by a polynomial stability factor
            R(z) at each step Δt, where z = λΔt. If <strong>|R(z)| &gt; 1</strong>, numerical
            rounding errors grow exponentially regardless of initial accuracy!
          </p>
          <p>
            Look at the complex z-plane: Forward Euler’s stability disk |1 + z| ≤ 1 touches the
            imaginary axis only at the single point z = 0. Therefore, for an undamped oscillator
            (purely imaginary poles z = ±jωΔt), <strong>Forward Euler is ALWAYS unstable</strong>{' '}
            for every step size Δt &gt; 0—whereas RK4’s stability region hugs the imaginary axis up
            to ωΔt ≈ 2.828!
          </p>
        </>
      }
      equations={[
        {
          title: 'Dahlquist Test Amplification Factors',
          symbolicLatex:
            'R_{\\text{Euler}}(z) = 1 + z, \\qquad R_{\\text{RK4}}(z) = 1 + z + \\frac{z^2}{2} + \\frac{z^3}{6} + \\frac{z^4}{24}',
          liveLatex: `|R_{\\text{Euler}}| = ${sim.eulerAmplification.toFixed(3)}, \\qquad |R_{\\text{RK4}}| = ${sim.rk4Amplification.toFixed(4)}`,
        },
      ]}
      derivations={[
        {
          title: 'Why Undamped Oscillators Break Forward Euler',
          explanation:
            "For y'' + ω²y = 0, eigenvalues are ±jω, so z = ±jωΔt and |1 + jωΔt| = √(1 + (ωΔt)²) > 1 strictly for any Δt > 0—artificially injecting energy every time step.",
          latex:
            '|R_{\\text{Euler}}(j\\omega\\Delta t)| = \\sqrt{1 + (\\omega\\Delta t)^2} > 1 \\; \\forall\\,\\Delta t > 0',
        },
      ]}
      assumptions={[
        {
          title: 'Linear Autonomous Dahlquist Stability Analysis',
          detail: 'Uses exact linear eigenvalue mapping z = λΔt.',
          breaksWhen:
            'Stiff systems (λ_max ≫ 1/Δt) require implicit solvers like Backward Euler or Radau.',
        },
      ]}
      applications={[
        {
          title: 'Orbital Propagators & Flight Simulators',
          domain: 'GNC & Simulation',
          description:
            'Real-time flight and orbital integrators use RK4/RK45 or symplectic integrators precisely because Forward Euler causes orbits to spiral outward artificially.',
        },
      ]}
      questions={[
        {
          id: 'ode-q1',
          prompt:
            "For the stiff decay equation y' = −2y, at what step size Δt does Forward Euler cross into numerical instability?",
          options: [
            'Δt > 0.5 s',
            'Δt > 1.0 s (because |1 − 2Δt| > 1)',
            'Δt > 2.0 s',
            'Never unstable',
          ],
          correctIndex: 1,
          explanation:
            'Stability requires |1 + (−λΔt)| ≤ 1 ⇒ λΔt ≤ 2. With λ = 2, Δt > 1.0 s makes |1 − 2Δt| > 1 and oscillates to infinity.',
          scenarioLabel: 'Test Euler Blowup (Δt=1.2)',
          scenarioParams: { odeId: 'decay', rateOrFreq: 2, dt: 1.2 },
        },
      ]}
      references={[
        {
          citation: 'Steven C. Chapra & Raymond P. Canale, Numerical Methods for Engineers',
          detail: 'Chapter 25: Runge–Kutta Methods and Step-Size Stability.',
        },
      ]}
      validationSummary="Verified Euler λΔt ≤ 2 boundary, unconditional Euler instability on oscillators, and RK4 stability up to 2√2 in Vitest."
    />
  );
}
