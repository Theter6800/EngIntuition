import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveVectorFieldCalculus, type VectorFieldKind } from '@/physics/math/gateMath';

interface VecParams extends Record<string, number | boolean | string> {
  fieldKind: VectorFieldKind;
  strengthK: number;
  loopRadiusR: number;
}

const SCHEMA: ParamSchema<VecParams> = {
  fieldKind: {
    type: 'string',
    default: 'radialSource',
    options: ['radialSource', 'solidRotation', 'freeVortex', 'generalAffine'],
  },
  strengthK: { type: 'number', default: 1.5, min: 0.5, max: 3.0, step: 0.5 },
  loopRadiusR: { type: 'number', default: 1.4, min: 0.6, max: 2.2, step: 0.2 },
};

const PRESETS: ScenarioPreset<VecParams>[] = [
  {
    id: 'pure-divergence',
    label: 'Radial Source (div = 2k, curl = 0 Conservative)',
    params: { fieldKind: 'radialSource', strengthK: 1.5, loopRadiusR: 1.4 },
  },
  {
    id: 'solid-rotation',
    label: 'Solid-Body Spin (div = 0 Incompressible, curl = 2k)',
    params: { fieldKind: 'solidRotation', strengthK: 1.5, loopRadiusR: 1.4 },
  },
  {
    id: 'vortex-hole-trap',
    label: 'Free Vortex Trap (curl=0 Outside r=0, Yet ∮F·dr ≠ 0!)',
    params: { fieldKind: 'freeVortex', strengthK: 1.5, loopRadiusR: 1.4 },
  },
];

