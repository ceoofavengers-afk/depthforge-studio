import React, { useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  MOTION_STYLES,
  type DepthLayer,
  type FocalArchetype,
  type StoryboardScene,
  type VisualStyleId,
} from "@depthforge/shared";
import { createSeededRandom, evaluateCameraRig } from "../math/keyframes.js";

export interface ParallaxStage25DProps {
  scene: StoryboardScene;
  styleId: VisualStyleId;
  progress: number; // normalized [0..1]
  timeSec: number; // global time inside scene
  width: number;
  height: number;
  renderMode?: "auto" | "webgl" | "css-3d";
}

function canUseWebGL(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return false;
  }
  try {
    const canvas = document.createElement("canvas");
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext("webgl2") || canvas.getContext("webgl"))
    );
  } catch {
    return false;
  }
}

/**
 * Procedural 2.5D sculptural focal subjects driven by deterministic Remotion frame time.
 */
const ProceduralArchetypeMesh: React.FC<{
  archetype: FocalArchetype;
  primaryColor: string;
  secondaryColor: string;
  timeSec: number;
  rotateSpeed: number;
  seed: number;
}> = ({ archetype, primaryColor, secondaryColor, timeSec, rotateSpeed, seed }) => {
  const rotY = timeSec * rotateSpeed;
  const pulse = 1 + Math.sin(timeSec * 3.1 + seed) * 0.055;

  const nodes = useMemo(() => {
    const rand = createSeededRandom(seed);
    return Array.from({ length: 14 }, (_, idx) => {
      const angle = (idx / 14) * Math.PI * 2;
      const radius = 0.65 + rand() * 0.85;
      return {
        x: Math.cos(angle) * radius,
        y: (rand() - 0.5) * 1.45,
        z: Math.sin(angle) * 0.65,
        scale: 0.08 + rand() * 0.14,
      };
    });
  }, [seed]);

  switch (archetype) {
    case "organ-pulse":
      return (
        <group rotation={[0.2 + Math.sin(timeSec * 0.8) * 0.12, rotY * 0.7, 0]} scale={[pulse, pulse, pulse]}>
          <mesh>
            <torusKnotGeometry args={[0.72, 0.24, 128, 24]} />
            <meshPhysicalMaterial
              color={primaryColor}
              roughness={0.28}
              metalness={0.18}
              clearcoat={0.75}
              clearcoatRoughness={0.2}
              emissive={primaryColor}
              emissiveIntensity={0.2}
            />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, timeSec * 0.4]}>
            <torusGeometry args={[1.38, 0.035, 16, 96]} />
            <meshStandardMaterial color={secondaryColor} emissive={secondaryColor} emissiveIntensity={0.85} />
          </mesh>
        </group>
      );

    case "mechanical-gear":
      return (
        <group rotation={[0.32, rotY * 0.35, -timeSec * rotateSpeed]}>
          <mesh>
            <cylinderGeometry args={[1.02, 1.02, 0.28, 32]} />
            <meshStandardMaterial color={secondaryColor} metalness={0.82} roughness={0.24} />
          </mesh>
          <mesh>
            <torusGeometry args={[0.52, 0.13, 18, 48]} />
            <meshStandardMaterial color={primaryColor} metalness={0.7} roughness={0.22} emissive={primaryColor} emissiveIntensity={0.25} />
          </mesh>
          {Array.from({ length: 12 }).map((_, i) => {
            const angle = (i / 12) * Math.PI * 2;
            return (
              <mesh
                key={i}
                position={[Math.cos(angle) * 1.12, Math.sin(angle) * 1.12, 0]}
                rotation={[0, 0, angle]}
              >
                <boxGeometry args={[0.24, 0.18, 0.32]} />
                <meshStandardMaterial color={primaryColor} metalness={0.78} roughness={0.28} />
              </mesh>
            );
          })}
        </group>
      );

    case "micro-molecule":
      return (
        <group rotation={[timeSec * 0.18, rotY, Math.sin(timeSec * 0.4) * 0.2]}>
          <mesh>
            <icosahedronGeometry args={[0.62, 1]} />
            <meshPhysicalMaterial
              color={primaryColor}
              roughness={0.18}
              metalness={0.35}
              clearcoat={1}
              emissive={primaryColor}
              emissiveIntensity={0.22}
            />
          </mesh>
          {nodes.map((node, i) => (
            <group key={i}>
              <mesh position={[node.x, node.y + Math.sin(timeSec * 2 + i) * 0.08, node.z]}>
                <sphereGeometry args={[node.scale, 16, 16]} />
                <meshStandardMaterial
                  color={i % 2 === 0 ? secondaryColor : primaryColor}
                  emissive={i % 2 === 0 ? secondaryColor : primaryColor}
                  emissiveIntensity={0.5}
                />
              </mesh>
            </group>
          ))}
        </group>
      );

    case "architectural-slice":
      return (
        <group rotation={[0.15, rotY * 0.45, 0]}>
          {[-0.75, -0.25, 0.25, 0.75].map((y, idx) => (
            <mesh key={idx} position={[0, y, idx * 0.12 - 0.18]}>
              <boxGeometry args={[2.3 - Math.abs(idx - 1.5) * 0.25, 0.14, 1.3]} />
              <meshStandardMaterial
                color={idx % 2 === 0 ? secondaryColor : primaryColor}
                metalness={0.55}
                roughness={0.35}
                transparent
                opacity={0.85}
              />
            </mesh>
          ))}
        </group>
      );

    case "impact-wave":
      return (
        <group rotation={[0.15, 0, timeSec * 0.2]}>
          {[0.8, 1.35, 1.9, 2.45].map((r, idx) => {
            const waveScale = 1 + ((timeSec * 0.45 + idx * 0.25) % 1) * 0.16;
            return (
              <mesh key={idx} scale={[waveScale, waveScale, 1]}>
                <torusGeometry args={[r, 0.025 + idx * 0.005, 12, 84]} />
                <meshBasicMaterial
                  color={idx % 2 === 0 ? primaryColor : secondaryColor}
                  transparent
                  opacity={Math.max(0.18, 0.78 - idx * 0.16)}
                />
              </mesh>
            );
          })}
        </group>
      );

    case "signal-prism":
      return (
        <group rotation={[0.25, rotY, timeSec * 0.15]}>
          <mesh>
            <octahedronGeometry args={[1.15, 0]} />
            <meshPhysicalMaterial
              color={primaryColor}
              transparent
              opacity={0.72}
              roughness={0.1}
              metalness={0.45}
              wireframe={false}
              emissive={secondaryColor}
              emissiveIntensity={0.28}
            />
          </mesh>
          <mesh scale={[1.16, 1.16, 1.16]}>
            <octahedronGeometry args={[1.15, 0]} />
            <meshBasicMaterial color={secondaryColor} wireframe transparent opacity={0.55} />
          </mesh>
        </group>
      );

    case "data-monolith":
      return (
        <group rotation={[0.1, rotY * 0.5, 0]}>
          {[-0.85, -0.28, 0.28, 0.85].map((x, idx) => {
            const h = 0.75 + ((idx + 1) * 0.35 + Math.sin(timeSec * 2 + idx) * 0.25);
            return (
              <mesh key={idx} position={[x, h / 2 - 0.8, 0]}>
                <boxGeometry args={[0.38, h, 0.38]} />
                <meshStandardMaterial
                  color={idx === 2 ? primaryColor : secondaryColor}
                  metalness={0.65}
                  roughness={0.2}
                  emissive={idx === 2 ? primaryColor : secondaryColor}
                  emissiveIntensity={0.3}
                />
              </mesh>
            );
          })}
        </group>
      );

    case "orbital-sphere":
    default:
      return (
        <group rotation={[0.18, rotY, 0]}>
          <mesh scale={[pulse, pulse, pulse]}>
            <sphereGeometry args={[0.92, 48, 48]} />
            <meshPhysicalMaterial
              color={primaryColor}
              roughness={0.22}
              metalness={0.45}
              clearcoat={0.9}
              emissive={primaryColor}
              emissiveIntensity={0.18}
            />
          </mesh>
          <mesh rotation={[Math.PI / 2.6, 0.2, timeSec * 0.3]}>
            <torusGeometry args={[1.48, 0.04, 16, 96]} />
            <meshStandardMaterial color={secondaryColor} emissive={secondaryColor} emissiveIntensity={0.9} />
          </mesh>
          <mesh rotation={[-Math.PI / 3.2, -0.4, -timeSec * 0.25]}>
            <torusGeometry args={[1.82, 0.022, 16, 96]} />
            <meshStandardMaterial color={primaryColor} emissive={primaryColor} emissiveIntensity={0.75} />
          </mesh>
        </group>
      );
  }
};

