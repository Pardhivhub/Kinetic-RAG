import { useRef, useMemo } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { COLORS, getGlassMaterial, getGlowMaterial } from "../theme";

export function VectorNode({ position = [0, 0, 0] }: { position?: [number, number, number] }) {
  const groupRef = useRef<THREE.Group>(null);
  const instancedMeshRef = useRef<THREE.InstancedMesh>(null);
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);
  
  // Create 1500 particles for high density
  const count = 1500;
  const dummy = useMemo(() => new THREE.Object3D(), []);
  
  const particles = useMemo(() => {
    const temp = [];
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * 2 * Math.PI;
      const phi = Math.acos((Math.random() * 2) - 1);
      const r = 0.6 + Math.random() * 0.4; // roughly spherical shell
      temp.push({
        x: r * Math.sin(phi) * Math.cos(theta),
        y: r * Math.sin(phi) * Math.sin(theta),
        z: r * Math.cos(phi),
        speed: 0.2 + Math.random() * 0.5,
        offset: Math.random() * Math.PI * 2,
      });
    }
    return temp;
  }, []);

  useFrame((state, delta) => {
    if (groupRef.current) {
      groupRef.current.position.y = position[1] + Math.sin(state.clock.elapsedTime) * 0.05;
      groupRef.current.rotation.y += delta * 0.1;
    }
    if (ring1Ref.current && ring2Ref.current) {
      ring1Ref.current.rotation.z += 0.01;
      ring2Ref.current.rotation.z -= 0.015;
    }
    
    if (instancedMeshRef.current) {
      const time = state.clock.elapsedTime;
      particles.forEach((particle, i) => {
        // slight pulsing animation
        const scale = 1 + Math.sin(time * particle.speed + particle.offset) * 0.5;
        dummy.position.set(particle.x, particle.y, particle.z);
        dummy.scale.set(scale, scale, scale);
        dummy.updateMatrix();
        instancedMeshRef.current!.setMatrixAt(i, dummy.matrix);
      });
      instancedMeshRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group ref={groupRef} position={new THREE.Vector3(...position)}>
      {/* Holographic Base Rings */}
      <group position={[0, -1.2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh ref={ring1Ref}>
          <torusGeometry args={[1.1, 0.01, 16, 64]} />
          <primitive object={getGlowMaterial(COLORS.cyan, 2)} attach="material" />
        </mesh>
        <mesh ref={ring2Ref}>
          <torusGeometry args={[1.2, 0.01, 16, 64]} />
          <primitive object={getGlowMaterial(COLORS.purple, 1.5)} attach="material" />
        </mesh>
      </group>
      
      {/* The glowing particles representing embeddings */}
      <instancedMesh ref={instancedMeshRef} args={[undefined, undefined, count]}>
        <sphereGeometry args={[0.012, 8, 8]} />
        <primitive object={getGlowMaterial(COLORS.cyan, 4)} attach="material" />
      </instancedMesh>
      
      {/* Glass Sphere Core */}
      <mesh position={[0, 0, 0]}>
        <sphereGeometry args={[0.5, 32, 32]} />
        <primitive object={getGlassMaterial(0.8)} attach="material" />
      </mesh>
      
      {/* Glowing Wireframe inside */}
      <mesh position={[0, 0, 0]} scale={0.48}>
        <sphereGeometry args={[1, 12, 12]} />
        <primitive object={getGlowMaterial(COLORS.purple, 2)} attach="material" wireframe={true} />
      </mesh>

      {/* Floating HTML label */}
      
    </group>
  );
}
