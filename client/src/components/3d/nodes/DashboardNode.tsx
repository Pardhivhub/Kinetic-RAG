import { useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { COLORS, getGlassMaterial, getGlowMaterial } from "../theme";

export function DashboardNode({ position = [0, 0, 0] }: { position?: [number, number, number] }) {
  const groupRef = useRef<THREE.Group>(null);
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);
  
  // Bar chart bars refs
  const bar1 = useRef<THREE.Mesh>(null);
  const bar2 = useRef<THREE.Mesh>(null);
  const bar3 = useRef<THREE.Mesh>(null);
  const bar4 = useRef<THREE.Mesh>(null);
  const bar5 = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (groupRef.current) {
      groupRef.current.position.y = position[1] + Math.sin(state.clock.elapsedTime * 0.8) * 0.05;
    }
    if (ring1Ref.current && ring2Ref.current) {
      ring1Ref.current.rotation.z += 0.01;
      ring2Ref.current.rotation.z -= 0.015;
    }
    
    // Animate bars growing and shrinking slightly
    const t = state.clock.elapsedTime;
    if (bar1.current) bar1.current.scale.y = 1 + Math.sin(t * 2) * 0.2;
    if (bar2.current) bar2.current.scale.y = 1.5 + Math.sin(t * 2.2 + 1) * 0.2;
    if (bar3.current) bar3.current.scale.y = 0.8 + Math.sin(t * 1.8 + 2) * 0.2;
    if (bar4.current) bar4.current.scale.y = 2 + Math.sin(t * 2.5 + 3) * 0.2;
    if (bar5.current) bar5.current.scale.y = 1.2 + Math.sin(t * 2.1 + 4) * 0.2;
  });

  return (
    <group ref={groupRef} position={new THREE.Vector3(...position)}>
      {/* Holographic Base Rings */}
      <group position={[0, -0.8, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh ref={ring1Ref}>
          <torusGeometry args={[0.9, 0.01, 16, 64]} />
          <primitive object={getGlowMaterial(COLORS.purple, 2)} attach="material" />
        </mesh>
        <mesh ref={ring2Ref}>
          <torusGeometry args={[1.0, 0.01, 16, 64]} />
          <primitive object={getGlowMaterial(COLORS.cyan, 1.5)} attach="material" />
        </mesh>
      </group>
      
      {/* Glass Backing Plate (Curved a bit) */}
      <mesh position={[0, 0.2, -0.2]}>
        <cylinderGeometry args={[1.2, 1.2, 1.2, 32, 1, false, Math.PI / 1.5, Math.PI / 1.5]} />
        <primitive object={getGlassMaterial(0.5)} attach="material" />
      </mesh>
      
      {/* 3D Frosted Glass Bar Chart */}
      <group position={[-0.4, -0.2, 0]}>
        {/* Bar 1 */}
        <group position={[0, 0, 0]}>
          <mesh ref={bar1} position={[0, 0.15, 0]}>
            <boxGeometry args={[0.1, 0.3, 0.1]} />
            <primitive object={getGlassMaterial(0.9)} attach="material" />
          </mesh>
          <mesh position={[0, 0, 0]}><boxGeometry args={[0.1, 0.02, 0.1]} /><primitive object={getGlowMaterial(COLORS.cyan, 4)} attach="material" /></mesh>
        </group>

        {/* Bar 2 */}
        <group position={[0.2, 0, 0]}>
          <mesh ref={bar2} position={[0, 0.15, 0]}>
            <boxGeometry args={[0.1, 0.3, 0.1]} />
            <primitive object={getGlassMaterial(0.9)} attach="material" />
          </mesh>
          <mesh position={[0, 0, 0]}><boxGeometry args={[0.1, 0.02, 0.1]} /><primitive object={getGlowMaterial(COLORS.purple, 4)} attach="material" /></mesh>
        </group>

        {/* Bar 3 */}
        <group position={[0.4, 0, 0]}>
          <mesh ref={bar3} position={[0, 0.15, 0]}>
            <boxGeometry args={[0.1, 0.3, 0.1]} />
            <primitive object={getGlassMaterial(0.9)} attach="material" />
          </mesh>
          <mesh position={[0, 0, 0]}><boxGeometry args={[0.1, 0.02, 0.1]} /><primitive object={getGlowMaterial(COLORS.cyan, 4)} attach="material" /></mesh>
        </group>

        {/* Bar 4 */}
        <group position={[0.6, 0, 0]}>
          <mesh ref={bar4} position={[0, 0.15, 0]}>
            <boxGeometry args={[0.1, 0.3, 0.1]} />
            <primitive object={getGlassMaterial(0.9)} attach="material" />
          </mesh>
          <mesh position={[0, 0, 0]}><boxGeometry args={[0.1, 0.02, 0.1]} /><primitive object={getGlowMaterial(COLORS.purple, 4)} attach="material" /></mesh>
        </group>

        {/* Bar 5 */}
        <group position={[0.8, 0, 0]}>
          <mesh ref={bar5} position={[0, 0.15, 0]}>
            <boxGeometry args={[0.1, 0.3, 0.1]} />
            <primitive object={getGlassMaterial(0.9)} attach="material" />
          </mesh>
          <mesh position={[0, 0, 0]}><boxGeometry args={[0.1, 0.02, 0.1]} /><primitive object={getGlowMaterial(COLORS.cyan, 4)} attach="material" /></mesh>
        </group>
      </group>

      {/* Floating HTML label */}
      
    </group>
  );
}
