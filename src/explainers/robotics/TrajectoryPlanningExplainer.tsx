import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import {
  solveTrajectoryProfile,
  type TrajectoryProfileType,
} from '@/physics/robotics/trajectoryPlanning';

interface TrajParams extends Record<string, number | boolean | string> {
  profile: TrajectoryProfileType;
  distanceM: number;
  vMaxLimitMs: number;
  aMaxLimitMs2: number;
  plotMode: 'motion' | 'kinematics';
}

const SCHEMA: ParamSchema<TrajParams> = {
  profile: {
    type: 'string',
    default: 'minimumJerk',
    options: ['trapezoid', 'minimumJerk', 'scurve'],
  },
  distanceM: { type: 'number', default: 4.0, min: 0.5, max: 10.0, step: 0.5 },
  vMaxLimitMs: { type: 'number', default: 2.0, min: 0.5, max: 4.0, step: 0.25 },
  aMaxLimitMs2: { type: 'number', default: 2.5, min: 0.5, max: 6.0, step: 0.25 },
  plotMode: { type: 'string', default: 'kinematics', options: ['kinematics', 'motion'] },
};

const PRESETS: ScenarioPreset<TrajParams>[] = [
  {
    id: 'min-jerk-smooth',
    label: 'Minimum-Jerk Quintic (Human-Like C²)',
    params: { profile: 'minimumJerk', distanceM: 4.0, vMaxLimitMs: 2.0, aMaxLimitMs2: 2.5 },
  },
  {
    id: 'bang-coast-trap',
    label: 'Time-Optimal Trapezoid (∞ Jerk Spikes)',
    params: { profile: 'trapezoid', distanceM: 4.0, vMaxLimitMs: 2.0, aMaxLimitMs2: 2.5 },
  },
  {
    id: 'short-triangular',
    label: 'Short Move (Triangular Peak v < v_max)',
    params: { profile: 'trapezoid', distanceM: 1.0, vMaxLimitMs: 3.0, aMaxLimitMs2: 2.0 },
  },
];

