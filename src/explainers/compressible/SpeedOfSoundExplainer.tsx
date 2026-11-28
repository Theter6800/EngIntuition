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
import {
  GAS_PRESETS,
  isaTemperatureK,
  speedOfSound,
  type GasPreset,
} from '@/physics/compressible/gasDynamics';

interface SoundParams extends Record<string, number | boolean | string> {
  tempK: number;
  gasId: GasPreset['id'];
  pressureKpa: number;
  useIsaAltitude: boolean;
  altitudeKm: number;
}

const SCHEMA: ParamSchema<SoundParams> = {
  tempK: { type: 'number', default: 288.15, min: 100, max: 1500, step: 5 },
  gasId: {
    type: 'string',
    default: 'air',
    options: ['air', 'mars-co2', 'helium', 'combustion'],
  },
  pressureKpa: { type: 'number', default: 101.3, min: 5, max: 500, step: 5 },
  useIsaAltitude: { type: 'boolean', default: false },
  altitudeKm: { type: 'number', default: 11, min: 0, max: 47, step: 0.5 },
};

const PRESETS: ScenarioPreset<SoundParams>[] = [
  {
    id: 'sea-level',
    label: 'Sea Level ISA (288 K)',
    params: { gasId: 'air', tempK: 288.15, useIsaAltitude: false, pressureKpa: 101.3 },
  },
  {
    id: 'tropopause',
    label: '11 km Cruise (217 K)',
    params: { gasId: 'air', useIsaAltitude: true, altitudeKm: 11, pressureKpa: 22.6 },
  },
  {
    id: 'mars',
    label: 'Mars Rover (CO₂, 210 K)',
    params: { gasId: 'mars-co2', tempK: 210, useIsaAltitude: false, pressureKpa: 0.6 },
  },
  {
    id: 'exhaust',
    label: 'Rocket Nozzle (1400 K)',
    params: { gasId: 'combustion', tempK: 1400, useIsaAltitude: false, pressureKpa: 300 },
  },
];

