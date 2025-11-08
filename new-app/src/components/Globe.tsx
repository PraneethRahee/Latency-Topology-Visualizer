"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { exchanges } from "@/data/exchanges";
import { cloudRegions } from "@/data/cloudRegions";
import { msToRange, rangeToColor } from "@/lib/latency";

type Link = { from: { lat: number; lng: number }; to: { lat: number; lng: number }; ms: number };

type GlobeProps = {
  className?: string;
  filters?: {
    providers: ("AWS" | "GCP" | "Azure")[];
    exchanges?: string[];
    latencyRange?: ("low" | "medium" | "high")[];
    search: string;
    showRealtime: boolean;
    showHistorical: boolean;
    showRegions: boolean;
    timeRange: "1h" | "24h" | "7d" | "30d";
  };
  onExchangeClick?: (exchange: { id: string; name: string; provider: string; location: string }) => void;
  onRegionClick?: (region: { id: string; name: string; code: string; provider: string }) => void;
};

export default function Globe({ className, filters, onExchangeClick, onRegionClick }: GlobeProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);

  useEffect(() => {
    const container = containerRef.current!;

    // Detect mobile device
    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || window.innerWidth < 768;
    const isTablet = window.innerWidth >= 768 && window.innerWidth < 1024;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);

    // Compute size, with fallback if first layout hasn't happened
    const getSize = () => {
      const rect = container.getBoundingClientRect();
      let w = Math.floor(rect.width);
      let h = Math.floor(rect.height);
      if (w === 0 || h === 0) {
        // Fallback to viewport-based size
        w = Math.max(300, window.innerWidth);
        h = Math.max(300, window.innerHeight - 80);
      }
      return { w, h };
    };
    let { w: width, h: height } = getSize();

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    camera.position.set(0, 0, 4);

    // Optimize renderer settings for mobile
    const renderer = new THREE.WebGLRenderer({ 
      antialias: !isMobile, // Disable antialiasing on mobile for performance
      powerPreference: "high-performance",
      alpha: false,
    });
    renderer.setSize(width, height);
    // Limit pixel ratio on mobile for better performance
    const maxPixelRatio = isMobile ? 1 : isTablet ? 1.5 : 2;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, maxPixelRatio));
    renderer.shadowMap.enabled = false;
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;
    (renderer as any).sceneRef = scene;
    (renderer as any).cameraRef = camera;

    // Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(5, 3, 5);
    scene.add(directionalLight);

    // Controls - Enhanced for smooth interaction with mobile optimization
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = isMobile ? 0.12 : 0.08; // More damping on mobile for stability
    controls.enablePan = true; // Enable panning
    controls.minDistance = 2.2;
    controls.maxDistance = 8;
    
    // Adjust speeds for mobile
    controls.rotateSpeed = isMobile ? 0.6 : 0.8; // Slower rotation on mobile
    controls.zoomSpeed = isMobile ? 0.8 : 1.2; // Slower zoom on mobile
    controls.panSpeed = isMobile ? 0.6 : 0.8; // Slower pan on mobile
    
    controls.screenSpacePanning = false; // Pan relative to globe surface
    controls.enableRotate = true;
    controls.autoRotate = true;
    controls.autoRotateSpeed = isMobile ? -0.5 : -1.0; // Negative value rotates in opposite direction
    // Auto-rotate will automatically resume after user stops interacting (default: 2 seconds)
    
    // Touch controls optimization for mobile
    if (isMobile) {
      // Configure touch gestures: one finger = rotate, two fingers = zoom/pan
      (controls as any).touches = {
        ONE: 0, // ROTATE
        TWO: 2, // DOLLY_PAN
      };
    }
    
    // Prevent default touch behaviors that interfere (only on mobile)
    let touchStartHandler: ((e: TouchEvent) => void) | null = null;
    let touchMoveHandler: ((e: TouchEvent) => void) | null = null;
    
    if (isMobile) {
      touchStartHandler = (e: TouchEvent) => {
        if (e.touches.length === 1) {
          e.preventDefault();
        }
      };
      
      touchMoveHandler = (e: TouchEvent) => {
        if (e.touches.length === 1) {
          e.preventDefault();
        }
      };
      
      renderer.domElement.addEventListener("touchstart", touchStartHandler, { passive: false });
      renderer.domElement.addEventListener("touchmove", touchMoveHandler, { passive: false });
    }

    // Globe sphere - Reduce segments on mobile for performance
    const radius = 1;
    const globeSegments = isMobile ? 32 : isTablet ? 40 : 48;
    const globeGeometry = new THREE.SphereGeometry(radius, globeSegments, globeSegments);
    const globeMaterial = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.9,
      metalness: 0.0,
      emissive: 0x000000,
      wireframe: false,
    });
    const globe = new THREE.Mesh(globeGeometry, globeMaterial);
    scene.add(globe);

    // Starfield (background) - Reduce stars on mobile
    const starsGeometry = new THREE.BufferGeometry();
    const starCount = isMobile ? 400 : isTablet ? 600 : 800;
    const positions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 60;
      positions[i * 3 + 0] = (Math.random() - 0.5) * r;
      positions[i * 3 + 1] = (Math.random() - 0.5) * r;
      positions[i * 3 + 2] = (Math.random() - 0.5) * r;
    }
    starsGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const starsMaterial = new THREE.PointsMaterial({ color: 0x888888, size: 0.02 });
    const starField = new THREE.Points(starsGeometry, starsMaterial);
    scene.add(starField);

    // Country outlines from GeoJSON
    // Try multiple known public sources to avoid 404s
    const geojsonUrls = [
      // Stable public dataset
      "https://raw.githubusercontent.com/datasets/geo-countries/master/data/countries.geojson"
    ];

    const outlineGroup = new THREE.Group();
    outlineGroup.name = "country-outlines";
    scene.add(outlineGroup);

    function latLngToVector3(lat: number, lng: number, r: number) {
      const phi = (90 - lat) * (Math.PI / 180);
      const theta = (lng + 180) * (Math.PI / 180);
      const x = -r * Math.sin(phi) * Math.cos(theta);
      const z = r * Math.sin(phi) * Math.sin(theta);
      const y = r * Math.cos(phi);
      return new THREE.Vector3(x, y, z);
    }

    function addPolyline(coords: number[][], color = 0x60a5fa) {
      const points: THREE.Vector3[] = [];
      const len = coords.length;
      let step = 1;
      if (len > 500) step = 3;
      else if (len > 200) step = 2;

      for (let i = 0; i < len; i += step) {
        const [lng, lat] = coords[i];
        points.push(latLngToVector3(lat, lng, radius + 0.002));
      }
      const geometry = new THREE.BufferGeometry().setFromPoints(points);
      const material = new THREE.LineBasicMaterial({ color, linewidth: 1 });
      const line = new THREE.Line(geometry, material);
      outlineGroup.add(line);
    }

    async function loadGeoJSON() {
      let lastError: unknown = null;
      for (const url of geojsonUrls) {
        try {
          const res = await fetch(url);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data = await res.json();
          // Supports MultiPolygon and Polygon
          for (const feature of data.features) {
            const { geometry } = feature;
            if (!geometry) continue;
            if (geometry.type === "Polygon") {
              for (const ring of geometry.coordinates) {
                addPolyline(ring);
              }
            } else if (geometry.type === "MultiPolygon") {
              for (const polygon of geometry.coordinates) {
                for (const ring of polygon) {
                  addPolyline(ring);
                }
              }
            }
          }
          return; // success, stop trying
        } catch (e) {
          lastError = e;
          // try next url
        }
      }
      // If all sources fail, leave globe without outlines.
      // Optionally, we could show a small on-screen warning later.
      void lastError;
    }
    loadGeoJSON();

    // Exchange and region markers - Enhanced 3D markers
    const markerGroup = new THREE.Group();
    scene.add(markerGroup);

    // Create 3D marker for exchanges (cone/cylinder that extends outward)
    function addExchangeMarker(lat: number, lng: number, color: number) {
      const markerGroup = new THREE.Group();
      
      // Base position on globe surface
      const basePos = latLngToVector3(lat, lng, radius + 0.01);
      const normal = basePos.clone().normalize();
      
      // Main marker - Cone pointing outward (reduce segments on mobile)
      const coneHeight = 0.08;
      const coneRadius = 0.015;
      const coneSegments = isMobile ? 8 : 16;
      const coneGeo = new THREE.ConeGeometry(coneRadius, coneHeight, coneSegments);
      const coneMat = new THREE.MeshStandardMaterial({ 
        color, 
        emissive: color,
        emissiveIntensity: 0.3,
        metalness: 0.5,
        roughness: 0.3
      });
      const cone = new THREE.Mesh(coneGeo, coneMat);
      
      // Position cone at base, pointing outward
      cone.position.copy(basePos);
      cone.lookAt(basePos.clone().add(normal.clone().multiplyScalar(2)));
      cone.rotateX(Math.PI); // Flip to point outward
      markerGroup.add(cone);
      
      // Glow effect - Larger transparent sphere
      const glowGeo = new THREE.SphereGeometry(0.025, 16, 16);
      const glowMat = new THREE.MeshBasicMaterial({ 
        color, 
        transparent: true, 
        opacity: 0.2,
        side: THREE.DoubleSide
      });
      const glow = new THREE.Mesh(glowGeo, glowMat);
      glow.position.copy(basePos);
      markerGroup.add(glow);
      
      // Base ring on globe surface
      const ringGeo = new THREE.RingGeometry(0.01, 0.02, 16);
      const ringMat = new THREE.MeshBasicMaterial({ 
        color, 
        transparent: true, 
        opacity: 0.6,
        side: THREE.DoubleSide
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.copy(basePos);
      ring.lookAt(new THREE.Vector3(0, 0, 0));
      markerGroup.add(ring);
      
      // Store position for animation
      (markerGroup as any).basePos = basePos;
      (markerGroup as any).normal = normal;
      
      return markerGroup;
    }

    // Enhanced region marker with distinct visual styling
    function addRegionMarker(lat: number, lng: number, color: number) {
      const markerGroup = new THREE.Group();
      
      // Base position on globe surface
      const basePos = latLngToVector3(lat, lng, radius + 0.01);
      const normal = basePos.clone().normalize();
      
      // Main marker - Cylinder (distinct from exchange cones, reduce segments on mobile)
      const cylinderHeight = 0.06;
      const cylinderRadius = 0.012;
      const cylinderSegments = isMobile ? 8 : 16;
      const cylinderGeo = new THREE.CylinderGeometry(cylinderRadius, cylinderRadius, cylinderHeight, cylinderSegments);
      const cylinderMat = new THREE.MeshStandardMaterial({ 
        color, 
        emissive: color,
        emissiveIntensity: 0.2,
        metalness: 0.4,
        roughness: 0.4
      });
      const cylinder = new THREE.Mesh(cylinderGeo, cylinderMat);
      
      // Position cylinder at base, pointing outward
      cylinder.position.copy(basePos);
      cylinder.lookAt(basePos.clone().add(normal.clone().multiplyScalar(2)));
      cylinder.rotateX(Math.PI / 2); // Rotate to point outward
      markerGroup.add(cylinder);
      
      // Glow effect - Larger transparent sphere
      const glowGeo = new THREE.SphereGeometry(0.02, 16, 16);
      const glowMat = new THREE.MeshBasicMaterial({ 
        color, 
        transparent: true, 
        opacity: 0.15,
        side: THREE.DoubleSide
      });
      const glow = new THREE.Mesh(glowGeo, glowMat);
      glow.position.copy(basePos);
      markerGroup.add(glow);
      
      // Base ring on globe surface (larger than exchange rings)
      const ringGeo = new THREE.RingGeometry(0.015, 0.03, 16);
      const ringMat = new THREE.MeshBasicMaterial({ 
        color, 
        transparent: true, 
        opacity: 0.5,
        side: THREE.DoubleSide
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.copy(basePos);
      ring.lookAt(new THREE.Vector3(0, 0, 0));
      markerGroup.add(ring);
      
      return markerGroup;
    }

    const providerColor: Record<string, number> = {
      AWS: 0x60a5fa, // blue-400
      GCP: 0xf97316, // orange-500
      Azure: 0x8b5cf6, // violet-500
    };

    // Region halos (layer)
    const regionGroup = new THREE.Group();
    scene.add(regionGroup);

    function addRegionHalo(lat: number, lng: number, color: number) {
      // Enhanced region boundary/cluster visualization
      const innerRadius = 0.04;
      const outerRadius = 0.08;
      const ring = new THREE.RingGeometry(innerRadius, outerRadius, 32);
      const mat = new THREE.MeshBasicMaterial({ 
        color, 
        transparent: true, 
        opacity: 0.3, 
        side: THREE.DoubleSide 
      });
      const mesh = new THREE.Mesh(ring, mat);
      const pos = latLngToVector3(lat, lng, radius + 0.001);
      mesh.position.copy(pos);
      mesh.lookAt(new THREE.Vector3(0, 0, 0));
      regionGroup.add(mesh);
      
      // Add inner glow ring for better visibility
      const innerRing = new THREE.RingGeometry(0.02, innerRadius, 16);
      const innerMat = new THREE.MeshBasicMaterial({ 
        color, 
        transparent: true, 
        opacity: 0.15, 
        side: THREE.DoubleSide 
      });
      const innerMesh = new THREE.Mesh(innerRing, innerMat);
      innerMesh.position.copy(pos);
      innerMesh.lookAt(new THREE.Vector3(0, 0, 0));
      regionGroup.add(innerMesh);
    }

    function rebuildMarkers() {
      markerGroup.clear();
      regionGroup.clear();
      const allow = new Set(filters?.providers ?? ["AWS", "GCP", "Azure"]);
      const allowExchanges = filters?.exchanges && filters.exchanges.length > 0 
        ? new Set(filters.exchanges) 
        : null;
      const q = (filters?.search ?? "").toLowerCase();
      for (const ex of exchanges) {
        if (!allow.has(ex.provider)) continue;
        if (allowExchanges && !allowExchanges.has(ex.id)) continue;
        const s = `${ex.name} ${ex.location} ${ex.provider}`.toLowerCase();
        if (q && !s.includes(q)) continue;
        const m = addExchangeMarker(ex.lat, ex.lng, providerColor[ex.provider]);
        (m as any).meta = { type: "exchange", id: ex.id, name: ex.name, provider: ex.provider, location: ex.location };
        markerGroup.add(m);
      }
      for (const r of cloudRegions) {
        if (!allow.has(r.provider)) continue;
        const s = `${r.name} ${r.code} ${r.provider}`.toLowerCase();
        if (q && !s.includes(q)) continue;
        const m = addRegionMarker(r.lat, r.lng, providerColor[r.provider]);
        (m as any).meta = { type: "region", id: r.id, name: r.name, code: r.code, provider: r.provider };
        markerGroup.add(m);
        if (filters?.showRegions !== false) addRegionHalo(r.lat, r.lng, providerColor[r.provider]);
      }
    }
    rebuildMarkers();

    // Latency links (animated lines with data streams)
    const linkGroup = new THREE.Group();
    scene.add(linkGroup);
    
    // Store active links for animation
    const activeLinks: Array<{
      line: THREE.Line;
      particles: THREE.Points[];
      curve: THREE.QuadraticBezierCurve3;
      ms: number;
      color: number;
      label?: THREE.Sprite;
    }> = [];

    function addLink(link: Link) {
      const start = latLngToVector3(link.from.lat, link.from.lng, radius + 0.01);
      const end = latLngToVector3(link.to.lat, link.to.lng, radius + 0.01);

      // Curve mid control point for an arc
      const mid = start.clone().add(end).multiplyScalar(0.5).normalize().multiplyScalar(radius + 0.35);
      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      // Reduce curve points on mobile for performance
      const curvePoints = isMobile ? 32 : isTablet ? 48 : 64;
      const points = curve.getPoints(curvePoints);
      const g = new THREE.BufferGeometry().setFromPoints(points);
      const color = rangeToColor(msToRange(link.ms));
      
      // Main connection line with pulsing effect
      const m = new THREE.LineBasicMaterial({ 
        color, 
        transparent: true, 
        opacity: 0.7,
        linewidth: 2
      });
      const line = new THREE.Line(g, m);
      linkGroup.add(line);
      
      // Create animated particles for data stream effect (reduce on mobile)
      const particles: THREE.Points[] = [];
      const particleCount = isMobile ? 2 : 3; // Fewer particles on mobile
      
      for (let i = 0; i < particleCount; i++) {
        const particleGeo = new THREE.BufferGeometry();
        const positions = new Float32Array(1 * 3);
        particleGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
        const particleMat = new THREE.PointsMaterial({
          color,
          size: 0.03,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending
        });
        const particleSystem = new THREE.Points(particleGeo, particleMat);
        linkGroup.add(particleSystem);
        particles.push(particleSystem);
        // Store initial offset for staggered animation
        (particleSystem as any).offset = i / particleCount;
      }
      
      // Create text label for latency value
      function createLabelSprite(msValue: number, labelColor: number): THREE.Sprite {
        const canvas = document.createElement("canvas");
        canvas.width = 128;
        canvas.height = 64;
        const context = canvas.getContext("2d")!;
        context.fillStyle = "rgba(0, 0, 0, 0.8)";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.strokeStyle = `#${labelColor.toString(16).padStart(6, "0")}`;
        context.lineWidth = 2;
        context.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);
        context.fillStyle = `#${labelColor.toString(16).padStart(6, "0")}`;
        context.font = "bold 20px Arial";
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.fillText(`${msValue}ms`, canvas.width / 2, canvas.height / 2);
        
        const texture = new THREE.CanvasTexture(canvas);
        texture.needsUpdate = true;
        const spriteMaterial = new THREE.SpriteMaterial({
          map: texture,
          transparent: true,
          opacity: 0.95
        });
        const sprite = new THREE.Sprite(spriteMaterial);
        sprite.scale.set(0.15, 0.075, 1);
        return sprite;
      }
      
      const sprite = createLabelSprite(link.ms, color);
      // Position label at midpoint of curve
      const midPoint = curve.getPoint(0.5);
      sprite.position.copy(midPoint);
      // Make sprite face camera
      sprite.lookAt(camera.position);
      linkGroup.add(sprite);
      
      activeLinks.push({
        line,
        particles,
        curve,
        ms: link.ms,
        color,
        label: sprite
      });
      
      return { line, particles, curve, ms: link.ms, color };
    }

    // Fetch simulated latency periodically and draw links
    let interval: ReturnType<typeof setInterval> | null = null;
    async function refreshLatency() {
      try {
        const res = await fetch("/api/latency", { cache: "no-store" });
        const json = await res.json();
        
        // Clear existing links
        activeLinks.forEach(link => {
          linkGroup.remove(link.line);
          link.particles.forEach(p => linkGroup.remove(p));
          if (link.label) linkGroup.remove(link.label);
        });
        activeLinks.length = 0;
        
        if (filters?.showRealtime === false) return;
        
        const allowedLatencyRanges = filters?.latencyRange && filters.latencyRange.length > 0
          ? new Set(filters.latencyRange)
          : new Set(["low", "medium", "high"]);
        const allowedExchanges = filters?.exchanges && filters.exchanges.length > 0
          ? new Set(filters.exchanges)
          : null;
        
        for (const s of json.samples as Array<{ fromId: string; toId: string; ms: number }>) {
          const ex = exchanges.find((e) => e.id === s.fromId);
          const reg = cloudRegions.find((r) => r.id === s.toId);
          if (!ex || !reg) continue;
          if (filters && !filters.providers.includes(ex.provider)) continue;
          if (allowedExchanges && !allowedExchanges.has(ex.id)) continue;
          
          const latencyRange = msToRange(s.ms);
          if (!allowedLatencyRanges.has(latencyRange)) continue;
          
          addLink({ from: { lat: ex.lat, lng: ex.lng }, to: { lat: reg.lat, lng: reg.lng }, ms: s.ms });
        }
      } catch (e) {
        // ignore
      }
    }
    refreshLatency();
    // Update every 6 seconds (within 5-10 second range)
    interval = setInterval(refreshLatency, 6000);

    // Resize handling
    const onResize = () => {
      const { w, h } = getSize();
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    // Observe container size changes
    const ro = new ResizeObserver(() => onResize());
    ro.observe(container);

    // Animate markers and latency connections
    let time = 0;
    let raf = 0;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      time += 0.016; // ~60fps
      
      // Animate exchange markers with pulsing glow
      markerGroup.children.forEach((child) => {
        if ((child as any).meta?.type === "exchange") {
          const group = child as THREE.Group;
          const glow = group.children.find(c => c instanceof THREE.Mesh && (c.material as THREE.MeshBasicMaterial).transparent) as THREE.Mesh | undefined;
          if (glow) {
            const pulse = 1 + Math.sin(time * 2) * 0.15;
            glow.scale.setScalar(pulse);
            const mat = glow.material as THREE.MeshBasicMaterial;
            mat.opacity = 0.2 + Math.sin(time * 2) * 0.1;
          }
        }
      });
      
      // Animate latency connections
      activeLinks.forEach((link) => {
        // Pulse the connection line
        const lineMat = link.line.material as THREE.LineBasicMaterial;
        lineMat.opacity = 0.5 + Math.sin(time * 3) * 0.2;
        
        // Animate particles moving along the curve (data stream effect)
        link.particles.forEach((particleSystem, idx) => {
          const offset = (particleSystem as any).offset || 0;
          const t = ((time * 0.5 + offset) % 1); // Move along curve, wrapping around
          const position = link.curve.getPoint(t);
          
          const positions = particleSystem.geometry.attributes.position;
          positions.setXYZ(0, position.x, position.y, position.z);
          positions.needsUpdate = true;
        });
        
        // Update label to face camera
        if (link.label) {
          link.label.lookAt(camera.position);
        }
      });
      
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      ro.disconnect();
      // Clean up touch event listeners
      if (isMobile && touchStartHandler && touchMoveHandler) {
        renderer.domElement.removeEventListener("touchstart", touchStartHandler);
        renderer.domElement.removeEventListener("touchmove", touchMoveHandler);
      }
      controls.dispose();
      outlineGroup.clear();
      markerGroup.clear();
      linkGroup.clear();
      regionGroup.clear();
      scene.clear();
      if (interval) clearInterval(interval);
      renderer.dispose();
      if (renderer.domElement && renderer.domElement.parentElement) {
        renderer.domElement.parentElement.removeChild(renderer.domElement);
      }
    };
  }, [filters]);

  // Basic tooltips (client-only overlay)
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const tooltip = document.createElement("div");
    tooltip.style.position = "absolute";
    tooltip.style.pointerEvents = "none";
    tooltip.style.background = "rgba(0,0,0,0.8)";
    tooltip.style.padding = "6px 8px";
    tooltip.style.border = "1px solid rgba(255,255,255,0.2)";
    tooltip.style.borderRadius = "6px";
    tooltip.style.color = "white";
    tooltip.style.fontSize = "12px";
    tooltip.style.display = "none";
    container.appendChild(tooltip);

    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    function onMove(e: MouseEvent) {
      if (!container) return;
      const rect = container.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      const renderer = rendererRef.current;
      if (!renderer) return;
      const scene = (renderer as any).__scene as THREE.Scene | undefined;
    }

    function onHover(e: MouseEvent) {
      const renderer = rendererRef.current;
      if (!renderer || !container) return;
      const rect = container.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      // Recreate scene/camera from last known
      // We stored renderer on init; we can walk children from container
      // Instead, query from groups we created by storing on DOM element
      const sceneObj = (renderer as any).sceneRef as THREE.Scene | undefined;
      const cameraObj = (renderer as any).cameraRef as THREE.PerspectiveCamera | undefined;
      if (!sceneObj || !cameraObj) return;
      raycaster.setFromCamera(mouse, cameraObj);
      const intersects = raycaster.intersectObjects(sceneObj.children, true);
      
      // Find intersection - check object and its parent groups for meta
      let meta: any = null;
      for (const intersect of intersects) {
        // Check the object itself
        if ((intersect.object as any).meta) {
          meta = (intersect.object as any).meta;
          break;
        }
        // Check parent groups (for exchange markers which are groups containing meshes)
        let obj: THREE.Object3D | null = intersect.object;
        while (obj && obj.parent && obj.parent !== sceneObj) {
          obj = obj.parent;
          if ((obj as any).meta) {
            meta = (obj as any).meta;
            break;
          }
        }
        if (meta) break;
      }
      
      if (meta) {
        tooltip.style.display = "block";
        tooltip.style.left = `${e.clientX - rect.left + 10}px`;
        tooltip.style.top = `${e.clientY - rect.top + 10}px`;
        if (meta.type === "exchange") {
          tooltip.textContent = `${meta.name} • ${meta.location} • ${meta.provider}`;
        } else if (meta.type === "region") {
          tooltip.textContent = `${meta.name} (${meta.code}) • ${meta.provider} • Click for details`;
        }
      } else {
        tooltip.style.display = "none";
      }
    }

    // Click handler for detailed exchange information
    function onClick(e: MouseEvent) {
      const renderer = rendererRef.current;
      if (!renderer || !container) return;
      const rect = container.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      const sceneObj = (renderer as any).sceneRef as THREE.Scene | undefined;
      const cameraObj = (renderer as any).cameraRef as THREE.PerspectiveCamera | undefined;
      if (!sceneObj || !cameraObj) return;
      
      raycaster.setFromCamera(mouse, cameraObj);
      const intersects = raycaster.intersectObjects(sceneObj.children, true);
      
      // Find intersection - check object and its parent groups for meta
      let meta: any = null;
      for (const intersect of intersects) {
        // Check the object itself
        if ((intersect.object as any).meta) {
          meta = (intersect.object as any).meta;
          break;
        }
        // Check parent groups (for exchange markers which are groups containing meshes)
        let obj: THREE.Object3D | null = intersect.object;
        while (obj && obj.parent && obj.parent !== sceneObj) {
          obj = obj.parent;
          if ((obj as any).meta) {
            meta = (obj as any).meta;
            break;
          }
        }
        if (meta) break;
      }
      
      // If clicked on an exchange, trigger callback
      if (meta && meta.type === "exchange" && onExchangeClick) {
        onExchangeClick({
          id: meta.id,
          name: meta.name,
          provider: meta.provider,
          location: meta.location,
        });
      }
      
      // If clicked on a region, trigger callback
      if (meta && meta.type === "region" && onRegionClick) {
        onRegionClick({
          id: meta.id,
          name: meta.name,
          code: meta.code,
          provider: meta.provider,
        });
      }
    }

    container.addEventListener("mousemove", onHover);
    container.addEventListener("click", onClick);
    return () => {
      container.removeEventListener("mousemove", onHover);
      container.removeEventListener("click", onClick);
      if (tooltip.parentElement) tooltip.parentElement.removeChild(tooltip);
    };
  }, [filters, onExchangeClick, onRegionClick]);

  return <div ref={containerRef} className={className} style={{ width: "100%", height: "100%" }} />;
}


