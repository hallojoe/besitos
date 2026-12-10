import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { lanes } from "./site.js";

const vector = (x, y, z) => new THREE.Vector3(x, y, z);
const metal = (color) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.49, metalness: 0.35 });
const ink = (color) => new THREE.MeshBasicMaterial({ color });

function buildModel(scene) {
  const batches = new Map();
  function part(geometry, material, x, y, z) {
    geometry.translate(x, y, z);
    if (!batches.has(material)) batches.set(material, []);
    batches.get(material).push(geometry);
  }
  function box(x, y, z, width, height, depth, material, bevel = 0.035) {
    const geometry = new RoundedBoxGeometry(width, height, depth, 1, bevel);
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
  const graphite = metal("#292d3a");
  const shell = metal("#464e61");
  const top = metal("#596276");
  const black = metal("#191e2a");
  const pins = metal("#a0a9b5");
  const coral = ink("#ff8876");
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
  const outline = [
    [0, -3],
    [1, -3],
    [1, -2],
    [2, -2],
    [2, -1],
    [3, -1],
    [3, 0],
    [4, 0],
    [4, 2],
    [3, 2],
    [3, 3],
    [1, 3],
    [1, 2],
    [-1, 2],
    [-1, 3],
    [-3, 3],
    [-3, 2],
    [-4, 2],
    [-4, 0],
    [-3, 0],
    [-3, -1],
    [-2, -1],
    [-2, -2],
    [-1, -2],
    [-1, -3],
  ];
  const shape = new THREE.Shape(
    outline.map(([x, y]) => new THREE.Vector2(x * 0.27, y * 0.27)),
  );
  const heart = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, {
      depth: 0.46,
      bevelEnabled: true,
      bevelSize: 0.035,
      bevelThickness: 0.04,
      bevelSegments: 1,
    }),
    [
      new THREE.MeshStandardMaterial({
        color: "#ff8475",
        emissive: "#ef5847",
        emissiveIntensity: 0.3,
      }),
      metal("#ce5260"),
    ],
  );
  hub.add(heart);
  const gleam = new THREE.Mesh(
    new THREE.BoxGeometry(0.39, 0.13, 0.02),
    ink("#ffc2af"),
  );
  gleam.position.set(-0.49, 0.62, 0.51);
  hub.add(gleam);
  hub.rotation.y = 0.3;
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
  scene.add(new THREE.HemisphereLight("#f4f4ff", "#45415a", 2.3));
  const key = new THREE.DirectionalLight("#fff1e0", 3.4);
  key.position.set(-4, 9, 6);
  scene.add(key);
  const rim = new THREE.DirectionalLight("#969dff", 1.9);
  rim.position.set(3, 5, -4);
  scene.add(rim);

  const { hub, streams, anchors } = buildModel(scene);
  const grid = new THREE.GridHelper(40, 56, "#667180", "#667180");
  grid.position.y = -0.02;
  grid.material.transparent = true;
  grid.material.opacity = 0.13;
  scene.add(grid);
  const canvas = renderer.domElement;
  canvas.setAttribute(
    "aria-label",
    "Queue network. Use left and right arrow keys to rotate.",
  );
  canvas.tabIndex = 0;
  stage.prepend(canvas);
  const camera = new THREE.OrthographicCamera(-6, 6, 4, -4, 0.1, 100);
  camera.position.set(8.5, 9.5, 12);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 0.66, 0);
  controls.enablePan = false;
  controls.enableZoom = false;
  controls.minPolarAngle = Math.PI * 0.13;
  controls.maxPolarAngle = Math.PI * 0.41;
  controls.update();
  controls.saveState();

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
  controls.addEventListener("change", render);
  canvas.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    const offset = camera.position.clone().sub(controls.target);
    offset.applyAxisAngle(
      vector(0, 1, 0),
      event.key === "ArrowLeft" ? -0.18 : 0.18,
    );
    camera.position.copy(offset).add(controls.target);
    controls.update();
  });
  let selected = -1;
  function inspect(index) {
    selected = index;
    labels.forEach((label, i) => {
      label.setAttribute("aria-pressed", String(i === selected));
      streams[i].packet.scale.setScalar(i === selected ? 1.85 : 1);
    });
    document.querySelector("#queue-detail").textContent =
      selected < 0
        ? "Drag to orbit"
        : lanes[selected].name + " · " + lanes[selected].task;
    render();
  }
  labels.forEach((label, i) =>
    label.addEventListener("click", () => inspect(selected === i ? -1 : i)),
  );
  document.querySelector("#reset-view").addEventListener("click", () => {
    controls.reset();
    inspect(-1);
  });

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
  figure.querySelector(".sim-tools").hidden = false;
  update();
}
