import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import {
  solveEpicyclicGearTrain,
  type PlanetaryFixedMember,
} from '@/physics/tom/linkagesGearsFlywheel';

interface GearParams extends Record<string, number | boolean | string> {
  fixedMember: PlanetaryFixedMember;
  zSun: number;
  zPlanet: number;
  omegaInputRpm: number;
  pressureAngleDeg: number;
}

const SCHEMA: ParamSchema<GearParams> = {
  fixedMember: { type: 'string', default: 'ring', options: ['ring', 'carrier', 'sun'] },
  zSun: { type: 'number', default: 20, min: 14, max: 40, step: 2 },
  zPlanet: { type: 'number', default: 15, min: 10, max: 30, step: 1 },
  omegaInputRpm: { type: 'number', default: 700, min: 200, max: 1500, step: 50 },
  pressureAngleDeg: { type: 'number', default: 20, min: 14.5, max: 25, step: 0.5 },
};

const PRESETS: ScenarioPreset<GearParams>[] = [
  {
    id: 'ring-fixed-reduction',
    label: 'Ring Fixed (Sun In → Slow Carrier Out)',
    params: {
      fixedMember: 'ring',
      zSun: 20,
      zPlanet: 15,
      omegaInputRpm: 700,
      pressureAngleDeg: 20,
    },
  },
  {
    id: 'carrier-fixed-reverser',
    label: 'Carrier Fixed (Simple Reverser: ω_r < 0)',
    params: {
      fixedMember: 'carrier',
      zSun: 20,
      zPlanet: 15,
      omegaInputRpm: 700,
      pressureAngleDeg: 20,
    },
  },
  {
    id: 'sun-fixed-overdrive',
    label: 'Sun Fixed (Ring In → Carrier Out)',
    params: { fixedMember: 'sun', zSun: 20, zPlanet: 15, omegaInputRpm: 700, pressureAngleDeg: 20 },
  },
];

