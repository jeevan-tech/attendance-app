"use client";
import React from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';

function GlassPillar({ position, lightType }: { position: [number, number, number]; lightType?: 'active' | 'overtime' }) {
  const lightColor = lightType === 'active' ? '#06b6d4' : lightType === 'overtime' ? '#f97316' : null;

  return (
    <group position={position}>
      {/* Glass Pillar Mesh */}
      <mesh position={[0, 1.25, 0]}>
        <boxGeometry args={[0.8, 2.5, 0.8]} />
        <meshPhysicalMaterial
          transmission={0.9}
          thickness={1.5}
          roughness={0.1}
          ior={1.5}
          clearcoat={1.0}
          clearcoatRoughness={0.1}
          transparent
          opacity={0.4}
          color={lightType === 'active' ? '#a5f3fc' : lightType === 'overtime' ? '#fed7aa' : '#ffffff'}
        />
      </mesh>

      {/* Pillar Cap/Base Details */}
      <mesh position={[0, 0.05, 0]}>
        <boxGeometry args={[0.9, 0.1, 0.9]} />
        <meshStandardMaterial color="#334155" roughness={0.5} metalness={0.8} />
      </mesh>
      <mesh position={[0, 2.45, 0]}>
        <boxGeometry args={[0.9, 0.1, 0.9]} />
        <meshStandardMaterial color="#334155" roughness={0.5} metalness={0.8} />
      </mesh>

      {/* Glowing point light indicators */}
      {lightColor && (
        <>
          {/* Internal glowing source */}
          <mesh position={[0, 2.6, 0]}>
            <sphereGeometry args={[0.15, 16, 16]} />
            <meshBasicMaterial color={lightColor} />
          </mesh>
          
          {/* Point Light Casting Ambient Glow */}
          <pointLight
            position={[0, 2.6, 0]}
            color={lightColor}
            intensity={5.0}
            distance={4}
            decay={1.8}
            castShadow
          />
        </>
      )}
    </group>
  );
}

export default function IsometricTeamGrid() {
  const gridPositions: { pos: [number, number, number]; light?: 'active' | 'overtime' }[] = [
    { pos: [-2, 0, -2], light: 'active' },
    { pos: [0, 0, -2] },
    { pos: [2, 0, -2] },
    { pos: [-2, 0, 0] },
    { pos: [0, 0, 0], light: 'overtime' },
    { pos: [2, 0, 0] },
    { pos: [-2, 0, 2] },
    { pos: [0, 0, 2] },
    { pos: [2, 0, 2], light: 'active' },
  ];

  return (
    <div 
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        minHeight: '500px',
        overflow: 'hidden',
        background: 'linear-gradient(to bottom, #0b0f19, #04060b)'
      }}
    >
      {/* Grid Floor Overlay for High-Tech look */}
      <div 
        style={{
          position: 'absolute',
          inset: 0,
          zIndex: 0,
          background: 'radial-gradient(ellipse at center, rgba(168,85,247,0.05) 0%, transparent 70%)',
          pointerEvents: 'none'
        }} 
      />

      <Canvas
        camera={{ position: [6, 6, 6], fov: 45 }}
        shadows
        style={{ width: '100%', height: '100%', zIndex: 10 }}
      >
        <color attach="background" args={['#0b0f19']} />
        
        {/* Lights */}
        <ambientLight intensity={0.4} />
        <directionalLight
          position={[5, 10, 3]}
          intensity={0.8}
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
        />
        <gridHelper args={[12, 12, '#3b82f6', '#1e293b']} position={[0, 0.01, 0]} />

        {/* 3x3 Glass Pillars */}
        {gridPositions.map((item, idx) => (
          <GlassPillar key={idx} position={item.pos} lightType={item.light} />
        ))}

        {/* Restricted OrbitControls for Isometric Feel */}
        <OrbitControls
          enableZoom={true}
          enablePan={false}
          minPolarAngle={Math.PI / 4}
          maxPolarAngle={Math.PI / 3}
          minDistance={6}
          maxDistance={12}
        />
      </Canvas>
    </div>
  );
}
