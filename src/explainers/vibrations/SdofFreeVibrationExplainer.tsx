import { useEffect, useMemo, useState } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import type { PhysicsTone } from '@/components/ui/RegimeBadge';
import { ToggleControl } from '@/components/ui/ToggleControl';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { evaluateSdofFreeAt, solveSdofFreeVibration } from '@/physics/vibrations/sdofVibration';

interface SdofFreeParams extends Record<string, number | boolean | string> {
  massKg: number;
  stiffnessNm: number;
  dampingNsM: number;
  x0M: number;
  v0Ms: number;
  animate: boolean;
}

const SCHEMA: ParamSchema<SdofFreeParams> = {
  massKg: { type: 'number', default: 2.0, min: 0.5, max: 10.0, step: 0.5 },
  stiffnessNm: { type: 'number', default: 50, min: 10, max: 200, step: 5 },
  dampingNsM: { type: 'number', default: 3.0, min: 0.0, max: 45.0, step: 0.5 },
  x0M: { type: 'number', default: 0.8, min: -1.0, max: 1.0, step: 0.05 },
  v0Ms: { type: 'number', default: 0.0, min: -4.0, max: 4.0, step: 0.2 },
  animate: { type: 'boolean', default: true },
};

const PRESETS: ScenarioPreset<SdofFreeParams>[] = [
  {
    id: 'undamped',
    label: 'Undamped Energy Loop (c = 0)',
    params: { massKg: 2, stiffnessNm: 50, dampingNsM: 0, x0M: 0.8, v0Ms: 0 },
  },
  {
    id: 'underdamped',
    label: 'Underdamped Spiral (ζ ≈ 0.15)',
    params: { massKg: 2, stiffnessNm: 50, dampingNsM: 3, x0M: 0.8, v0Ms: 0 },
  },
  {
    id: 'critical',
    label: 'Critical Damping (c = c_crit)',
    params: { massKg: 2, stiffnessNm: 50, dampingNsM: 20, x0M: 0.8, v0Ms: 0 },
  },
  {
    id: 'impulse-kick',
    label: 'Velocity Kick (x₀ = 0, v₀ = 3 m/s)',
    params: { massKg: 2, stiffnessNm: 50, dampingNsM: 2.5, x0M: 0, v0Ms: 3.0 },
  },
];

const REGIME_META: Record<string, { label: string; tone: PhysicsTone }> = {
  undamped: { label: 'Undamped Conservative (ζ = 0)', tone: 'theory' },
  underdamped: { label: 'Underdamped Decay (0 < ζ < 1)', tone: 'signal' },
  critically_damped: { label: 'Critically Damped (ζ = 1)', tone: 'expansion' },
  overdamped: { label: 'Overdamped Exponential (ζ > 1)', tone: 'shock' },
};

