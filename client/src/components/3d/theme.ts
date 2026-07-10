import * as THREE from "three";

export const COLORS = {
  emerald: "#00F59D",
  emeraldDark: "#00B86B",
  emeraldDeep: "#007A45",
  graphite: "#1A1A1A",
  matteBlack: "#0A0A0A",
  pureBlack: "#000000",
  white: "#FFFFFF",
  glass: "rgba(255, 255, 255, 0.08)",
  grid: "rgba(0, 245, 157, 0.15)",
  ring: "rgba(0, 245, 157, 0.3)",
  platform: "#050505",
  cyan: "#00F59D",
  purple: "#00B86B",
  magenta: "#007A45",
  darkBlue: "#0A0A0A",
};

export const getGlowMaterial = (color: string, intensity = 4) =>
  new THREE.MeshStandardMaterial({
    color: "#000000",
    emissive: color,
    emissiveIntensity: intensity,
    toneMapped: false,
    transparent: true,
    opacity: 0.9,
  });

export const getGlassMaterial = (opacity = 0.6) =>
  new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transmission: 0.9,
    opacity: opacity,
    metalness: 0,
    roughness: 0.1,
    ior: 1.5,
    thickness: 0.5,
    specularIntensity: 1,
    specularColor: new THREE.Color(COLORS.emerald),
    envMapIntensity: 1,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

export const getPlatformMaterial = () =>
  new THREE.MeshPhysicalMaterial({
    color: COLORS.platform,
    transmission: 0.3,
    opacity: 0.9,
    metalness: 0.9,
    roughness: 0.3,
    ior: 1.5,
    thickness: 1,
    transparent: true,
  });

export const getPlatformGlassMaterial = getPlatformMaterial;
