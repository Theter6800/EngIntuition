# Mathematical & Physics Validation Standards

EngIntuition treats engineering correctness as a first-class requirement.

## 1. Units & Sign Conventions

- **Internal physics kernels** operate strictly in **SI units** (`m`, `kg`, `s`, `K`, `Pa`, `rad`), unless an angle or ratio function explicitly states `Deg` in its parameter/field name (e.g., `thetaDeg`, `betaDeg`).
- UI components convert display units (e.g., `kPa`, `MPa`, `km`, `cm²`, `deg`) at the boundary.

## 2. Numerical Accuracy & Convergence

- Root finding (`brentSolve`, `bisect`, `newtonRaphson`) defaults to `tol <= 1e-10` on brackets verified to straddle a root.
- Continuous phase plots must unwrap phase across $\pm 180^\circ$ discontinuities.
- Singularities and physical boundaries ($M = 1$, $\theta > \theta_{\max}$, $\zeta = 0$, $e \ge 1$) must return explicit typed status states rather than propagating `NaN` into Canvas or SVG geometry.

## 3. Canonical Benchmarks

- **Compressible Flow:** NACA Report 1135 & John D. Anderson, _Modern Compressible Flow_.
- **Control Systems:** Katsuhiko Ogata, _Modern Control Engineering_; Åström & Murray, _Feedback Systems_.
- **Propulsion:** George P. Sutton & Oscar Biblarz, _Rocket Propulsion Elements_.
- **Orbital Mechanics:** Bate, Mueller & White, _Fundamentals of Astrodynamics_.