export function EpicyclicGearsExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const gear = useMemo(
    () =>
      solveEpicyclicGearTrain(
        params.zSun,
        params.zPlanet,
        params.fixedMember,
        params.omegaInputRpm,
        params.pressureAngleDeg,
      ),
    [
      params.fixedMember,
      params.omegaInputRpm,
      params.pressureAngleDeg,
      params.zPlanet,
      params.zSun,
    ],
  );

  const interferenceRisk = gear.zSun < gear.minTeethNoInterference;
  const regime = interferenceRisk
    ? {
        label: `UNDERCUT / INTERFERENCE RISK: Z_s = ${gear.zSun} < Z_min = ${gear.minTeethNoInterference}!`,
        tone: 'shock' as const,
      }
    : {
        label: `Fixed ${params.fixedMember.toUpperCase()} • Carrier = ${gear.omegaCarrierRpm.toFixed(0)} rpm • Ring = ${gear.omegaRingRpm.toFixed(0)} rpm`,
        tone: 'expansion' as const,
      };

  const cx = 195;
  const cy = 120;
  const scale = 2.0;
  const rSun = gear.zSun * scale * 0.65;
  const rPlanet = gear.zPlanet * scale * 0.65;
  const rRing = gear.zRing * scale * 0.65;

  return (
    <ExplainerShell
      subjectId="theory-of-machines"
      subjectTitle="Theory of Machines"
      title="Epicyclic Planetary Gear Trains & Involute Interference"
      tagline="Lock the Sun, Carrier, or Ring to flip speed ratios and rotation signs via Willis' tabular method—while enforcing Z_ring = Z_sun + 2 Z_planet and T_min."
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
            label="Grounded / Fixed Member"
            value={params.fixedMember}
            options={[
              { value: 'ring', label: 'Ring Fixed' },
              { value: 'carrier', label: 'Carrier Fixed' },
              { value: 'sun', label: 'Sun Fixed' },
            ]}
            onChange={(v) => setParam('fixedMember', v)}
          />
          <ParameterSlider
            label="Sun Gear Teeth"
            symbol="Z_s"
            value={params.zSun}
            min={14}
            max={40}
            step={2}
            onChange={(v) => setParam('zSun', v)}
          />
          <ParameterSlider
            label="Planet Gear Teeth"
            symbol="Z_p"
            value={params.zPlanet}
            min={10}
            max={30}
            step={1}
            onChange={(v) => setParam('zPlanet', v)}
          />
          <ParameterSlider
            label="Input Speed"
            symbol="N_in"
            value={params.omegaInputRpm}
            min={200}
            max={1500}
            step={50}
            unit="rpm"
            onChange={(v) => setParam('omegaInputRpm', v)}
          />
          <ParameterSlider
            label="Involute Pressure Angle"
            symbol="φ"
            value={params.pressureAngleDeg}
            min={14.5}
            max={25}
            step={0.5}
            unit="°"
            precision={1}
            onChange={(v) => setParam('pressureAngleDeg', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 245"
          ariaLabel="Coaxial planetary gear train showing sun, 3 planets, and internal ring"
        >
          <circle
            cx={cx}
            cy={cy}
            r={Math.min(108, rRing)}
            fill="none"
            stroke="var(--phys-theory)"
            strokeWidth="5"
          />
          <circle
            cx={cx}
            cy={cy}
            r={Math.min(38, rSun)}
            fill="var(--phys-signal)"
            fillOpacity="0.28"
            stroke="var(--phys-signal)"
            strokeWidth="2.5"
          />
          {[0, 120, 240].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const orbitR = Math.min(72, rSun + rPlanet);
            const px = cx + orbitR * Math.cos(rad);
            const py = cy + orbitR * Math.sin(rad);
            return (
              <circle
                key={deg}
                cx={px}
                cy={py}
                r={Math.min(28, rPlanet)}
                fill="var(--phys-expansion)"
                fillOpacity="0.24"
                stroke="var(--phys-expansion)"
                strokeWidth="2"
              />
            );
          })}

          {/* Tabular Summary Panel */}
          <rect
            x="335"
            y="34"
            width="242"
            height="176"
            rx="10"
            fill="var(--bg-surface)"
            stroke="var(--border-subtle)"
            strokeWidth="1.5"
          />
          <text
            x="352"
            y="58"
            fill="var(--text-primary)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            Willis Tabular Results
          </text>
          <text x="352" y="84" fill="var(--phys-signal)" fontSize="11" fontFamily="monospace">
            Sun ({gear.zSun}T) : {gear.omegaSunRpm.toFixed(1)} rpm
          </text>
          <text x="352" y="108" fill="var(--phys-expansion)" fontSize="11" fontFamily="monospace">
            Carrier Arm : {gear.omegaCarrierRpm.toFixed(1)} rpm
          </text>
          <text x="352" y="132" fill="var(--phys-theory)" fontSize="11" fontFamily="monospace">
            Ring ({gear.zRing}T) : {gear.omegaRingRpm.toFixed(1)} rpm
          </text>
          <text
            x="352"
            y="160"
            fill="var(--phys-critical)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            Z_r = Z_s + 2Z_p = {gear.zRing} Teeth
          </text>
          <text
            x="352"
            y="186"
            fill={interferenceRisk ? 'var(--phys-shock)' : 'var(--text-muted)'}
            fontSize="11"
            fontFamily="monospace"
          >
            Min Non-Undercut Z_min = {gear.minTeethNoInterference}
          </text>
        </SvgStage>
      }
      secondaryViz={undefined}
      telemetry={[
        {
          label: 'Sun Speed',
          symbol: 'N_s',
          value: gear.omegaSunRpm.toFixed(1),
          unit: 'rpm',
          tone: 'signal',
        },
        {
          label: 'Carrier Speed',
          symbol: 'N_c',
          value: gear.omegaCarrierRpm.toFixed(1),
          unit: 'rpm',
          tone: 'expansion',
        },
        {
          label: 'Ring Speed',
          symbol: 'N_r',
          value: gear.omegaRingRpm.toFixed(1),
          unit: 'rpm',
          tone: 'theory',
        },
        {
          label: 'Min Pinion Teeth',
          symbol: 'Z_min',
          value: String(gear.minTeethNoInterference),
          tone: interferenceRisk ? 'shock' : 'critical',
        },
      ]}
      intuition={
        <>
          <p>
            Instead of memorizing separate planetary formulas, always write the{' '}
            <strong>Willis relative speed relation</strong> relative to the arm/carrier c:{' '}
            <strong>(N_r − N_c) / (N_s − N_c) = −Z_s / Z_r</strong>! Plug in whichever member is
            held at 0 rpm and solve instantly.
          </p>
          <p>
            For full-depth involute gears, lowering tooth count too far pushes the mating addendum
            tip inside the base circle—causing <strong>undercutting interference</strong> unless{' '}
            Z_pinion ≥ Z_min (typically 13–18 teeth at φ = 20°, or fewer at φ = 25°).
          </p>
        </>
      }
      equations={[
        {
          title: 'Planetary Compatibility, Willis Relation & Interference Bound',
          symbolicLatex:
            'Z_r = Z_s + 2 Z_p, \\qquad \\frac{\\omega_r - \\omega_c}{\\omega_s - \\omega_c} = -\\frac{Z_s}{Z_r}',
          liveLatex: `N_c = ${gear.omegaCarrierRpm.toFixed(1)}\\text{ rpm}, \\quad Z_r = ${gear.zRing}`,
        },
      ]}
      derivations={[
        {
          title: 'Tabular Method Justification',
          explanation:
            'Superposing a rigid rotation +ω_c onto a carrier-locked gear train adds ω_c equally to Sun, Planet, and Ring.',
          latex: '\\omega_i = \\omega_c + \\omega_{i/c}',
        },
      ]}
      assumptions={[
        {
          title: 'Equal Module Standard Full-Depth Involute Teeth',
          detail: 'All meshing gears share identical module m so Z_r = Z_s + 2Z_p holds coaxially.',
          breaksWhen:
            'Compound planet clusters or profile-shifted (stub) teeth alter Z_min and centers.',
        },
      ]}
      applications={[
        {
          title: 'Automatic Transmissions & Geared Turbofans (PW1000G)',
          domain: 'Powertrain & Aerospace',
          description:
            'Geared turbofan aircraft engines lock the ring/sun via a planetary star/epicyclic reduction so the fan spins slower while the turbine spins fast.',
        },
      ]}
      questions={[
        {
          id: 'ep-q1',
          prompt:
            'GATE NAT: An epicyclic train has Sun Z_s = 20 teeth, Planet Z_p = 15 teeth, and Ring Z_r = 50 teeth. With the Ring fixed and Sun driven at 700 rpm, compute the Carrier speed N_c (in rpm).',
          options: [],
          correctIndex: -1,
          natAnswer: { target: 200, toleranceAbs: 1.0, unit: 'rpm' },
          explanation:
            '(0 − N_c)/(700 − N_c) = −20/50 = −0.4 ⇒ N_c = 0.4(700 − N_c) ⇒ 1.4 N_c = 280 ⇒ N_c = 200 rpm.',
          scenarioLabel: 'Load Ring-Fixed Reduction',
          scenarioParams: {
            fixedMember: 'ring',
            zSun: 20,
            zPlanet: 15,
            omegaInputRpm: 700,
            pressureAngleDeg: 20,
          },
        },
      ]}
      references={[
        {
          citation: 'S. S. Rattan; J. E. Shigley, Theory of Machines',
          detail: 'Chapters 9–10: Gear Interference & Epicyclic Gear Trains.',
        },
      ]}
      validationSummary="Verified coaxial Z_r = Z_s + 2Z_p and Willis tabular speeds in Vitest."
    />
  );
}
