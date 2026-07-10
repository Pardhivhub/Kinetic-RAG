import { useRef, useMemo, Suspense, useState, useEffect } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { EffectComposer, Bloom, DepthOfField } from "@react-three/postprocessing";
import * as THREE from "three";
import { Html, Sparkles, Float } from "@react-three/drei";

// --- Custom Canvas Texture Generator ---
function createTextTexture(text: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  
  // Background
  ctx.fillStyle = "#030303";
  ctx.fillRect(0, 0, 512, 512);
  
  // Subtle glowing grid in background
  ctx.strokeStyle = "rgba(0, 245, 157, 0.1)";
  ctx.lineWidth = 2;
  for(let i = 0; i <= 512; i += 64) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
  }

  // Text
  ctx.shadowColor = "rgba(0, 245, 157, 0.8)";
  ctx.shadowBlur = 15;
  ctx.fillStyle = "#00F59D";
  ctx.font = 'bold 64px "JetBrains Mono", monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 256, 256);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

// --- Infinite Animated Terrain ---
function InfiniteTerrain() {
  const meshRef = useRef<THREE.Mesh>(null!);
  const geometryRef = useRef<THREE.PlaneGeometry>(null!);
  const basePositions = useRef<Float32Array | null>(null);

  useFrame((state) => {
    if (!geometryRef.current) return;
    const posAttribute = geometryRef.current.attributes.position;
    if (!basePositions.current) {
      basePositions.current = new Float32Array(posAttribute.array);
    }
    
    const time = state.clock.elapsedTime * 0.5;
    const array = posAttribute.array as Float32Array;
    const base = basePositions.current;

    for (let i = 0; i < array.length; i += 3) {
      const x = base[i];
      const y = base[i + 1];
      
      const dist = Math.sqrt(x * x + y * y);
      const wave1 = Math.sin(dist * 0.2 - time) * 2;
      const wave2 = Math.cos(x * 0.1 - time * 0.5) * 1.5;
      const wave3 = Math.sin(y * 0.15 + time * 0.3) * 1.5;
      
      // Attenuate waves near the center platform (radius 15)
      const centerFactor = Math.min(1, Math.max(0, (dist - 15) / 10));
      array[i + 2] = (wave1 + wave2 + wave3) * centerFactor; 
    }
    
    posAttribute.needsUpdate = true;
    
    // Slow rotation for the entire terrain to feel infinite
    if (meshRef.current) {
      meshRef.current.rotation.z = time * 0.02;
    }
  });

  return (
    <mesh ref={meshRef} position={[0, -5, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry ref={geometryRef} args={[200, 200, 100, 100]} />
      <meshBasicMaterial 
        color="#00F59D" 
        wireframe 
        transparent 
        opacity={0.08}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

// --- Premium Platform ---
function PremiumPlatform() {
  const ring1 = useRef<THREE.Mesh>(null!);
  const ring2 = useRef<THREE.Mesh>(null!);
  const ring3 = useRef<THREE.Mesh>(null!);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (ring1.current) ring1.current.rotation.z = t * 0.2;
    if (ring2.current) ring2.current.rotation.z = -t * 0.15;
    if (ring3.current) ring3.current.rotation.z = t * 0.1;
  });

  return (
    <group position={[0, -4.5, 0]}>
      {/* Core Base */}
      <mesh position={[0, 0, 0]}>
        <cylinderGeometry args={[12, 14, 0.5, 64]} />
        <meshPhysicalMaterial color="#030303" metalness={0.9} roughness={0.1} />
      </mesh>
      
      {/* Glowing Inner Core */}
      <mesh position={[0, 0.3, 0]}>
        <cylinderGeometry args={[10, 10, 0.1, 64]} />
        <meshPhysicalMaterial color="#00F59D" emissive="#00F59D" emissiveIntensity={0.2} transparent opacity={0.4} />
      </mesh>

      {/* Rotating Holographic Rings */}
      <mesh ref={ring1} position={[0, 0.4, 0]} rotation={[-Math.PI/2, 0, 0]}>
        <ringGeometry args={[9.5, 9.7, 64]} />
        <meshBasicMaterial color="#00F59D" transparent opacity={0.6} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={ring2} position={[0, 0.45, 0]} rotation={[-Math.PI/2, 0, 0]}>
        <ringGeometry args={[8.5, 8.8, 64]} />
        <meshBasicMaterial color="#00B86B" transparent opacity={0.4} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={ring3} position={[0, 0.5, 0]} rotation={[-Math.PI/2, 0, 0]}>
        <ringGeometry args={[7.0, 7.1, 64]} />
        <meshBasicMaterial color="#00F59D" transparent opacity={0.8} side={THREE.DoubleSide} />
      </mesh>

      {/* Grid Pattern on Platform */}
      <gridHelper args={[20, 20, "#00F59D", "#00F59D"]} position={[0, 0.55, 0]} material-transparent material-opacity={0.15} />
    </group>
  );
}

// --- Complex Reactor Core ---
type CubeDef = {
  pos: [number, number, number];
  size: number;
  color: string;
  text?: string;
  animOffset: number;
};

// Generate a complex cluster of cubes
const CUBES: CubeDef[] = [];
const words = ["PostgreSQL", "SQL", "JSON", "Vector", "AI", "Analytics", ""];
let wordIdx = 0;

for(let x = -2; x <= 2; x++) {
  for(let y = 0; y <= 4; y++) {
    for(let z = -2; z <= 2; z++) {
      // Create a diamond/pyramid-like falloff shape
      const dist = Math.abs(x) + Math.abs(y-2) + Math.abs(z);
      if (dist <= 3 && Math.random() > 0.3) {
        CUBES.push({
          pos: [x * 1.5, y * 1.5 - 1.5, z * 1.5],
          size: 1.2,
          color: Math.random() > 0.8 ? "#00FFaa" : "#00F59D",
          text: (dist === 1 || dist === 2) && Math.random() > 0.5 ? words[(wordIdx++) % words.length] : undefined,
          animOffset: Math.random() * Math.PI * 2
        });
      }
    }
  }
}

// Floating satellite cubes
for(let i=0; i<15; i++) {
  CUBES.push({
    pos: [(Math.random()-0.5)*15, (Math.random()-0.5)*15 + 2, (Math.random()-0.5)*15],
    size: 0.5 + Math.random() * 0.8,
    color: "#00F59D",
    animOffset: Math.random() * Math.PI * 2
  });
}

function ReactorCube({ data }: { data: CubeDef }) {
  const groupRef = useRef<THREE.Group>(null!);
  const texture = useMemo(() => data.text ? createTextTexture(data.text) : null, [data.text]);

  useFrame((state) => {
    if (groupRef.current) {
      const t = state.clock.elapsedTime * 0.5 + data.animOffset;
      // Separation and reconnection animation
      const breathing = Math.sin(t) * 0.2;
      groupRef.current.position.set(
        data.pos[0] * (1 + breathing),
        data.pos[1] + Math.sin(t * 2) * 0.2,
        data.pos[2] * (1 + breathing)
      );
      
      // Satellite cubes orbit slowly
      if (Math.abs(data.pos[0]) > 4 || Math.abs(data.pos[1]) > 4) {
         groupRef.current.position.x += Math.cos(t) * 2;
         groupRef.current.position.z += Math.sin(t) * 2;
         groupRef.current.rotation.x += 0.01;
         groupRef.current.rotation.y += 0.02;
      }
    }
  });

  return (
    <group ref={groupRef}>
      <mesh>
        <boxGeometry args={[data.size, data.size, data.size]} />
        <meshPhysicalMaterial 
          color="#050505" 
          metalness={0.9} 
          roughness={0.1}
          map={texture}
        />
      </mesh>
      {/* Glowing Edges */}
      <lineSegments>
        <edgesGeometry args={[new THREE.BoxGeometry(data.size, data.size, data.size)]} />
        <lineBasicMaterial color={data.color} transparent opacity={0.6} linewidth={1} />
      </lineSegments>
      {/* Inner Glow Volume */}
      <mesh>
        <boxGeometry args={[data.size * 0.95, data.size * 0.95, data.size * 0.95]} />
        <meshBasicMaterial color={data.color} transparent opacity={0.1} blending={THREE.AdditiveBlending} />
      </mesh>
    </group>
  );
}

// --- Interactive Holographic Labels ---
type LabelProps = {
  position: [number, number, number];
  title: string;
  snippet?: string;
  delay?: number;
  targetPos: [number, number, number];
};

function HolographicLabel({ position, title, snippet, delay = 0, targetPos }: LabelProps) {
  const groupRef = useRef<THREE.Group>(null!);
  const lineRef = useRef<THREE.LineSegments>(null!);
  const [hovered, setHovered] = useState(false);
  
  useFrame((state) => {
    if (groupRef.current) {
      const t = state.clock.elapsedTime * 1.2 + delay;
      groupRef.current.position.y = position[1] + Math.sin(t) * 0.3;
      
      // Slight rotation towards camera
      const cameraPos = state.camera.position;
      groupRef.current.lookAt(cameraPos.x, groupRef.current.position.y, cameraPos.z);
    }
    
    if (lineRef.current && groupRef.current) {
      const positions = lineRef.current.geometry.attributes.position.array as Float32Array;
      positions[0] = 0;
      positions[1] = 0;
      positions[2] = 0;
      positions[3] = targetPos[0] - position[0];
      positions[4] = targetPos[1] - groupRef.current.position.y;
      positions[5] = targetPos[2] - position[2];
      lineRef.current.geometry.attributes.position.needsUpdate = true;
    }
  });

  return (
    <group ref={groupRef} position={position}>
      <lineSegments ref={lineRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" count={2} array={new Float32Array(6)} itemSize={3} />
        </bufferGeometry>
        <lineBasicMaterial color={hovered ? "#00FFaa" : "#00F59D"} transparent opacity={hovered ? 0.8 : 0.3} />
      </lineSegments>
      
      <Html center className="pointer-events-auto select-none" zIndexRange={[100, 0]}>
        <div 
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          className="flex flex-col gap-2 bg-black/40 backdrop-blur-xl px-5 py-4 rounded-xl border transition-all duration-300 cursor-pointer"
          style={{
            borderColor: hovered ? "rgba(0, 245, 157, 0.8)" : "rgba(0, 245, 157, 0.3)",
            boxShadow: hovered ? "0 0 30px rgba(0, 245, 157, 0.3), inset 0 0 10px rgba(0, 245, 157, 0.1)" : "0 0 15px rgba(0, 245, 157, 0.1)",
            transform: hovered ? "scale(1.05)" : "scale(1)"
          }}
        >
          <div className="flex items-center gap-3">
            <div className={`w-2 h-2 rounded-full ${hovered ? "bg-[#00FFaa]" : "bg-[#00F59D]"} animate-pulse`} />
            <span className={`font-mono text-sm tracking-wider font-bold ${hovered ? "text-[#00FFaa]" : "text-[#00F59D]"}`}>{title}</span>
          </div>
          {snippet && (
            <div className="mt-2 text-xs font-mono text-gray-400 bg-black/60 rounded px-3 py-2 border border-gray-800/50">
              {snippet.split('\n').map((line, i) => (
                <div key={i}>{line}</div>
              ))}
            </div>
          )}
        </div>
      </Html>
    </group>
  );
}

// --- Main Composition ---
function SceneContent() {
  const groupRef = useRef<THREE.Group>(null!);
  const { mouse, camera } = useThree();

  useFrame((state) => {
    // Advanced Camera Drift & Parallax
    const targetRotY = mouse.x * 0.1;
    const targetRotX = -mouse.y * 0.05;
    
    // Slow endless rotation for the whole scene
    const t = state.clock.elapsedTime;
    const baseRotY = Math.sin(t * 0.05) * 0.2; 
    
    if (groupRef.current) {
      groupRef.current.rotation.y += (baseRotY + targetRotY - groupRef.current.rotation.y) * 0.05;
      groupRef.current.rotation.x += (targetRotX - groupRef.current.rotation.x) * 0.05;
    }
    
    // Subtle camera breathing
    camera.position.y = 8 + Math.sin(t * 0.3) * 0.5;
  });

  return (
    <group ref={groupRef}>
      <InfiniteTerrain />
      <PremiumPlatform />
      
      {/* Reactor Core Structure */}
      {CUBES.map((data, i) => <ReactorCube key={i} data={data} />)}
      
      {/* Interactive Labels */}
      <HolographicLabel 
        position={[-12, 6, -5]} 
        title="Natural Language" 
        targetPos={[-3, 1, -3]} 
        delay={0}
      />
      <HolographicLabel 
        position={[14, 8, -2]} 
        title="Smart SQL" 
        snippet="SELECT *\nFROM users\nWHERE active = true\nLIMIT 10;" 
        targetPos={[3, 4, 0]} 
        delay={1}
      />
      <HolographicLabel 
        position={[15, -1, 5]} 
        title="Instant Results" 
        targetPos={[4, -1, 3]} 
        delay={2}
      />
      <HolographicLabel 
        position={[-14, 0, 8]} 
        title="Vector Search" 
        snippet="[0.23, 0.45, ...]\n[0.12, 0.87, ...]\n[0.91, 0.33, ...]" 
        targetPos={[-4, -1, 4]} 
        delay={3}
      />
      <HolographicLabel 
        position={[12, -6, 12]} 
        title="Any Database" 
        snippet="🐘 PostgreSQL\n🐬 MySQL\n❄️ Snowflake\n🍃 MongoDB" 
        targetPos={[3, -3, 6]} 
        delay={4}
      />

      {/* Volumetric Green Energy Nodes */}
      <Sparkles count={400} scale={30} size={2} speed={0.2} opacity={0.4} color="#00F59D" />
      <Sparkles count={200} scale={20} size={4} speed={0.4} opacity={0.6} color="#00FFaa" />
    </group>
  );
}

export default function ReactorScene({ className }: { className?: string }) {
  return (
    <div className={className}>
      <Canvas
        camera={{ position: [5, 8, 28], fov: 45, near: 0.1, far: 200 }}
        gl={{ antialias: false, alpha: false, powerPreference: "high-performance" }}
        style={{ background: "#010201" }} // Very dark green/black base
      >
        <fog attach="fog" args={["#010201", 30, 90]} />
        
        <ambientLight intensity={0.4} />
        <directionalLight position={[15, 20, 15]} intensity={2} color="#00F59D" castShadow />
        <directionalLight position={[-15, 5, -15]} intensity={0.8} color="#00B86B" />
        
        <pointLight position={[0, 0, 0]} intensity={3} color="#00FFaa" distance={20} />
        <pointLight position={[0, 8, 0]} intensity={2} color="#00F59D" distance={15} />

        <Suspense fallback={null}>
          <EffectComposer disableNormalPass multisampling={4}>
            <Bloom 
              luminanceThreshold={0.1} 
              luminanceSmoothing={0.9} 
              intensity={1.5} 
              radius={0.8}
            />
            <DepthOfField focusDistance={0.02} focalLength={0.1} bokehScale={3} height={480} />
          </EffectComposer>
          <SceneContent />
        </Suspense>
      </Canvas>
    </div>
  );
}
