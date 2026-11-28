import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { CelestialBodyPreset, OrbitSolution } from '@/physics/orbital/twoBody';

export interface OrbitalViewport3DProps {
  body: CelestialBodyPreset;
  orbit: OrbitSolution;
  spacecraftPos: { xM: number; yM: number };
}

export function OrbitalViewport3D({ body, orbit, spacecraftPos }: OrbitalViewport3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  const sceneRefs = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    controls: OrbitControls;
    planetMesh: THREE.Mesh;
    orbitLine: THREE.Line;
    craftMesh: THREE.Mesh;
  } | null>(null);

  // Initialize Three.js scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setWebglError('WebGL is unavailable in this browser environment. Switch to 2D Planar view.');
      return;
    }

    const width = Math.max(260, container.clientWidth);
    const height = 280;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 200);
    camera.position.set(0, 4.8, 7.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 2.0;
    controls.maxDistance = 40;

    // Lighting
    scene.add(new THREE.AmbientLight(0xffffff, 0.65));
    const sun = new THREE.DirectionalLight(0xffffff, 1.3);
    sun.position.set(8, 6, 10);
    scene.add(sun);

    // Central celestial body normalized to radius = 1.0
    const planetGeo = new THREE.SphereGeometry(1, 36, 24);
    const planetMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.72,
      metalness: 0.1,
    });
    const planetMesh = new THREE.Mesh(planetGeo, planetMat);
    const wire = new THREE.LineSegments(
      new THREE.WireframeGeometry(new THREE.SphereGeometry(1.005, 18, 12)),
      new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.28 }),
    );
    planetMesh.add(wire);
    scene.add(planetMesh);

    // Orbit curve line
    const orbitGeo = new THREE.BufferGeometry();
    const orbitMat = new THREE.LineBasicMaterial({ color: 0x34d399 });
    const orbitLine = new THREE.Line(orbitGeo, orbitMat);
    scene.add(orbitLine);

    // Spacecraft sphere
    const craftGeo = new THREE.SphereGeometry(0.11, 16, 16);
    const craftMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.6,
    });
    const craftMesh = new THREE.Mesh(craftGeo, craftMat);
    scene.add(craftMesh);

    sceneRefs.current = {
      scene,
      camera,
      renderer,
      controls,
      planetMesh,
      orbitLine,
      craftMesh,
    };

    let rafId = 0;
    const animate = () => {
      controls.update();
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            if (!mountRef.current) return;
            const w = Math.max(260, mountRef.current.clientWidth);
            camera.aspect = w / height;
            camera.updateProjectionMatrix();
            renderer.setSize(w, height);
          })
        : null;
    resizeObserver?.observe(container);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      controls.dispose();
      planetGeo.dispose();
      planetMat.dispose();
      orbitGeo.dispose();
      orbitMat.dispose();
      craftGeo.dispose();
      craftMat.dispose();
      renderer.dispose();
      sceneRefs.current = null;
    };
  }, []);

  // Update body color, orbit curve, and spacecraft position
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;

    const colorMap: Record<CelestialBodyPreset['id'], number> = {
      earth: 0x0284c7,
      moon: 0x64748b,
      mars: 0xc2410c,
    };
    (refs.planetMesh.material as THREE.MeshStandardMaterial).color.setHex(colorMap[body.id]);

    const scale = 1 / body.radiusM;
    const points = orbit.trajectoryPoints.map(
      (pt) => new THREE.Vector3(pt.xM * scale, 0, -pt.yM * scale),
    );
    refs.orbitLine.geometry.dispose();
    refs.orbitLine.geometry = new THREE.BufferGeometry().setFromPoints(points);

    refs.craftMesh.position.set(spacecraftPos.xM * scale, 0, -spacecraftPos.yM * scale);
  }, [body, orbit, spacecraftPos.xM, spacecraftPos.yM]);

  if (webglError) {
    return (
      <div
        className="flex h-[280px] items-center justify-center rounded-lg border p-4 text-center text-sm"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'var(--bg-canvas)',
          color: 'var(--text-secondary)',
        }}
      >
        {webglError}
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <div
        ref={mountRef}
        className="h-[280px] w-full overflow-hidden rounded-lg border"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'var(--bg-canvas)',
        }}
      />
      <p className="text-right font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
        3D Interactive WebGL (lazy-loaded Three.js) • Drag to orbit, scroll to zoom
      </p>
    </div>
  );
}
