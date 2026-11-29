import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveFlywheelAndGyro } from '@/physics/tom/linkagesGearsFlywheel';

interface FlyParams extends Record<string, number | boolean | string> {
  meanSpeedRpm: number;
  csCoeff: number;
  rippleAmpNm: number;
  precessionRadS: number;
}

const SCHEMA: ParamSchema<FlyParams> = {
  meanSpeedRpm: { type: 'number', default: 300, min: 100, max: 1200, step: 50 },
  csCoeff: { type: 'number', default: 0.02, min: 0.005, max: 0.08, step: 0.005 },
  rippleAmpNm: { type: 'number', default: 180, min: 40, max: 400, step: 20 },
  precessionRadS: { type: 'number', default: 0.5, min: 0.0, max: 2.0, step: 0.1 },
};

const PRESETS: ScenarioPreset<FlyParams>[] = [
  {
    id: 'ic-engine-flywheel',
    label: 'Smooth Engine (C_s = 2%, 300 rpm)',
    params: { meanSpeedRpm: 300, csCoeff: 0.02, rippleAmpNm: 180, precessionRadS: 0.5 },
  },
  {
    id: 'tight-punch-press',
    label: 'Tight Speed Spec (C_s = 0.5% → Huge Inertia)',
    params: { meanSpeedRpm: 200, csCoeff: 0.005, rippleAmpNm: 300, precessionRadS: 0.3 },
  },
];

