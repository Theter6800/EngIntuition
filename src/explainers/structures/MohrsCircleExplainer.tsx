import { useCallback, useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { ToggleControl } from '@/components/ui/ToggleControl';
import { InteractiveCanvas, type CanvasDrawContext } from '@/components/viz/InteractiveCanvas';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveMohrsCircle } from '@/physics/structures/mohrsCircle';

interface MohrParams extends Record<string, number | boolean | string> {
  sigmaX: number;
  sigmaY: number;
  tauXY: number;
  thetaDeg: number;
  yieldStrengthMpa: number;
  show3dShear: boolean;
}

const SCHEMA: ParamSchema<MohrParams> = {
  sigmaX: { type: 'number', default: 80, min: -150, max: 150, step: 5 },
  sigmaY: { type: 'number', default: -40, min: -150, max: 150, step: 5 },
  tauXY: { type: 'number', default: 40, min: -100, max: 100, step: 5 },
  thetaDeg: { type: 'number', default: 0, min: -90, max: 90, step: 1 },
  yieldStrengthMpa: { type: 'number', default: 250, min: 100, max: 500, step: 10 },
  show3dShear: { type: 'boolean', default: true },
};

const PRESETS: ScenarioPreset<MohrParams>[] = [
  {
    id: 'biaxial',
    label: 'Biaxial + Shear',
    params: { sigmaX: 80, sigmaY: -40, tauXY: 40, thetaDeg: 0 },
  },
  {
    id: 'pure-shear',
    label: 'Pure Torsion Shear',
    params: { sigmaX: 0, sigmaY: 0, tauXY: 60, thetaDeg: 45 },
  },
  {
    id: 'uniaxial',
    label: 'Uniaxial Tension',
    params: { sigmaX: 100, sigmaY: 0, tauXY: 0, thetaDeg: 45 },
  },
  {
    id: 'pressure-vessel',
    label: 'Thin Pressure Vessel (2:1)',
    params: { sigmaX: 120, sigmaY: 60, tauXY: 0, thetaDeg: 0 },
  },
];

