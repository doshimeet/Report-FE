import { ContactShadows, RoundedBox } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo, useRef, type ReactNode, type RefObject } from "react";
import { Vector3, type Group, type Mesh } from "three";

// The hero's one 3D scene (owner request 2026-12-11: "one meaningful 3D that encompasses our
// holistic vision"), drawn with three.js through React Three Fiber. It shows the product in three
// floating layers, bottom to top:
//   Sources: a globe, a database and an uploaded document.
//   Canvas:  four widget tiles in the app's own hues (lilac chart, peach key figures, mint table,
//            rose pie), each with its content raised in 3D.
//   Report:  a short stack of finished pages with a green check.
// Small points of light rise from the sources through the canvas to the report: evidence flowing
// into the finished product. The layers rise into place once, the scene sways slowly and turns a
// little towards the pointer. With `still` (reduced motion) it renders once, at rest; with
// `paused` (off screen) it stops drawing. Decorative: the parent hides it from assistive
// technology and gives a text description instead. Loaded only in the browser (see HeroPreview).

// Colours as hex: three.js cannot read CSS variables. Brand: --chart-1, --accent-blue, --primary,
// --chart-3 (green). Hues: the widget-card chips in globals.css.
const C = {
  blue: "#0071BC",
  accent: "#009FDA",
  primary: "#004370",
  green: "#00AB51",
  orange: "#F78D28",
  slab: "#ffffff",
  sky: "#cde8f8",
  lilac: "#e0d6f8",
  peach: "#f9dcc8",
  mint: "#cfeedd",
  rose: "#f6d3df",
  line: "#dae3eb",
} as const;

const GAP = 2.05; // vertical distance between layers
const SLAB: [number, number, number] = [4.2, 0.14, 3];

export interface StackLabels {
  sources: string;
  canvas: string;
  report: string;
}

/** Eases a layer up into place once, after `delay` seconds. */
function Layer({
  y,
  delay,
  still,
  children,
}: {
  y: number;
  delay: number;
  still: boolean;
  children: ReactNode;
}) {
  const ref = useRef<Group>(null);
  const start = useRef<number | null>(null);
  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g || still) return;
    start.current ??= clock.elapsedTime;
    const t = Math.min(
      Math.max((clock.elapsedTime - start.current - delay) / 0.9, 0),
      1,
    );
    const e = 1 - Math.pow(1 - t, 3);
    g.position.y = y - 0.8 * (1 - e);
    g.scale.setScalar(0.86 + 0.14 * e);
    g.visible = t > 0;
  });
  return (
    <group ref={ref} position={[0, still ? y : y - 0.8, 0]} visible={still}>
      {children}
    </group>
  );
}

function Slab() {
  return (
    <RoundedBox
      args={SLAB}
      radius={0.07}
      smoothness={4}
      receiveShadow
      castShadow
    >
      <meshStandardMaterial color={C.slab} roughness={0.55} />
    </RoundedBox>
  );
}

/**
 * Keeps the layer labels (plain HTML over the canvas, outside the 3D scene) next to each layer:
 * every frame it projects a point on each layer's left edge to the screen and moves its label
 * there, without a React render.
 */
