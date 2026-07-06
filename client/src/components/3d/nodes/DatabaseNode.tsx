import { useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { COLORS, getGlassMaterial, getGlowMaterial } from "../theme";

export function DatabaseNode({ position = [0, 0, 0] }: { position?: [number, number, number] }) {
  const groupRef = useRef<THREE.Group>(null);
  const streamRef = useRef<THREE.Mesh>(null);
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);
  
  useFrame((state, delta) => {
    if (groupRef.current) {
      groupRef.current.position.y = position[1] + Math.sin(state.clock.elapsedTime) * 0.05;
    }
    if (streamRef.current) {
       streamRef.current.rotation.y -= delta;
       streamRef.current.rotation.x += delta * 0.5;
    }
    if (ring1Ref.current && ring2Ref.current) {
      ring1Ref.current.rotation.z += 0.01;
      ring2Ref.current.rotation.z -= 0.015;
    }
  });

  return (
    <group ref={groupRef} position={new THREE.Vector3(...position)}>
      {/* Holographic Base Rings */}
      <group position={[0, -1.0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh ref={ring1Ref}>
          <torusGeometry args={[0.9, 0.01, 16, 64]} />
          <primitive object={getGlowMaterial(COLORS.cyan, 2)} attach="material" />
        </mesh>
        <mesh ref={ring2Ref}>
          <torusGeometry args={[1.0, 0.01, 16, 64]} />
          <primitive object={getGlowMaterial(COLORS.purple, 1.5)} attach="material" />
        </mesh>
      </group>
      
      {/* Database Outer Glass Cylinder */}
      <mesh position={[0, 0, 0]}>
        <cylinderGeometry args={[0.6, 0.6, 1.4, 32]} />
        <primitive object={getGlassMaterial(0.6)} attach="material" />
      </mesh>
      
      {/* Database Outer Glowing Rings */}
      <mesh position={[0, 0.4, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.62, 0.02, 16, 64]} />
        <primitive object={getGlowMaterial(COLORS.cyan, 2)} attach="material" />
      </mesh>
      <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.62, 0.02, 16, 64]} />
        <primitive object={getGlowMaterial(COLORS.cyan, 2)} attach="material" />
      </mesh>
      <mesh position={[0, -0.4, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.62, 0.02, 16, 64]} />
        <primitive object={getGlowMaterial(COLORS.cyan, 2)} attach="material" />
      </mesh>

      {/* Inner Glowing Data Core (Octahedron for sci-fi feel) */}
      <mesh ref={streamRef} position={[0, 0, 0]}>
        <octahedronGeometry args={[0.3, 0]} />
        <primitive object={getGlowMaterial(COLORS.purple, 3)} attach="material" wireframe={true} />
      </mesh>

      {/* Floating HTML label */}
      
    </group>
  );
}