export function SdofFreeVibrationExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const [simTime, setSimTime] = useState(0);

  useEffect(() => {
    if (!params.animate) return;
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
  }, [params.animate]);

  const result = useMemo(
    () =>
      solveSdofFreeVibration({
        massKg: params.massKg,
        stiffnessNm: params.stiffnessNm,
        dampingNsM: params.dampingNsM,
        x0M: params.x0M,
        v0Ms: params.v0Ms,
        tEndS: 6.0,
        samples: 240,
      }),
    [params.dampingNsM, params.massKg, params.stiffnessNm, params.v0Ms, params.x0M],
  );

  const live = useMemo(
    () =>
      evaluateSdofFreeAt(
        simTime,
        params.massKg,
        params.stiffnessNm,
        params.dampingNsM,
        params.x0M,
        params.v0Ms,
      ),
    [params.dampingNsM, params.massKg, params.stiffnessNm, params.v0Ms, params.x0M, simTime],
  );

  const phaseSeries = result.trajectory.map((pt) => ({ x: pt.x, y: pt.v / result.omegaN }));
  const timeSeries = result.trajectory.map((pt) => ({ x: pt.t, y: pt.x }));

  const massX = 290 + live.x * 110;
  const springEnd = massX - 32;
  const springPath = [`M 36 80`];
  for (let i = 1; i <= 7; i += 1) {
    const sx = 36 + (i / 8) * (springEnd - 36);
    springPath.push(`L ${sx.toFixed(1)} ${i % 2 === 0 ? 68 : 92}`);
  }
  springPath.push(`L ${springEnd.toFixed(1)} 80`);

  const eTotal = 0.5 * params.massKg * live.v * live.v + 0.5 * params.stiffnessNm * live.x * live.x;
  const e0 = Math.max(1e-6, result.trajectory[0]?.totalEnergyJ ?? 1);
  const ekFrac = Math.min(1, (0.5 * params.massKg * live.v * live.v) / e0);
  const epFrac = Math.min(1, (0.5 * params.stiffnessNm * live.x * live.x) / e0);

  return (
    <ExplainerShell
      subjectId="mechanical-vibrations"
      subjectTitle="Mechanical Vibrations"
      title="Free & Damped SDOF Vibration"
      tagline="Watch initial kinetic and elastic potential energy trade cyclically in phase space—spiraling into equilibrium whenever damping c > 0."
      regime={REGIME_META[result.regime]}
      presets={PRESETS}
      activePresetId={activePresetId}
      isDefault={isDefault}
      onSelectPreset={applyPreset}
      onReset={reset}
      onLoadScenario={setParams}
      controls={
        <>
          <ParameterSlider
            label="Mass"
            symbol="m"
            value={params.massKg}
            min={0.5}
            max={10.0}
            step={0.5}
            unit="kg"
            precision={1}
            onChange={(v) => setParam('massKg', v)}
          />
          <ParameterSlider
            label="Spring Stiffness"
            symbol="k"
            value={params.stiffnessNm}
            min={10}
            max={200}
            step={5}
            unit="N/m"
            precision={0}
            onChange={(v) => setParam('stiffnessNm', v)}
          />
          <ParameterSlider
            label="Viscous Damping"
            symbol="c"
            value={params.dampingNsM}
            min={0}
            max={45}
            step={0.5}
            unit="N·s/m"
            precision={1}
            description={`Critical damping c_crit = 2√(km) = ${result.criticalDamping.toFixed(1)} N·s/m`}
            onChange={(v) => setParam('dampingNsM', v)}
          />
          <ParameterSlider
            label="Initial Displacement"
            symbol="x₀"
            value={params.x0M}
            min={-1.0}
            max={1.0}
            step={0.05}
            unit="m"
            onChange={(v) => setParam('x0M', v)}
          />
          <ParameterSlider
            label="Initial Velocity"
            symbol="v₀"
            value={params.v0Ms}
            min={-4.0}
            max={4.0}
            step={0.2}
            unit="m/s"
            precision={1}
            onChange={(v) => setParam('v0Ms', v)}
          />
          <ToggleControl
            label="Animate Free Oscillator"
            checked={params.animate}
            onChange={(v) => setParam('animate', v)}
          />
        </>
      }
      primaryViz={
        <div className="space-y-3">
          <SvgStage viewBox="0 0 600 180" ariaLabel="SDOF free mass spring damper schematic">
            <rect x="20" y="34" width="16" height="112" fill="var(--border-strong)" />
            {/* Spring */}
            <path
              d={springPath.join(' ')}
              fill="none"
              stroke="var(--phys-signal)"
              strokeWidth="2.4"
            />
            {/* Damper cylinder + piston */}
            <line x1="36" y1="122" x2="170" y2="122" stroke="var(--text-muted)" strokeWidth="2" />
            <rect
              x="145"
              y="111"
              width="58"
              height="22"
              rx="3"
              fill="none"
              stroke="var(--phys-shock)"
              strokeWidth="2"
            />
            <line
              x1={Math.min(200, Math.max(152, massX - 105))}
              y1="115"
              x2={Math.min(200, Math.max(152, massX - 105))}
              y2="129"
              stroke="var(--phys-shock)"
              strokeWidth="3"
            />
            <line
              x1={Math.min(200, Math.max(152, massX - 105))}
              y1="122"
              x2={massX - 32}
              y2="122"
              stroke="var(--text-muted)"
              strokeWidth="2"
            />

            {/* Equilibrium line */}
            <line
              x1="290"
              y1="24"
              x2="290"
              y2="154"
              stroke="var(--border-strong)"
              strokeDasharray="4 4"
            />
            {/* Mass block */}
            <rect
              x={massX - 32}
              y="62"
              width="64"
              height="74"
              rx="8"
              fill="var(--bg-elevated)"
              stroke="var(--phys-signal)"
              strokeWidth="2.5"
            />
            <text
              x={massX}
              y="103"
              textAnchor="middle"
              fill="var(--text-primary)"
              fontSize="13"
              fontFamily="monospace"
              fontWeight="600"
            >
              {params.massKg.toFixed(1)}kg
            </text>

            {/* Energy bars on right */}
            <text x="430" y="42" fill="var(--text-muted)" fontSize="11" fontFamily="monospace">
              ENERGY EXCHANGE (E = {eTotal.toFixed(2)} J)
            </text>
            <text x="430" y="66" fill="var(--phys-signal)" fontSize="10" fontFamily="monospace">
              Kinetic ½mv²
            </text>
            <rect x="430" y="72" width="145" height="12" rx="4" fill="var(--bg-elevated)" />
            <rect
              x="430"
              y="72"
              width={Math.max(2, ekFrac * 145)}
              height="12"
              rx="4"
              fill="var(--phys-signal)"
            />

            <text x="430" y="106" fill="var(--phys-expansion)" fontSize="10" fontFamily="monospace">
              Potential ½kx²
            </text>
            <rect x="430" y="112" width="145" height="12" rx="4" fill="var(--bg-elevated)" />
            <rect
              x="430"
              y="112"
              width={Math.max(2, epFrac * 145)}
              height="12"
              rx="4"
              fill="var(--phys-expansion)"
            />
          </SvgStage>

          <Plot2D
            title="Free Response Displacement x(t)"
            xLabel="Time t [s]"
            yLabel="Displacement x [m]"
            series={[{ id: 'x', label: 'x(t)', points: timeSeries, color: 'var(--phys-signal)' }]}
            referenceLines={[{ axis: 'y', value: 0, color: 'var(--border-strong)' }]}
            markers={[
              {
                x: simTime,
                y: live.x,
                label: `x=${live.x.toFixed(2)}m`,
                color: 'var(--phys-shock)',
              },
            ]}
            xDomain={[0, 6]}
            height={210}
          />
        </div>
      }
      secondaryViz={
        <Plot2D
          title="Phase Portrait (x vs. v / ωn) — Circle When Conservative, Spiral When Damped"
          xLabel="Displacement x [m]"
          yLabel="Normalized Velocity v / ωn [m]"
          series={[
            {
              id: 'phase',
              label: 'Phase Trajectory',
              points: phaseSeries,
              color: 'var(--phys-theory)',
            },
          ]}
          markers={[
            { x: live.x, y: live.v / result.omegaN, label: 'State(t)', color: 'var(--phys-shock)' },
          ]}
          height={220}
        />
      }
      telemetry={[
        {
          label: 'Natural Freq',
          symbol: 'ωn',
          value: result.omegaN.toFixed(2),
          unit: 'rad/s',
          tone: 'signal',
        },
        {
          label: 'Damping Ratio',
          symbol: 'ζ',
          value: result.zeta.toFixed(3),
          tone: REGIME_META[result.regime].tone,
        },
        {
          label: 'Damped Freq',
          symbol: 'ωd',
          value: result.omegaD !== null ? result.omegaD.toFixed(2) : 'None',
          unit: result.omegaD !== null ? 'rad/s' : undefined,
        },
        {
          label: 'Log Decrement',
          symbol: 'δ',
          value: result.logDecrement !== null ? result.logDecrement.toFixed(3) : '—',
          sublabel: `fn = ${result.freqHz.toFixed(2)} Hz`,
        },
      ]}
      intuition={
        <>
          <p>
            Plotting velocity scaled by natural frequency (<strong>v / ωn</strong>) against position{' '}
            <strong>x</strong> turns the undamped energy balance ½kx² + ½mv² = E into a{' '}
            <strong>perfect circle</strong> of radius √(2E/k).
          </p>
          <p>
            Adding viscous damping c extracts energy at rate c·v², pulling the phase trajectory into
            an inward spiral until ζ ≥ 1 stops oscillation altogether.
          </p>
        </>
      }
      equations={[
        {
          title: 'Equation of Motion & Characteristic Parameters',
          symbolicLatex:
            'm\\ddot{x} + c\\dot{x} + kx = 0, \\quad \\omega_n = \\sqrt{\\frac{k}{m}}, \\quad \\zeta = \\frac{c}{2\\sqrt{km}}',
          liveLatex: `\\omega_n = ${result.omegaN.toFixed(2)}\\text{ rad/s}, \\quad \\zeta = ${result.zeta.toFixed(3)}`,
        },
      ]}
      derivations={[
        {
          title: 'Logarithmic Decrement from Successive Peaks',
          explanation:
            'Over one damped period Td = 2π/ωd, amplitude decays by exp(−ζωn Td) = exp(−2πζ / √(1−ζ²)), allowing experimental damping estimation from free-decay ringdown.',
          latex:
            '\\delta = \\ln\\frac{x(t)}{x(t + T_d)} = \\frac{2\\pi\\zeta}{\\sqrt{1 - \\zeta^2}}',
        },
      ]}
      assumptions={[
        {
          title: 'Linear Spring & Linear Viscous Dashpot',
          detail: 'Assumes Hooke’s law F_s = kx and viscous drag F_d = cẋ.',
          breaksWhen:
            'Dry Coulomb friction produces linear (triangular) decay rather than exponential decay.',
        },
      ]}
      applications={[
        {
          title: 'Wing Flutter Ringdown & Structural Modal Testing',
          domain: 'Aerospace Structures',
          description:
            'Flight-test engineers extract damping ratio ζ from accelerometer ringdown using logarithmic decrement to ensure positive flutter margin.',
        },
      ]}
      questions={[
        {
          id: 'vib-free-q1',
          prompt:
            'If you quadruple spring stiffness k while keeping mass m and damping c fixed, what happens to natural frequency ωn and damping ratio ζ?',
          options: [
            'Both ωn and ζ double',
            'ωn doubles while ζ halves because c_crit = 2√(km) doubles',
            'ωn quadruples while ζ stays unchanged',
            'ωn halves while ζ doubles',
          ],
          correctIndex: 1,
          explanation:
            'ωn = √(k/m) doubles, and critical damping c_crit = 2√(km) also doubles—reducing ζ = c/c_crit by half!',
          scenarioLabel: 'Test High Stiffness',
          scenarioParams: { massKg: 2, stiffnessNm: 200, dampingNsM: 3 },
        },
      ]}
      references={[
        {
          citation: 'Singiresu S. Rao, Mechanical Vibrations (6th ed.)',
          detail: 'Chapter 2: Free Vibration of Single-Degree-of-Freedom Systems.',
        },
      ]}
      validationSummary="Verified exact energy conservation for c = 0 and monotonic dissipation for c > 0 in Vitest."
    />
  );
}
