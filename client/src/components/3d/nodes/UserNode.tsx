import { useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { COLORS, getGlowMaterial, getGlassMaterial } from "../theme";

export function UserNode({ position = [0, 0, 0] }: { position?: [number, number, number] }) {
  const meshRef = useRef<THREE.Group>(null);
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);
  
  useFrame((state) => {
    if (meshRef.current) {
      meshRef.current.position.y = position[1] + Math.sin(state.clock.elapsedTime * 2) * 0.05;
    }
    if (ring1Ref.current && ring2Ref.current) {
      ring1Ref.current.rotation.z += 0.01;
      ring2Ref.current.rotation.z -= 0.015;
    }
  });

  return (
    <group position={new THREE.Vector3(...position)}>
      <group ref={meshRef}>
        {/* Core - Glass Diamond */}
        <mesh position={[0, 0, 0]} rotation={[Math.PI / 4, 0, Math.PI / 4]}>
          <octahedronGeometry args={[0.5, 0]} />
          <primitive object={getGlassMaterial(0.8)} attach="material" />
        </mesh>
        
        {/* Inner glowing core */}
        <mesh position={[0, 0, 0]}>
          <sphereGeometry args={[0.2, 16, 16]} />
          <primitive object={getGlowMaterial(COLORS.cyan, 3)} attach="material" />
        </mesh>
      </group>

      {/* Holographic Base Rings */}
      <group position={[0, -0.6, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh ref={ring1Ref}>
          <torusGeometry args={[0.8, 0.01, 16, 64]} />
          <primitive object={getGlowMaterial(COLORS.cyan, 2)} attach="material" />
        </mesh>
        <mesh ref={ring2Ref}>
          <torusGeometry args={[0.9, 0.01, 16, 64]} />
          <primitive object={getGlowMaterial(COLORS.purple, 1.5)} attach="material" />
        </mesh>
      </group>

      {/* Floating HTML label */}
      
    </group>
  );
}
