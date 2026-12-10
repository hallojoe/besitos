import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { lanes } from "./site.js";

const vector = (x, y, z) => new THREE.Vector3(x, y, z);
const metal = (color) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.04 });
const ink = (color) => new THREE.MeshBasicMaterial({ color });

function buildModel(scene) {
  const batches = new Map();
  function part(geometry, material, x, y, z) {
    geometry.translate(x, y, z);
    if (!batches.has(material)) batches.set(material, []);
    batches.get(material).push(geometry);
  }
  function box(x, y, z, width, height, depth, material, bevel = 0.06) {
    const geometry = new RoundedBoxGeometry(width, height, depth, 2, bevel);
    part(geometry, material, x, y, z);
  }
  function wire(points, material, radius) {
    const curve = new THREE.CurvePath();
    for (let i = 1; i < points.length; i++)
      curve.add(new THREE.LineCurve3(points[i - 1], points[i]));
    part(
      new THREE.TubeGeometry(curve, 42, radius, 6, false).toNonIndexed(),
      material,
      0,
      0,
      0,
    );
    return curve;
  }
  const graphite = metal("#9d8178");
  const shell = metal("#debbab");
  const top = metal("#f0d7c6");
  const black = metal("#987f72");
  const pins = metal("#bba697");
  const coral = ink("#cf827b");
  // The heart sits on a layered worker chip with contacts on all four edges.
  box(0, 0.15, 0, 2.85, 0.3, 2.85, graphite, 0.12);
  box(0, 0.37, 0, 2.56, 0.21, 2.56, shell);
  box(0, 0.5, 0, 2.38, 0.07, 2.38, coral);
  box(0, 0.6, 0, 2.43, 0.16, 2.43, graphite);
  box(0, 0.72, 0, 2.14, 0.13, 2.14, top);
  for (const sign of [-1, 1]) {
    for (let pin = -0.98; pin < 1.05; pin += 0.28) {
      box(sign * 1.41, 0.23, pin, 0.34, 0.11, 0.13, pins);
      box(pin, 0.23, sign * 1.41, 0.13, 0.11, 0.34, pins);
    }
  }
  const hub = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.85);
  shape.bezierCurveTo(-0.2, -0.7, -1.08, -0.05, -1.08, 0.48);
  shape.bezierCurveTo(-1.08, 1.04, -0.36, 1.19, 0, 0.65);
  shape.bezierCurveTo(0.42, 1.22, 1.03, 1.02, 1.03, 0.5);
  shape.bezierCurveTo(1.03, 0.02, 0.47, -0.53, 0, -0.85);
  const heart = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, {
      depth: 0.46,
      bevelEnabled: true,
      bevelSize: 0.08,
      bevelThickness: 0.09,
      bevelSegments: 4,
    }),
    [
      new THREE.MeshStandardMaterial({
        color: "#c95868",
        emissive: "#b34156",
        emissiveIntensity: 0.12,
      }),
      metal("#b75564"),
    ],
  );
  hub.add(heart);
  hub.rotation.set(-0.08, 0.24, -0.16);
  hub.position.y = 1.95;
  scene.add(hub);

  const streams = [];
  const anchors = [];
  // Each waiting queue feeds its own command stream toward the worker.
  const symbols = [
    ["11111", "11011", "10101", "10001", "11111"],
    ["00010", "00000", "01000", "11101", "11111"],
    ["00111", "01110", "11111", "00110", "01100"],
    ["00001", "00101", "00101", "10101", "10101"],
  ];
  lanes.forEach((lane, index) => {
    const angle = (index * Math.PI) / 2;
    const local = (x, y, z) =>
      vector(x, y, z).applyAxisAngle(vector(0, 1, 0), angle);
    const accent = ink(lane.color);
    const side = metal(new THREE.Color(lane.color).multiplyScalar(0.48));
    const position = local(-4.05, 0, -0.88);
    const { x, z } = position;
    box(x, 0.1, z, 1.6, 0.2, 1.55, black);
    for (let layer = 0; layer < 3; layer++) {
      const y = layer * 0.235;
      box(x, y + 0.26, z, 1.46, 0.23, 1.4, shell, 0.06);
      box(x, y + 0.395, z, 1.32, 0.055, 1.27, side);
      box(x - 0.42, y + 0.26, z + 0.704, 0.22, 0.045, 0.025, accent, 0.01);
    }
    box(x, 0.91, z, 1.44, 0.17, 1.39, top, 0.06);
    box(x, 1.015, z, 0.91, 0.055, 0.87, graphite);
    symbols[index].forEach((row, r) =>
      [...row].forEach((pixel, c) => {
        if (pixel === "1")
          box(
            x + (c - 2) * 0.13,
            1.055,
            z + (r - 2) * 0.13,
            0.13,
            0.034,
            0.13,
            accent,
            0.002,
          );
      }),
    );
    anchors.push(vector(x, 1.3, z));
    for (const offset of [-0.13, 0, 0.13]) {
      const points = [
        local(-3.42, 0.12, -0.88 + offset),
        local(-2.78, 0.12, -0.88 + offset),
        local(-2.1, 0.12, -0.2 + offset),
        local(-1.36, 0.12, -0.2 + offset),
      ];
      const curve = wire(
        points,
        offset === 0 ? accent : side,
        offset === 0 ? 0.028 : 0.018,
      );
      if (offset === 0) {
        const packet = new THREE.Mesh(
          new THREE.BoxGeometry(0.15, 0.11, 0.15),
          ink("#f9f4e8"),
        );
        scene.add(packet);
        streams.push({ curve, packet, phase: index * 0.25 });
      }
    }
  });

  for (const [material, geometries] of batches) {
    const merged = mergeGeometries(geometries);
    scene.add(new THREE.Mesh(merged, material));
    geometries.forEach((geometry) => geometry.dispose());
  }
  return { hub, streams, anchors };
}

