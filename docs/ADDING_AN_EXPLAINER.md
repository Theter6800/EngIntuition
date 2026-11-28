# Adding a New Explainer to EngIntuition

Every visualizer in EngIntuition follows a strict **two-layer architecture**:

1. **Pure TypeScript Physics Kernel (`src/physics/<domain>/`)** — zero React or DOM imports, tested against canonical textbook values or physical conservation invariants via Vitest.
2. **Interactive Explainer Component (`src/explainers/<domain>/`)** — uses `ExplainerShell`, `useExplainerState`, `SvgStage`, `Plot2D`, and KaTeX equations.

## Quick Scaffold

Run the contributor CLI generator:

```bash
npm run new:explainer -- --subject structural-mechanics --slug mohrs-circle --title "Mohr's Circle"
```

This creates:

- `src/physics/<domain>/<name>.ts`
- `src/physics/__tests__/<name>.test.ts`
- `src/explainers/<domain>/<Name>Explainer.tsx`

## Checklist Before Opening a Pull Request

1. **Zero UI Coupling in Physics:** Never import `react`, `react-dom`, or browser globals inside `src/physics/**`. ESLint enforces this automatically.
2. **Textbook Benchmarks & Invariants:** Add unit tests in `src/physics/__tests__/` citing your reference (e.g., Beer & Johnston, Anderson, Ogata, Sutton & Biblarz, Bate–Mueller–White) and testing limiting/edge cases without `NaN` or `Infinity`.
3. **Complete 12-Element Explainer:** Ensure your component provides:
   - Interactive SVG, Canvas, or 3D visualization
   - Adjustable physical parameters + URL-synced state (`useExplainerState`)
   - Live tabular telemetry (`TelemetryGrid`)
   - Dynamic graph (`Plot2D`) where applicable
   - KaTeX symbolic + live-substituted equations (`equations`)
   - Step-by-step derivation (`derivations`)
   - Physical interpretation (`intuition`)
   - Assumptions & limitations (`assumptions`)
   - Practical applications (`applications`)
   - Interactive practice questions with optional _"Load in Visualizer"_ scenarios (`questions`)
   - References & validation summary (`references`, `validationSummary`)
   - Reset button & predefined scenario presets (`presets`)
4. **Register Lazy Route:** Add a `lazy(...)` import and metadata entry in `src/explainers/registry.ts` with `status: 'live'`.
5. **Run Full Verification:**
   ```bash
   npm run format:check && npm run typecheck && npm run lint && npm run test:run && npm run build
   ```
