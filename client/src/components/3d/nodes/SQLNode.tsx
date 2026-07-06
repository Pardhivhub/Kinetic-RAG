import { useRef, useState, useEffect } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { COLORS, getGlassMaterial, getGlowMaterial } from "../theme";

const SQL_CODE = `SELECT
  date_trunc('day', created_at) as day,
  sum(amount) as revenue
FROM orders
WHERE status = 'completed'
GROUP BY 1
ORDER BY 1 DESC;`;

export function SQLNode({ position = [0, 0, 0] }: { position?: [number, number, number] }) {
  const groupRef = useRef<THREE.Group>(null);
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);
  const [displayedText, setDisplayedText] = useState("");
  
  // Typing effect loop
  useEffect(() => {
    let i = 0;
    const interval = setInterval(() => {
      setDisplayedText(SQL_CODE.substring(0, i));
      i++;
      if (i > SQL_CODE.length + 20) { // Pause at end before restarting
        i = 0;
      }
    }, 50);
    return () => clearInterval(interval);
  }, []);

  useFrame((state, delta) => {
    if (groupRef.current) {
      groupRef.current.position.y = position[1] + Math.sin(state.clock.elapsedTime * 1.2) * 0.05;
      groupRef.current.rotation.y = -Math.PI / 12; // Point slightly towards camera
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
          <primitive object={getGlowMaterial(COLORS.purple, 2)} attach="material" />
        </mesh>
        <mesh ref={ring2Ref}>
          <torusGeometry args={[1.0, 0.01, 16, 64]} />
          <primitive object={getGlowMaterial(COLORS.magenta, 1.5)} attach="material" />
        </mesh>
      </group>
      
      {/* Curved Glass Terminal Frame */}
      {/* cylinderGeometry args: radiusTop, radiusBottom, height, radialSegments, heightSegments, openEnded, thetaStart, thetaLength */}
      <mesh position={[0, 0.2, -0.5]} rotation={[0, 0, 0]}>
        <cylinderGeometry args={[1.5, 1.5, 1.2, 32, 1, false, Math.PI / 1.3, Math.PI / 2]} />
        <primitive object={getGlassMaterial(0.8)} attach="material" />
      </mesh>
      
      {/* Floating HTML Terminal Content (Code typing) */}
      

      {/* Floating HTML label */}
      
    </group>
  );
}
