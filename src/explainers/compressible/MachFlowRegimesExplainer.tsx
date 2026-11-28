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
import {
  classifyFlowRegime,
  machAngleRad,
  machNumber,
  speedOfSound,
} from '@/physics/compressible/gasDynamics';

interface MachParams extends Record<string, number | boolean | string> {
  velocityMs: number;
  tempK: number;
  animateWaves: boolean;
}

const SCHEMA: ParamSchema<MachParams> = {
  velocityMs: { type: 'number', default: 510, min: 30, max: 2200, step: 10 },
  tempK: { type: 'number', default: 288.15, min: 180, max: 400, step: 1 },
  animateWaves: { type: 'boolean', default: true },
};

const PRESETS: ScenarioPreset<MachParams>[] = [
  {
    id: 'cessna',
    label: 'Cessna 172 (Subsonic)',
    description: 'Low-speed general aviation cruise at sea level',
    params: { velocityMs: 65, tempK: 288.15 },
  },
  {
    id: 'b787',
    label: 'Airliner Cruise (Transonic)',
    description: 'High-altitude cruise at 11 km (T = 217 K)',
    params: { velocityMs: 251, tempK: 217 },
  },
  {
    id: 'sonic',
    label: 'Sonic Barrier (M = 1.0)',
    description: 'Exact sonic condition at sea level',
    params: { velocityMs: 340, tempK: 288.15 },
  },
  {
    id: 'concorde',
    label: 'Concorde (M ≈ 2.0)',
    description: 'Supersonic cruise at 18 km',
    params: { velocityMs: 600, tempK: 217 },
  },
  {
    id: 'sr71',
    label: 'SR-71 (M ≈ 3.2)',
    description: 'High-Mach reconnaissance cruise',
    params: { velocityMs: 960, tempK: 220 },
  },
];

const REGIME_TONE: Record<string, PhysicsTone> = {
  incompressible: 'expansion',
  subsonic: 'signal',
  transonic: 'shock',
  supersonic: 'shock',
  hypersonic: 'critical',
};