const CameraRigController: React.FC<{
  scene: StoryboardScene;
  progress: number;
}> = ({ scene, progress }) => {
  const cam = evaluateCameraRig(scene.cameraKeyframes, progress);

  useFrame(({ camera }) => {
    camera.position.set(cam.x, cam.y, cam.z);
    camera.rotation.set(
      THREE.MathUtils.degToRad(cam.tiltX),
      THREE.MathUtils.degToRad(cam.panY),
      THREE.MathUtils.degToRad(cam.rollZ)
    );
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = cam.fov;
      camera.updateProjectionMatrix();
    }
  });

  return null;
};

const AtmosphereParticles: React.FC<{ seed: number; color: string; timeSec: number }> = ({
  seed,
  color,
  timeSec,
}) => {
  const positions = useMemo(() => {
    const rand = createSeededRandom(seed + 777);
    const count = 90;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (rand() - 0.5) * 8.5;
      arr[i * 3 + 1] = (rand() - 0.5) * 14;
      arr[i * 3 + 2] = (rand() - 0.5) * 8;
    }
    return arr;
  }, [seed]);

  return (
    <points position={[0, Math.sin(timeSec * 0.35) * 0.25, 0]} rotation={[0, timeSec * 0.03, 0]}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.075} color={color} transparent opacity={0.62} depthWrite={false} />
    </points>
  );
};