export function TrajectoryPlanningExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const traj = useMemo(
    () =>
      solveTrajectoryProfile(
        params.profile,
        params.distanceM,
        params.vMaxLimitMs,
        params.aMaxLimitMs2,
        120,
      ),
    [params.aMaxLimitMs2, params.distanceM, params.profile, params.vMaxLimitMs],
  );

  // Compare time-optimal vs smooth duration
  const trapRef = useMemo(
    () =>
      solveTrajectoryProfile(
        'trapezoid',
        params.distanceM,
        params.vMaxLimitMs,
        params.aMaxLimitMs2,
        40,
      ),
    [params.aMaxLimitMs2, params.distanceM, params.vMaxLimitMs],
  );

  const timePenaltyPct =
    ((traj.totalTimeS - trapRef.totalTimeS) / Math.max(1e-6, trapRef.totalTimeS)) * 100;

  const regime = !traj.isJerkFinite
    ? {
        label: traj.isTriangular
          ? `Triangular Bang–Bang Profile (T = ${traj.totalTimeS.toFixed(2)} s, ∞ Jerk Switching)`
          : `Time-Optimal Trapezoid (T = ${traj.totalTimeS.toFixed(2)} s, ∞ Jerk at Corners)`,
        tone: 'shock' as const,
      }
    : {
        label: `Smooth Finite-Jerk ${params.profile === 'minimumJerk' ? 'Quintic' : 'S-Curve'} (T = ${traj.totalTimeS.toFixed(2)} s, +${timePenaltyPct.toFixed(0)}% vs Trap)`,
        tone: 'expansion' as const,
      };

  // Sample evenly spaced time-lapse carriage snapshots across 0..T
  const trackStart = 70;
  const trackEnd = 530;
  const carriageIndices = [0, 12, 24, 38, 55, 72, 90, 106, 120];

  return (
    <ExplainerShell
      subjectId="robotics-systems"
      subjectTitle="Robotics & Engineering Systems"
      title="Robotic Trajectory Planning: Trapezoid vs. Minimum-Jerk"
      tagline="Trade cycle time against mechanical jerk: compare bang–coast–bang acceleration steps with C² minimum-jerk quintics and harmonic S-curves."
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
            label="Profile Law"
            value={params.profile}
            options={[
              { value: 'minimumJerk', label: 'Min-Jerk Quintic' },
              { value: 'scurve', label: 'Harmonic S-Curve' },
              { value: 'trapezoid', label: 'Trapezoid' },
            ]}
            onChange={(v) => setParam('profile', v)}
          />
          <ParameterSlider
            label="Move Distance"
            symbol="Δq"
            value={params.distanceM}
            min={0.5}
            max={10.0}
            step={0.5}
            unit="m"
            precision={1}
            onChange={(v) => setParam('distanceM', v)}
          />
          <ParameterSlider
            label="Max Velocity Limit"
            symbol="v_max"
            value={params.vMaxLimitMs}
            min={0.5}
            max={4.0}
            step={0.25}
            unit="m/s"
            precision={2}
            onChange={(v) => setParam('vMaxLimitMs', v)}
          />
          <ParameterSlider
            label="Max Accel Limit"
            symbol="a_max"
            value={params.aMaxLimitMs2}
            min={0.5}
            max={6.0}
            step={0.25}
            unit="m/s²"
            precision={2}
            onChange={(v) => setParam('aMaxLimitMs2', v)}
          />
          <SegmentedControl
            label="Plot Variables"
            value={params.plotMode}
            options={[
              { value: 'kinematics', label: 'Vel v(t) & Accel a(t)' },
              { value: 'motion', label: 'Position q(t) & Jerk j(t)' },
            ]}
            onChange={(v) => setParam('plotMode', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 225"
          ariaLabel="Equal-dt strobe snapshots of carriage spacing along linear rail"
        >
          {/* Linear guide rail */}
          <line
            x1={trackStart}
            y1="125"
            x2={trackEnd}
            y2="125"
            stroke="var(--border-strong)"
            strokeWidth="4"
            strokeLinecap="round"
          />

          {/* Equal time-interval strobe markers showing slow starts, fast mid-travel, soft stops */}
          {carriageIndices.map((idx, order) => {
            const s = traj.samples[idx];
            if (!s) return null;
            const px =
              trackStart + (s.posM / Math.max(1e-6, params.distanceM)) * (trackEnd - trackStart);
            const opacity = 0.25 + (order / carriageIndices.length) * 0.75;
            return (
              <g key={idx}>
                <rect
                  x={px - 10}
                  y="98"
                  width="20"
                  height="27"
                  rx="4"
                  fill={traj.isJerkFinite ? 'var(--phys-expansion)' : 'var(--phys-shock)'}
                  fillOpacity={opacity}
                  stroke="var(--text-primary)"
                  strokeWidth="1.2"
                />
                <circle cx={px} cy="125" r="3" fill="var(--phys-signal)" />
              </g>
            );
          })}

          <text
            x={trackStart}
            y="156"
            textAnchor="middle"
            fill="var(--text-muted)"
            fontSize="11"
            fontFamily="monospace"
          >
            q = 0
          </text>
          <text
            x={trackEnd}
            y="156"
            textAnchor="middle"
            fill="var(--text-muted)"
            fontSize="11"
            fontFamily="monospace"
          >
            Δq = {params.distanceM.toFixed(1)} m (T = {traj.totalTimeS.toFixed(2)} s)
          </text>
          <text
            x="300"
            y="190"
            textAnchor="middle"
            fill="var(--phys-signal)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="600"
          >
            Equal-Δt Motion Strobe: Cluster = Slow Accel/Decel • Wide Gaps = High Cruise Speed
          </text>
          <text
            x="16"
            y="24"
            fill="var(--text-primary)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="600"
          >
            Peak Vel: {traj.vPeakActualMs.toFixed(2)}/{params.vMaxLimitMs.toFixed(2)} m/s • Peak
            Accel: {traj.aPeakActualMs2.toFixed(2)}/{params.aMaxLimitMs2.toFixed(2)} m/s²
          </text>
        </SvgStage>
      }
      secondaryViz={
        params.plotMode === 'kinematics' ? (
          <Plot2D
            title="Velocity v(t) and Acceleration a(t) Time Histories"
            xLabel="Time t [s]"
            yLabel="Velocity [m/s] or Accel [m/s²]"
            series={[
              {
                id: 'vel',
                label: 'Velocity v(t) [m/s]',
                points: traj.samples.map((s) => ({ x: s.timeS, y: s.velMs })),
                color: 'var(--phys-signal)',
              },
              {
                id: 'acc',
                label: 'Acceleration a(t) [m/s²]',
                points: traj.samples.map((s) => ({ x: s.timeS, y: s.accelMs2 })),
                color: 'var(--phys-shock)',
                dashed: true,
              },
            ]}
            xDomain={[0, traj.totalTimeS]}
          />
        ) : (
          <Plot2D
            title="Position q(t) & Jerk j(t) = da/dt (Vibration Excitation Proxy)"
            xLabel="Time t [s]"
            yLabel="Position [m] or Scaled Jerk"
            series={[
              {
                id: 'pos',
                label: 'Position q(t) [m]',
                points: traj.samples.map((s) => ({ x: s.timeS, y: s.posM })),
                color: 'var(--phys-expansion)',
              },
              {
                id: 'jerk',
                label: 'Jerk j(t) [×0.2 m/s³]',
                points: traj.samples.map((s) => ({ x: s.timeS, y: s.jerkMs3 * 0.2 })),
                color: 'var(--phys-critical)',
                dashed: true,
              },
            ]}
            xDomain={[0, traj.totalTimeS]}
          />
        )
      }
      telemetry={[
        {
          label: 'Move Time',
          symbol: 'T',
          value: traj.totalTimeS.toFixed(2),
          unit: 's',
          tone: 'signal',
        },
        {
          label: 'Peak Speed',
          symbol: 'v_pk',
          value: traj.vPeakActualMs.toFixed(2),
          unit: 'm/s',
          tone: 'expansion',
        },
        {
          label: 'Peak Accel',
          symbol: 'a_pk',
          value: traj.aPeakActualMs2.toFixed(2),
          unit: 'm/s²',
          tone: 'critical',
        },
        {
          label: 'Peak Jerk',
          symbol: 'j_pk',
          value: traj.isJerkFinite ? traj.jPeakActualMs3.toFixed(1) : '∞ Impulse',
          unit: traj.isJerkFinite ? 'm/s³' : undefined,
          tone: traj.isJerkFinite ? 'theory' : 'shock',
        },
      ]}
      intuition={
        <>
          <p>
            To cross distance Δq in the <strong>shortest possible time</strong>, a trapezoidal
            profile slams acceleration instantly from 0 to +a_max, coasts at v_max, then slams to
            −a_max. Those vertical acceleration walls have{' '}
            <strong>infinite jerk (j = da/dt = ∞)</strong>
            —ringing belts, gearboxes, and flexible robot arms like a hammer strike.
          </p>
          <p>
            Switching to a <strong>Minimum-Jerk Quintic polynomial</strong> forces position,
            velocity, AND acceleration all to start and end smoothly at zero—minimizing integral ∫j²
            dt while paying only a modest cycle-time penalty.
          </p>
        </>
      }
      equations={[
        {
          title: 'Minimum-Jerk Quintic Scaling & Time-Optimal Bound',
          symbolicLatex:
            's(\\tau) = 10\\tau^3 - 15\\tau^4 + 6\\tau^5, \\qquad T_{\\min} = \\max\\!\\left(\\frac{15\\Delta q}{8 v_{\\max}},\\; \\sqrt{\\frac{10\\Delta q}{\\sqrt{3}\\,a_{\\max}}}\\right)',
          liveLatex: `T = ${traj.totalTimeS.toFixed(2)}\\text{ s}, \\quad v_{\\text{pk}} = ${traj.vPeakActualMs.toFixed(2)}\\text{ m/s}`,
        },
      ]}
      derivations={[
        {
          title: 'Euler–Lagrange Optimality of the 5th-Order Polynomial',
          explanation:
            'Minimizing squared jerk ∫₀ᵀ (d³q/dt³)² dt yields Euler–Lagrange equation d⁶q/dt⁶ = 0, whose exact general solution is a quintic polynomial.',
          latex:
            '\\delta\\!\\int_0^T \\left(\\frac{d^3 q}{dt^3}\\right)^2 dt = 0 \\implies \\frac{d^6 q}{dt^6} = 0',
        },
      ]}
      assumptions={[
        {
          title: 'Unconstrained Kinematic Limits (1D Axis)',
          detail: 'Applies scalar limits v_max, a_max to a single axis or arc-length path s(t).',
          breaksWhen:
            'Multi-axis torque-coupled arms require dynamic path parameterization respecting J(q), Coriolis, and motor torque curves.',
        },
      ]}
      applications={[
        {
          title: 'CNC Milling, Semiconductor Wafer Steppers & Cobots',
          domain: 'Precision Mechatronics',
          description:
            'High-speed pick-and-place gantries and wafer scanners use finite-jerk S-curves or quintics to settle within nanometers without waiting for structural ringing to die down.',
        },
      ]}
      questions={[
        {
          id: 'tp-q1',
          prompt:
            'In a trapezoidal profile over a very short distance (Δq < v_max² / a_max), what shape does the velocity curve take?',
          options: [
            'Pure flat constant velocity',
            'Triangular (accelerates up, never hits v_max, immediately decelerates)',
            'Negative overshoot',
            'Infinite duration',
          ],
          correctIndex: 1,
          explanation:
            'Because Δq is shorter than the distance needed to reach v_max and stop again, the coast phase vanishes into a sharp triangle.',
          scenarioLabel: 'See Short Triangular Move',
          scenarioParams: {
            profile: 'trapezoid',
            distanceM: 1.0,
            vMaxLimitMs: 3.0,
            aMaxLimitMs2: 2.0,
          },
        },
      ]}
      references={[
        {
          citation: 'T. Flash & N. Hogan (1985); Kevin M. Lynch & Frank C. Park, Modern Robotics',
          detail: 'Chapter 9: Trajectory Generation (Polynomial, Trapezoidal & S-Curve Scaling).',
        },
      ]}
      validationSummary="Verified trapezoidal triangular threshold Δq < v²/a, exact C² quintic endpoint smoothness, and velocity/accel limit compliance in Vitest."
    />
  );
}
