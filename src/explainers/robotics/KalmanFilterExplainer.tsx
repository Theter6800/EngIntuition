import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveKalmanFilter } from '@/physics/robotics/kalmanFilter';

interface KfParams extends Record<string, number | boolean | string> {
  processNoiseQ: number;
  measNoiseStdM: number;
  maneuverAmplitude: number;
  plotMode: 'tracking' | 'gain';
}

const SCHEMA: ParamSchema<KfParams> = {
  processNoiseQ: { type: 'number', default: 1.2, min: 0.05, max: 12.0, step: 0.25 },
  measNoiseStdM: { type: 'number', default: 2.2, min: 0.3, max: 6.0, step: 0.2 },
  maneuverAmplitude: { type: 'number', default: 1.2, min: 0.0, max: 2.5, step: 0.2 },
  plotMode: { type: 'string', default: 'tracking', options: ['tracking', 'gain'] },
};

const PRESETS: ScenarioPreset<KfParams>[] = [
  {
    id: 'balanced-fusion',
    label: 'Balanced Q/R Tuning',
    params: { processNoiseQ: 1.2, measNoiseStdM: 2.2, maneuverAmplitude: 1.2 },
  },
  {
    id: 'trust-model-lag',
    label: 'Tiny Q (Over-Smooth Model Lag)',
    params: { processNoiseQ: 0.05, measNoiseStdM: 2.2, maneuverAmplitude: 2.2 },
  },
  {
    id: 'trust-sensor-noisy',
    label: 'High Q / Low R (Tracks Jittery GPS)',
    params: { processNoiseQ: 10.0, measNoiseStdM: 2.5, maneuverAmplitude: 1.2 },
  },
];