const SceneGraph3D: React.FC<{
  scene: StoryboardScene;
  progress: number;
  timeSec: number;
}> = ({ scene, progress, timeSec }) => {
  const cam = evaluateCameraRig(scene.cameraKeyframes, progress);

  return (
    <>
      <color attach="background" args={[scene.lighting.fogColor]} />
      <fogExp2 attach="fog" args={[scene.lighting.fogColor, scene.lighting.fogDensity]} />
      <ambientLight intensity={scene.lighting.ambientIntensity} />
      <directionalLight
        position={[4.2, 5.4, 5.0]}
        intensity={scene.lighting.keyIntensity}
        color={scene.lighting.keyColor}
      />
      <pointLight
        position={[-4.5, 2.2, -1.8]}
        intensity={scene.lighting.rimIntensity * 8}
        distance={18}
        color={scene.lighting.rimColor}
      />
      <CameraRigController scene={scene} progress={progress} />

      {scene.layers.map((layer: DepthLayer) => {
        if (layer.kind === "backdrop") {
          return (
            <mesh key={layer.id} position={[cam.x * -0.15, cam.y * -0.1, layer.zDepth]}>
              <planeGeometry args={[14 * layer.scale, 22 * layer.scale]} />
              <meshBasicMaterial color={layer.primaryColor} />
            </mesh>
          );
        }

        const parallaxX = -cam.x * layer.parallaxFactor * 0.28;
        const parallaxY = -cam.y * layer.parallaxFactor * 0.22 + Math.sin(timeSec * 1.4 + layer.zDepth) * layer.floatAmplitude;

        return (
          <group
            key={layer.id}
            position={[parallaxX, parallaxY, layer.zDepth]}
            scale={[layer.scale, layer.scale, layer.scale]}
          >
            {layer.archetype ? (
              <ProceduralArchetypeMesh
                archetype={layer.archetype}
                primaryColor={layer.primaryColor}
                secondaryColor={layer.secondaryColor}
                timeSec={timeSec}
                rotateSpeed={layer.rotateSpeed}
                seed={scene.seed}
              />
            ) : layer.kind === "foreground" ? (
              <AtmosphereParticles seed={scene.seed} color={layer.primaryColor} timeSec={timeSec} />
            ) : null}
          </group>
        );
      })}
    </>
  );
};

/**
 * High-precision CSS 3D perspective stage used automatically when WebGL isn't available
 * or when users toggle Safe Preview Mode in low-GPU environments.
 */
