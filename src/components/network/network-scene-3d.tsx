import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  CanvasTexture, CurvePath, Group, LineCurve3, OrthographicCamera, Quaternion,
  QuadraticBezierCurve3, SRGBColorSpace, Vector3,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

import { flowDirection, layoutScene, type ScenePoint } from "@/features/network/network-scene-layout";
import type { NetworkCase } from "@/features/network/network-types";

type CameraView = "angle" | "top";

interface SceneProps {
  network: NetworkCase;
  flows: Record<string, number>;
  activeIds: string[];
  reversedIds: string[];
  selectedId: string | null;
  selectPipe: (id: string) => void;
  cameraView: CameraView;
  cameraRevision: number;
  animate: boolean;
  onGraphicsLost: () => void;
}

const UP = new Vector3(0, 1, 0);

function CameraControls({ view, revision }: { view: CameraView; revision: number }) {
  const { camera, gl, invalidate, size } = useThree();

  useEffect(() => {
    if (!(camera instanceof OrthographicCamera)) return;
    camera.zoom = Math.min(size.width / 25, size.height / 12);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size.width, size.height, invalidate]);

  useEffect(() => {
    const controls = new OrbitControls(camera, gl.domElement);
    controls.target.set(-0.6, 0.2, 0);
    controls.minZoom = 5;
    controls.maxZoom = 140;
    controls.enableDamping = false;
    controls.maxPolarAngle = Math.PI / 2.04;
    controls.enableRotate = view !== "top";
    camera.position.set(view === "top" ? -0.6 : 7, view === "top" ? 25 : 15, view === "top" ? 0.001 : 16);
    controls.addEventListener("change", () => invalidate());
    controls.update();
    invalidate();
    return () => controls.dispose();
  }, [camera, gl, view, revision, invalidate]);

  return null;
}

function roundedRoute(points: ScenePoint[]) {
  const route = new CurvePath<Vector3>();
  const vertices = points.map((p) => new Vector3(...p));
  let start = vertices[0];
  for (let i = 1; i < vertices.length - 1; i++) {
    const corner = vertices[i];
    const next = vertices[i + 1];
    const radius = Math.min(0.42, start.distanceTo(corner) * 0.4, next.distanceTo(corner) * 0.4);
    const inPoint = corner.clone().lerp(start, radius / corner.distanceTo(start));
    const outPoint = corner.clone().lerp(next, radius / corner.distanceTo(next));
    route.add(new LineCurve3(start, inPoint));
    route.add(new QuadraticBezierCurve3(inPoint, corner, outPoint));
    start = outPoint;
  }
  route.add(new LineCurve3(start, vertices[vertices.length - 1]));
  return route;
}

function InfoTag({ text, point }: { text: string; point: Vector3 }) {
  // Canvas textures are small and disposed when the label changes or 2D is selected.
  const ref = useRef<CanvasTexture | null>(null);
  const { invalidate } = useThree();
  useEffect(() => {
    const texture = ref.current;
    const ctx = texture?.image?.getContext("2d");
    if (!ctx || !texture) return;
    ctx.clearRect(0, 0, 256, 64);
    ctx.fillStyle = "#f8fcff";
    ctx.strokeStyle = "#93b1c8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(1, 4, 254, 56, 14);
    ctx.fill();
    ctx.stroke();
    ctx.font = "600 28px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#102d44";
    ctx.fillText(text, 128, 33, 236);
    texture.colorSpace = SRGBColorSpace;
    texture.needsUpdate = true;
    invalidate();
  }, [text, invalidate]);

  const canvas = useMemo(() => {
    const element = document.createElement("canvas");
    element.width = 256;
    element.height = 64;
    return element;
  }, []);
  return (
    <sprite position={point} scale={[1.85, 0.4625, 1]} raycast={() => {}}>
      <spriteMaterial transparent depthTest={false} depthWrite={false}>
        <canvasTexture ref={ref} attach="map" args={[canvas]} />
      </spriteMaterial>
    </sprite>
  );
}

