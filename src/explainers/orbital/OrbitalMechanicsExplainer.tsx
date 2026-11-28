import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import type { PhysicsTone } from '@/components/ui/RegimeBadge';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { ToggleControl } from '@/components/ui/ToggleControl';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import {
  CELESTIAL_BODIES,
  sampleSpacecraftState,
  solveHohmannTransfer,
  solveOrbitFromBurn,
  type CelestialBodyPreset,
} from '@/physics/orbital/twoBody';

const OrbitalViewport3D = lazy(() =>
  import('./OrbitalViewport3D').then((m) => ({ default: m.OrbitalViewport3D })),
);

interface OrbitalParams extends Record<string, number | boolean | string> {
  bodyId: CelestialBodyPreset['id'];
  burnAltKm: number;
  deltaVMs: number;
  viewMode: '2d' | '3d';
  animateCraft: boolean;
}

const SCHEMA: ParamSchema<OrbitalParams> = {
  bodyId: { type: 'string', default: 'earth', options: ['earth', 'moon', 'mars'] },
  burnAltKm: { type: 'number', default: 400, min: 200, max: 4000, step: 50 },
  deltaVMs: { type: 'number', default: 1200, min: -2000, max: 4500, step: 50 },
  viewMode: { type: 'string', default: '2d', options: ['2d', '3d'] },
  animateCraft: { type: 'boolean', default: true },
};

const PRESETS: ScenarioPreset<OrbitalParams>[] = [
  {
    id: 'iss-circ',
    label: 'Circular LEO (Δv = 0)',
    params: { bodyId: 'earth', burnAltKm: 400, deltaVMs: 0 },
  },
  {
    id: 'gto-like',
    label: 'Transfer Ellipse (+2400 m/s)',
    params: { bodyId: 'earth', burnAltKm: 400, deltaVMs: 2400 },
  },
  {
    id: 'escape',
    label: 'Hyperbolic Escape (+3600 m/s)',
    params: { bodyId: 'earth', burnAltKm: 400, deltaVMs: 3600 },
  },
  {
    id: 'deorbit',
    label: 'Retrograde Re-entry (−600 m/s)',
    params: { bodyId: 'earth', burnAltKm: 400, deltaVMs: -600 },
  },
  {
    id: 'lunar',
    label: 'Lunar Orbit (Moon)',
    params: { bodyId: 'moon', burnAltKm: 200, deltaVMs: 300 },
  },
];

const CONIC_TONE: Record<string, PhysicsTone> = {
  circular: 'expansion',
  elliptical: 'signal',
  parabolic: 'shock',
  hyperbolic: 'theory',
};