export function MachFlowRegimesExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const [phase, setPhase] = useState(0);

  useEffect(() => {
    if (!params.animateWaves) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      setPhase((p) => (p + dt * 1.1) % 1);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [params.animateWaves]);

  const physics = useMemo(() => {
    const a = speedOfSound(params.tempK);
    const M = machNumber(params.velocityMs, a);
    const muRad = machAngleRad(M);
    const muDeg = muRad !== null ? (muRad * 180) / Math.PI : null;
    const regime = classifyFlowRegime(M);
    return { a, M, muRad, muDeg, regime };
  }, [params.tempK, params.velocityMs]);

  const machAngleCurve = useMemo(() => {
    const pts = [];
    for (let i = 0; i <= 120; i += 1) {
      const M = 1.0 + (i / 120) * 5.5;
      pts.push({ x: M, y: (Math.asin(1 / M) * 180) / Math.PI });
    }
    return pts;
  }, []);

  // Acoustic wavefront rings in SVG coordinates (source at srcX, cy)
  const waves = useMemo(() => {
    const srcX = physics.M >= 1 ? 430 : 340;
    const cy = 125;
    const baseRadiusStep = 28;
    const count = 7;
    const list = [];
    for (let i = 0; i < count; i += 1) {
      const age = Math.max(0.02, i + phase); // continuous outward emission
      const r = age * baseRadiusStep;
      const centerX = srcX - physics.M * r;
      const opacity = Math.max(0.12, 1 - age / (count + 0.5));
      list.push({ id: i, cx: centerX, cy, r, opacity });
    }
    return { srcX, cy, list };
  }, [phase, physics.M]);

  const coneSlope =
    physics.muRad !== null && physics.M > 1.001
      ? Math.tan(physics.muRad)
      : physics.M >= 0.999
        ? 1e6
        : null;

  return (
    <ExplainerShell
      subjectId="compressible-flow"
      subjectTitle="Compressible Flow & Gas Dynamics"
      title="Mach Number & Flow Regimes"
      tagline="Watch acoustic pressure waves pile into a sonic wall at M = 1 and fold into a Mach cone when supersonic."
      regime={{
        label: `${physics.regime.label} (M = ${physics.M.toFixed(2)})`,
        tone: REGIME_TONE[physics.regime.id] ?? 'signal',
      }}
      presets={PRESETS}
      activePresetId={activePresetId}
      isDefault={isDefault}
      onSelectPreset={applyPreset}
      onReset={reset}
      onLoadScenario={setParams}
      controls={
        <>
          <ParameterSlider
            label="Flight / Flow Speed"
            symbol="V"
            value={params.velocityMs}
            min={30}
            max={2200}
            step={10}
            unit="m/s"
            precision={0}
            onChange={(v) => setParam('velocityMs', v)}
          />
          <ParameterSlider
            label="Ambient Static Temperature"
            symbol="T"
            value={params.tempK}
            min={180}
            max={400}
            step={1}
            unit="K"
            precision={1}
            description="Lowering temperature reduces local speed of sound a, raising Mach number for the same true airspeed."
            onChange={(v) => setParam('tempK', v)}
          />
          <ToggleControl
            label="Animate Acoustic Wavefronts"
            checked={params.animateWaves}
            onChange={(v) => setParam('animateWaves', v)}
            description="Pulses propagate outward at speed a while the source moves right at speed V."
          />
        </>
      }
      primaryViz={
        <SvgStage viewBox="0 0 600 250" ariaLabel="Acoustic wavefronts and Mach cone visualization">
          {/* Zone annotations */}
          <text x="20" y="24" fill="var(--text-muted)" fontSize="11" fontFamily="monospace">
            Source moving right at V = {params.velocityMs} m/s • a = {physics.a.toFixed(1)} m/s
          </text>

          {/* Wavefront circles */}
          {waves.list.map((w) => (
            <circle
              key={w.id}
              cx={w.cx}
              cy={waves.cy}
              r={w.r}
              fill="none"
              stroke="var(--phys-signal)"
              strokeWidth="1.5"
              strokeOpacity={w.opacity}
            />
          ))}

          {/* Mach cone tangents */}
          {coneSlope !== null && (
            <>
              {physics.M < 1.02 ? (
                <line
                  x1={waves.srcX}
                  y1={20}
                  x2={waves.srcX}
                  y2={230}
                  stroke="var(--phys-shock)"
                  strokeWidth="3"
                />
              ) : (
                <>
                  <line
                    x1={waves.srcX}
                    y1={waves.cy}
                    x2={waves.srcX - 105 / coneSlope}
                    y2={waves.cy - 105}
                    stroke="var(--phys-shock)"
                    strokeWidth="2.5"
                  />
                  <line
                    x1={waves.srcX}
                    y1={waves.cy}
                    x2={waves.srcX - 105 / coneSlope}
                    y2={waves.cy + 105}
                    stroke="var(--phys-shock)"
                    strokeWidth="2.5"
                  />
                  <text
                    x={waves.srcX + 14}
                    y={waves.cy - 14}
                    fill="var(--phys-expansion)"
                    fontSize="11"
                    fontFamily="monospace"
                  >
                    Zone of Silence
                  </text>
                  <text
                    x={Math.max(24, waves.srcX - 240)}
                    y={waves.cy - 14}
                    fill="var(--phys-shock)"
                    fontSize="11"
                    fontFamily="monospace"
                  >
                    Mach Cone (μ = {physics.muDeg?.toFixed(1)}°)
                  </text>
                </>
              )}
            </>
          )}

          {/* Subsonic notice */}
          {physics.M < 1 && (
            <text
              x={waves.srcX + 20}
              y={waves.cy - 12}
              fill="var(--phys-signal)"
              fontSize="11"
              fontFamily="monospace"
            >
              Waves outrun source → Upstream warning
            </text>
          )}

          {/* Source body + velocity arrow */}
          <line
            x1={waves.srcX}
            y1={waves.cy}
            x2={waves.srcX + 75}
            y2={waves.cy}
            stroke="var(--phys-expansion)"
            strokeWidth="2.5"
            markerEnd="url(#arrow-expansion)"
          />
          <polygon
            points={`${waves.srcX + 10},${waves.cy} ${waves.srcX - 12},${waves.cy - 7} ${waves.srcX - 8},${waves.cy} ${waves.srcX - 12},${waves.cy + 7}`}
            fill="var(--phys-shock)"
          />
        </SvgStage>
      }
      secondaryViz={
        <Plot2D
          title="Mach Cone Half-Angle μ vs. Mach Number"
          xLabel="Mach Number M [-]"
          yLabel="Mach Angle μ [deg]"
          series={[
            {
              id: 'mu',
              label: 'μ = arcsin(1/M)',
              points: machAngleCurve,
              color: 'var(--phys-shock)',
            },
          ]}
          referenceLines={[
            { axis: 'x', value: 1.0, label: 'M = 1 (Sonic)', color: 'var(--phys-critical)' },
          ]}
          markers={
            physics.muDeg !== null && physics.M >= 1
              ? [
                  {
                    x: Math.min(6.5, physics.M),
                    y: physics.muDeg,
                    label: `M=${physics.M.toFixed(2)}, μ=${physics.muDeg.toFixed(1)}°`,
                    color: 'var(--phys-signal)',
                  },
                ]
              : []
          }
          xDomain={[0.5, 6.5]}
          yDomain={[0, 95]}
          height={220}
        />
      }
      telemetry={[
        {
          label: 'Mach Number',
          symbol: 'M',
          value: physics.M.toFixed(3),
          tone: REGIME_TONE[physics.regime.id] ?? 'signal',
        },
        { label: 'Speed of Sound', symbol: 'a', value: physics.a.toFixed(1), unit: 'm/s' },
        {
          label: 'Mach Half-Angle',
          symbol: 'μ',
          value: physics.muDeg !== null ? physics.muDeg.toFixed(2) : 'None',
          unit: physics.muDeg !== null ? 'deg' : undefined,
          tone: physics.muDeg !== null ? 'shock' : 'neutral',
          sublabel: physics.M < 1 ? 'Subsonic (no cone)' : 'sin(μ) = 1/M',
        },
        {
          label: 'Flow Speed',
          symbol: 'V',
          value: (params.velocityMs * 3.6).toFixed(0),
          unit: 'km/h',
        },
      ]}
      intuition={
        <>
          <p>
            Every disturbance in a fluid radiates small pressure pulses at the local speed of sound{' '}
            <strong>a</strong>. When <strong>V &lt; a</strong> (subsonic), earlier wavefronts always
            stay ahead of the moving body—so air upstream receives advance warning and parts
            smoothly before the nose arrives.
          </p>
          <p>
            At <strong>M = 1</strong>, the body keeps pace with its own forward acoustic pulses,
            stacking them into a vertical pressure wall. Once <strong>M &gt; 1</strong>, the body
            outruns every wave it emits; the envelope tangent to all past spheres forms a{' '}
            <strong>Mach cone</strong> of half-angle μ = arcsin(1/M). Everything ahead of this cone
            lies in the <em>Zone of Silence</em>.
          </p>
        </>
      }
      equations={[
        {
          title: 'Mach Number Definition',
          symbolicLatex: 'M = \\frac{V}{a} = \\frac{V}{\\sqrt{\\gamma R T}}',
          liveLatex: `M = \\frac{${params.velocityMs.toFixed(0)}}{${physics.a.toFixed(2)}} = ${physics.M.toFixed(3)}`,
        },
        {
          title: 'Mach Cone Angle (Supersonic M ≥ 1)',
          symbolicLatex: '\\sin\\mu = \\frac{a\\,t}{V\\,t} = \\frac{1}{M}',
          liveLatex:
            physics.muDeg !== null
              ? `\\mu = \\arcsin\\left(\\frac{1}{${physics.M.toFixed(3)}}\\right) = ${physics.muDeg.toFixed(2)}^\\circ`
              : '\\text{Subsonic }(M < 1)\\text{: no real Mach cone}',
        },
      ]}
      derivations={[
        {
          title: 'Acoustic Wavefront Envelope Geometry',
          explanation:
            'Consider an infinitesimal point source moving left-to-right at constant supersonic speed V > a. A pulse emitted time t earlier has traveled distance a·t radially while the source advanced V·t horizontally.',
          latex:
            '\\sin\\mu = \\frac{\\text{wave radius}}{\\text{source travel}} = \\frac{a\\,t}{V\\,t} = \\frac{1}{M}',
        },
      ]}
      assumptions={[
        {
          title: 'Infinitesimal (Weak) Disturbance Limit',
          detail: 'Mach angle μ = arcsin(1/M) describes vanishingly weak pressure waves.',
          breaksWhen:
            'A blunt or thick body creates a finite-strength shock wave whose angle β > μ.',
        },
        {
          title: 'Uniform Ambient Medium',
          detail: 'Assumes constant temperature T and speed of sound a across the domain.',
          breaksWhen:
            'Strong vertical temperature gradients bend rays (causing sonic boom atmospheric refraction).',
        },
      ]}
      applications={[
        {
          title: 'Swept Wings & Mach Cone Containment',
          domain: 'Aircraft Design',
          description:
            'Supersonic aircraft sweep wing leading edges inside the Mach cone (sweep > 90° − μ) so the leading edge behaves aerodynamically like a subsonic edge, slashing wave drag.',
        },
        {
          title: 'Transonic Drag Divergence',
          domain: 'Commercial Aviation',
          description:
            'Airliners cruise around M = 0.80–0.85 where upper-wing flow reaches M = 1 locally without triggering full-wing shock wave drag.',
        },
      ]}
      questions={[
        {
          id: 'mach-q1',
          prompt:
            'An aircraft flies at constant true airspeed V = 251 m/s while climbing from sea level (288 K) into the tropopause (217 K). What happens to its Mach number?',
          options: [
            'Mach number decreases because air is thinner',
            'Mach number increases because speed of sound drops with temperature',
            'Mach number stays identical at constant true airspeed',
            'Mach number drops to zero in the tropopause',
          ],
          correctIndex: 1,
          explanation:
            'At 217 K, a = √(γRT) drops from ~340 m/s to ~295 m/s, raising M = 251/295 ≈ 0.85 into the transonic regime.',
          scenarioLabel: 'Load Airliner Cruise',
          scenarioParams: { velocityMs: 251, tempK: 217 },
        },
        {
          id: 'mach-q2',
          prompt:
            'If Mach number doubles from M = 2 to M = 4, what happens to the Mach cone half-angle μ?',
          options: [
            'μ doubles from 30° to 60°',
            'μ halves exactly to 15°',
            'μ narrows from 30° to arcsin(0.25) ≈ 14.48°',
            'μ stays constant at 45°',
          ],
          correctIndex: 2,
          explanation:
            'Because sin(μ) = 1/M, doubling M halves sin(μ) rather than μ itself: arcsin(0.25) ≈ 14.48°.',
          scenarioLabel: 'Load M ≈ 4',
          scenarioParams: { velocityMs: 1360, tempK: 288.15 },
        },
      ]}
      references={[
        {
          citation: 'John D. Anderson, Modern Compressible Flow (4th ed.)',
          detail: 'Chapter 1 & Chapter 3: Wave propagation and Mach cone geometry.',
        },
        {
          citation: 'NASA Glenn Research Center — Beginner’s Guide to Aeronautics',
          detail: 'Mach number regimes and acoustic disturbance propagation.',
        },
      ]}
      validationSummary="Verified Mach angle arcsin(1/M) and ISA temperature behavior across M ∈ [0.1, 10] in Vitest."
    />
  );
}
