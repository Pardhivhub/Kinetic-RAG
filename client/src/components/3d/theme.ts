import * as THREE from "three";

export const COLORS = {
  cyan: "#06f8ff",
  purple: "#818cf8",
  magenta: "#d946ef",
  darkBlue: "#050818",
  platform: "#03040a",
  glass: "rgba(255, 255, 255, 0.1)",
  grid: "rgba(6, 248, 255, 0.2)",
};

// Advanced glowing material for neon elements (rings, cores)
// Needs high emissive intensity to trigger Bloom post-processing
export const getGlowMaterial = (color: string, intensity = 4) =>
  new THREE.MeshStandardMaterial({
    color: "#000000",
    emissive: color,
    emissiveIntensity: intensity,
    toneMapped: false, // Don't tone map emissive materials for better bloom
    transparent: true,
    opacity: 0.9,
  });

// Premium Glassmorphism material (Apple Vision Pro style)
export const getGlassMaterial = (opacity = 1) =>
  new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transmission: 1, // Full transmission for glass
    opacity: opacity,
    metalness: 0,
    roughness: 0.1, // Slightly frosted
    ior: 1.5, // Index of Refraction for glass
    thickness: 0.5, // Volume thickness for refraction
    specularIntensity: 1,
    specularColor: new THREE.Color(0xffffff),
    envMapIntensity: 1,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false, // Prevents z-fighting with glass objects
  });

// Dark sleek glass for the platform
export const getPlatformGlassMaterial = () =>
  new THREE.MeshPhysicalMaterial({
    color: COLORS.darkBlue,
    transmission: 0.8,
    opacity: 1,
    metalness: 0.8,
    roughness: 0.2,
    ior: 1.5,
    thickness: 1,
    transparent: true,
  });
