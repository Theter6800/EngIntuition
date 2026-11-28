## Summary

Describe the explainer or improvement and which subject discipline it belongs to.

## Physics & Math Validation Checklist

- [ ] Pure numerical logic lives under `src/physics/` with **zero React or DOM imports** (`npm run lint` passes).
- [ ] Units are documented in SI (`m`, `kg`, `s`, `K`, `Pa`, `rad`) at the physics kernel boundary.
- [ ] Unit tests in `src/physics/__tests__/` verify textbook benchmarks or conservation invariants.
- [ ] Boundary / singular inputs ($M=1$, $\theta > \theta_{\max}$, $\zeta = 0$, $e \ge 1$) are guarded without `NaN` or `Infinity`.
- [ ] Explainer includes all 12 standard elements (interactive viz, sliders, telemetry, plot, KaTeX equations, derivations, physical intuition, assumptions, applications, practice questions, references, presets/reset).
- [ ] Tested locally on desktop and mobile viewports in both light and dark modes.

## Verification Output

- `npm run format:check`:
- `npm run typecheck`:
- `npm run lint`:
- `npm run test:run`:
- `npm run build`:
