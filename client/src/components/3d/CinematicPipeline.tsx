import { Canvas } from "@react-three/fiber";
import { Environment, PerspectiveCamera } from "@react-three/drei";
import { Suspense, useRef } from "react";
import { Platform } from "./nodes/Platform";
import { UserNode } from "./nodes/UserNode";
import { AIBrain } from "./nodes/AIBrain";
import { SchemaNode } from "./nodes/SchemaNode";
import { VectorNode } from "./nodes/VectorNode";
import { SQLNode } from "./nodes/SQLNode";
import { DatabaseNode } from "./nodes/DatabaseNode";
import { DashboardNode } from "./nodes/DashboardNode";
import { DataPackets } from "./DataPackets";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import * as THREE from "three";
import { EffectComposer, Bloom } from "@react-three/postprocessing";

gsap.registerPlugin(ScrollTrigger);

// Vastly increased spacing to isolate nodes during scrollytelling
const NODE_POSITIONS = {
  user: [-60, 0, 0],
  ai: [-40, 0, 0],
  schema: [-20, 0, 0],
  vector: [0, 0, 0],
  sql: [20, 0, 0],
  db: [40, 0, 0],
  dash: [60, 0, 0],
};

const dataPacketPaths = [
  [NODE_POSITIONS.user, NODE_POSITIONS.ai],
  [NODE_POSITIONS.ai, NODE_POSITIONS.schema],
  [NODE_POSITIONS.schema, NODE_POSITIONS.vector],
  [NODE_POSITIONS.vector, NODE_POSITIONS.sql],
  [NODE_POSITIONS.sql, NODE_POSITIONS.db],
  [NODE_POSITIONS.db, NODE_POSITIONS.dash],
];

function Scene() {
  const cameraRef = useRef<THREE.PerspectiveCamera>(null);
  const containerRef = useRef<THREE.Group>(null);
  const lookAtTarget = useRef(new THREE.Vector3(0, 0, 0));

  useGSAP(() => {
    if (!cameraRef.current) return;

    // Initial camera position (Hero Section - completely zoomed out or abstract)
    cameraRef.current.position.set(-60, 5, 15);
    lookAtTarget.current.set(-60, 0, 0);

    // Frame update to continuously look at the target
    gsap.ticker.add(() => {
      if (cameraRef.current) {
        cameraRef.current.lookAt(lookAtTarget.current);
      }
    });

    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: ".cinematic-scroll-container",
        start: "top top",
        end: "bottom bottom",
        scrub: 1, // smooth scrubbing
      },
    });

    // 7 Sections down from Hero, so progress markers are multiples of 1/7.
    // Shift camera by 4 units to frame the node beautifully on the left/right.

    // 1. Move to User Node (Text is on RIGHT, Node on LEFT) -> Camera shifts RIGHT by 4
    tl.to(
      cameraRef.current.position,
      { x: -56, y: 1, z: 6, ease: "power2.inOut" },
      1 / 7
    ).to(
      lookAtTarget.current,
      { x: -56, y: 0, z: 0, ease: "power2.inOut" },
      1 / 7
    );

    // 2. Move to AI Brain (Text on LEFT, Node on RIGHT) -> Camera shifts LEFT by 4
    tl.to(
      cameraRef.current.position,
      { x: -44, y: 1, z: 6, ease: "power2.inOut" },
      2 / 7
    ).to(
      lookAtTarget.current,
      { x: -44, y: 0, z: 0, ease: "power2.inOut" },
      2 / 7
    );

    // 3. Move to Schema (Text on RIGHT, Node on LEFT) -> Camera shifts RIGHT by 4
    tl.to(
      cameraRef.current.position,
      { x: -16, y: 1, z: 6, ease: "power2.inOut" },
      3 / 7
    ).to(
      lookAtTarget.current,
      { x: -16, y: 0, z: 0, ease: "power2.inOut" },
      3 / 7
    );

    // 4. Move to Vector (Text on LEFT, Node on RIGHT) -> Camera shifts LEFT by 4
    tl.to(
      cameraRef.current.position,
      { x: -4, y: 1, z: 6, ease: "power2.inOut" },
      4 / 7
    ).to(
      lookAtTarget.current,
      { x: -4, y: 0, z: 0, ease: "power2.inOut" },
      4 / 7
    );

    // 5. Move to SQL (Text on RIGHT, Node on LEFT) -> Camera shifts RIGHT by 4
    tl.to(
      cameraRef.current.position,
      { x: 24, y: 1, z: 6, ease: "power2.inOut" },
      5 / 7
    ).to(
      lookAtTarget.current,
      { x: 24, y: 0, z: 0, ease: "power2.inOut" },
      5 / 7
    );

    // 6. Move to DB (Text on LEFT, Node on RIGHT) -> Camera shifts LEFT by 4
    tl.to(
      cameraRef.current.position,
      { x: 36, y: 1, z: 6, ease: "power2.inOut" },
      6 / 7
    ).to(
      lookAtTarget.current,
      { x: 36, y: 0, z: 0, ease: "power2.inOut" },
      6 / 7
    );

    // 7. Move to Dashboard (Text on RIGHT, Node on LEFT) -> Camera shifts RIGHT by 4
    tl.to(
      cameraRef.current.position,
      { x: 64, y: 1, z: 6, ease: "power2.inOut" },
      7 / 7
    ).to(
      lookAtTarget.current,
      { x: 64, y: 0, z: 0, ease: "power2.inOut" },
      7 / 7
    );

    return () => {
      gsap.ticker.remove(() => cameraRef.current?.lookAt(lookAtTarget.current));
    };
  });

  // Parallax on mouse move
  useGSAP(() => {
    if (!containerRef.current) return;

    const handleMouseMove = (e: MouseEvent) => {
      const x = (e.clientX / window.innerWidth) * 2 - 1;
      const y = -(e.clientY / window.innerHeight) * 2 + 1;

      gsap.to(containerRef.current!.rotation, {
        x: -y * 0.05,
        y: x * 0.05,
        duration: 1,
        ease: "power2.out",
      });
    };

    window.addEventListener("mousemove", handleMouseMove);
    return () => window.removeEventListener("mousemove", handleMouseMove);
  });

  return (
    <>
      <PerspectiveCamera ref={cameraRef} makeDefault fov={45} />

      {/* Lighting for Glassmorphism */}
      <ambientLight intensity={0.2} />
      <directionalLight position={[10, 5, -5]} intensity={3} color="#06f8ff" />
      <directionalLight position={[-10, 5, 5]} intensity={3} color="#818cf8" />
      <pointLight
        position={[0, 5, 5]}
        intensity={1}
        color="#ffffff"
        distance={30}
      />

      <group ref={containerRef}>
        {/* Main Platform (extended length to hold all spaced nodes) */}
        <Platform position={[0, -2, 0]} />

        {/* Nodes */}
        <UserNode position={NODE_POSITIONS.user as [number, number, number]} />
        <AIBrain position={NODE_POSITIONS.ai as [number, number, number]} />
        <SchemaNode
          position={NODE_POSITIONS.schema as [number, number, number]}
        />
        <VectorNode
          position={NODE_POSITIONS.vector as [number, number, number]}
        />
        <SQLNode position={NODE_POSITIONS.sql as [number, number, number]} />
        <DatabaseNode
          position={NODE_POSITIONS.db as [number, number, number]}
        />
        <DashboardNode
          position={NODE_POSITIONS.dash as [number, number, number]}
        />

        {/* Data flowing between nodes */}
        {dataPacketPaths.map((pts, idx) => (
          <DataPackets
            key={idx}
            pathPoints={pts as [number, number, number][]}
          />
        ))}
      </group>

      <Environment preset="city" />

      {/* Post Processing for Neon Glow */}
      <EffectComposer enableNormalPass={false}>
        <Bloom luminanceThreshold={1} mipmapBlur intensity={1.5} />
      </EffectComposer>
    </>
  );
}

export default function CinematicPipeline() {
  return (
    <div
      className="fixed inset-0 z-0 pointer-events-none"
      style={{ background: "#050818" }}
    >
      <Canvas shadows gl={{ antialias: true, alpha: true }} dpr={[1, 2]}>
        <Suspense fallback={null}>
          <Scene />
        </Suspense>
      </Canvas>
    </div>
  );
}