function FlowMarkers({ route, radius, flow, animate, color }: {
  route: CurvePath<Vector3>; radius: number; flow: number; animate: boolean; color: string;
}) {
  const group = useRef<Group>(null);
  const phase = useRef(0);
  const direction = flowDirection(flow);
  const tip = useMemo(() => new Vector3(), []);
  const tangent = useMemo(() => new Vector3(), []);
  useFrame((_, delta) => {
    if (!group.current || direction === 0) return;
    if (animate) phase.current = (phase.current + delta * (0.10 + Math.min(Math.abs(flow), 90) / 380)) % 1;
    group.current.children.forEach((arrow, index) => {
      const t = (0.15 + index * 0.3 + (animate ? phase.current * direction : 0) + 1) % 1;
      tip.copy(route.getPointAt(t));
      tangent.copy(route.getTangentAt(t)).multiplyScalar(direction).normalize();
      arrow.position.copy(tip).addScaledVector(UP, radius + 0.13);
      arrow.quaternion.setFromUnitVectors(UP, tangent);
    });
  });

  if (!direction) return null;
  return (
    <group ref={group} aria-hidden="true">
      {[0, 1, 2].map((id) => (
        <mesh key={id} raycast={() => {}}>
          <coneGeometry args={[0.115, 0.30, 8]} />
          <meshBasicMaterial color={color} />
        </mesh>
      ))}
    </group>
  );
}

function PipeModel({ entry, flow, active, dim, selected, flipped, animate, pick }: {
  entry: ReturnType<typeof layoutScene>["pipes"][number];
  flow: number; active: boolean; dim: boolean; selected: boolean; flipped: boolean; animate: boolean;
  pick: (event: ThreeEvent<MouseEvent>) => void;
}) {
  const { points, radius, pipe } = entry;
  const route = useMemo(() => roundedRoute(points), [points]);
  const labelPoint = useMemo(() => route.getPointAt(0.52).add(new Vector3(0, 0.68, 0)), [route]);
  const collars = useMemo(() => [0.06, 0.94].map((t) => ({
    position: route.getPointAt(t),
    orientation: new Quaternion().setFromUnitVectors(UP, route.getTangentAt(t).normalize()),
  })), [route]);
  const color = flowDirection(flow) < 0 ? (dim ? "#a86a73" : "#bf3656")
    : selected ? "#1877c2" : active ? "#259bc5" : dim ? "#8b9fae" : "#45738e";
  const markerColor = flowDirection(flow) < 0 ? "#e11d48" : dim ? "#405c71" : "#05628c";

  return (
    <group onClick={pick}>
      <mesh>
        <tubeGeometry args={[route, 40, radius, 12, false]} />
        <meshStandardMaterial color={color} metalness={0.28} roughness={0.45} emissive={selected ? color : "#000000"} emissiveIntensity={selected ? 0.3 : 0} />
      </mesh>
      {collars.map(({ position, orientation }, i) => (
        <mesh key={i} position={position} quaternion={orientation}>
          <cylinderGeometry args={[radius * 1.28, radius * 1.28, 0.14, 14]} />
          <meshStandardMaterial color={dim ? "#a0aeb7" : "#71899a"} metalness={0.35} roughness={0.48} />
        </mesh>
      ))}
      <FlowMarkers route={route} radius={radius} flow={flow} animate={animate && !dim} color={markerColor} />
      {(selected || flipped) && <InfoTag text={`${pipe.id}  ${flow.toFixed(3)}`} point={labelPoint} />}
    </group>
  );
}

function AxialCylinder({ position, radius, length, color }: {
  position: ScenePoint; radius: number; length: number; color: string;
}) {
  return (
    <mesh position={position} rotation={[0, 0, Math.PI / 2]}>
      <cylinderGeometry args={[radius, radius, length, 18]} />
      <meshStandardMaterial color={color} metalness={0.32} roughness={0.48} />
    </mesh>
  );
}