function LabelTracker({
  anchors,
  labels,
}: {
  anchors: RefObject<(Group | null)[]>;
  labels: RefObject<(HTMLSpanElement | null)[]>;
}) {
  const v = useMemo(() => new Vector3(), []);
  useFrame(({ camera, size }) => {
    anchors.current?.forEach((anchor, i) => {
      const label = labels.current?.[i];
      if (!anchor || !label) return;
      anchor.getWorldPosition(v).project(camera);
      const x = ((v.x + 1) / 2) * size.width;
      const y = ((1 - v.y) / 2) * size.height;
      label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-100%, -50%)`;
      label.style.opacity = anchor.parent?.visible === false ? "0" : "1";
    });
  });
  return null;
}

function Sources() {
  return (
    <>
      <Slab />
      {/* Globe: a solid sphere with a wire shell. */}
      <group position={[-1.05, 0.62, -0.1]}>
        <mesh castShadow>
          <sphereGeometry args={[0.52, 40, 24]} />
          <meshStandardMaterial color={C.sky} roughness={0.4} />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.535, 16, 10]} />
          <meshBasicMaterial
            color={C.accent}
            wireframe
            transparent
            opacity={0.45}
          />
        </mesh>
      </group>
      {/* Database: three discs. */}
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[0.55, 0.2 + i * 0.24, -0.55]} castShadow>
          <cylinderGeometry args={[0.38, 0.38, 0.18, 32]} />
          <meshStandardMaterial
            color={i === 2 ? C.accent : C.blue}
            roughness={0.35}
          />
        </mesh>
      ))}
      {/* Uploaded document: a page with a folded look. */}
      <RoundedBox
        args={[0.62, 0.8, 0.06]}
        radius={0.03}
        position={[1.3, 0.48, 0.65]}
        rotation={[0, -0.5, 0]}
        castShadow
      >
        <meshStandardMaterial color="#ffffff" roughness={0.6} />
      </RoundedBox>
      <mesh position={[1.3, 0.62, 0.65]} rotation={[0, -0.5, 0]}>
        <boxGeometry args={[0.42, 0.06, 0.07]} />
        <meshStandardMaterial color={C.orange} />
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          position={[1.3, 0.46 - i * 0.12, 0.65]}
          rotation={[0, -0.5, 0]}
        >
          <boxGeometry args={[0.42, 0.035, 0.07]} />
          <meshStandardMaterial color={C.line} />
        </mesh>
      ))}
    </>
  );
}

function Tile({
  x,
  z,
  color,
  children,
}: {
  x: number;
  z: number;
  color: string;
  children?: ReactNode;
}) {
  return (
    <group position={[x, 0.12, z]}>
      <RoundedBox
        args={[1.6, 0.1, 1.08]}
        radius={0.04}
        smoothness={3}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color={color} roughness={0.5} />
      </RoundedBox>
      <group position={[0, 0.05, 0]}>{children}</group>
    </group>
  );
}

function CanvasLayer() {
  return (
    <>
      <Slab />
      {/* Chart: rising bars. */}
      <Tile x={-0.95} z={-0.66} color={C.lilac}>
        {[0.22, 0.34, 0.3, 0.5, 0.62].map((h, i) => (
          <mesh key={i} position={[-0.48 + i * 0.24, h / 2, 0]} castShadow>
            <boxGeometry args={[0.14, h, 0.14]} />
            <meshStandardMaterial
              color={i === 4 ? C.accent : C.blue}
              roughness={0.35}
            />
          </mesh>
        ))}
      </Tile>
      {/* Key figures: two raised number plates. */}
      <Tile x={0.95} z={-0.66} color={C.peach}>
        {[-0.34, 0.34].map((x, i) => (
          <RoundedBox
            key={x}
            args={[0.5, 0.16 + i * 0.1, 0.5]}
            radius={0.04}
            position={[x, (0.16 + i * 0.1) / 2, 0]}
            castShadow
          >
            <meshStandardMaterial
              color={i ? C.primary : C.blue}
              roughness={0.4}
            />
          </RoundedBox>
        ))}
      </Tile>
      {/* Table: rows. */}
      <Tile x={-0.95} z={0.66} color={C.mint}>
        {[-0.3, -0.1, 0.1, 0.3].map((z, i) => (
          <mesh key={z} position={[0, 0.02, z]}>
            <boxGeometry args={[1.2, 0.04, 0.12]} />
            <meshStandardMaterial
              color={i === 0 ? C.green : "#ffffff"}
              roughness={0.6}
            />
          </mesh>
        ))}
      </Tile>
      {/* Map or share: a pie. */}
      <Tile x={0.95} z={0.66} color={C.rose}>
        <mesh position={[0, 0.07, 0]} castShadow>
          <cylinderGeometry
            args={[0.38, 0.38, 0.14, 40, 1, false, 0, Math.PI * 1.35]}
          />
          <meshStandardMaterial color={C.blue} roughness={0.4} />
        </mesh>
        <mesh position={[0.05, 0.11, 0.03]} castShadow>
          <cylinderGeometry
            args={[
              0.38,
              0.38,
              0.22,
              40,
              1,
              false,
              Math.PI * 1.35,
              Math.PI * 0.65,
            ]}
          />
          <meshStandardMaterial color={C.orange} roughness={0.4} />
        </mesh>
      </Tile>
    </>
  );
}

function Report() {
  return (
    <group>
      {[2, 1, 0].map((i) => (
        <group
          key={i}
          position={[i * 0.12, i * -0.05, i * -0.1]}
          rotation={[0, i * 0.08, 0]}
        >
          <RoundedBox
            args={[1.9, 0.05, 2.4]}
            radius={0.02}
            castShadow
            receiveShadow
          >
            <meshStandardMaterial color="#ffffff" roughness={0.6} />
          </RoundedBox>
        </group>
      ))}
      {/* Top page: header band, a small chart, text lines and the check. */}
      <mesh position={[0, 0.035, -0.92]}>
        <boxGeometry args={[1.6, 0.02, 0.32]} />
        <meshStandardMaterial color={C.primary} />
      </mesh>
      {[0.18, 0.3, 0.24, 0.4].map((h, i) => (
        <mesh
          key={i}
          position={[-0.55 + i * 0.2, 0.03 + h / 2, -0.35]}
          castShadow
        >
          <boxGeometry args={[0.12, h, 0.12]} />
          <meshStandardMaterial color={C.accent} roughness={0.35} />
        </mesh>
      ))}
      {[0.2, 0.42, 0.64].map((z) => (
        <mesh key={z} position={[-0.15, 0.03, z]}>
          <boxGeometry args={[1.3, 0.015, 0.08]} />
          <meshStandardMaterial color={C.line} />
        </mesh>
      ))}
      <mesh position={[0.62, 0.08, -0.38]} castShadow>
        <cylinderGeometry args={[0.2, 0.2, 0.08, 32]} />
        <meshStandardMaterial color={C.green} roughness={0.35} />
      </mesh>
    </group>
  );
}

/** Points of light rising from the sources to the report, on a loop. */
function Flow({ still }: { still: boolean }) {
  const points = useMemo(
    () =>
      Array.from({ length: 16 }, (_, i) => ({
        x: Math.sin(i * 2.4) * 1.5,
        z: Math.cos(i * 1.7) * 1.0,
        phase: (i / 16) * 2 * GAP,
      })),
    [],
  );
  const refs = useRef<(Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    if (still) return;
    const top = 2 * GAP;
    refs.current.forEach((mesh, i) => {
      if (!mesh) return;
      const y = (clock.elapsedTime * 0.55 + points[i].phase) % top;
      mesh.position.y = 0.15 + y;
      const edge = Math.min(y / 0.4, (top - y) / 0.4, 1);
      mesh.scale.setScalar(Math.max(edge, 0.01));
    });
  });
  return (
    <>
      {points.map((p, i) => (
        <mesh
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          position={[p.x, 0.15 + p.phase, p.z]}
        >
          <sphereGeometry args={[0.045, 12, 8]} />
          <meshBasicMaterial color={C.accent} transparent opacity={0.85} />
        </mesh>
      ))}
    </>
  );
}

/** Sways slowly and turns a few degrees towards the pointer. */
function Sway({ still, children }: { still: boolean; children: ReactNode }) {
  const ref = useRef<Group>(null);
  useFrame(({ clock, pointer }, delta) => {
    const g = ref.current;
    if (!g || still) return;
    const k = Math.min(delta * 2.5, 1);
    const target = Math.sin(clock.elapsedTime * 0.25) * 0.1 + pointer.x * 0.15;
    g.rotation.y += (target - g.rotation.y) * k;
  });
  return <group ref={ref}>{children}</group>;
}

export default function HeroStack3D({
  still,
  paused,
  labels,
  fallback,
}: {
  still: boolean;
  paused: boolean;
  labels: StackLabels;
  fallback: ReactNode;
}) {
  const anchors = useRef<(Group | null)[]>([]);
  const labelEls = useRef<(HTMLSpanElement | null)[]>([]);
  const names = [labels.sources, labels.canvas, labels.report];
  const anchor = (i: number) => (
    <group
      ref={(el) => {
        anchors.current[i] = el;
      }}
      position={[-SLAB[0] / 2 + 0.05, 0, SLAB[2] / 2]}
    />
  );
  return (
    <div className="relative size-full">
      <Canvas
        fallback={fallback}
        shadows
        dpr={[1, 2]}
        frameloop={still || paused ? "demand" : "always"}
        camera={{ position: [8.6, 6.4, 9.8], fov: 30 }}
        gl={{ alpha: true, antialias: true }}
        onCreated={({ camera }) => camera.lookAt(0, GAP * 0.95, 0)}
      >
        <hemisphereLight args={["#ffffff", "#cfe3f2", 1.15]} />
        <ambientLight intensity={0.3} />
        <directionalLight
          position={[-5, 10, 6]}
          intensity={1.5}
          castShadow
          shadow-mapSize={[1024, 1024]}
        >
          <orthographicCamera
            attach="shadow-camera"
            args={[-5, 5, 5, -5, 1, 30]}
          />
        </directionalLight>
        <Sway still={still}>
          <Layer y={0} delay={0.1} still={still}>
            <Sources />
            {anchor(0)}
          </Layer>
          <Layer y={GAP} delay={0.35} still={still}>
            <CanvasLayer />
            {anchor(1)}
          </Layer>
          <Layer y={GAP * 2} delay={0.6} still={still}>
            <Report />
            {anchor(2)}
          </Layer>
          <Flow still={still} />
        </Sway>
        <LabelTracker anchors={anchors} labels={labelEls} />
        <ContactShadows
          position={[0, -0.12, 0]}
          opacity={0.3}
          scale={10}
          blur={2.8}
          far={4}
          color="#002244"
        />
      </Canvas>
      {names.map((name, i) => (
        <span
          key={name}
          ref={(el) => {
            labelEls.current[i] = el;
          }}
          className="pointer-events-none absolute top-0 left-0 rounded-full border border-line bg-card px-2.5 py-1 text-[0.6875rem] font-bold whitespace-nowrap text-ink-heading opacity-0 shadow-sm transition-opacity duration-300"
        >
          {name}
        </span>
      ))}
    </div>
  );
}