export function VectorCalculusExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const vf = useMemo(
    () => solveVectorFieldCalculus(params.fieldKind, params.strengthK, params.loopRadiusR),
    [params.fieldKind, params.loopRadiusR, params.strengthK],
  );

  const regime =
    params.fieldKind === 'freeVortex'
      ? {
          label: `SINGULAR VORTEX TRAP: Curl = 0 locally, yet Stokes Loop ∮F·dr = ${vf.circulationIntegral.toFixed(2)} ≠ 0 (Non-Simply Connected!)`,
          tone: 'shock' as const,
        }
      : {
          label: `${vf.isIncompressible ? 'Solenoidal (∇·F = 0)' : `Divergence ∇·F = ${vf.divergence.toFixed(1)}`} • ${vf.isConservative ? 'Irrotational / Conservative (curl = 0)' : `Vorticity curl_z = ${vf.curlZ.toFixed(1)}`}`,
          tone: 'expansion' as const,
        };

  const cx = 195;
  const cy = 122;
  const scale = 42;

  return (
    <ExplainerShell
      subjectId="engineering-math"
      subjectTitle="Engineering Mathematics"
      title="Vector Calculus: Divergence, Curl & Stokes/Gauss Theorems"
      tagline="Watch arrow fields circulate or expand across a closed loop C of radius R—verifying Gauss Outward Flux = ∬ div dA and Stokes Circulation = ∬ curl_z dA."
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
            label="2D Vector Field F(x,y)"
            value={params.fieldKind}
            options={[
              { value: 'radialSource', label: 'Radial (kx, ky)' },
              { value: 'solidRotation', label: 'Spin (−ky, kx)' },
              { value: 'freeVortex', label: 'Free Vortex' },
              { value: 'generalAffine', label: 'Exact Shear' },
            ]}
            onChange={(v) => setParam('fieldKind', v)}
          />
          <ParameterSlider
            label="Field Strength k"
            symbol="k"
            value={params.strengthK}
            min={0.5}
            max={3.0}
            step={0.5}
            precision={1}
            onChange={(v) => setParam('strengthK', v)}
          />
          <ParameterSlider
            label="Closed Boundary Radius"
            symbol="R"
            value={params.loopRadiusR}
            min={0.6}
            max={2.2}
            step={0.2}
            precision={1}
            onChange={(v) => setParam('loopRadiusR', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 245"
          ariaLabel="2D vector field arrows and closed boundary contour C of radius R"
        >
          {/* Vector field arrows */}
          {vf.arrows.map((a, idx) => {
            const x1 = cx + a.x * scale;
            const y1 = cy - a.y * scale;
            const mag = Math.hypot(a.vx, a.vy);
            const len = Math.min(20, mag * 6.5);
            const ux = mag > 1e-4 ? (a.vx / mag) * len : 0;
            const uy = mag > 1e-4 ? (a.vy / mag) * len : 0;
            return (
              <line
                key={idx}
                x1={x1}
                y1={y1}
                x2={x1 + ux}
                y2={y1 - uy}
                stroke="var(--phys-signal)"
                strokeWidth="1.6"
                markerEnd="url(#arrow-signal)"
              />
            );
          })}

          {/* Closed loop circle R */}
          <circle
            cx={cx}
            cy={cy}
            r={params.loopRadiusR * scale}
            fill="var(--phys-expansion)"
            fillOpacity="0.1"
            stroke="var(--phys-shock)"
            strokeDasharray="5 3"
            strokeWidth="2.2"
          />

          {/* Summary panel on right */}
          <rect
            x="348"
            y="34"
            width="230"
            height="176"
            rx="10"
            fill="var(--bg-surface)"
            stroke="var(--border-subtle)"
            strokeWidth="1.5"
          />
          <text
            x="365"
            y="60"
            fill="var(--text-primary)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            Gauss &amp; Stokes Integrals
          </text>
          <text x="365" y="88" fill="var(--phys-signal)" fontSize="11" fontFamily="monospace">
            ∇·F (Div) : {vf.divergence.toFixed(2)}
          </text>
          <text x="365" y="112" fill="var(--phys-expansion)" fontSize="11" fontFamily="monospace">
            Gauss Flux ∮: {vf.fluxIntegral.toFixed(2)}
          </text>
          <text x="365" y="142" fill="var(--phys-critical)" fontSize="11" fontFamily="monospace">
            (∇×F)_z : {vf.curlZ.toFixed(2)}
          </text>
          <text
            x="365"
            y="166"
            fill="var(--phys-shock)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            Stokes Circ ∮: {vf.circulationIntegral.toFixed(2)}
          </text>
        </SvgStage>
      }
      secondaryViz={undefined}
      telemetry={[
        {
          label: 'Divergence',
          symbol: '∇·F',
          value: vf.divergence.toFixed(2),
          tone: vf.isIncompressible ? 'theory' : 'signal',
        },
        {
          label: 'Gauss Out Flux',
          symbol: '∮F·n̂',
          value: vf.fluxIntegral.toFixed(2),
          tone: 'expansion',
        },
        { label: 'Scalar Curl_z', symbol: 'curl', value: vf.curlZ.toFixed(2), tone: 'critical' },
        {
          label: 'Circulation',
          symbol: '∮F·dr',
          value: vf.circulationIntegral.toFixed(2),
          tone: 'shock',
        },
      ]}
      intuition={
        <>
          <p>
            <strong>Divergence (∂P/∂x + ∂Q/∂y)</strong> measures local outward expansion per unit
            area: by Gauss’s theorem, integrating it over the disk equals outward flux{' '}
            <strong>∮ F·n̂ ds</strong>.
          </p>
          <p>
            <strong>Curl_z (∂Q/∂x − ∂P/∂y)</strong> measures local fluid rotation. Watch the{' '}
            <strong>Free Vortex</strong> trap carefully: ∂Q/∂x − ∂P/∂y = 0 everywhere away from the
            origin, yet a loop encircling the singularity at (0,0) captures nonzero circulation 2πk!
          </p>
        </>
      }
      equations={[
        {
          title: 'Green’s / Stokes Circulation & Gauss Divergence Theorems',
          symbolicLatex:
            '\\oint_C (P\\,dx + Q\\,dy) = \\iint_D \\left(\\frac{\\partial Q}{\\partial x} - \\frac{\\partial P}{\\partial y}\\right)dA, \\qquad \\oint_C \\mathbf{F}\\cdot\\hat{\\mathbf{n}}\\,ds = \\iint_D (\\nabla\\cdot\\mathbf{F})\\,dA',
          liveLatex: `\\text{Flux} = ${vf.fluxIntegral.toFixed(2)}, \\quad \\text{Circ} = ${vf.circulationIntegral.toFixed(2)}`,
        },
      ]}
      derivations={[
        {
          title: 'Conservative Path-Independence Condition',
          explanation:
            'On a simply connected domain without holes, curl_z = 0 guarantees F = ∇φ so line integrals depend only on endpoints.',
          latex:
            '\\frac{\\partial Q}{\\partial x} = \\frac{\\partial P}{\\partial y} \\implies \\oint \\mathbf{F}\\cdot d\\mathbf{r} = 0',
        },
      ]}
      assumptions={[
        {
          title: 'Smooth C¹ Vector Fields (Except Origin in Free Vortex)',
          detail: 'Stokes requires no enclosed holes/singularities inside C.',
          breaksWhen:
            'Free vortex r⁻² singularity at (0,0) violates smoothness inside C, generating finite residue 2πk.',
        },
      ]}
      applications={[
        {
          title: 'Aerodynamic Circulation Γ & Incompressible Continuity',
          domain: 'Fluid Dynamics & Electromagnetics',
          description:
            'Directly links Navier–Stokes mass conservation (∇·V = 0) and Kutta–Joukowsky wing circulation Γ = ∮ V·dr.',
        },
      ]}
      questions={[
        {
          id: 'vc-q1',
          prompt:
            'GATE NAT: Compute the outward normal flux ∮_C F·n̂ ds of F = (2x, 2y) across a circle of radius R = 1.5 centered at the origin.',
          options: [],
          correctIndex: -1,
          natAnswer: { target: 28.27, tolerancePct: 2.0 },
          explanation:
            '∇·F = ∂(2x)/∂x + ∂(2y)/∂y = 2 + 2 = 4. By Gauss’s theorem, Flux = ∬ 4 dA = 4 × π(1.5)² = 9π ≈ 28.27.',
          scenarioLabel: 'Load Radial Source k = 2',
          scenarioParams: { fieldKind: 'radialSource', strengthK: 2.0, loopRadiusR: 1.4 },
        },
      ]}
      references={[
        {
          citation: 'Erwin Kreyszig, Advanced Engineering Mathematics',
          detail: 'Chapters 9–10: Vector Differential & Integral Calculus.',
        },
      ]}
      validationSummary="Verified Gauss divergence, Stokes circulation, and punctured free-vortex residue in Vitest."
    />
  );
}
