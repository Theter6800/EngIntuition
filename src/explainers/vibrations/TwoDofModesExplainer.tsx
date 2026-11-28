import { useEffect, useMemo, useState } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { ToggleControl } from '@/components/ui/ToggleControl';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveTwoDofSystem } from '@/physics/vibrations/twoDofVibration';

interface TwoDofParams extends Record<string, number | boolean | string> {
  m1Kg: number;
  m2Kg: number;
  k1Nm: number;
  kcNm: number;
  k2Nm: number;
  initMode: 'beating' | 'mode1' | 'mode2';
  plotMode: 'frf' | 'time';
  animate: boolean;
}

const SCHEMA: ParamSchema<TwoDofParams> = {
  m1Kg: { type: 'number', default: 2.0, min: 0.5, max: 10.0, step: 0.5 },
  m2Kg: { type: 'number', default: 2.0, min: 0.2, max: 10.0, step: 0.2 },
  k1Nm: { type: 'number', default: 100, min: 20, max: 400, step: 10 },
  kcNm: { type: 'number', default: 20, min: 2, max: 200, step: 2 },
  k2Nm: { type: 'number', default: 100, min: 0, max: 400, step: 10 },
  initMode: { type: 'string', default: 'beating', options: ['beating', 'mode1', 'mode2'] },
  plotMode: { type: 'string', default: 'frf', options: ['frf', 'time'] },
  animate: { type: 'boolean', default: true },
};

const PRESETS: ScenarioPreset<TwoDofParams>[] = [
  {
    id: 'weak-beating',
    label: 'Energy Beating (Weak kc)',
    params: {
      m1Kg: 2,
      m2Kg: 2,
      k1Nm: 100,
      kcNm: 12,
      k2Nm: 100,
      initMode: 'beating',
      plotMode: 'time',
    },
  },
  {
    id: 'symmetric-mode1',
    label: 'Mode 1 (In-Phase)',
    params: {
      m1Kg: 2,
      m2Kg: 2,
      k1Nm: 100,
      kcNm: 80,
      k2Nm: 100,
      initMode: 'mode1',
      plotMode: 'frf',
    },
  },
  {
    id: 'symmetric-mode2',
    label: 'Mode 2 (Out-of-Phase)',
    params: {
      m1Kg: 2,
      m2Kg: 2,
      k1Nm: 100,
      kcNm: 80,
      k2Nm: 100,
      initMode: 'mode2',
      plotMode: 'frf',
    },
  },
  {
    id: 'tmd-absorber',
    label: 'Tuned Mass Damper (k₂ = 0)',
    params: {
      m1Kg: 8,
      m2Kg: 0.8,
      k1Nm: 800,
      kcNm: 80,
      k2Nm: 0,
      initMode: 'beating',
      plotMode: 'frf',
    },
  },
];

