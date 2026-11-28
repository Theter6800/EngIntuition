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
import { PID_PLANTS, simulatePidLoop, type PidPlantId } from '@/physics/controls/pid';

interface PidParams extends Record<string, number | boolean | string> {
  plantId: PidPlantId;
  kp: number;
  ki: number;
  kd: number;
  enableDisturbance: boolean;
  enableSaturation: boolean;
  saturationLimit: number;
  enableAntiWindup: boolean;
}

const SCHEMA: ParamSchema<PidParams> = {
  plantId: {
    type: 'string',
    default: 'second_order',
    options: ['first_order', 'second_order', 'double_integrator', 'unstable'],
  },
  kp: { type: 'number', default: 3.0, min: 0.0, max: 15.0, step: 0.2 },
  ki: { type: 'number', default: 1.6, min: 0.0, max: 10.0, step: 0.2 },
  kd: { type: 'number', default: 1.2, min: 0.0, max: 8.0, step: 0.1 },
  enableDisturbance: { type: 'boolean', default: true },
  enableSaturation: { type: 'boolean', default: false },
  saturationLimit: { type: 'number', default: 1.5, min: 0.5, max: 6.0, step: 0.25 },
  enableAntiWindup: { type: 'boolean', default: true },
};

const PRESETS: ScenarioPreset<PidParams>[] = [
  {
    id: 'p-only-droop',
    label: 'P-Only Droop (Ki=0)',
    params: { plantId: 'first_order', kp: 2.0, ki: 0, kd: 0, enableSaturation: false },
  },
  {
    id: 'well-tuned',
    label: 'Well-Tuned PID',
    params: { plantId: 'second_order', kp: 4.0, ki: 2.0, kd: 2.2, enableSaturation: false },
  },
  {
    id: 'windup-trap',
    label: 'Integrator Windup Trap',
    params: {
      plantId: 'second_order',
      kp: 4.0,
      ki: 5.0,
      kd: 0.5,
      enableSaturation: true,
      saturationLimit: 1.4,
      enableAntiWindup: false,
    },
  },
  {
    id: 'anti-windup-fix',
    label: 'Anti-Windup Clamped',
    params: {
      plantId: 'second_order',
      kp: 4.0,
      ki: 5.0,
      kd: 0.5,
      enableSaturation: true,
      saturationLimit: 1.4,
      enableAntiWindup: true,
    },
  },
  {
    id: 'pendulum',
    label: 'Stabilize Unstable Plant',
    params: { plantId: 'unstable', kp: 6.0, ki: 1.0, kd: 2.5, enableSaturation: false },
  },
];