export function KalmanFilterExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const kf = useMemo(
    () =>
      solveKalmanFilter(params.processNoiseQ, params.measNoiseStdM, params.maneuverAmplitude, 60),
    [params.maneuverAmplitude, params.measNoiseStdM, params.processNoiseQ],
  );

  const gainPct = Math.round(kf.finalGainPos * 100);
  const barWidth = 280;
  const sensorSharePx = Math.max(8, Math.min(barWidth - 8, kf.finalGainPos * barWidth));

  const regime =
    kf.noiseReductionPct > 45
      ? {
          label: `Optimal Sensor Fusion: ${kf.noiseReductionPct.toFixed(0)}% RMS Noise Reduction (Gain K = ${kf.finalGainPos.toFixed(2)})`,
          tone: 'expansion' as const,
        }
      : params.processNoiseQ < 0.2 && params.maneuverAmplitude > 1.2
        ? {
            label: `Model Overconfidence (K = ${kf.finalGainPos.toFixed(2)}): Lagging True Maneuvers`,
            tone: 'shock' as const,
          }
        : {
            label: `Steady Kalman Gain K = ${kf.finalGainPos.toFixed(2)} (Trusts Sensor ${gainPct}% / Physics ${100 - gainPct}%)`,
            tone: 'signal' as const,
          };

  return (
    <ExplainerShell
      subjectId="robotics-systems"
      subjectTitle="Robotics & Engineering Systems"
      title="Kalman Filter Sensor Fusion (Predict–Measure–Update)"
      tagline="Balance physics prediction uncertainty Q against noisy sensor variance R to discover how Kalman Gain K emerges automatically every step."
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
            label="Process Noise (Model Trust⁻¹)"
            symbol="Q"
            value={params.processNoiseQ}
            min={0.05}
            max={12.0}
            step={0.25}
            precision={2}
            onChange={(v) => setParam('processNoiseQ', v)}
          />
          <ParameterSlider
            label="Sensor Noise Std Dev"
            symbol="σ_meas = √R"
            value={params.measNoiseStdM}
            min={0.3}
            max={6.0}
            step={0.2}
            unit="m"
            precision={1}
            onChange={(v) => setParam('measNoiseStdM', v)}
          />
          <ParameterSlider
            label="True Target Acceleration"
            symbol="a_true"
            value={params.maneuverAmplitude}
            min={0.0}
            max={2.5}
            step={0.2}
            unit="m/s²"
            precision={1}
            onChange={(v) => setParam('maneuverAmplitude', v)}
          />
          <SegmentedControl
            label="Plot View"
            value={params.plotMode}
            options={[
              { value: 'tracking', label: 'Position Tracking & ±2σ' },
              { value: 'gain', label: 'Kalman Gain K(t) & σ(t)' },
            ]}
            onChange={(v) => setParam('plotMode', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 245"
          ariaLabel="Kalman filter recursive Predict-Update loop and Q vs R trust bar"
        >
          {/* Recursive Cycle Diagram */}
          <rect
            x="42"
            y="34"
            width="155"
            height="68"
            rx="10"
            fill="var(--bg-surface)"
            stroke="var(--phys-theory)"
            strokeWidth="2"
          />
          <text
            x="119"
            y="59"
            textAnchor="middle"
            fill="var(--phys-theory)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            1. PREDICT (Physics)
          </text>
          <text
            x="119"
            y="80"
            textAnchor="middle"
            fill="var(--text-primary)"
            fontSize="10"
            fontFamily="monospace"
          >
            P⁻ = F P Fᵀ + Q
          </text>

          <line
            x1="200"
            y1="68"
            x2="246"
            y2="68"
            stroke="var(--phys-signal)"
            strokeWidth="2.4"
            markerEnd="url(#arrow-signal)"
          />

          <rect
            x="250"
            y="34"
            width="135"
            height="68"
            rx="10"
            fill="var(--bg-surface)"
            stroke="var(--phys-critical)"
            strokeWidth="2"
          />
          <text
            x="317"
            y="59"
            textAnchor="middle"
            fill="var(--phys-critical)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            2. KALMAN GAIN
          </text>
          <text
            x="317"
            y="80"
            textAnchor="middle"
            fill="var(--text-primary)"
            fontSize="10"
            fontFamily="monospace"
          >
            K = P⁻ / (P⁻ + R)
          </text>

          <line
            x1="388"
            y1="68"
            x2="432"
            y2="68"
            stroke="var(--phys-expansion)"
            strokeWidth="2.4"
            markerEnd="url(#arrow-expansion)"
          />

          <rect
            x="436"
            y="34"
            width="135"
            height="68"
            rx="10"
            fill="var(--bg-surface)"
            stroke="var(--phys-expansion)"
            strokeWidth="2"
          />
          <text
            x="503"
            y="59"
            textAnchor="middle"
            fill="var(--phys-expansion)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            3. UPDATE (Fuse)
          </text>
          <text
            x="503"
            y="80"
            textAnchor="middle"
            fill="var(--text-primary)"
            fontSize="10"
            fontFamily="monospace"
          >
            x̂ = x⁻ + K(z − Hx⁻)
          </text>

          {/* Trust Allocation Bar */}
          <text
            x="160"
            y="148"
            fill="var(--text-primary)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            Steady-State Fusion Weight: Physics ({100 - gainPct}%) vs. Sensor ({gainPct}%)
          </text>
          <rect
            x="160"
            y="162"
            width={barWidth}
            height="26"
            rx="6"
            fill="var(--phys-theory)"
            fillOpacity="0.4"
          />
          <rect
            x="160"
            y="162"
            width={sensorSharePx}
            height="26"
            rx="6"
            fill="var(--phys-expansion)"
            fillOpacity="0.85"
          />
          <text x="160" y="210" fill="var(--phys-expansion)" fontSize="10" fontFamily="monospace">
            Sensor Weight K = {kf.finalGainPos.toFixed(2)} • Raw RMS: {kf.rawSensorRmsM.toFixed(2)}{' '}
            m → Filtered: {kf.kalmanRmsM.toFixed(2)} m
          </text>
        </SvgStage>
      }
      secondaryViz={
        params.plotMode === 'tracking' ? (
          <Plot2D
            title="True Trajectory vs. Noisy GPS Measurements vs. Kalman Estimate (±2σ)"
            xLabel="Time t [s]"
            yLabel="Position x [m]"
            series={[
              {
                id: 'true',
                label: 'True Position',
                points: kf.samples.map((s) => ({ x: s.timeS, y: s.truePosM })),
                color: 'var(--phys-theory)',
                dashed: true,
              },
              {
                id: 'meas',
                label: 'Noisy Raw Sensor z_k',
                points: kf.samples.map((s) => ({ x: s.timeS, y: s.measPosM })),
                color: 'var(--phys-shock)',
                dashed: true,
              },
              {
                id: 'kf',
                label: 'Kalman Estimate x̂_k',
                points: kf.samples.map((s) => ({ x: s.timeS, y: s.estPosM })),
                color: 'var(--phys-expansion)',
              },
              {
                id: 'openloop',
                label: 'Open-Loop Dead Reckoning',
                points: kf.samples.map((s) => ({ x: s.timeS, y: s.openLoopPosM })),
                color: 'var(--phys-critical)',
                dashed: true,
              },
            ]}
            xDomain={[0, 12]}
          />
        ) : (
          <Plot2D
            title="Kalman Gain K_k & Posterior Uncertainty σ_pos(t) Convergence"
            xLabel="Time t [s]"
            yLabel="Value"
            series={[
              {
                id: 'gain',
                label: 'Kalman Gain K_pos(t)',
                points: kf.samples.map((s) => ({ x: s.timeS, y: s.kalmanGainPos })),
                color: 'var(--phys-signal)',
              },
              {
                id: 'sigma',
                label: 'Posterior Std Dev σ_pos [m]',
                points: kf.samples.map((s) => ({ x: s.timeS, y: s.sigmaPosM })),
                color: 'var(--phys-critical)',
                dashed: true,
              },
            ]}
            xDomain={[0, 12]}
          />
        )
      }
      telemetry={[
        { label: 'Steady Gain', symbol: 'K_∞', value: kf.finalGainPos.toFixed(3), tone: 'signal' },
        {
          label: 'Posterior σ',
          symbol: 'σ_pos',
          value: kf.finalSigmaPosM.toFixed(2),
          unit: 'm',
          tone: 'theory',
        },
        {
          label: 'Filtered RMS',
          symbol: 'RMS_KF',
          value: kf.kalmanRmsM.toFixed(2),
          unit: 'm',
          tone: 'expansion',
        },
        {
          label: 'Noise Cut',
          symbol: 'ΔRMS',
          value: `${kf.noiseReductionPct.toFixed(0)}%`,
          tone: kf.noiseReductionPct > 0 ? 'expansion' : 'shock',
        },
      ]}
      intuition={
        <>
          <p>
            A Kalman Filter is optimal weighted averaging in motion. In <strong>Predict</strong>,
            uncertainty P⁻ inflates by process noise <strong>Q</strong>; in <strong>Update</strong>,
            the filter compares how noisy the physics model is (P⁻) against how noisy the sensor is
            (<strong>R = σ_meas²</strong>) to pick exact optimal gain{' '}
            <strong>K = P⁻/(P⁻ + R)</strong>.
          </p>
          <p>
            Notice the fundamental trade-off: setting Q too tiny makes the filter over-trust its
            straight-line constant-velocity model—giving razor-smooth curves that{' '}
            <strong>lag behind real accelerations</strong>. Setting Q huge makes K → 1 so it follows
            maneuvers immediately yet passes sensor noise straight through!
          </p>
        </>
      }
      equations={[
        {
          title: 'Discrete-Time Linear Kalman Predict & Update',
          symbolicLatex:
            'K_k = P_{k|k-1}H^T\\left(H P_{k|k-1} H^T + R\\right)^{-1}, \\qquad \\hat{x}_{k|k} = \\hat{x}_{k|k-1} + K_k(z_k - H\\hat{x}_{k|k-1})',
          liveLatex: `K_\\infty = ${kf.finalGainPos.toFixed(3)}, \\quad \\text{RMS}_{\\text{raw}} = ${kf.rawSensorRmsM.toFixed(2)}\\text{ m} \\to ${kf.kalmanRmsM.toFixed(2)}\\text{ m}`,
        },
      ]}
      derivations={[
        {
          title: 'Why K Minimizes Posterior Trace(P_k)',
          explanation:
            'Treating P⁺(K) = (1−K)² P⁻ + K² R as a quadratic in K and setting dP⁺/dK = 0 yields K = P⁻/(P⁻ + R), the minimum-variance unbiased linear estimator.',
          latex:
            '\\frac{d}{dK}\\left[(1-K)^2 P^- + K^2 R\\right] = 0 \\implies K^* = \\frac{P^-}{P^- + R}',
        },
      ]}
      assumptions={[
        {
          title: 'Linear Gaussian White-Noise State Model',
          detail:
            'Assumes linear state transition F, measurement model H, and zero-mean uncorrelated noise.',
          breaksWhen:
            'Strongly nonlinear dynamics (radar polar-to-Cartesian or drone attitude) require Extended (EKF) or Unscented (UKF) filters.',
        },
      ]}
      applications={[
        {
          title: 'GNSS / IMU Autonomous Navigation & Battery SOC',
          domain: 'Robotics, Aerospace & EVs',
          description:
            'Self-driving cars and spacecraft fuse high-rate noisy IMUs (Predict) with drift-free GPS/star-trackers (Update) at millisecond rates via Kalman variants.',
        },
      ]}
      questions={[
        {
          id: 'kf-q1',
          prompt:
            'What happens to Kalman Filter tracking when the target executes strong sinusoidal accelerations while Q is kept very small (Q = 0.05)?',
          options: [
            'Gain K climbs to 1.0 immediately',
            'Filter over-trusts its constant-velocity model (tiny K), smoothing noise yet lagging real turns',
            'Measurements are rejected completely',
            'Sensor noise R becomes negative',
          ],
          correctIndex: 1,
          explanation:
            'Tiny Q shrinks P⁻ relative to R, driving Kalman gain K close to 0 so new sensor measurements barely correct the straight-line prediction.',
          scenarioLabel: 'See Over-Smooth Model Lag',
          scenarioParams: {
            processNoiseQ: 0.05,
            measNoiseStdM: 2.2,
            maneuverAmplitude: 2.2,
            plotMode: 'tracking',
          },
        },
      ]}
      references={[
        {
          citation: 'Rudolf E. Kálmán (1960); Dan Simon, Optimal State Estimation',
          detail:
            'A New Approach to Linear Filtering and Prediction Problems (ASME J. Basic Eng.).',
        },
      ]}
      validationSummary="Verified Kalman gain bounds 0 < K < 1, covariance contraction, and RMS noise reduction over raw GPS in Vitest."
    />
  );
}