export function SpeedOfSoundExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const gas = GAS_PRESETS[params.gasId];
  const effectiveTempK = params.useIsaAltitude ? isaTemperatureK(params.altitudeKm) : params.tempK;

  const physics = useMemo(() => {
    const a = speedOfSound(effectiveTempK, gas.gamma, gas.R);
    const aAirRef = speedOfSound(effectiveTempK, GAS_PRESETS.air.gamma, GAS_PRESETS.air.R);
    const densityKgM3 = (params.pressureKpa * 1000) / (gas.R * effectiveTempK);
    const transitMsPerKm = (1000 / a) * 1000; // ms to travel 1 km
    return { a, aAirRef, densityKgM3, transitMsPerKm };
  }, [effectiveTempK, gas.R, gas.gamma, params.pressureKpa]);

  const curves = useMemo(() => {
    const selectedPts = [];
    const airRefPts = [];
    for (let t = 100; t <= 1500; t += 25) {
      selectedPts.push({ x: t, y: speedOfSound(t, gas.gamma, gas.R) });
      airRefPts.push({ x: t, y: speedOfSound(t, GAS_PRESETS.air.gamma, GAS_PRESETS.air.R) });
    }
    return { selectedPts, airRefPts };
  }, [gas.R, gas.gamma]);

  // Normalized visual pulse spacing
  const barWidth = Math.min(340, (physics.a / 2200) * 340);

  return (
    <ExplainerShell
      subjectId="compressible-flow"
      subjectTitle="Compressible Flow & Gas Dynamics"
      title="Speed of Sound vs. Temperature"
      tagline="Discover why acoustic speed scales with √(γRT) and why changing static pressure leaves it unchanged in an ideal gas."
      regime={{
        label: `${gas.label} • a = ${physics.a.toFixed(1)} m/s`,
        tone: 'signal',
      }}
      presets={PRESETS}
      activePresetId={activePresetId}
      isDefault={isDefault}
      onSelectPreset={applyPreset}
      onReset={reset}
      onLoadScenario={setParams}
      controls={
        <>
          <SegmentedControl
            label="Gas Medium"
            value={params.gasId}
            options={[
              { value: 'air', label: 'Air' },
              { value: 'mars-co2', label: 'Mars CO₂' },
              { value: 'helium', label: 'Helium' },
              { value: 'combustion', label: 'Exhaust' },
            ]}
            onChange={(v) => setParam('gasId', v)}
          />

          <ToggleControl
            label="Sync Temperature to ISA Altitude"
            checked={params.useIsaAltitude}
            onChange={(v) => setParam('useIsaAltitude', v)}
            description="Compute static temperature from the 1976 Standard Atmosphere model."
          />

          {params.useIsaAltitude ? (
            <ParameterSlider
              label="Geometric Altitude"
              symbol="h"
              value={params.altitudeKm}
              min={0}
              max={47}
              step={0.5}
              unit="km"
              precision={1}
              onChange={(v) => setParam('altitudeKm', v)}
            />
          ) : (
            <ParameterSlider
              label="Static Temperature"
              symbol="T"
              value={params.tempK}
              min={100}
              max={1500}
              step={5}
              unit="K"
              precision={0}
              onChange={(v) => setParam('tempK', v)}
            />
          )}

          <ParameterSlider
            label="Static Pressure (Misconception Test)"
            symbol="P"
            value={params.pressureKpa}
            min={5}
            max={500}
            step={5}
            unit="kPa"
            precision={1}
            description="Changes density ρ = P/(RT), yet P/ρ = RT cancels out—leaving speed of sound constant!"
            onChange={(v) => setParam('pressureKpa', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage viewBox="0 0 600 220" ariaLabel="Speed of sound and gas property comparison">
          <text x="24" y="28" fill="var(--text-muted)" fontSize="11" fontFamily="monospace">
            1 km Acoustic Propagation Benchmark • T = {effectiveTempK.toFixed(1)} K • ρ ={' '}
            {physics.densityKgM3.toFixed(3)} kg/m³
          </text>

          {/* Acoustic pulse bar */}
          <text x="24" y="64" fill="var(--text-primary)" fontSize="12" fontWeight="600">
            Selected Gas ({gas.label})
          </text>
          <rect
            x="24"
            y="74"
            width="360"
            height="22"
            rx="6"
            fill="var(--bg-elevated)"
            stroke="var(--border-subtle)"
          />
          <rect
            x="24"
            y="74"
            width={Math.max(12, barWidth)}
            height="22"
            rx="6"
            fill="var(--phys-signal)"
          />
          <text
            x="400"
            y="89"
            fill="var(--phys-signal)"
            fontSize="12"
            fontFamily="monospace"
            fontWeight="600"
          >
            {physics.a.toFixed(1)} m/s ({physics.transitMsPerKm.toFixed(0)} ms/km)
          </text>

          {/* Reference Air bar */}
          <text x="24" y="132" fill="var(--text-secondary)" fontSize="12">
            Dry Air Reference (at same T)
          </text>
          <rect
            x="24"
            y="142"
            width="360"
            height="18"
            rx="5"
            fill="var(--bg-elevated)"
            stroke="var(--border-subtle)"
          />
          <rect
            x="24"
            y="142"
            width={Math.max(12, Math.min(340, (physics.aAirRef / 2200) * 340))}
            height="18"
            rx="5"
            fill="var(--phys-theory)"
            fillOpacity="0.7"
          />
          <text x="400" y="155" fill="var(--phys-theory)" fontSize="12" fontFamily="monospace">
            {physics.aAirRef.toFixed(1)} m/s
          </text>

          <text x="24" y="196" fill="var(--text-muted)" fontSize="11" fontFamily="monospace">
            γ = {gas.gamma.toFixed(3)} | R = {gas.R.toFixed(1)} J/(kg·K) | Molar mass ={' '}
            {gas.molecularWeight.toFixed(1)} g/mol
          </text>
        </SvgStage>
      }
      secondaryViz={
        <Plot2D
          title="Speed of Sound a vs. Temperature T"
          xLabel="Temperature T [K]"
          yLabel="Speed of Sound a [m/s]"
          series={[
            {
              id: 'selected',
              label: gas.label,
              points: curves.selectedPts,
              color: 'var(--phys-signal)',
            },
            ...(params.gasId !== 'air'
              ? [
                  {
                    id: 'air-ref',
                    label: 'Dry Air (Ref)',
                    points: curves.airRefPts,
                    color: 'var(--phys-theory)',
                    dashed: true,
                  },
                ]
              : []),
          ]}
          markers={[
            {
              x: effectiveTempK,
              y: physics.a,
              label: `${effectiveTempK.toFixed(0)} K → ${physics.a.toFixed(0)} m/s`,
              color: 'var(--phys-shock)',
            },
          ]}
          xDomain={[100, 1500]}
        />
      }
      telemetry={[
        {
          label: 'Speed of Sound',
          symbol: 'a',
          value: physics.a.toFixed(2),
          unit: 'm/s',
          tone: 'signal',
        },
        { label: 'Temperature', symbol: 'T', value: effectiveTempK.toFixed(1), unit: 'K' },
        { label: 'Gas Constant', symbol: 'R', value: gas.R.toFixed(1), unit: 'J/(kg·K)' },
        {
          label: 'Density (P/RT)',
          symbol: 'ρ',
          value: physics.densityKgM3.toFixed(3),
          unit: 'kg/m³',
          sublabel: 'Does not alter a!',
        },
      ]}
      intuition={
        <>
          <p>
            Sound is a tiny, isentropic pressure wave transmitted by molecular collisions.
            Naturally, the wave cannot propagate faster than the thermal speed of the molecules
            themselves—which scales with <strong>√(T / M_mol)</strong>.
          </p>
          <p>
            Students often think higher atmospheric pressure makes sound travel faster. In an ideal
            gas, bulk stiffness scales with γP while inertia scales with density ρ. Raising pressure
            P at fixed temperature compresses density ρ proportionally, so stiffness-to-inertia{' '}
            <strong>γP / ρ = γRT</strong> cancels pressure completely.
          </p>
        </>
      }
      equations={[
        {
          title: 'Ideal Gas Acoustic Speed',
          symbolicLatex:
            'a = \\sqrt{\\left(\\frac{\\partial P}{\\partial \\rho}\\right)_s} = \\sqrt{\\frac{\\gamma P}{\\rho}} = \\sqrt{\\gamma R T}',
          liveLatex: `a = \\sqrt{${gas.gamma.toFixed(3)} \\times ${gas.R.toFixed(1)} \\times ${effectiveTempK.toFixed(1)}} = ${physics.a.toFixed(2)}\\text{ m/s}`,
        },
      ]}
      derivations={[
        {
          title: '1D Acoustic Wave Conservation + Isentropic Ideal Gas',
          explanation:
            'Linearizing continuity and momentum across an infinitesimal wave moving at speed a gives a² = (∂P/∂ρ)_s. Substituting the isentropic relation P/ρ^γ = const yields a² = γP/ρ = γRT.',
          latex:
            'a^2 = \\left(\\frac{\\partial P}{\\partial \\rho}\\right)_s = \\frac{\\gamma P}{\\rho} = \\gamma R T',
        },
      ]}
      assumptions={[
        {
          title: 'Calorically & Thermally Perfect Ideal Gas',
          detail: 'Assumes P = ρRT and constant γ.',
          breaksWhen:
            'At extreme hypersonic temperatures (> 2000 K), vibrational excitation and dissociation alter γ and R.',
        },
        {
          title: 'Isentropic Small Amplitude',
          detail: 'Applies to acoustic waves (ΔP ≪ P), not finite-amplitude blast or shock waves.',
          breaksWhen:
            'Shock waves travel strictly faster than the upstream speed of sound (M₁ > 1).',
        },
      ]}
      applications={[
        {
          title: 'Mars Ingenuity Helicopter Rotor Limits',
          domain: 'Planetary Flight',
          description:
            'On Mars (cold CO₂, a ≈ 228 m/s), rotor tip speeds approach transonic Mach numbers much sooner than on Earth despite 1% atmospheric density.',
        },
        {
          title: 'Helium Leak & Rocket Exhaust Speed',
          domain: 'Propulsion',
          description:
            'Low-molar-mass gases (like H₂ or He) have huge specific gas constant R = Rᵤ/M_mol, enabling much higher acoustic and nozzle exhaust velocities.',
        },
      ]}
      questions={[
        {
          id: 'sound-q1',
          prompt:
            'If dry air at 300 K is compressed isothermally from 100 kPa to 400 kPa, how does the speed of sound change?',
          options: ['Doubles (×2)', 'Halves (×0.5)', 'Remains unchanged', 'Quadruples (×4)'],
          correctIndex: 2,
          explanation:
            'At constant temperature, density quadruples along with pressure, so γP/ρ = γRT stays constant.',
          scenarioLabel: 'Test High Pressure',
          scenarioParams: { gasId: 'air', tempK: 300, pressureKpa: 400, useIsaAltitude: false },
        },
        {
          id: 'sound-q2',
          prompt:
            'Why is the speed of sound in Helium (~1000 m/s at 288 K) nearly 3× faster than in air?',
          options: [
            'Helium has a much lower molar mass (4 g/mol vs 29 g/mol), giving a much larger R',
            'Helium is denser than air',
            'Helium has γ < 1',
            'Helium violates the ideal gas law',
          ],
          correctIndex: 0,
          explanation:
            'Specific gas constant R = Rᵤ/M_mol is ~7.2× larger for Helium, plus γ = 1.667 vs 1.4.',
          scenarioLabel: 'Load Helium',
          scenarioParams: { gasId: 'helium', tempK: 288.15, useIsaAltitude: false },
        },
      ]}
      references={[
        {
          citation: 'John D. Anderson, Modern Compressible Flow (4th ed.)',
          detail: 'Chapter 3: Speed of sound derivation and thermodynamic relations.',
        },
        {
          citation: 'U.S. Standard Atmosphere, 1976 (NASA-TM-X-74335)',
          detail: 'Piecewise linear temperature vs. geopotential altitude model.',
        },
      ]}
      validationSummary="Verified against standard sea-level a = 340.29 m/s and 1976 ISA altitudes."
    />
  );
}