export function FlywheelGyroExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const fw = useMemo(
    () =>
      solveFlywheelAndGyro(
        params.meanSpeedRpm,
        params.csCoeff,
        500,
        params.rippleAmpNm,
        1500,
        params.precessionRadS,
      ),
    [params.csCoeff, params.meanSpeedRpm, params.precessionRadS, params.rippleAmpNm],
  );

  const regime = {
    label: `Max Excess Energy ΔE = ${fw.deltaEnergyJ.toFixed(0)} J → Need I = ${fw.requiredInertiaKgM2.toFixed(2)} kg·m²`,
    tone: fw.requiredInertiaKgM2 > 12 ? ('shock' as const) : ('expansion' as const),
  };

  return (
    <ExplainerShell
      subjectId="theory-of-machines"
      subjectTitle="Theory of Machines"
      title="Flywheel Energy Fluctuation (ΔE) & Gyroscopic Couple"
      tagline="Integrate turning-moment loops T(θ) − T_mean to find ΔE = E_max − E_min and size flywheel inertia I = ΔE / (ω² C_s)."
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
            label="Mean Shaft Speed"
            symbol="N"
            value={params.meanSpeedRpm}
            min={100}
            max={1200}
            step={50}
            unit="rpm"
            onChange={(v) => setParam('meanSpeedRpm', v)}
          />
          <ParameterSlider
            label="Fluctuation Coeff."
            symbol="C_s"
            value={params.csCoeff}
            min={0.005}
            max={0.08}
            step={0.005}
            precision={3}
            onChange={(v) => setParam('csCoeff', v)}
          />
          <ParameterSlider
            label="Torque Ripple Amp."
            symbol="ΔT"
            value={params.rippleAmpNm}
            min={40}
            max={400}
            step={20}
            unit="N·m"
            onChange={(v) => setParam('rippleAmpNm', v)}
          />
          <ParameterSlider
            label="Turn Precession Rate"
            symbol="ω_p"
            value={params.precessionRadS}
            min={0}
            max={2.0}
            step={0.1}
            unit="rad/s"
            precision={1}
            onChange={(v) => setParam('precessionRadS', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 225"
          ariaLabel="Flywheel sizing and right-hand gyroscopic reaction diagram"
        >
          <circle
            cx="155"
            cy="112"
            r="64"
            fill="var(--phys-signal)"
            fillOpacity="0.16"
            stroke="var(--phys-signal)"
            strokeWidth="6"
          />
          <circle
            cx="155"
            cy="112"
            r="22"
            fill="var(--bg-surface)"
            stroke="var(--text-primary)"
            strokeWidth="2.5"
          />
          <text
            x="155"
            y="198"
            textAnchor="middle"
            fill="var(--phys-signal)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            I_req = {fw.requiredInertiaKgM2.toFixed(2)} kg·m²
          </text>

          <rect
            x="285"
            y="34"
            width="290"
            height="156"
            rx="10"
            fill="var(--bg-surface)"
            stroke="var(--border-subtle)"
            strokeWidth="1.5"
          />
          <text
            x="304"
            y="62"
            fill="var(--text-primary)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            Flywheel + Gyro Summary
          </text>
          <text x="304" y="90" fill="var(--phys-expansion)" fontSize="11" fontFamily="monospace">
            Max Energy Swing ΔE : {fw.deltaEnergyJ.toFixed(1)} J
          </text>
          <text x="304" y="114" fill="var(--phys-signal)" fontSize="11" fontFamily="monospace">
            Mean ω : {fw.omegaRadS.toFixed(1)} rad/s
          </text>
          <text x="304" y="138" fill="var(--phys-critical)" fontSize="11" fontFamily="monospace">
            Required I = ΔE/(ω²Cs): {fw.requiredInertiaKgM2.toFixed(2)} kg·m²
          </text>
          <text
            x="304"
            y="166"
            fill="var(--phys-shock)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            Gyro Reaction (I_r=1.8): {fw.gyroCoupleNm.toFixed(1)} N·m
          </text>
        </SvgStage>
      }
      secondaryViz={
        <Plot2D
          title="Turning Moment T(θ) vs. Mean Load Torque T_mean"
          xLabel="Crank Angle θ [deg]"
          yLabel="Torque T [N·m]"
          series={[
            {
              id: 'torque',
              label: 'Engine Turning Moment T(θ)',
              points: fw.tmCurve.map((p) => ({ x: p.thetaDeg, y: p.torqueNm })),
              color: 'var(--phys-shock)',
            },
          ]}
          referenceLines={[
            { axis: 'y', value: 500, label: 'Mean T = 500 N·m', color: 'var(--phys-signal)' },
          ]}
          xDomain={[0, 360]}
        />
      }
      telemetry={[
        {
          label: 'Energy Swing ΔE',
          symbol: 'ΔE',
          value: fw.deltaEnergyJ.toFixed(0),
          unit: 'J',
          tone: 'expansion',
        },
        {
          label: 'Required I',
          symbol: 'I',
          value: fw.requiredInertiaKgM2.toFixed(2),
          unit: 'kg·m²',
          tone: 'critical',
        },
        {
          label: 'Gyro Couple',
          symbol: 'C_g',
          value: fw.gyroCoupleNm.toFixed(1),
          unit: 'N·m',
          tone: 'shock',
        },
        {
          label: 'Mean Speed',
          symbol: 'ω',
          value: fw.omegaRadS.toFixed(1),
          unit: 'rad/s',
          tone: 'signal',
        },
      ]}
      intuition={
        <>
          <p>
            Whenever engine torque rises above load torque, excess area goes into speeding up the
            flywheel; when it drops below, the flywheel slows slightly. Always integrate{' '}
            <strong>cumulative energy</strong> across every zero-crossing to get{' '}
            <strong>ΔE = E_max − E_min</strong>—not just any single positive loop!
          </p>
          <p>
            Meanwhile, turning a spinning rotor vector at precession ω_p creates reactive{' '}
            <strong>Gyroscopic Couple C = I ω ω_p</strong> perpendicular to both spin and
            precession!
          </p>
        </>
      }
      equations={[
        {
          title: 'Flywheel Sizing & Gyroscopic Reaction Couple',
          symbolicLatex:
            '\\Delta E = I\\,\\omega^2 C_s = E_{\\max} - E_{\\min}, \\qquad C_{\\text{gyro}} = I_r\\,\\omega_{\\text{spin}}\\,\\omega_p',
          liveLatex: `I = \\frac{${fw.deltaEnergyJ.toFixed(0)}}{${fw.omegaRadS.toFixed(1)}^2 \\times ${params.csCoeff.toFixed(3)}} = ${fw.requiredInertiaKgM2.toFixed(2)}\\text{ kg}\\cdot\\text{m}^2`,
        },
      ]}
      derivations={[
        {
          title: 'From ΔKE = ½I(ω_max² − ω_min²) to I ω² C_s',
          explanation:
            'Factoring (ω_max + ω_min)/2 = ω_mean and (ω_max − ω_min)/ω_mean = C_s collapses kinetic energy change cleanly to ΔE = I ω² C_s.',
          latex:
            '\\Delta E = \\frac{1}{2}I(\\omega_{\\max} + \\omega_{\\min})(\\omega_{\\max} - \\omega_{\\min}) = I\\omega^2 C_s',
        },
      ]}
      assumptions={[
        {
          title: 'Small Speed Fluctuation (C_s ≪ 1) & Constant Load Torque',
          detail: 'Assumes arithmetic mean speed approximates steady rotation.',
          breaksWhen: 'Large C_s (> 0.2) breaks linear ω_mean approximation.',
        },
      ]}
      applications={[
        {
          title: 'Punch Presses, Piston Engines & Ship Stabilizers',
          domain: 'Machinery Dynamics',
          description:
            'Mechanical stamping presses store energy over 330° of idle rotation in a heavy rim flywheel to deliver huge forging peaks over 30°.',
        },
      ]}
      questions={[
        {
          id: 'fg-q1',
          prompt:
            'GATE NAT: A flywheel rotating at mean speed ω = 20 rad/s absorbs ΔE = 800 J with coefficient of fluctuation of speed C_s = 0.02. Compute required moment of inertia I (in kg·m²).',
          options: [],
          correctIndex: -1,
          natAnswer: { target: 100, toleranceAbs: 1.0, unit: 'kg·m²' },
          explanation: 'I = ΔE / (ω² C_s) = 800 / (400 × 0.02) = 800 / 8 = 100 kg·m².',
          scenarioLabel: 'Load Smooth Engine Preset',
          scenarioParams: {
            meanSpeedRpm: 300,
            csCoeff: 0.02,
            rippleAmpNm: 180,
            precessionRadS: 0.5,
          },
        },
      ]}
      references={[
        {
          citation: 'S. S. Rattan, Theory of Machines',
          detail: 'Chapters 13–14: Flywheel Turning-Moment Diagrams & Gyroscopes.',
        },
      ]}
      validationSummary="Verified ΔE = I ω² C_s cumulative energy extrema and gyro couple C = Iωω_p in Vitest."
    />
  );
}