export function OrbitalMechanicsExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const [phaseU, setPhaseU] = useState(0.15);

  useEffect(() => {
    if (!params.animateCraft) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      setPhaseU((u) => (u + dt * 0.14) % 1);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [params.animateCraft]);

  const body = CELESTIAL_BODIES[params.bodyId];

  const orbit = useMemo(
    () => solveOrbitFromBurn(params.burnAltKm, params.deltaVMs, body, 180),
    [body, params.burnAltKm, params.deltaVMs],
  );

  const craft = useMemo(
    () => sampleSpacecraftState(orbit, phaseU, body, params.deltaVMs >= 0),
    [body, orbit, params.deltaVMs, phaseU],
  );

  const hohmannToGeo = useMemo(() => {
    if (body.id !== 'earth') return null;
    const r1 = body.radiusM + params.burnAltKm * 1000;
    return solveHohmannTransfer(r1, 42_164_000, body.mu);
  }, [body.id, body.mu, body.radiusM, params.burnAltKm]);

  // Vis-viva vs escape curve across r / R_body
  const visVivaCurves = useMemo(() => {
    const rBurnNorm = (body.radiusM + params.burnAltKm * 1000) / body.radiusM;
    const rMinNorm = Math.max(1.0, orbit.periapsisRadiusM / body.radiusM);
    const rMaxNorm = orbit.apoapsisRadiusM
      ? Math.max(rBurnNorm + 1, orbit.apoapsisRadiusM / body.radiusM)
      : rBurnNorm * 4;

    const orbitPts = [];
    const escPts = [];
    for (let i = 0; i <= 80; i += 1) {
      const rNorm = rMinNorm + (i / 80) * (rMaxNorm - rMinNorm);
      const r = rNorm * body.radiusM;
      const vEsc = Math.sqrt((2 * body.mu) / r) / 1000;
      escPts.push({ x: rNorm, y: vEsc });

      const vSq = 2 * (orbit.specificEnergyJkg + body.mu / r);
      if (vSq >= 0) {
        orbitPts.push({ x: rNorm, y: Math.sqrt(vSq) / 1000 });
      }
    }
    return { orbitPts, escPts, rMinNorm, rMaxNorm };
  }, [
    body.mu,
    body.radiusM,
    orbit.apoapsisRadiusM,
    orbit.periapsisRadiusM,
    orbit.specificEnergyJkg,
    params.burnAltKm,
  ]);

  // 2D SVG auto-fit mapping
  const svgOrbit = useMemo(() => {
    const maxCoordM = Math.max(
      body.radiusM * 2.5,
      ...orbit.trajectoryPoints.map((p) => Math.max(Math.abs(p.xM), Math.abs(p.yM))),
    );
    const viewSpan = 105; // pixels half-height
    const scale = viewSpan / (maxCoordM * 1.12);
    const cx = 300;
    const cy = 128;

    const toSvg = (xM: number, yM: number) => ({
      x: cx + xM * scale,
      y: cy - yM * scale,
    });

    const pathD = orbit.trajectoryPoints
      .map((pt, idx) => {
        const s = toSvg(pt.xM, pt.yM);
        return `${idx === 0 ? 'M' : 'L'} ${s.x.toFixed(1)} ${s.y.toFixed(1)}`;
      })
      .join(' ');

    const planetR = Math.max(10, body.radiusM * scale);
    const circR = (body.radiusM + params.burnAltKm * 1000) * scale;
    const craftSvg = toSvg(craft.xM, craft.yM);
    const burnSvg = toSvg(body.radiusM + params.burnAltKm * 1000, 0);

    return { cx, cy, planetR, circR, pathD, craftSvg, burnSvg };
  }, [body.radiusM, craft.xM, craft.yM, orbit.trajectoryPoints, params.burnAltKm]);

  const regime = orbit.suborbital
    ? {
        label: `Suborbital Impact Trajectory (e = ${orbit.eccentricity.toFixed(3)})`,
        tone: 'critical' as const,
        pulse: true,
      }
    : {
        label: `${orbit.conicType.toUpperCase()} Orbit (e = ${orbit.eccentricity.toFixed(3)})`,
        tone: CONIC_TONE[orbit.conicType] ?? 'signal',
      };

  const dvToEscape = orbit.escapeSpeedAtBurnMs - orbit.circularSpeedAtBurnMs;

  return (
    <ExplainerShell
      subjectId="orbital-mechanics"
      subjectTitle="Orbital Mechanics"
      title="Orbital Mechanics Visualization"
      tagline="Fire prograde or retrograde Δv burns from circular orbit and watch Keplerian conics—and Kepler’s Second Law—unfold in 2D and 3D."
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
            label="Viewport Dimension"
            value={params.viewMode}
            options={[
              { value: '2d', label: '2D Orbital Plane' },
              { value: '3d', label: '3D Globe (WebGL)' },
            ]}
            onChange={(v) => setParam('viewMode', v)}
          />
          <SegmentedControl
            label="Central Body"
            value={params.bodyId}
            options={[
              { value: 'earth', label: 'Earth' },
              { value: 'moon', label: 'Moon' },
              { value: 'mars', label: 'Mars' },
            ]}
            onChange={(v) => setParam('bodyId', v)}
          />
          <ParameterSlider
            label="Burn Altitude"
            symbol="h₀"
            value={params.burnAltKm}
            min={200}
            max={4000}
            step={50}
            unit="km"
            precision={0}
            onChange={(v) => setParam('burnAltKm', v)}
          />
          <ParameterSlider
            label="Tangential Impulse Burn"
            symbol="Δv"
            value={params.deltaVMs}
            min={-2000}
            max={4500}
            step={50}
            unit="m/s"
            precision={0}
            description={`Circular v_c=${orbit.circularSpeedAtBurnMs.toFixed(0)} m/s • Escape Δv=+${dvToEscape.toFixed(0)} m/s`}
            onChange={(v) => setParam('deltaVMs', v)}
          />
          <ToggleControl
            label="Animate Keplerian Motion"
            checked={params.animateCraft}
            onChange={(v) => setParam('animateCraft', v)}
            description="Follows true time-weighted mean anomaly (faster near periapsis, slower near apoapsis)."
          />
        </>
      }
      primaryViz={
        params.viewMode === '3d' ? (
          <Suspense
            fallback={
              <div
                className="flex h-[280px] items-center justify-center rounded-lg border font-mono text-sm"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-canvas)',
                  color: 'var(--text-muted)',
                }}
              >
                Loading 3D WebGL viewport...
              </div>
            }
          >
            <OrbitalViewport3D
              body={body}
              orbit={orbit}
              spacecraftPos={{ xM: craft.xM, yM: craft.yM }}
            />
          </Suspense>
        ) : (
          <SvgStage viewBox="0 0 600 256" ariaLabel="2D Keplerian orbital trajectory diagram">
            {/* Reference circular orbit */}
            <circle
              cx={svgOrbit.cx}
              cy={svgOrbit.cy}
              r={svgOrbit.circR}
              fill="none"
              stroke="var(--border-strong)"
              strokeDasharray="4 4"
              strokeWidth="1.2"
            />

            {/* Active conic path */}
            <path
              d={svgOrbit.pathD}
              fill="none"
              stroke={orbit.suborbital ? 'var(--phys-critical)' : 'var(--phys-expansion)'}
              strokeWidth="2.4"
            />

            {/* Central body */}
            <circle
              cx={svgOrbit.cx}
              cy={svgOrbit.cy}
              r={svgOrbit.planetR}
              fill="var(--phys-signal)"
              fillOpacity="0.28"
              stroke="var(--phys-signal)"
              strokeWidth="2"
            />

            {/* Burn point */}
            <circle
              cx={svgOrbit.burnSvg.x}
              cy={svgOrbit.burnSvg.y}
              r="4"
              fill="var(--phys-theory)"
            />

            {/* Animated spacecraft */}
            <circle
              cx={svgOrbit.craftSvg.x}
              cy={svgOrbit.craftSvg.y}
              r="5.5"
              fill="var(--phys-shock)"
            />

            <text
              x="20"
              y="24"
              fill="var(--text-primary)"
              fontSize="12"
              fontFamily="monospace"
              fontWeight="600"
            >
              {body.name} • {orbit.conicType.toUpperCase()} (e = {orbit.eccentricity.toFixed(3)})
            </text>
            <text x="20" y="42" fill="var(--phys-shock)" fontSize="11" fontFamily="monospace">
              r = {(craft.rM / 1000).toFixed(0)} km | v = {(craft.speedMs / 1000).toFixed(2)} km/s
            </text>
            {hohmannToGeo && (
              <text x="20" y="242" fill="var(--text-muted)" fontSize="11" fontFamily="monospace">
                Ref Hohmann LEO→GEO from h₀: Δv_tot ={' '}
                {(hohmannToGeo.totalDeltaVMs / 1000).toFixed(2)} km/s (
                {(hohmannToGeo.transferTimeSeconds / 3600).toFixed(2)} h)
              </text>
            )}
          </SvgStage>
        )
      }
      secondaryViz={
        <Plot2D
          title="Vis-Viva Orbital Speed v(r) vs. Escape Velocity"
          xLabel={`Normalized Radius r / R_${body.name} [-]`}
          yLabel="Speed v [km/s]"
          series={[
            {
              id: 'orbit-v',
              label: 'Orbit Speed v(r)',
              points: visVivaCurves.orbitPts,
              color: 'var(--phys-signal)',
            },
            {
              id: 'esc-v',
              label: 'Escape Speed √(2μ/r)',
              points: visVivaCurves.escPts,
              color: 'var(--phys-shock)',
              dashed: true,
            },
          ]}
          markers={[
            {
              x: craft.rM / body.radiusM,
              y: craft.speedMs / 1000,
              label: `${(craft.speedMs / 1000).toFixed(2)} km/s`,
              color: 'var(--phys-expansion)',
            },
          ]}
        />
      }
      telemetry={[
        {
          label: 'Eccentricity',
          symbol: 'e',
          value: orbit.eccentricity.toFixed(4),
          tone: CONIC_TONE[orbit.conicType] ?? 'signal',
        },
        {
          label: 'Apoapsis Alt.',
          symbol: 'h_a',
          value:
            orbit.apoapsisRadiusM !== null
              ? ((orbit.apoapsisRadiusM - body.radiusM) / 1000).toFixed(0)
              : 'Escape (∞)',
          unit: orbit.apoapsisRadiusM !== null ? 'km' : undefined,
          tone: 'signal',
        },
        {
          label: 'Periapsis Alt.',
          symbol: 'h_p',
          value: ((orbit.periapsisRadiusM - body.radiusM) / 1000).toFixed(0),
          unit: 'km',
          tone: orbit.suborbital ? 'critical' : 'expansion',
        },
        {
          label: 'Orbital Period',
          symbol: 'T',
          value: orbit.periodSeconds !== null ? (orbit.periodSeconds / 60).toFixed(1) : 'Unbound',
          unit: orbit.periodSeconds !== null ? 'min' : undefined,
          sublabel:
            orbit.vInfinityMs !== null
              ? `v_∞ = ${(orbit.vInfinityMs / 1000).toFixed(2)} km/s`
              : `ε = ${(orbit.specificEnergyJkg / 1e6).toFixed(2)} MJ/kg`,
        },
      ]}
      intuition={
        <>
          <p>
            Every Keplerian trajectory is governed by a single energy budget: specific mechanical
            energy <strong>ε = v²/2 − μ/r = −μ/(2a)</strong>. Negative energy binds the spacecraft
            into a closed circle or ellipse; hitting zero energy (v = √(2μ/r) = √2 · v_circ) snaps
            the orbit open into a parabolic escape trajectory.
          </p>
          <p>
            Watch the spacecraft speed up near periapsis and slow down near apoapsis: angular
            momentum <strong>h = r × v</strong> stays strictly conserved, sweeping equal areas in
            equal times.
          </p>
        </>
      }
      equations={[
        {
          title: 'Vis-Viva Equation & Polar Conic Trajectory',
          symbolicLatex:
            'v^2 = \\mu\\left(\\frac{2}{r} - \\frac{1}{a}\\right), \\qquad r(\\nu) = \\frac{p}{1 + e\\cos\\nu}',
          liveLatex: `\\varepsilon = ${(orbit.specificEnergyJkg / 1e6).toFixed(2)}\\text{ MJ/kg}, \\quad e = ${orbit.eccentricity.toFixed(4)}`,
        },
      ]}
      derivations={[
        {
          title: 'Circular vs. Escape Velocity Ratio (√2 Rule)',
          explanation:
            'Setting specific energy ε = v²/2 − μ/r = 0 gives v_esc = √(2μ/r) = √2 · √(μ/r) = √2 · v_circ. Thus you only need +41.4% extra velocity from any circular orbit to escape to infinity.',
          latex: '\\Delta v_{\\text{esc}} = (\\sqrt{2} - 1)\\sqrt{\\frac{\\mu}{r_0}}',
        },
      ]}
      assumptions={[
        {
          title: 'Restricted Ideal 2-Body Point-Mass Gravity',
          detail:
            'Ignores J₂ Earth oblateness, atmospheric drag, solar radiation pressure, and third-body perturbations.',
          breaksWhen: 'Low orbits (< 200 km) decay rapidly due to atmospheric drag.',
        },
      ]}
      applications={[
        {
          title: 'Hohmann Transfers & Oberth Effect',
          domain: 'Astrodynamics',
          description:
            'Performing Δv burns deep inside a gravity well (at periapsis, where v is highest) maximizes kinetic energy gain Δ(v²/2) = v·Δv per unit propellant.',
        },
      ]}
      questions={[
        {
          id: 'orb-q1',
          prompt:
            'From a circular orbit at speed v_c, what tangential Δv is needed to just reach parabolic escape (e = 1)?',
          options: [
            'Δv = v_c (double the speed)',
            'Δv = (√2 − 1) v_c ≈ 0.414 v_c',
            'Δv = 0.5 v_c',
            'Δv = 2 v_c',
          ],
          correctIndex: 1,
          explanation:
            'Escape velocity is √2 v_c, so the required impulse from circular orbit is (√2 − 1) v_c (~3.18 km/s from 400 km LEO).',
          scenarioLabel: 'Test Escape Burn',
          scenarioParams: { bodyId: 'earth', burnAltKm: 400, deltaVMs: 3200 },
        },
      ]}
      references={[
        {
          citation: 'Bate, Mueller & White, Fundamentals of Astrodynamics',
          detail: 'Chapters 1–3: Two-body problem, Kepler’s equation, and orbital maneuvers.',
        },
      ]}
      validationSummary="Verified 400 km ISS speed (~7.67 km/s), LEO→GEO Hohmann Δv (~3.94 km/s), and angular momentum conservation in Vitest."
    />
  );
}
