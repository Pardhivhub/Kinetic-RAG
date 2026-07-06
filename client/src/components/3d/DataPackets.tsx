import { useRef, useMemo } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { COLORS } from "./theme";

export function DataPackets({ pathPoints }: { pathPoints: [number, number, number][] }) {
  const count = 15;
  const instancedMeshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  
  // Create a curve from the points
  const curve = useMemo(() => {
    return new THREE.CatmullRomCurve3(
      pathPoints.map(p => new THREE.Vector3(...p))
    );
  }, [pathPoints]);

  const packets = useMemo(() => {
    return Array.from({ length: count }).map(() => ({
      progress: Math.random(), // start at random position along the curve
      speed: 0.1 + Math.random() * 0.1, // travel speed
    }));
  }, [count]);

  useFrame((state, delta) => {
    if (instancedMeshRef.current) {
      packets.forEach((packet, i) => {
        packet.progress += delta * packet.speed;
        if (packet.progress > 1) {
          packet.progress = 0; // loop back to start
        }

        // Get position on curve
        const point = curve.getPoint(packet.progress);
        
        dummy.position.copy(point);
        
        // Add a slight sine wave bob to the packet
        dummy.position.y += Math.sin(packet.progress * Math.PI * 10) * 0.1;
        
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        instancedMeshRef.current!.setMatrixAt(i, dummy.matrix);
      });
      instancedMeshRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <instancedMesh ref={instancedMeshRef} args={[undefined, undefined, count]}>
      <sphereGeometry args={[0.04, 16, 16]} />
      <meshBasicMaterial color={COLORS.cyan} transparent opacity={0.8} />
    </instancedMesh>
  );
}