export function MohrsCircleExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const mohr = useMemo(
    () =>
      solveMohrsCircle(
        { sigmaX: params.sigmaX, sigmaY: params.sigmaY, tauXY: params.tauXY },
        params.thetaDeg,
      ),
    [params.sigmaX, params.sigmaY, params.tauXY, params.thetaDeg],
  );

  const drawMohrCircle = useCallback(
    ({ ctx, width, height, palette }: CanvasDrawContext) => {
      ctx.fillStyle = palette.bgCanvas;
      ctx.fillRect(0, 0, width, height);

      const maxExtent =
        Math.max(80, Math.abs(mohr.sigma1), Math.abs(mohr.sigma2), mohr.radius * 1.25) * 1.15;
      const scale = Math.min(width, height) / (2 * maxExtent);
      const cx = width * 0.5;
      const cy = height * 0.5;

      const toPx = (sigma: number, tau: number) => ({
        x: cx + sigma * scale,
        y: cy + tau * scale, // standard convention: +tau downward (CW shear up or down)
      });

      // Axes
      ctx.strokeStyle = palette.borderStrong;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(12, cy);
      ctx.lineTo(width - 12, cy);
      ctx.moveTo(cx, 12);
      ctx.lineTo(cx, height - 12);
      ctx.stroke();

      // Mohr's circle
      const centerPx = toPx(mohr.centerSigma, 0);
      const rPx = Math.max(2, mohr.radius * scale);
      ctx.strokeStyle = palette.signal;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(centerPx.x, centerPx.y, rPx, 0, 2 * Math.PI);
      ctx.stroke();

      // Reference theta=0 diameter (dashed)
      const refA = toPx(params.sigmaX, -params.tauXY);
      const refB = toPx(params.sigmaY, params.tauXY);
      ctx.strokeStyle = palette.textMuted;
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(refA.x, refA.y);
      ctx.lineTo(refB.x, refB.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Active 2*theta rotated diameter
      const actA = toPx(mohr.transformed.sigmaXp, -mohr.transformed.tauXpYp);
      const actB = toPx(mohr.transformed.sigmaYp, mohr.transformed.tauXpYp);
      ctx.strokeStyle = palette.shock;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(actA.x, actA.y);
      ctx.lineTo(actB.x, actB.y);
      ctx.stroke();

      // Principal stress dots (sigma1, sigma2)
      for (const [val, lbl] of [
        [mohr.sigma1, 'σ₁'],
        [mohr.sigma2, 'σ₂'],
      ] as const) {
        const p = toPx(val, 0);
        ctx.fillStyle = palette.expansion;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4.5, 0, 2 * Math.PI);
        ctx.fill();
        ctx.font = '600 11px "JetBrains Mono", monospace';
        ctx.fillText(lbl, p.x + 5, p.y - 6);
      }

      // Active X' point
      ctx.fillStyle = palette.shock;
      ctx.beginPath();
      ctx.arc(actA.x, actA.y, 5, 0, 2 * Math.PI);
      ctx.fill();
      ctx.fillText(`X'(2θ=${(2 * params.thetaDeg).toFixed(0)}°)`, actA.x + 7, actA.y - 4);

      ctx.fillStyle = palette.textMuted;
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.fillText('σ [MPa]', width - 56, cy - 6);
      ctx.fillText('τ', cx + 6, 20);
    },
    [mohr, params.sigmaX, params.sigmaY, params.tauXY, params.thetaDeg],
  );

  const sfVonMises = mohr.vonMisesMpa > 1e-6 ? params.yieldStrengthMpa / mohr.vonMisesMpa : 99;
  const regime =
    sfVonMises < 1
      ? {
          label: `YIELD EXCEEDED (SF_VM = ${sfVonMises.toFixed(2)} < 1)`,
          tone: 'critical' as const,
          pulse: true,
        }
      : Math.abs(mohr.transformed.tauXpYp) < 1.5
        ? {
            label: `Near Principal Plane (τ ≈ 0, σ₁ = ${mohr.sigma1.toFixed(1)} MPa)`,
            tone: 'expansion' as const,
          }
        : { label: `Safe Elastic (SF_VM = ${sfVonMises.toFixed(2)})`, tone: 'signal' as const };

  return (
    <ExplainerShell
      subjectId="structural-mechanics"
      subjectTitle="Structural Mechanics & Strength of Materials"
      title="2D Stress Transformation & Mohr’s Circle"
      tagline="Rotate a 2D stress element by θ and watch its state trace around Mohr’s circle by 2θ—locating principal stresses and maximum shear."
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
            label="Element Rotation Angle"
            symbol="θ"
            value={params.thetaDeg}
            min={-90}
            max={90}
            step={1}
            unit="deg"
            precision={0}
            description={`Principal plane at θp = ${mohr.principalAngleDeg.toFixed(1)}° (snap near zero shear!).`}
            onChange={(v) => setParam('thetaDeg', v)}
          />
          <ParameterSlider
            label="Normal Stress X"
            symbol="σx"
            value={params.sigmaX}
            min={-150}
            max={150}
            step={5}
            unit="MPa"
            precision={0}
            onChange={(v) => setParam('sigmaX', v)}
          />
          <ParameterSlider
            label="Normal Stress Y"
            symbol="σy"
            value={params.sigmaY}
            min={-150}
            max={150}
            step={5}
            unit="MPa"
            precision={0}
            onChange={(v) => setParam('sigmaY', v)}
          />
          <ParameterSlider
            label="Shear Stress"
            symbol="τxy"
            value={params.tauXY}
            min={-100}
            max={100}
            step={5}
            unit="MPa"
            precision={0}
            onChange={(v) => setParam('tauXY', v)}
          />
          <ParameterSlider
            label="Material Yield Strength"
            symbol="σY"
            value={params.yieldStrengthMpa}
            min={100}
            max={500}
            step={10}
            unit="MPa"
            precision={0}
            onChange={(v) => setParam('yieldStrengthMpa', v)}
          />
          <ToggleControl
            label="Include Out-of-Plane σ₃ = 0 Check"
            checked={params.show3dShear}
            onChange={(v) => setParam('show3dShear', v)}
            badge="3D Plane Stress"
            description="When σ₁ and σ₂ have the same sign, absolute τ_max occurs out-of-plane: max(|σ₁|,|σ₂|)/2."
          />
        </>
      }
      primaryViz={
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <div
              className="mb-1.5 font-mono text-[11px] uppercase tracking-wider"
              style={{ color: 'var(--text-muted)' }}
            >
              Rotated Stress Element (θ = {params.thetaDeg}°)
            </div>
            <SvgStage viewBox="0 0 320 230" ariaLabel="Rotated 2D stress element">
              <g transform={`translate(160, 115) rotate(${-params.thetaDeg})`}>
                <rect
                  x="-38"
                  y="-38"
                  width="76"
                  height="76"
                  fill="var(--bg-elevated)"
                  stroke="var(--border-strong)"
                  strokeWidth="2"
                />
                {/* x' normal stress arrows */}
                <line
                  x1={mohr.transformed.sigmaXp >= 0 ? 40 : 82}
                  y1="0"
                  x2={mohr.transformed.sigmaXp >= 0 ? 84 : 42}
                  y2="0"
                  stroke={
                    mohr.transformed.sigmaXp >= 0 ? 'var(--phys-signal)' : 'var(--phys-shock)'
                  }
                  strokeWidth="2.6"
                  markerEnd={
                    mohr.transformed.sigmaXp >= 0 ? 'url(#arrow-signal)' : 'url(#arrow-shock)'
                  }
                />
                <line
                  x1={mohr.transformed.sigmaXp >= 0 ? -40 : -82}
                  y1="0"
                  x2={mohr.transformed.sigmaXp >= 0 ? -84 : -42}
                  y2="0"
                  stroke={
                    mohr.transformed.sigmaXp >= 0 ? 'var(--phys-signal)' : 'var(--phys-shock)'
                  }
                  strokeWidth="2.6"
                  markerEnd={
                    mohr.transformed.sigmaXp >= 0 ? 'url(#arrow-signal)' : 'url(#arrow-shock)'
                  }
                />
                {/* y' normal stress arrows */}
                <line
                  x1="0"
                  y1={mohr.transformed.sigmaYp >= 0 ? -40 : -82}
                  x2="0"
                  y2={mohr.transformed.sigmaYp >= 0 ? -84 : -42}
                  stroke={
                    mohr.transformed.sigmaYp >= 0 ? 'var(--phys-expansion)' : 'var(--phys-shock)'
                  }
                  strokeWidth="2.4"
                  markerEnd={
                    mohr.transformed.sigmaYp >= 0 ? 'url(#arrow-expansion)' : 'url(#arrow-shock)'
                  }
                />
                <line
                  x1="0"
                  y1={mohr.transformed.sigmaYp >= 0 ? 40 : 82}
                  x2="0"
                  y2={mohr.transformed.sigmaYp >= 0 ? 84 : 42}
                  stroke={
                    mohr.transformed.sigmaYp >= 0 ? 'var(--phys-expansion)' : 'var(--phys-shock)'
                  }
                  strokeWidth="2.4"
                  markerEnd={
                    mohr.transformed.sigmaYp >= 0 ? 'url(#arrow-expansion)' : 'url(#arrow-shock)'
                  }
                />
                <text
                  x="0"
                  y="4"
                  textAnchor="middle"
                  fill="var(--text-primary)"
                  fontSize="11"
                  fontFamily="monospace"
                >
                  x′
                </text>
              </g>
              <text x="14" y="20" fill="var(--phys-signal)" fontSize="11" fontFamily="monospace">
                σx′ = {mohr.transformed.sigmaXp.toFixed(1)} MPa | σy′ ={' '}
                {mohr.transformed.sigmaYp.toFixed(1)} MPa
              </text>
              <text x="14" y="218" fill="var(--phys-shock)" fontSize="11" fontFamily="monospace">
                τx′y′ = {mohr.transformed.tauXpYp.toFixed(1)} MPa
              </text>
            </SvgStage>
          </div>

          <div>
            <div
              className="mb-1.5 font-mono text-[11px] uppercase tracking-wider"
              style={{ color: 'var(--text-muted)' }}
            >
              Mohr’s Circle (2θ Rotation)
            </div>
            <InteractiveCanvas
              height={230}
              ariaLabel="Mohr's circle diagram"
              draw={drawMohrCircle}
            />
          </div>
        </div>
      }
      secondaryViz={
        <Plot2D
          title="Stress Components vs. Rotation Angle θ"
          xLabel="Element Angle θ [deg]"
          yLabel="Stress [MPa]"
          series={[
            {
              id: 'sxp',
              label: "σx'(θ)",
              points: mohr.sweep.map((p) => ({ x: p.thetaDeg, y: p.sigmaXp })),
              color: 'var(--phys-signal)',
            },
            {
              id: 'tau',
              label: "τx'y'(θ)",
              points: mohr.sweep.map((p) => ({ x: p.thetaDeg, y: p.tauXpYp })),
              color: 'var(--phys-shock)',
              dashed: true,
            },
          ]}
          referenceLines={[{ axis: 'y', value: 0, color: 'var(--border-strong)' }]}
          markers={[
            {
              x: params.thetaDeg,
              y: mohr.transformed.sigmaXp,
              label: `σx'=${mohr.transformed.sigmaXp.toFixed(0)}`,
              color: 'var(--phys-signal)',
            },
            {
              x: params.thetaDeg,
              y: mohr.transformed.tauXpYp,
              label: `τ=${mohr.transformed.tauXpYp.toFixed(0)}`,
              color: 'var(--phys-shock)',
            },
          ]}
          xDomain={[-90, 90]}
        />
      }
      telemetry={[
        {
          label: 'Principal σ₁',
          symbol: 'σ₁',
          value: mohr.sigma1.toFixed(1),
          unit: 'MPa',
          tone: 'expansion',
        },
        {
          label: 'Principal σ₂',
          symbol: 'σ₂',
          value: mohr.sigma2.toFixed(1),
          unit: 'MPa',
          tone: 'signal',
        },
        {
          label: params.show3dShear ? 'Abs Max Shear (3D)' : 'In-Plane τ_max',
          symbol: 'τ_max',
          value: (params.show3dShear ? mohr.tauMax3D : mohr.tauMaxInPlane).toFixed(1),
          unit: 'MPa',
          tone: 'shock',
        },
        {
          label: 'Von Mises / Tresca',
          symbol: 'σ_eq',
          value: `${mohr.vonMisesMpa.toFixed(0)} / ${mohr.trescaMpa.toFixed(0)}`,
          unit: 'MPa',
          tone: sfVonMises < 1 ? 'critical' : 'theory',
        },
      ]}
      intuition={
        <>
          <p>
            Every plane slice through a loaded point experiences a different blend of normal pull
            (σ) and sliding shear (τ). Because equilibrium relates slices via double-angle trig
            functions (cos 2θ, sin 2θ), rotating the physical block by <strong>θ</strong> sweeps the
            stress state by <strong>2θ</strong> around a single circle!
          </p>
          <p>
            Notice the <strong>trace invariant</strong>: σx′ + σy′ = σx + σy always stays constant!
            And notice why brittle chalk twisted in pure torsion breaks along a{' '}
            <strong>45° helix</strong>: try the Pure Torsion preset and rotate to θ = 45°—pure shear
            converts completely into principal tension σ₁ = +τ!
          </p>
        </>
      }
      equations={[
        {
          title: 'Principal Stresses & Circle Radius',
          symbolicLatex:
            '\\sigma_{1,2} = \\frac{\\sigma_x + \\sigma_y}{2} \\pm \\sqrt{\\left(\\frac{\\sigma_x - \\sigma_y}{2}\\right)^2 + \\tau_{xy}^2}',
          liveLatex: `\\sigma_1 = ${mohr.sigma1.toFixed(1)}\\text{ MPa}, \\quad \\sigma_2 = ${mohr.sigma2.toFixed(1)}\\text{ MPa}, \\quad \\theta_p = ${mohr.principalAngleDeg.toFixed(1)}^\\circ`,
        },
      ]}
      derivations={[
        {
          title: 'Wedge Equilibrium → Parametric Circle Equation',
          explanation:
            'Summing forces on an inclined triangular wedge cut at angle θ yields σx′ − σ_avg = ((σx−σy)/2)cos 2θ + τxy sin 2θ and τx′y′ = −((σx−σy)/2)sin 2θ + τxy cos 2θ. Squaring and adding eliminates θ to give (σx′ − σ_avg)² + τx′y′² = R².',
          latex: "(\\sigma_{x'} - \\sigma_{\\text{avg}})^2 + \\tau_{x'y'}^2 = R^2",
        },
      ]}
      assumptions={[
        {
          title: '2D Plane Stress (σz = τxz = τyz = 0)',
          detail: 'Valid for thin plates, shells, and free surfaces.',
          breaksWhen: 'Thick constrained blocks develop non-zero out-of-plane σz.',
        },
      ]}
      applications={[
        {
          title: 'Thin-Walled Pressure Vessels & Torsion Shafts',
          domain: 'Aerospace Fuselages',
          description:
            'Combines hoop/axial fuselage pressurization with wing/empennage torque to evaluate von Mises and Tresca safety factors.',
        },
      ]}
      questions={[
        {
          id: 'mohr-q1',
          prompt:
            'In a thin spherical pressure vessel (σ₁ = σ₂ = +100 MPa, σ₃ = 0), what is the in-plane maximum shear vs. absolute 3D maximum shear?',
          options: [
            'Both are 0 MPa',
            'In-plane τ_max = 0 MPa, but absolute 3D τ_max = 50 MPa on 45° out-of-plane slices',
            'In-plane τ_max = 100 MPa',
            'Absolute 3D τ_max = 200 MPa',
          ],
          correctIndex: 1,
          explanation:
            'When σ₁ = σ₂ = 100 MPa, the 2D Mohr circle shrinks to a single dot (R = 0), yet the 3D circle spanning σ₃ = 0 to σ₁ = 100 MPa has radius 50 MPa!',
          scenarioLabel: 'Test Pressure Vessel',
          scenarioParams: { sigmaX: 120, sigmaY: 60, tauXY: 0, show3dShear: true },
        },
      ]}
      references={[
        {
          citation: 'Beer, Johnston, DeWolf & Mazurek, Mechanics of Materials (8th ed.)',
          detail: 'Chapter 7: Transformations of Stress and Strain (Mohr’s Circle).',
        },
      ]}
      validationSummary="Verified principal stresses, trace invariance σx'+σy' = σx+σy, and zero shear at θ_p in Vitest."
    />
  );
}