const Css25DStageFallback: React.FC<{
  scene: StoryboardScene;
  styleId: VisualStyleId;
  progress: number;
  timeSec: number;
}> = ({ scene, styleId, progress, timeSec }) => {
  const styleSpec = MOTION_STYLES[styleId];
  const cam = evaluateCameraRig(scene.cameraKeyframes, progress);
  const heroLayer = scene.layers.find((l) => l.kind === "subject") ?? scene.layers[0];
  const midLayer = scene.layers.find((l) => l.kind === "midground");

  const zoomScale = Math.max(0.75, Math.min(1.55, 6.2 / Math.max(3.2, cam.z)));
  const shiftX = -cam.x * 72;
  const shiftY = cam.y * 54;

  const dustParticles = useMemo(() => {
    const rand = createSeededRandom(scene.seed + 91);
    return Array.from({ length: 24 }, (_, idx) => ({
      id: idx,
      left: rand() * 100,
      top: rand() * 100,
      size: 2 + rand() * 5,
      speed: 0.4 + rand() * 1.1,
      opacity: 0.25 + rand() * 0.55,
    }));
  }, [scene.seed]);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        overflow: "hidden",
        perspective: "1100px",
        background: `radial-gradient(ellipse 80% 60% at 50% 42%, ${styleSpec.bgSecondary} 0%, ${styleSpec.bgBase} 72%, #050609 100%)`,
      }}
    >
      {/* Optional AI / procedural depth-layer artwork plane */}
      {heroLayer?.imageUrl ? (
        <div
          style={{
            position: "absolute",
            inset: "-6%",
            backgroundImage: `url(${heroLayer.imageUrl})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
            opacity: 0.72,
            transform: `translate3d(${shiftX * 0.4}px, ${shiftY * 0.35}px, -110px) scale(${
              1.06 + (zoomScale - 1) * 0.45
            })`,
            pointerEvents: "none",
          }}
        />
      ) : null}

      {/* Subtle depth grid plane */}
      <div
        style={{
          position: "absolute",
          inset: "-25%",
          backgroundImage: `linear-gradient(rgba(255,255,255,${styleSpec.gridOpacity * 0.4}) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,${styleSpec.gridOpacity * 0.4}) 1px, transparent 1px)`,
          backgroundSize: "76px 76px",
          transform: `translate3d(${shiftX * 0.25}px, ${shiftY * 0.25}px, -180px) rotateX(${58 + cam.tiltX * 0.8}deg) scale(${zoomScale})`,
          maskImage: "radial-gradient(circle at 50% 50%, black 22%, transparent 72%)",
          WebkitMaskImage: "radial-gradient(circle at 50% 50%, black 22%, transparent 72%)",
          opacity: 0.65,
        }}
      />

      {/* Midground orbital / isobar geometry */}
      {midLayer && (
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: "43%",
            width: 680,
            height: 680,
            marginLeft: -340,
            marginTop: -340,
            transform: `translate3d(${shiftX * midLayer.parallaxFactor * 0.6}px, ${shiftY * midLayer.parallaxFactor * 0.5}px, -80px) scale(${zoomScale * midLayer.scale * 0.86}) rotateZ(${timeSec * midLayer.rotateSpeed * 32}deg)`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <svg viewBox="0 0 600 600" width="680" height="680" fill="none">
            <circle
              cx="300"
              cy="300"
              r="245"
              stroke={midLayer.primaryColor}
              strokeWidth="2.5"
              strokeOpacity="0.32"
              strokeDasharray="18 14"
            />
            <circle
              cx="300"
              cy="300"
              r="185"
              stroke={midLayer.secondaryColor}
              strokeWidth="3"
              strokeOpacity="0.45"
            />
            <circle
              cx="300"
              cy="300"
              r="130"
              stroke={midLayer.primaryColor}
              strokeWidth="1.5"
              strokeOpacity="0.35"
              strokeDasharray="6 10"
            />
          </svg>
        </div>
      )}

      {/* Primary sculptural 2.5D focal emblem */}
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "43%",
          width: 480,
          height: 480,
          marginLeft: -240,
          marginTop: -240,
          transformStyle: "preserve-3d",
          transform: `translate3d(${shiftX * (heroLayer?.parallaxFactor ?? 1)}px, ${
            shiftY * (heroLayer?.parallaxFactor ?? 1) + Math.sin(timeSec * 1.9) * 16
          }px, 0px) rotateX(${cam.tiltX * 1.4}deg) rotateY(${cam.panY * 1.5}deg) rotateZ(${cam.rollZ}deg) scale(${
            zoomScale * (heroLayer?.scale ?? 1)
          })`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            position: "relative",
            width: 340,
            height: 340,
            borderRadius: "50%",
            background: `radial-gradient(circle at 34% 28%, ${heroLayer?.secondaryColor ?? "#FDE68A"} 0%, ${
              heroLayer?.primaryColor ?? "#F59E0B"
            } 38%, rgba(15, 18, 28, 0.94) 84%)`,
            boxShadow: `0 0 90px ${heroLayer?.primaryColor ?? "#F59E0B"}44, inset -24px -32px 64px rgba(0,0,0,0.68), inset 16px 20px 44px rgba(255,255,255,0.28)`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div
            style={{
              width: "76%",
              height: "76%",
              borderRadius: "50%",
              border: `2px solid ${scene.lighting.rimColor}88`,
              transform: `rotate(${timeSec * 28}deg) scale(${1 + Math.sin(timeSec * 3.4) * 0.04})`,
              boxShadow: `0 0 36px ${scene.lighting.rimColor}40`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <div
              style={{
                width: "44%",
                height: "44%",
                borderRadius: heroLayer?.archetype === "mechanical-gear" ? "18%" : "50%",
                border: "3px solid rgba(255,255,255,0.8)",
                transform: `rotate(${-timeSec * 42}deg)`,
                background: `radial-gradient(circle, ${scene.lighting.keyColor}AA 0%, transparent 72%)`,
              }}
            />
          </div>
        </div>
      </div>

      {/* Floating foreground depth particles */}
      {dustParticles.map((p) => (
        <div
          key={p.id}
          style={{
            position: "absolute",
            left: `${(p.left + shiftX * 0.14 + timeSec * p.speed * 4) % 100}%`,
            top: `${(p.top + Math.sin(timeSec * p.speed + p.id) * 6 + 100) % 100}%`,
            width: p.size * 2.2,
            height: p.size * 2.2,
            borderRadius: "50%",
            backgroundColor: p.id % 3 === 0 ? scene.lighting.rimColor : scene.lighting.keyColor,
            opacity: p.opacity * 0.55,
            filter: "blur(1.5px)",
          }}
        />
      ))}
    </div>
  );
};

class WebGLErrorBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export const ParallaxStage25D: React.FC<ParallaxStage25DProps> = ({
  scene,
  styleId,
  progress,
  timeSec,
  width,
  height,
  renderMode = "auto",
}) => {
  const useWebGL = useMemo(() => {
    if (renderMode === "css-3d") return false;
    if (renderMode === "webgl") return true;
    return canUseWebGL();
  }, [renderMode]);

  const cam = evaluateCameraRig(scene.cameraKeyframes, progress);
  const styleSpec = MOTION_STYLES[styleId];
  const fallback = (
    <Css25DStageFallback scene={scene} styleId={styleId} progress={progress} timeSec={timeSec} />
  );

  return (
    <div
      style={{
        position: "relative",
        width,
        height,
        overflow: "hidden",
        backgroundColor: styleSpec.bgBase,
        filter: `contrast(${styleSpec.contrast}) saturate(${styleSpec.saturate})`,
      }}
    >
      {useWebGL ? (
        <WebGLErrorBoundary fallback={fallback}>
          <Canvas
            dpr={[1, 1.5]}
            camera={{ position: [cam.x, cam.y, cam.z], fov: cam.fov, near: 0.1, far: 100 }}
            gl={{ antialias: true, preserveDrawingBuffer: true, powerPreference: "high-performance" }}
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
          >
            <SceneGraph3D scene={scene} progress={progress} timeSec={timeSec} />
          </Canvas>
        </WebGLErrorBoundary>
      ) : (
        fallback
      )}

      {/* Volumetric god-ray cone overlay */}
      {scene.lighting.godRays && (
        <div
          style={{
            position: "absolute",
            inset: "-20%",
            pointerEvents: "none",
            background: `linear-gradient(${180 + scene.lighting.godRayAngle}deg, ${scene.lighting.keyColor}00 18%, ${scene.lighting.keyColor}33 44%, ${scene.lighting.rimColor}22 58%, transparent 82%)`,
            opacity: scene.lighting.godRayOpacity,
            mixBlendMode: "screen",
            transform: `translateX(${Math.sin(timeSec * 0.7) * 28}px)`,
          }}
        />
      )}

      {/* Anamorphic cinema vignette */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          background: `radial-gradient(circle at 50% 44%, transparent 32%, rgba(4,5,8,${scene.lighting.vignette}) 100%)`,
        }}
      />
    </div>
  );
};
