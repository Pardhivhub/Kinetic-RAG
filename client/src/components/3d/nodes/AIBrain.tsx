import { useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { COLORS, getGlassMaterial, getGlowMaterial } from "../theme";

export function AIBrain({ position = [0, 0, 0] }: { position?: [number, number, number] }) {
  const groupRef = useRef<THREE.Group>(null);
  const coreRef = useRef<THREE.Mesh>(null);
  const shellRef = useRef<THREE.Mesh>(null);
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);
  
  useFrame((state, delta) => {
    if (groupRef.current) {
      groupRef.current.position.y = position[1] + Math.cos(state.clock.elapsedTime) * 0.1;
    }
    if (coreRef.current) {
      const scale = 1 + Math.sin(state.clock.elapsedTime * 4) * 0.05;
      coreRef.current.scale.set(scale, scale, scale);
    }
    if (shellRef.current) {
      shellRef.current.rotation.x += delta * 0.2;
      shellRef.current.rotation.y += delta * 0.3;
    }
    if (ring1Ref.current && ring2Ref.current) {
      ring1Ref.current.rotation.z += 0.01;
      ring2Ref.current.rotation.z -= 0.015;
    }
  });

  return (
    <group ref={groupRef} position={new THREE.Vector3(...position)}>
      {/* Holographic Base Rings */}
      <group position={[0, -1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh ref={ring1Ref}>
          <torusGeometry args={[0.9, 0.01, 16, 64]} />
          <primitive object={getGlowMaterial(COLORS.purple, 2)} attach="material" />
        </mesh>
        <mesh ref={ring2Ref}>
          <torusGeometry args={[1.0, 0.01, 16, 64]} />
          <primitive object={getGlowMaterial(COLORS.magenta, 1.5)} attach="material" />
        </mesh>
      </group>
      
      {/* Glass Icosahedron Shell */}
      <mesh ref={shellRef} position={[0, 0, 0]}>
        <icosahedronGeometry args={[0.8, 0]} />
        <primitive object={getGlassMaterial(0.6)} attach="material" />
      </mesh>

      {/* Pulsing Neural Core */}
      <mesh ref={coreRef} position={[0, 0, 0]}>
        <sphereGeometry args={[0.3, 32, 32]} />
        <primitive object={getGlowMaterial(COLORS.purple, 3)} attach="material" />
      </mesh>
      
      {/* Neural Core Wireframe overlay */}
      <mesh position={[0, 0, 0]} scale={0.31}>
        <icosahedronGeometry args={[1, 1]} />
        <primitive object={getGlowMaterial(COLORS.cyan, 2)} attach="material" wireframe={true} />
      </mesh>

      {/* Floating HTML label */}
      
    </group>
  );
}