function SourceEquipment({ point }: { point: ScenePoint }) {
  // A schematic pump and source tank: these meshes are not hydraulic components.
  return (
    <group position={point}>
      <mesh position={[-0.98, 0.24, 0]}>
        <cylinderGeometry args={[0.86, 0.86, 1.68, 26]} />
        <meshStandardMaterial color="#7eaabd" metalness={0.28} roughness={0.45} />
      </mesh>
      <mesh position={[-0.98, 1.09, 0]}>
        <cylinderGeometry args={[0.87, 0.87, 0.09, 26]} />
        <meshStandardMaterial color="#72bddb" metalness={0.15} roughness={0.36} />
      </mesh>
      <mesh position={[1.65, -0.48, 0]}>
        <boxGeometry args={[1.94, 0.22, 1.15]} />
        <meshStandardMaterial color="#426077" />
      </mesh>
      <AxialCylinder position={[0.98, 0, 0]} radius={0.24} length={0.13} color="#6ca4b3" />
      <AxialCylinder position={[1.27, 0, 0]} radius={0.43} length={0.34} color="#168ba6" />
      <AxialCylinder position={[1.55, 0, 0]} radius={0.16} length={0.26} color="#7d9caf" />
      <AxialCylinder position={[1.96, 0, 0]} radius={0.33} length={0.62} color="#1c5068" />
      {[1.72, 1.84, 1.96, 2.08, 2.2].map((x) => (
        <AxialCylinder key={x} position={[x, 0, 0]} radius={0.365} length={0.032} color="#32708a" />
      ))}
      <mesh position={[1.27, 0, -0.43]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.25, 0.25, 0.12, 16]} />
        <meshStandardMaterial color="#6ca4b3" />
      </mesh>
      <InfoTag text="水源 R" point={new Vector3(-1, 1.55, 0)} />
    </group>
  );
}

function GraphicsMonitor({ onLost }: { onLost: () => void }) {
  const { gl } = useThree();
  useEffect(() => {
    const lost = (event: Event) => { event.preventDefault(); onLost(); };
    gl.domElement.addEventListener("webglcontextlost", lost);
    return () => gl.domElement.removeEventListener("webglcontextlost", lost);
  }, [gl, onLost]);
  return null;
}

export default function NetworkScene3D(props: SceneProps) {
  const { nodes, pipes } = useMemo(() => layoutScene(props.network), [props.network]);
  const source = nodes.find((node) => node.kind === "source");

  return (
    <Canvas orthographic camera={{ position: [7, 15, 16], near: 0.1, far: 120 }}
      dpr={[1, 1.5]} frameloop={props.animate ? "always" : "demand"}
      gl={{ antialias: true, powerPreference: "low-power" }}
      fallback={<p className="p-5 text-sm">此设备无法显示 3D，请切回 2D。</p>}
      aria-label="给水环网三维沙盘">
      <color attach="background" args={["#edf4f8"]} />
      <ambientLight intensity={1.55} />
      <directionalLight position={[6, 14, 8]} intensity={2.15} />
      <directionalLight position={[-9, 6, -7]} intensity={0.65} />
      <CameraControls view={props.cameraView} revision={props.cameraRevision} />
      <GraphicsMonitor onLost={props.onGraphicsLost} />
      <mesh position={[-0.9, -0.15, 0]}>
        <boxGeometry args={[21, 0.3, 9]} />
        <meshStandardMaterial color="#d9e6ef" roughness={0.91} />
      </mesh>
      <gridHelper args={[9, 9, "#b3c9d7", "#c8dbe6"]} position={[2.7, 0.01, 0]} />
      {source && <SourceEquipment point={source.point} />}
      {nodes.filter((node) => node !== source).map((node) => (
        <group key={node.id} position={node.point}>
          <mesh>
            <sphereGeometry args={[0.24, 18, 12]} />
            <meshStandardMaterial color="#5d7d91" metalness={0.34} roughness={0.42} />
          </mesh>
          <mesh position={[0, -0.24, 0]}>
            <cylinderGeometry args={[0.14, 0.22, 0.65, 12]} />
            <meshStandardMaterial color="#6a8798" />
          </mesh>
        </group>
      ))}
      {pipes.map((entry) => {
        const { pipe } = entry;
        const active = props.activeIds.includes(pipe.id);
        const selected = props.selectedId === pipe.id;
        return <PipeModel key={pipe.id} entry={entry} flow={props.flows[pipe.id] ?? pipe.initialFlow}
          active={active} selected={selected} dim={props.activeIds.length > 0 && !active && !selected}
          flipped={props.reversedIds.includes(pipe.id)} animate={props.animate}
          pick={(event) => { event.stopPropagation(); props.selectPipe(pipe.id); }} />;
      })}
    </Canvas>
  );
}