export function start() {
  const stage = document.querySelector("#stage");
  const figure = stage.closest("figure");
  const status = figure.querySelector("#sim-state");
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "low-power",
    });
  } catch {
    status.textContent = "Queue diagram";
    return;
  }
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight("#f4f4ff", "#bb9e86", 1.6));
  const key = new THREE.DirectionalLight("#fff3df", 2.1);
  key.position.set(-4, 9, 6);
  scene.add(key);
  const rim = new THREE.DirectionalLight("#ffdddd", 1.1);
  rim.position.set(3, 5, -4);
  scene.add(rim);

  const { hub, streams, anchors } = buildModel(scene);
  // Soft contact shadows ground the five stacks on the same surface.
  const stamp = document.createElement("canvas");
  stamp.width = stamp.height = 64;
  const context = stamp.getContext("2d");
  const shade = context.createRadialGradient(32, 32, 3, 32, 32, 32);
  shade.addColorStop(0, "rgba(91, 48, 34, 0.32)");
  shade.addColorStop(1, "rgba(91, 48, 34, 0)");
  context.fillStyle = shade;
  context.fillRect(0, 0, 64, 64);
  const shadow = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(stamp),
    transparent: true,
    depthWrite: false,
  });
  const plane = new THREE.PlaneGeometry(1, 1);
  function ground(x, z, width) {
    const patch = new THREE.Mesh(plane, shadow);
    patch.rotation.x = -Math.PI / 2;
    patch.position.set(x + 0.16, -0.02, z - 0.12);
    patch.scale.setScalar(width);
    scene.add(patch);
  }
  ground(0, 0, 5.2);
  anchors.forEach((anchor) => ground(anchor.x, anchor.z, 3.2));
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  stage.prepend(canvas);
  const camera = new THREE.OrthographicCamera(-6, 6, 4, -4, 0.1, 100);
  camera.position.set(8.5, 9.5, 12);
  camera.lookAt(0, 0.66, 0);

  const labels = [...stage.querySelectorAll(".node-label")];
  const projection = new THREE.Vector3();
  function render() {
    renderer.render(scene, camera);
    anchors.forEach((anchor, i) => {
      projection.copy(anchor).project(camera);
      labels[i].style.left = (projection.x + 1) * 50 + "%";
      labels[i].style.top = (1 - projection.y) * 50 + "%";
    });
  }
  function resize() {
    const { width, height } = stage.getBoundingClientRect();
    const aspect = width / height;
    const halfHeight = Math.max(3.1, 5.65 / aspect);
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.left = -halfHeight * aspect;
    camera.right = halfHeight * aspect;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    render();
  }
  let selected = -1;
  function inspect(index) {
    selected = index;
    labels.forEach((label, i) => {
      label.setAttribute("aria-pressed", String(i === selected));
      streams[i].packet.scale.setScalar(i === selected ? 1.85 : 1);
    });
    document.querySelector("#queue-detail").textContent =
      selected < 0
        ? "Four queues feed one worker."
        : lanes[selected].name + " · " + lanes[selected].task;
    render();
  }
  labels.forEach((label, i) =>
    label.addEventListener("click", () => inspect(selected === i ? -1 : i)),
  );
  const playback = document.querySelector("#playback");
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let playing = !motion.matches;
  let visible = true;
  let elapsed = 0;
  let previous = 0;
  let frame = 0;
  function tick(now) {
    elapsed += previous ? Math.min((now - previous) / 1000, 0.1) : 0;
    previous = now;
    hub.position.y = 1.95 + Math.sin(elapsed * 1.6) * 0.085;
    for (const { packet, curve, phase } of streams)
      curve.getPointAt((elapsed * 0.36 + phase) % 1, packet.position);
    render();
    frame = requestAnimationFrame(tick);
  }
  function update() {
    cancelAnimationFrame(frame);
    previous = 0;
    if (playing && visible && !document.hidden)
      frame = requestAnimationFrame(tick);
    figure.classList.toggle("paused", !playing);
    playback.title = playing ? "Pause simulation" : "Play simulation";
    playback.setAttribute("aria-label", playback.title);
    status.textContent = playing ? "Simulation live" : "Simulation paused";
  }
  playback.addEventListener("click", () => {
    playing = !playing;
    update();
  });
  motion.addEventListener("change", () => {
    playing = !motion.matches;
    update();
  });
  document.addEventListener("visibilitychange", update);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  }).observe(figure);
  new ResizeObserver(resize).observe(stage);
  streams.forEach(({ curve, phase, packet }) =>
    curve.getPointAt(phase, packet.position),
  );
  resize();
  figure.classList.add("ready");
  playback.hidden = false;
  update();
}
