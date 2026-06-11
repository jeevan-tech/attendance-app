"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

interface AutonomyCore3DProps {
  evolutionStage: number; // 1, 2, 3, 4
  currentStreak: number;
  flowPoints: number;
}

export default function AutonomyCore3D({
  evolutionStage = 1,
  currentStreak = 0,
  flowPoints = 0,
}: AutonomyCore3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isPlayingSound, setIsPlayingSound] = useState(false);

  // Web Audio API sound cue synthesizer
  const playSoundEffect = (frequency = 220, duration = 0.5, type: OscillatorType = "sine") => {
    if (typeof window === "undefined") return;
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;
      
      const ctx = new AudioContextClass();
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(frequency, ctx.currentTime);
      
      // Sweep effect for futuristic sound
      if (evolutionStage === 4) {
        osc.frequency.exponentialRampToValueAtTime(frequency * 2, ctx.currentTime + duration);
      } else {
        osc.frequency.exponentialRampToValueAtTime(frequency * 0.5, ctx.currentTime + duration);
      }

      gainNode.gain.setValueAtTime(0.15, ctx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);

      osc.connect(gainNode);
      gainNode.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + duration);
      
      setIsPlayingSound(true);
      setTimeout(() => setIsPlayingSound(false), duration * 1000);
    } catch (e) {
      console.warn("Audio context bypass:", e);
    }
  };

  useEffect(() => {
    if (!canvasRef.current || !containerRef.current) return;

    // --- SETUP THREE.JS SCENE ---
    const width = containerRef.current.clientWidth || 300;
    const height = containerRef.current.clientHeight || 300;

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.z = 8;

    const renderer = new THREE.WebGLRenderer({
      canvas: canvasRef.current,
      antialias: true,
      alpha: true,
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    // --- LIGHTS ---
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
    scene.add(ambientLight);

    const pointLight1 = new THREE.PointLight(0xa855f7, 2, 20); // Neon purple
    pointLight1.position.set(5, 5, 5);
    scene.add(pointLight1);

    const pointLight2 = new THREE.PointLight(0x00f0ff, 2, 20); // Neon blue
    pointLight2.position.set(-5, -5, 5);
    scene.add(pointLight2);

    // --- CONSTRUCT CORE MESH ---
    // Geometry is always icosahedron
    const coreGeometry = new THREE.IcosahedronGeometry(2, 0);
    let coreMaterial: THREE.Material;
    let coreMesh: THREE.Mesh;
    let wireframeMesh: THREE.Mesh | null = null;
    let particleSystem: THREE.Points | null = null;
    let outerPlasmaGlow: THREE.Mesh | null = null;

    // State parameters mapping
    const spinBaseSpeed = 0.005 + currentStreak * 0.001;
    const finalSpinSpeed = Math.min(spinBaseSpeed, 0.06);

    // Core material configurations based on evolution stage
    if (evolutionStage === 1) {
      // Stage 1: Simple wireframe core (0-7 streak)
      coreMaterial = new THREE.MeshBasicMaterial({
        color: 0x3b82f6,
        wireframe: true,
      });
      coreMesh = new THREE.Mesh(coreGeometry, coreMaterial);
      scene.add(coreMesh);
    } else {
      // Stage 2, 3, 4: Glassmorphic Core + Wireframe Overlay
      coreMaterial = new THREE.MeshStandardMaterial({
        color: evolutionStage === 4 ? 0xff00aa : 0x00d4ff,
        roughness: 0.1,
        metalness: 0.9,
        transparent: true,
        opacity: 0.5,
      });
      coreMesh = new THREE.Mesh(coreGeometry, coreMaterial);
      scene.add(coreMesh);

      // Glassmorphic wireframe overlay
      const wireframeGeom = new THREE.IcosahedronGeometry(2.02, 0);
      const wireframeMat = new THREE.MeshBasicMaterial({
        color: evolutionStage === 4 ? 0xff007f : 0xffffff,
        wireframe: true,
        transparent: true,
        opacity: 0.4,
      });
      wireframeMesh = new THREE.Mesh(wireframeGeom, wireframeMat);
      coreMesh.add(wireframeMesh);
    }

    // Stage 3 & 4: Orbiting Particles (Points)
    if (evolutionStage >= 3) {
      const particleCount = Math.min(flowPoints, 300) || 120;
      const particleGeometry = new THREE.BufferGeometry();
      const positions = new Float32Array(particleCount * 3);
      const randomOffsets = new Float32Array(particleCount * 3);

      for (let i = 0; i < particleCount; i++) {
        // Distribute particles in a shell around the core
        const r = 2.5 + Math.random() * 1.5;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(Math.random() * 2 - 1);

        positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
        positions[i * 3 + 2] = r * Math.cos(phi);

        randomOffsets[i * 3] = Math.random() * 2 - 1;
        randomOffsets[i * 3 + 1] = Math.random() * 2 - 1;
        randomOffsets[i * 3 + 2] = Math.random() * 2 - 1;
      }

      particleGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));

      // Circular small glowing particles
      const particleMaterial = new THREE.PointsMaterial({
        color: evolutionStage === 4 ? 0xff00ff : 0x00ffff,
        size: 0.08,
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending,
      });

      particleSystem = new THREE.Points(particleGeometry, particleMaterial);
      scene.add(particleSystem);
    }

    // Stage 4: Overcharged "Plasma" Glowing outer shell
    if (evolutionStage === 4) {
      const glowGeom = new THREE.IcosahedronGeometry(2.3, 1);
      const glowMat = new THREE.MeshBasicMaterial({
        color: 0xff007f,
        transparent: true,
        opacity: 0.18,
        blending: THREE.AdditiveBlending,
        side: THREE.BackSide,
      });
      outerPlasmaGlow = new THREE.Mesh(glowGeom, glowMat);
      scene.add(outerPlasmaGlow);
    }

    // --- MOUSE DRAG INTERACTION INTERPOLATOR ---
    let isDragging = false;
    let previousMousePosition = { x: 0, y: 0 };
    let targetRotationX = 0;
    let targetRotationY = 0;

    const handleMouseDown = () => {
      isDragging = true;
    };

    const handleMouseMove = (e: MouseEvent) => {
      const deltaMove = {
        x: e.offsetX - previousMousePosition.x,
        y: e.offsetY - previousMousePosition.y,
      };

      if (isDragging) {
        targetRotationY += deltaMove.x * 0.005;
        targetRotationX += deltaMove.y * 0.005;
      }

      previousMousePosition = {
        x: e.offsetX,
        y: e.offsetY,
      };
    };

    const handleMouseUp = () => {
      isDragging = false;
    };

    // Attach local mouse event listeners to the canvas
    const canvas = canvasRef.current;
    canvas.addEventListener("mousedown", handleMouseDown);
    canvas.addEventListener("mousemove", handleMouseMove);
    canvas.addEventListener("mouseup", handleMouseUp);
    canvas.addEventListener("mouseleave", handleMouseUp);

    // Touch support for mobile devices
    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        isDragging = true;
        previousMousePosition = {
          x: e.touches[0].clientX,
          y: e.touches[0].clientY,
        };
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (isDragging && e.touches.length > 0) {
        const deltaMove = {
          x: e.touches[0].clientX - previousMousePosition.x,
          y: e.touches[0].clientY - previousMousePosition.y,
        };

        targetRotationY += deltaMove.x * 0.007;
        targetRotationX += deltaMove.y * 0.007;

        previousMousePosition = {
          x: e.touches[0].clientX,
          y: e.touches[0].clientY,
        };
      }
    };

    canvas.addEventListener("touchstart", handleTouchStart);
    canvas.addEventListener("touchmove", handleTouchMove);
    canvas.addEventListener("touchend", handleMouseUp);

    // --- ANIMATION LOOP ---
    let animationFrameId: number;
    let time = 0;

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      time += 0.01;

      // Base auto rotation + user drag rotation
      coreMesh.rotation.y += finalSpinSpeed;
      coreMesh.rotation.x += finalSpinSpeed * 0.5;

      // Smoothly interpolate user mouse rotation
      coreMesh.rotation.y += (targetRotationY - coreMesh.rotation.y) * 0.05;
      coreMesh.rotation.x += (targetRotationX - coreMesh.rotation.x) * 0.05;

      // Pulse outer glow for Stage 4 (Plasma)
      if (outerPlasmaGlow) {
        const scaleVal = 1 + Math.sin(time * 5) * 0.05;
        outerPlasmaGlow.scale.set(scaleVal, scaleVal, scaleVal);
        outerPlasmaGlow.rotation.y -= finalSpinSpeed * 0.5;
      }

      // Orbit particles around the core
      if (particleSystem) {
        particleSystem.rotation.y -= finalSpinSpeed * 0.8;
        particleSystem.rotation.z += finalSpinSpeed * 0.3;

        // Wave breathing effect on particles
        const pos = particleSystem.geometry.attributes.position as THREE.BufferAttribute;
        const arr = pos.array as Float32Array;
        
        for (let i = 0; i < arr.length / 3; i++) {
          // Subtle radial displacement
          const idx = i * 3;
          const px = arr[idx];
          const py = arr[idx + 1];
          const pz = arr[idx + 2];
          
          const d = Math.sqrt(px * px + py * py + pz * pz);
          const factor = 1 + Math.sin(time * 3 + d) * 0.001;
          
          arr[idx] *= factor;
          arr[idx + 1] *= factor;
          arr[idx + 2] *= factor;
        }
        pos.needsUpdate = true;
      }

      renderer.render(scene, camera);
    };

    animate();

    // Trigger startup chime for premium aesthetic
    if (evolutionStage === 4) {
      playSoundEffect(330, 0.8, "sawtooth");
    } else {
      playSoundEffect(220, 0.4, "sine");
    }

    // --- RESIZE OBSERVER ---
    const handleResize = () => {
      if (!containerRef.current) return;
      const w = containerRef.current.clientWidth;
      const h = containerRef.current.clientHeight;

      camera.aspect = w / h;
      camera.updateProjectionMatrix();

      renderer.setSize(w, h);
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(containerRef.current);

    // --- CLEANUP ---
    return () => {
      cancelAnimationFrame(animationFrameId);
      resizeObserver.disconnect();
      canvas.removeEventListener("mousedown", handleMouseDown);
      canvas.removeEventListener("mousemove", handleMouseMove);
      canvas.removeEventListener("mouseup", handleMouseUp);
      canvas.removeEventListener("mouseleave", handleMouseUp);
      canvas.removeEventListener("touchstart", handleTouchStart);
      canvas.removeEventListener("touchmove", handleTouchMove);
      canvas.removeEventListener("touchend", handleMouseUp);

      coreGeometry.dispose();
      coreMaterial.dispose();
      if (particleSystem) {
        particleSystem.geometry.dispose();
        (particleSystem.material as THREE.PointsMaterial).dispose();
      }
      if (outerPlasmaGlow) {
        outerPlasmaGlow.geometry.dispose();
        (outerPlasmaGlow.material as THREE.MeshBasicMaterial).dispose();
      }
    };
  }, [evolutionStage, currentStreak, flowPoints]);

  return (
    <div
      ref={containerRef}
      style={{
        width: "100%",
        height: "280px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        position: "relative",
        cursor: isPlayingSound ? "default" : "pointer",
      }}
      onClick={() => {
        if (!isPlayingSound) {
          if (evolutionStage === 4) {
            playSoundEffect(440, 0.6, "triangle");
          } else {
            playSoundEffect(293.66, 0.3, "sine"); // Re (D4 note)
          }
        }
      }}
    >
      <canvas ref={canvasRef} style={{ outline: "none" }} />
      
      {/* Dynamic evolution badge overlays */}
      <div
        style={{
          position: "absolute",
          bottom: "10px",
          display: "flex",
          gap: "0.5rem",
          alignItems: "center",
          background: "rgba(0,0,0,0.5)",
          padding: "0.3rem 0.8rem",
          borderRadius: "30px",
          border: "1px solid rgba(255,255,255,0.1)",
          fontSize: "0.75rem",
          fontWeight: "bold",
          color:
            evolutionStage === 4
              ? "#ff33aa"
              : evolutionStage === 3
              ? "#00ffff"
              : evolutionStage === 2
              ? "#00ff66"
              : "#3b82f6",
          textShadow:
            evolutionStage === 4
              ? "0 0 10px rgba(255, 51, 170, 0.4)"
              : "none",
        }}
      >
        <span>
          {evolutionStage === 4
            ? "⚡ PLASMA OVERCHARGE"
            : evolutionStage === 3
            ? "🧬 PARTICLE ORBIT"
            : evolutionStage === 2
            ? "💎 GLASSMORPHIC CORE"
            : "🕸️ WIREFRAME"}
        </span>
      </div>
    </div>
  );
}