export function PidControllerExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const sim = useMemo(
    () =>
      simulatePidLoop({
        plantId: params.plantId,
        kp: params.kp,
        ki: params.ki,
        kd: params.kd,
        setpoint: 1.0,
        disturbanceTimeS: params.enableDisturbance ? 6.0 : null,
        disturbanceAmplitude: -0.7,
        enableSaturation: params.enableSaturation,
        saturationLimit: params.saturationLimit,
        enableAntiWindup: params.enableAntiWindup,
        tEnd: 12.0,
      }),
    [
      params.enableAntiWindup,
      params.enableDisturbance,
      params.enableSaturation,
      params.kd,
      params.ki,
      params.kp,
      params.plantId,
      params.saturationLimit,
    ],
  );

  const plantMeta = PID_PLANTS[params.plantId];

  const regime = sim.diverged
    ? { label: 'Closed-Loop Unstable / Diverged', tone: 'critical' as const, pulse: true }
    : params.enableSaturation && !params.enableAntiWindup && sim.saturatedFractionPct > 5
      ? {
          label: `Integrator Windup Active (OS = ${sim.overshootPct.toFixed(0)}%)`,
          tone: 'shock' as const,
        }
      : sim.steadyStateError < 0.03
        ? {
            label: `Tracking Stable (SSE = ${(sim.steadyStateError * 100).toFixed(1)}%)`,
            tone: 'expansion' as const,
          }
        : {
            label: `Steady-State Droop (${(sim.steadyStateError * 100).toFixed(1)}%)`,
            tone: 'signal' as const,
          };

  const ySeries = sim.samples.map((s) => ({ x: s.t, y: s.y }));
  const rSeries = sim.samples.map((s) => ({ x: s.t, y: s.r }));
  const uSeries = sim.samples.map((s) => ({ x: s.t, y: s.u }));
  const uUnsatSeries = sim.samples.map((s) => ({ x: s.t, y: s.uUnsat }));

  return (
    <ExplainerShell
      subjectId="control-systems"
      subjectTitle="Control Systems"
      title="PID Controller Behavior"
      tagline="Tune Proportional, Integral, and Derivative gains in real time—then break the linear assumption with actuator saturation and integral windup."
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
            label="Controlled Plant P(s)"
            value={params.plantId}
            options={[
              { value: 'first_order', label: '1/(s+1)' },
              { value: 'second_order', label: '2nd-Order' },
              { value: 'double_integrator', label: '1/s²' },
              { value: 'unstable', label: '1/(s²−1)' },
            ]}
            onChange={(v) => setParam('plantId', v)}
          />
          <ParameterSlider
            label="Proportional Gain"
            symbol="Kp"
            value={params.kp}
            min={0}
            max={15}
            step={0.2}
            onChange={(v) => setParam('kp', v)}
          />
          <ParameterSlider
            label="Integral Gain"
            symbol="Ki"
            value={params.ki}
            min={0}
            max={10}
            step={0.2}
            onChange={(v) => setParam('ki', v)}
          />
          <ParameterSlider
            label="Derivative Gain"
            symbol="Kd"
            value={params.kd}
            min={0}
            max={8}
            step={0.1}
            onChange={(v) => setParam('kd', v)}
          />
          <ToggleControl
            label="Inject Load Disturbance at t = 6 s"
            checked={params.enableDisturbance}
            onChange={(v) => setParam('enableDisturbance', v)}
            description="Tests disturbance rejection (requires Ki > 0 on Type-0 plants to eliminate offset)."
          />
          <ToggleControl
            label="Actuator Saturation Limit"
            checked={params.enableSaturation}
            onChange={(v) => setParam('enableSaturation', v)}
            badge="Break Assumption"
            tone="shock"
            description="Clamps physical actuator effort u(t) to ±u_max."
          />
          {params.enableSaturation && (
            <>
              <ParameterSlider
                label="Actuator Max Effort"
                symbol="u_max"
                value={params.saturationLimit}
                min={0.5}
                max={6.0}
                step={0.25}
                onChange={(v) => setParam('saturationLimit', v)}
              />
              <ToggleControl
                label="Anti-Windup Clamping"
                checked={params.enableAntiWindup}
                onChange={(v) => setParam('enableAntiWindup', v)}
                description="Freezes integrator accumulation while the actuator is saturated."
              />
            </>
          )}
        </>
      }
      primaryViz={
        <div className="space-y-4">
          <SvgStage viewBox="0 0 600 135" ariaLabel="Closed-loop PID block diagram">
            <text x="20" y="20" fill="var(--text-muted)" fontSize="11" fontFamily="monospace">
              Closed-Loop Feedback Topology • {plantMeta.label}
            </text>
            {/* Summing junction */}
            <circle
              cx="90"
              cy="68"
              r="14"
              fill="var(--bg-elevated)"
              stroke="var(--border-strong)"
              strokeWidth="2"
            />
            <text
              x="90"
              y="72"
              textAnchor="middle"
              fill="var(--text-primary)"
              fontSize="13"
              fontFamily="monospace"
            >
              Σ
            </text>
            <line
              x1="25"
              y1="68"
              x2="74"
              y2="68"
              stroke="var(--phys-expansion)"
              strokeWidth="2"
              markerEnd="url(#arrow-expansion)"
            />
            <text x="30" y="60" fill="var(--phys-expansion)" fontSize="11" fontFamily="monospace">
              r=1
            </text>

            {/* PID Box */}
            <line
              x1="104"
              y1="68"
              x2="155"
              y2="68"
              stroke="var(--phys-signal)"
              strokeWidth="2"
              markerEnd="url(#arrow-signal)"
            />
            <rect
              x="158"
              y="42"
              width="130"
              height="52"
              rx="8"
              fill="var(--bg-elevated)"
              stroke="var(--phys-signal)"
              strokeWidth="2"
            />
            <text
              x="223"
              y="64"
              textAnchor="middle"
              fill="var(--text-primary)"
              fontSize="11"
              fontFamily="monospace"
              fontWeight="600"
            >
              PID Controller
            </text>
            <text
              x="223"
              y="81"
              textAnchor="middle"
              fill="var(--phys-signal)"
              fontSize="10"
              fontFamily="monospace"
            >
              {params.kp.toFixed(1)} | {params.ki.toFixed(1)} | {params.kd.toFixed(1)}
            </text>

            {/* Saturation block */}
            <line
              x1="288"
              y1="68"
              x2="328"
              y2="68"
              stroke="var(--phys-shock)"
              strokeWidth="2"
              markerEnd="url(#arrow-shock)"
            />
            <rect
              x="330"
              y="48"
              width="76"
              height="40"
              rx="6"
              fill="var(--bg-elevated)"
              stroke={params.enableSaturation ? 'var(--phys-shock)' : 'var(--border-subtle)'}
              strokeWidth="2"
            />
            <text
              x="368"
              y="72"
              textAnchor="middle"
              fill={params.enableSaturation ? 'var(--phys-shock)' : 'var(--text-muted)'}
              fontSize="10"
              fontFamily="monospace"
            >
              {params.enableSaturation ? `±${params.saturationLimit.toFixed(1)}` : 'Linear'}
            </text>

            {/* Plant block */}
            <line
              x1="406"
              y1="68"
              x2="444"
              y2="68"
              stroke="var(--phys-signal)"
              strokeWidth="2"
              markerEnd="url(#arrow-signal)"
            />
            <rect
              x="446"
              y="42"
              width="106"
              height="52"
              rx="8"
              fill="var(--bg-elevated)"
              stroke="var(--border-strong)"
              strokeWidth="2"
            />
            <text
              x="499"
              y="65"
              textAnchor="middle"
              fill="var(--text-primary)"
              fontSize="11"
              fontFamily="monospace"
              fontWeight="600"
            >
              Plant P(s)
            </text>
            <text
              x="499"
              y="81"
              textAnchor="middle"
              fill="var(--text-secondary)"
              fontSize="10"
              fontFamily="monospace"
            >
              {params.enableDisturbance ? '+Dist @6s' : 'No Dist.'}
            </text>

            {/* Output & feedback path */}
            <line x1="552" y1="68" x2="585" y2="68" stroke="var(--phys-signal)" strokeWidth="2" />
            <polyline
              points="568,68 568,118 90,118 90,85"
              fill="none"
              stroke="var(--text-muted)"
              strokeWidth="1.8"
              markerEnd="url(#arrow-signal)"
            />
            <text x="572" y="58" fill="var(--phys-signal)" fontSize="11" fontFamily="monospace">
              y
            </text>
          </SvgStage>

          <Plot2D
            title="Closed-Loop Output Response y(t) vs. Setpoint r(t)"
            xLabel="Time t [s]"
            yLabel="Output y(t) [-]"
            series={[
              { id: 'y', label: 'Plant Output y(t)', points: ySeries, color: 'var(--phys-signal)' },
              {
                id: 'r',
                label: 'Setpoint r(t)',
                points: rSeries,
                color: 'var(--phys-expansion)',
                dashed: true,
              },
            ]}
            referenceLines={
              params.enableDisturbance
                ? [{ axis: 'x', value: 6, label: 'Disturbance', color: 'var(--phys-shock)' }]
                : []
            }
            xDomain={[0, 12]}
            height={235}
          />
        </div>
      }
      secondaryViz={
        <Plot2D
          title="Actuator Effort u(t) vs. Unsaturated Command u_raw(t)"
          xLabel="Time t [s]"
          yLabel="Control Signal u(t)"
          series={[
            { id: 'u', label: 'Applied u(t)', points: uSeries, color: 'var(--phys-shock)' },
            ...(params.enableSaturation
              ? [
                  {
                    id: 'u-raw',
                    label: 'Unsaturated Command',
                    points: uUnsatSeries,
                    color: 'var(--phys-theory)',
                    dashed: true,
                  },
                ]
              : []),
          ]}
          referenceLines={
            params.enableSaturation
              ? [
                  {
                    axis: 'y',
                    value: params.saturationLimit,
                    label: '+u_max',
                    color: 'var(--phys-critical)',
                  },
                  {
                    axis: 'y',
                    value: -params.saturationLimit,
                    label: '−u_max',
                    color: 'var(--phys-critical)',
                  },
                ]
              : []
          }
          xDomain={[0, 12]}
          height={200}
        />
      }
      telemetry={[
        {
          label: 'Overshoot',
          symbol: '%OS',
          value: sim.diverged ? 'Diverged' : sim.overshootPct.toFixed(1),
          unit: sim.diverged ? undefined : '%',
          tone: sim.overshootPct > 25 || sim.diverged ? 'critical' : 'expansion',
        },
        {
          label: 'Steady Error',
          symbol: '|e_ss|',
          value: sim.diverged ? '∞' : (sim.steadyStateError * 100).toFixed(2),
          unit: sim.diverged ? undefined : '%',
          tone: sim.steadyStateError < 0.02 ? 'expansion' : 'shock',
        },
        {
          label: '2% Settling',
          symbol: 't_s',
          value: sim.settlingTime2PctS !== null ? sim.settlingTime2PctS.toFixed(2) : 'Unsettled',
          unit: sim.settlingTime2PctS !== null ? 's' : undefined,
        },
        {
          label: 'Integral Error',
          symbol: 'IAE',
          value: sim.iae.toFixed(2),
          sublabel: `Sat: ${sim.saturatedFractionPct.toFixed(0)}% of run`,
        },
      ]}
      intuition={
        <>
          <p>
            <strong>Proportional (Kp)</strong> reacts to present error (fast rise, but leaves
            steady-state droop on Type-0 plants). <strong>Integral (Ki)</strong> remembers past
            error to crush steady-state offset and reject constant load disturbances.{' '}
            <strong>Derivative (Kd)</strong> anticipates future error via slope, adding virtual
            damping to tame overshoot—and is essential to stabilize 1/s² or 1/(s²−1)!
          </p>
          <p>
            When physical actuators saturate, leaving Ki running blindly winds up a massive hidden
            integral state that forces huge overshoot before unwinding. Turning on{' '}
            <strong>Anti-Windup</strong> freezes integration whenever the actuator hits its limits.
          </p>
        </>
      }
      equations={[
        {
          title: 'Parallel PID Control Law (Filtered Derivative)',
          symbolicLatex: 'u(t) = K_p e(t) + K_i \\int_0^t e(\\tau)\\,d\\tau + K_d \\frac{de_f}{dt}',
          liveLatex: `K_p = ${params.kp.toFixed(1)}, \\quad K_i = ${params.ki.toFixed(1)}, \\quad K_d = ${params.kd.toFixed(1)}`,
        },
        {
          title: 'Selected Plant Model',
          symbolicLatex: plantMeta.latex,
        },
      ]}
      derivations={[
        {
          title: 'Why Derivative Action Stabilizes Double Integrator / Unstable Plants',
          explanation:
            'Closing a loop around P(s) = 1/s² with PD control yields characteristic polynomial s² + Kd s + Kp = 0. Without Kd > 0, poles remain stuck on the imaginary axis (pure oscillation)!',
          latex: '1 + \\frac{K_p + K_d s}{s^2} = 0 \\iff s^2 + K_d s + K_p = 0',
        },
      ]}
      assumptions={[
        {
          title: 'Noise-Free Measurement & Filtered Derivative',
          detail:
            'Uses a first-order derivative filter (N = 18 rad/s) to stay causal and realistic.',
          breaksWhen: 'High-frequency sensor noise gets amplified by large Kd.',
        },
      ]}
      applications={[
        {
          title: 'Spacecraft Reaction Wheel & Quadrotor Attitude Control',
          domain: 'GNC / Robotics',
          description:
            'Attitude dynamics behave like 1/(Is²), requiring PD rate damping plus bounded anti-windup integral trim for solar/gravity-gradient torques.',
        },
      ]}
      questions={[
        {
          id: 'pid-q1',
          prompt:
            'Why does the "Integrator Windup Trap" preset produce far larger overshoot than the linear PID?',
          options: [
            'Derivative gain Kd turns negative during saturation',
            'The integrator keeps accumulating error while the actuator is pinned at u_max, forcing it to stay saturated long after y crosses setpoint',
            'Kp automatically doubles',
            'The plant time constant shrinks',
          ],
          correctIndex: 1,
          explanation:
            'During saturation, the plant receives no extra control from the growing integral sum, yet that accumulated memory takes seconds to unwind after overshoot begins.',
          scenarioLabel: 'Load Windup Trap',
          scenarioParams: {
            plantId: 'second_order',
            kp: 4,
            ki: 5,
            kd: 0.5,
            enableSaturation: true,
            saturationLimit: 1.4,
            enableAntiWindup: false,
          },
        },
      ]}
      references={[
        {
          citation: 'Karl J. Åström & Richard M. Murray, Feedback Systems',
          detail: 'Chapter 11: PID Control and anti-windup conditioning.',
        },
      ]}
      validationSummary="Verified zero steady-state step error for Ki > 0 and anti-windup overshoot reduction in Vitest."
    />
  );
}
