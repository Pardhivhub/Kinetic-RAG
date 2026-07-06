import { useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Grid } from "@react-three/drei";
import { COLORS, getPlatformGlassMaterial, getGlowMaterial } from "../theme";

export function Platform({ position = [0, 0, 0] }: { position?: [number, number, number] }) {
  const meshRef = useRef<THREE.Mesh>(null);
  
  // Subtle floating animation
  useFrame((state) => {
    if (meshRef.current) {
      meshRef.current.position.y = position[1] + Math.sin(state.clock.elapsedTime * 0.3) * 0.05;
    }
  });

  return (
    <group position={new THREE.Vector3(...position)}>
      <mesh ref={meshRef} receiveShadow>
        <boxGeometry args={[180, 0.1, 8]} />
        <primitive object={getPlatformGlassMaterial()} attach="material" />
        
        {/* Holographic Grid overlay */}
        <Grid 
          position={[0, 0.06, 0]} 
          args={[180, 8]} 
          cellSize={0.5} 
          cellThickness={1} 
          cellColor={COLORS.cyan} 
          sectionSize={2} 
          sectionThickness={1.5} 
          sectionColor={COLORS.purple} 
          fadeDistance={25} 
          fadeStrength={1} 
        />
      </mesh>
      
      {/* Edge glow lines */}
      <mesh position={[0, -0.05, 3.95]}>
        <boxGeometry args={[180, 0.02, 0.05]} />
        <primitive object={getGlowMaterial(COLORS.cyan, 2)} attach="material" />
      </mesh>
      <mesh position={[0, -0.05, -3.95]}>
        <boxGeometry args={[180, 0.02, 0.05]} />
        <primitive object={getGlowMaterial(COLORS.cyan, 2)} attach="material" />
      </mesh>
    </group>
  );
}
