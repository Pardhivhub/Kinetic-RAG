import { useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { COLORS, getGlassMaterial, getGlowMaterial } from "../theme";

export function SchemaNode({ position = [0, 0, 0] }: { position?: [number, number, number] }) {
  const groupRef = useRef<THREE.Group>(null);
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);
  
  useFrame((state, delta) => {
    if (groupRef.current) {
      groupRef.current.position.y = position[1] + Math.sin(state.clock.elapsedTime * 1.5) * 0.05;
      groupRef.current.rotation.y += delta * 0.1;
    }
    if (ring1Ref.current && ring2Ref.current) {
      ring1Ref.current.rotation.z += 0.01;
      ring2Ref.current.rotation.z -= 0.015;
    }
  });

  return (
    <group ref={groupRef} position={new THREE.Vector3(...position)}>
      {/* Holographic Base Rings */}
      <group position={[0, -0.8, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh ref={ring1Ref}>
          <torusGeometry args={[0.9, 0.01, 16, 64]} />
          <primitive object={getGlowMaterial(COLORS.cyan, 2)} attach="material" />
        </mesh>
        <mesh ref={ring2Ref}>
          <torusGeometry args={[1.0, 0.01, 16, 64]} />
          <primitive object={getGlowMaterial(COLORS.purple, 1.5)} attach="material" />
        </mesh>
      </group>
      
      {/* Tables represented as sleek floating glass cards */}
      <mesh position={[-0.4, 0.2, 0.4]}>
        <boxGeometry args={[0.5, 0.7, 0.05]} />
        <primitive object={getGlassMaterial(0.7)} attach="material" />
      </mesh>
      
      {/* Table grid lines on the glass */}
      <mesh position={[-0.4, 0.2, 0.43]}>
        <boxGeometry args={[0.4, 0.6, 0.01]} />
        <primitive object={getGlowMaterial(COLORS.cyan, 1)} attach="material" wireframe={true} />
      </mesh>

      <mesh position={[0.4, 0, -0.2]}>
        <boxGeometry args={[0.5, 0.4, 0.05]} />
        <primitive object={getGlassMaterial(0.7)} attach="material" />
      </mesh>
      <mesh position={[0.4, 0, -0.17]}>
        <boxGeometry args={[0.4, 0.3, 0.01]} />
        <primitive object={getGlowMaterial(COLORS.cyan, 1)} attach="material" wireframe={true} />
      </mesh>

      <mesh position={[-0.2, -0.2, -0.4]}>
        <boxGeometry args={[0.4, 0.4, 0.05]} />
        <primitive object={getGlassMaterial(0.7)} attach="material" />
      </mesh>
      <mesh position={[-0.2, -0.2, -0.37]}>
        <boxGeometry args={[0.3, 0.3, 0.01]} />
        <primitive object={getGlowMaterial(COLORS.purple, 1)} attach="material" wireframe={true} />
      </mesh>

      {/* Connection lines (Foreign keys) */}
      <mesh position={[0, 0.1, 0.1]} rotation={[0, -Math.PI / 4, Math.PI / 4]}>
        <cylinderGeometry args={[0.01, 0.01, 1.0]} />
        <primitive object={getGlowMaterial(COLORS.purple, 3)} attach="material" />
      </mesh>
      
      <mesh position={[0.1, -0.1, -0.3]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.01, 0.01, 0.8]} />
        <primitive object={getGlowMaterial(COLORS.cyan, 3)} attach="material" />
      </mesh>

      {/* Floating HTML label */}
      
    </group>
  );
}