export function TwoDofModesExplainer() {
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
      setSimTime((t) => (t + dt) % 14.0);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [params.animate]);

  // First solve eigenvalues so mode1/mode2 initial conditions match exact eigenvectors
  const modalMeta = useMemo(
    () =>
      solveTwoDofSystem({
        m1Kg: params.m1Kg,
        m2Kg: params.m2Kg,
        k1Nm: params.k1Nm,
        kcNm: params.kcNm,
        k2Nm: params.k2Nm,
      }),
    [params.k1Nm, params.k2Nm, params.kcNm, params.m1Kg, params.m2Kg],
  );

  const [x1Init, x2Init] = useMemo(() => {
    if (params.initMode === 'mode1') {
      const scale = 1 / Math.max(1, Math.abs(modalMeta.mode1Phi2));
      return [scale, modalMeta.mode1Phi2 * scale];
    }
    if (params.initMode === 'mode2') {
      const scale = 1 / Math.max(1, Math.abs(modalMeta.mode2Phi2));
      return [scale, modalMeta.mode2Phi2 * scale];
    }
    return [1, 0];
  }, [modalMeta.mode1Phi2, modalMeta.mode2Phi2, params.initMode]);

  const sys = useMemo(
    () =>
      solveTwoDofSystem(
        {
          m1Kg: params.m1Kg,
          m2Kg: params.m2Kg,
          k1Nm: params.k1Nm,
          kcNm: params.kcNm,
          k2Nm: params.k2Nm,
          x1Init,
          x2Init,
          absorberDampingRatio: 0.015,
        },
        14,
        280,
      ),
    [params.k1Nm, params.k2Nm, params.kcNm, params.m1Kg, params.m2Kg, x1Init, x2Init],
  );

  // Sample animated positions
  const idx = Math.min(
    sys.freeResponse.length - 1,
    Math.floor((simTime / 14) * (sys.freeResponse.length - 1)),
  );
  const pt = sys.freeResponse[idx] ?? { x1: 0, x2: 0 };

  const m1Center = 200 + pt.x1 * 42;
  const m2Center = 400 + pt.x2 * 42;

  const isTmd = params.k2Nm === 0;
  const regime = isTmd
    ? {
        label: `Tuned Mass Damper (Anti-Resonance @ ${sys.antiResonanceOmega.toFixed(1)} rad/s)`,
        tone: 'expansion' as const,
      }
    : {
        label: `2 Normal Modes: ω₁ = ${sys.omega1.toFixed(2)}, ω₂ = ${sys.omega2.toFixed(2)} rad/s`,
        tone: 'signal' as const,
      };

  return (
    <ExplainerShell
      subjectId="mechanical-vibrations"
      subjectTitle="Mechanical Vibrations"
      title="2-DOF Coupled Oscillators & Normal Modes"
      tagline="Explore symmetric/antisymmetric normal modes, energy beating between weakly coupled masses, and the Tuned Mass Damper anti-resonance notch."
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
            label="Initial Free Excitation"
            value={params.initMode}
            options={[
              { value: 'beating', label: 'Kick m₁ Only' },
              { value: 'mode1', label: 'Pure Mode 1' },
              { value: 'mode2', label: 'Pure Mode 2' },
            ]}
            onChange={(v) => setParam('initMode', v)}
          />
          <SegmentedControl
            label="Analysis Plot"
            value={params.plotMode}
            options={[
              { value: 'frf', label: 'FRF Resonance' },
              { value: 'time', label: 'Time Beating' },
            ]}
            onChange={(v) => setParam('plotMode', v)}
          />
          <ParameterSlider
            label="Primary Mass"
            symbol="m₁"
            value={params.m1Kg}
            min={0.5}
            max={10.0}
            step={0.5}
            unit="kg"
            precision={1}
            onChange={(v) => setParam('m1Kg', v)}
          />
          <ParameterSlider
            label="Secondary Mass"
            symbol="m₂"
            value={params.m2Kg}
            min={0.2}
            max={10.0}
            step={0.2}
            unit="kg"
            precision={1}
            onChange={(v) => setParam('m2Kg', v)}
          />
          <ParameterSlider
            label="Left Spring"
            symbol="k₁"
            value={params.k1Nm}
            min={20}
            max={400}
            step={10}
            unit="N/m"
            precision={0}
            onChange={(v) => setParam('k1Nm', v)}
          />
          <ParameterSlider
            label="Coupling Spring"
            symbol="kc"
            value={params.kcNm}
            min={2}
            max={200}
            step={2}
            unit="N/m"
            precision={0}
            onChange={(v) => setParam('kcNm', v)}
          />
          <ParameterSlider
            label="Right Anchor Spring (0 = TMD)"
            symbol="k₂"
            value={params.k2Nm}
            min={0}
            max={400}
            step={10}
            unit="N/m"
            precision={0}
            onChange={(v) => setParam('k2Nm', v)}
          />
          <ToggleControl
            label="Animate Coupled Motion"
            checked={params.animate}
            onChange={(v) => setParam('animate', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 185"
          ariaLabel="Two degree of freedom coupled mass spring system"
        >
          {/* Left wall */}
          <rect x="20" y="38" width="14" height="104" fill="var(--border-strong)" />
          {/* Right wall (only if k2 > 0) */}
          {!isTmd && <rect x="566" y="38" width="14" height="104" fill="var(--border-strong)" />}

          {/* Springs */}
          <line
            x1="34"
            y1="90"
            x2={m1Center - 32}
            y2="90"
            stroke="var(--phys-signal)"
            strokeWidth="2.5"
          />
          <line
            x1={m1Center + 32}
            y1="90"
            x2={m2Center - 32}
            y2="90"
            stroke="var(--phys-shock)"
            strokeWidth="2.5"
            strokeDasharray="5 3"
          />
          {!isTmd && (
            <line
              x1={m2Center + 32}
              y1="90"
              x2="566"
              y2="90"
              stroke="var(--phys-expansion)"
              strokeWidth="2.5"
            />
          )}

          {/* Equilibrium markers */}
          <line
            x1="200"
            y1="30"
            x2="200"
            y2="150"
            stroke="var(--border-subtle)"
            strokeDasharray="3 3"
          />
          <line
            x1="400"
            y1="30"
            x2="400"
            y2="150"
            stroke="var(--border-subtle)"
            strokeDasharray="3 3"
          />

          {/* Mass 1 */}
          <rect
            x={m1Center - 32}
            y="58"
            width="64"
            height="64"
            rx="8"
            fill="var(--bg-elevated)"
            stroke="var(--phys-signal)"
            strokeWidth="2.5"
          />
          <text
            x={m1Center}
            y="94"
            textAnchor="middle"
            fill="var(--text-primary)"
            fontSize="12"
            fontFamily="monospace"
            fontWeight="600"
          >
            m₁
          </text>

          {/* Mass 2 */}
          <rect
            x={m2Center - 32}
            y="58"
            width="64"
            height="64"
            rx="8"
            fill="var(--bg-elevated)"
            stroke="var(--phys-expansion)"
            strokeWidth="2.5"
          />
          <text
            x={m2Center}
            y="94"
            textAnchor="middle"
            fill="var(--text-primary)"
            fontSize="12"
            fontFamily="monospace"
            fontWeight="600"
          >
            m₂
          </text>

          <text
            x="200"
            y="24"
            textAnchor="middle"
            fill="var(--phys-signal)"
            fontSize="11"
            fontFamily="monospace"
          >
            k₁ = {params.k1Nm}
          </text>
          <text
            x="300"
            y="24"
            textAnchor="middle"
            fill="var(--phys-shock)"
            fontSize="11"
            fontFamily="monospace"
          >
            kc = {params.kcNm}
          </text>
          <text
            x="450"
            y="24"
            textAnchor="middle"
            fill="var(--phys-expansion)"
            fontSize="11"
            fontFamily="monospace"
          >
            {isTmd ? 'TMD Free End (k₂=0)' : `k₂ = ${params.k2Nm}`}
          </text>

          <text x="24" y="170" fill="var(--text-secondary)" fontSize="11" fontFamily="monospace">
            Mode 1: φ⁽¹⁾ = [1, {sys.mode1Phi2.toFixed(2)}]ᵀ | Mode 2: φ⁽²⁾ = [1,{' '}
            {sys.mode2Phi2.toFixed(2)}]ᵀ
          </text>
        </SvgStage>
      }
      secondaryViz={
        params.plotMode === 'frf' ? (
          <Plot2D
            title="Harmonic Frequency Response |X₁(ω)| & |X₂(ω)| (Force on m₁)"
            xLabel="Excitation Frequency ω [rad/s]"
            yLabel="Normalized Amplitude |X / (F₁/k₁)| [-]"
            series={[
              {
                id: 'x1',
                label: 'Primary Mass |X₁|',
                points: sys.frf.map((p) => ({ x: p.omega, y: p.amp1Normalized })),
                color: 'var(--phys-signal)',
              },
              {
                id: 'x2',
                label: 'Secondary Mass |X₂|',
                points: sys.frf.map((p) => ({ x: p.omega, y: p.amp2Normalized })),
                color: 'var(--phys-expansion)',
                dashed: true,
              },
            ]}
            referenceLines={[
              {
                axis: 'x',
                value: sys.omega1,
                label: `ω₁=${sys.omega1.toFixed(1)}`,
                color: 'var(--phys-shock)',
              },
              {
                axis: 'x',
                value: sys.omega2,
                label: `ω₂=${sys.omega2.toFixed(1)}`,
                color: 'var(--phys-shock)',
              },
              {
                axis: 'x',
                value: sys.antiResonanceOmega,
                label: `Notch ${sys.antiResonanceOmega.toFixed(1)}`,
                color: 'var(--phys-theory)',
              },
            ]}
          />
        ) : (
          <Plot2D
            title="Coupled Time-Domain Free Response x₁(t) & x₂(t)"
            xLabel="Time t [s]"
            yLabel="Normalized Displacement [-]"
            series={[
              {
                id: 'x1t',
                label: 'x₁(t)',
                points: sys.freeResponse.map((p) => ({ x: p.t, y: p.x1 })),
                color: 'var(--phys-signal)',
              },
              {
                id: 'x2t',
                label: 'x₂(t)',
                points: sys.freeResponse.map((p) => ({ x: p.t, y: p.x2 })),
                color: 'var(--phys-expansion)',
                dashed: true,
              },
            ]}
            xDomain={[0, 14]}
          />
        )
      }
      telemetry={[
        {
          label: 'Mode 1 Freq',
          symbol: 'ω₁',
          value: sys.omega1.toFixed(2),
          unit: 'rad/s',
          tone: 'signal',
        },
        {
          label: 'Mode 2 Freq',
          symbol: 'ω₂',
          value: sys.omega2.toFixed(2),
          unit: 'rad/s',
          tone: 'shock',
        },
        {
          label: 'Anti-Resonance',
          symbol: 'ω_TMD',
          value: sys.antiResonanceOmega.toFixed(2),
          unit: 'rad/s',
          tone: 'theory',
        },
        {
          label: 'Mode Ratios',
          symbol: 'φ₂⁽¹⁾/φ₂⁽²⁾',
          value: `${sys.mode1Phi2.toFixed(2)} / ${sys.mode2Phi2.toFixed(2)}`,
          tone: 'expansion',
        },
      ]}
      intuition={
        <>
          <p>
            A two-degree-of-freedom system possesses <strong>two normal modes</strong>: a
            lower-frequency in-phase mode (ω₁, masses swing together) and a higher-frequency
            out-of-phase mode (ω₂, masses stretch/compress the coupling spring kc aggressively).
          </p>
          <p>
            Try <strong>Energy Beating</strong> (kick m₁ with weak kc): kinetic energy sloshes back
            and forth completely between m₁ and m₂! And try{' '}
            <strong>Tuned Mass Damper (k₂ = 0)</strong>: at ω = √(kc/m₂), the absorber mass m₂
            oscillates out of phase to cancel the excitation force, carving a deep{' '}
            <strong>anti-resonance notch</strong> right where primary mass m₁ would otherwise
            resonate!
          </p>
        </>
      }
      equations={[
        {
          title: '2-DOF Matrix Eigenvalue Problem',
          symbolicLatex:
            '\\left(\\begin{bmatrix} k_1 + k_c & -k_c \\\\ -k_c & k_2 + k_c \\end{bmatrix} - \\omega^2 \\begin{bmatrix} m_1 & 0 \\\\ 0 & m_2 \\end{bmatrix}\\right) \\begin{bmatrix} \\phi_1 \\\\ \\phi_2 \\end{bmatrix} = \\mathbf{0}',
          liveLatex: `\\omega_1 = ${sys.omega1.toFixed(2)}\\text{ rad/s}, \\quad \\omega_2 = ${sys.omega2.toFixed(2)}\\text{ rad/s}`,
        },
      ]}
      derivations={[
        {
          title: 'Tuned Mass Damper Anti-Resonance Condition',
          explanation:
            'In the FRF numerator for X₁(ω), the factor (k₂ + kc − m₂ω²) vanishes identically at ω = √((k₂ + kc)/m₂)—pinning primary mass amplitude X₁ toward zero.',
          latex: '\\omega_{\\text{anti}} = \\sqrt{\\frac{k_c + k_2}{m_2}}',
        },
      ]}
      assumptions={[
        {
          title: 'Modal Superposition (Lightly Damped)',
          detail:
            'Free-response time traces assume undamped linear modes; FRF includes small damping.',
          breaksWhen: 'Large nonlinear coupling or large strains alter effective stiffness.',
        },
      ]}
      applications={[
        {
          title: 'Taipei 101 Tuned Mass Damper & Spacecraft Launch Shroud Isolation',
          domain: 'Structural Dynamics',
          description:
            'Adding a 660-ton pendulum tuned to a skyscraper’s fundamental sway frequency splits one dangerous resonance peak into two smaller, harmlessly shifted peaks.',
        },
      ]}
      questions={[
        {
          id: '2dof-q1',
          prompt:
            'When you attach a Tuned Mass Damper (k₂ = 0) tuned to √(kc/m₂) = √(k₁/m₁), what happens to the original single resonance peak at √(k₁/m₁)?',
          options: [
            'It doubles in height',
            'It splits into two resonance peaks (ω₁ < ω_orig < ω₂) with a deep anti-resonance notch in between',
            'It disappears with zero peaks anywhere',
            'Only ω₂ shifts upward while ω₁ stays fixed',
          ],
          correctIndex: 1,
          explanation:
            'Adding a second DOF creates two natural frequencies straddling the original frequency, with an anti-resonance notch right at ω = √(kc/m₂).',
          scenarioLabel: 'Load TMD Absorber',
          scenarioParams: { m1Kg: 8, m2Kg: 0.8, k1Nm: 800, kcNm: 80, k2Nm: 0, plotMode: 'frf' },
        },
      ]}
      references={[
        {
          citation: 'Singiresu S. Rao, Mechanical Vibrations (6th ed.)',
          detail: 'Chapter 5: Two-Degree-of-Freedom Systems & Dynamic Vibration Absorbers.',
        },
      ]}
      validationSummary="Verified symmetric 2-DOF eigenvalues √(k/m), √(3k/m) and TMD anti-resonance notch in Vitest."
    />
  );
}
