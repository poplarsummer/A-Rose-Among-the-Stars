import * as THREE from 'three';

const ROSE = new THREE.Vector3(0, 0, -0.6);
const OUTER_SLOT = new THREE.Vector3(-2, 0, -1);
const INNER_SLOT = new THREE.Vector3(-1.65, 0, -1.67);
const OVERLOOK = new THREE.Vector3(-5.65, 0, 2.3);
const SUN = new THREE.Vector3(-0.65, 0.28, -0.7).normalize();
const UPWIND = new THREE.Vector3(-1, 0, 0);
const BOARD_WIDTH = 2.5;
const BOARD_HEIGHT = 1.9;
const TAU = Math.PI * 2;

function lambert(color) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true });
}

function mesh(parent, geometry, material, x, y, z, shadow = true) {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(x, y, z);
  object.castShadow = shadow;
  object.receiveShadow = true;
  parent.add(object);
  return object;
}

function box(parent, width, height, depth, material, x, y, z) {
  return mesh(parent, new THREE.BoxGeometry(width, height, depth), material, x, y, z);
}

function group(parent, x, y, z) {
  const object = new THREE.Group();
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}

function seededNoise() {
  let value = 612;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

// Sample the finite board from the bloom. Wind and sunlight have different
// approach vectors, so intercepting one does not imply intercepting the other.
function interceptsBoard(board, direction, height) {
  const normal = new THREE.Vector3(Math.sin(board.rotation.y), 0, Math.cos(board.rotation.y));
  const face = new THREE.Vector3(normal.z, 0, -normal.x);
  const origin = ROSE.clone().add(new THREE.Vector3(0, height, 0));
  const offset = board.position.clone().sub(origin);
  const crossing = normal.dot(direction);
  if (Math.abs(crossing) < 0.001) return false;
  const distance = normal.dot(offset) / crossing;
  if (distance <= 0 || distance > 4) return false;
  const hit = origin.addScaledVector(direction, distance).sub(board.position);
  return Math.abs(face.dot(hit)) <= BOARD_WIDTH * 0.5 && hit.y >= 0.16 && hit.y <= BOARD_HEIGHT;
}

function makeSurface(parent, random) {
  const points = [new THREE.Vector3()];
  const edge = 10.45;
  const panels = 50;
  const rings = [1.55, 3.2, 5.3, 7.8, edge];
  for (const [ringIndex, radius] of rings.entries()) {
    for (let i = 0; i < panels; i++) {
      const angle = (i + ringIndex % 2 * 0.37 + (random() - 0.5) * 0.7) / panels * TAU;
      const distance = radius + (random() - 0.5) * 0.58;
      points.push(new THREE.Vector3(Math.cos(angle) * distance, -0.02, Math.sin(angle) * distance));
    }
  }
  const vertices = [];
  const colors = [];
  const colorsByArea = ['#aaa484', '#b4ac8d', '#b9ad8b', '#b6a082', '#ab9a7b'];
  function addTriangle(a, b, c, color) {
    for (const i of [a, b, c]) {
      vertices.push(...points[i]);
      colors.push(color.r, color.g, color.b);
    }
  }
  for (let ring = 0; ring < rings.length; ring++) {
    for (let i = 0; i < panels; i++) {
      const current = 1 + ring * panels + i;
      const next = 1 + ring * panels + (i + 1) % panels;
      const inner = current - panels;
      const innerNext = next - panels;
      const color = new THREE.Color(colorsByArea[ring]).multiplyScalar(0.9 + random() * 0.24);
      if (ring === 0) addTriangle(0, next, current, color);
      else {
        addTriangle(inner, next, current, color);
        addTriangle(inner, innerNext, next, color.clone().multiplyScalar(0.94 + random() * 0.16));
      }
    }
  }
  const cap = new THREE.BufferGeometry();
  cap.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  cap.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  cap.computeVertexNormals();
  mesh(parent, cap, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), 0, 0, 0, false);

  const mantle = mesh(parent, new THREE.SphereGeometry(10.45, 36, 10, 0, TAU, Math.PI / 2, Math.PI / 2),
    lambert('#98817e'), 0, -0.12, 0, false);
  mantle.scale.y = 0.58;
}

function makeVolcano(parent, x, z, radius, height, live, stone, darkStone) {
  const volcano = group(parent, x, 0, z);
  const lip = new THREE.Vector2(radius * 0.39, height * 0.93);
  const profile = [
    new THREE.Vector2(radius * 1.16, 0),
    new THREE.Vector2(radius * 0.71, height * 0.51),
    new THREE.Vector2(radius * 0.51, height * 0.9),
    lip,
    new THREE.Vector2(radius * 0.25, height * 0.69),
    new THREE.Vector2(0, height * 0.68),
  ];
  const body = new THREE.LatheGeometry(profile, 8);
  const skin = live ? new THREE.MeshStandardMaterial({
    color: stone.color, roughness: 0.95, flatShading: true, side: THREE.DoubleSide,
  }) : new THREE.MeshStandardMaterial({
    color: darkStone.color, roughness: 0.95, flatShading: true, side: THREE.DoubleSide,
  });
  mesh(volcano, body, skin, 0, 0, 0);
  mesh(volcano, new THREE.CylinderGeometry(radius * 0.25, radius * 0.27, height * 0.08, 8),
    new THREE.MeshStandardMaterial({
      color: live ? '#df886d' : '#605a68',
      emissive: live ? '#8e4124' : '#000000',
      emissiveIntensity: live ? 0.65 : 0,
    }), 0, height * 0.73, 0, false);
  return volcano;
}

function colorHalo() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const drawing = canvas.getContext('2d');
  const gradient = drawing.createRadialGradient(64, 64, 5, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(255,206,133,.82)');
  gradient.addColorStop(0.25, 'rgba(255,184,117,.35)');
  gradient.addColorStop(1, 'rgba(255,168,112,0)');
  drawing.fillStyle = gradient;
  drawing.fillRect(0, 0, 128, 128);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export function createB612(ctx) {
  const { scene, state } = ctx;
  const random = seededNoise();
  const land = group(scene, 0, 0, 0);
  const moss = lambert('#879b73');
  const tuft = lambert('#b7b487');
  const clay = lambert('#e2bc95');
  const stone = lambert('#a87972');
  const darkStone = lambert('#836f7a');
  const brass = lambert('#b7834e');
  const wood = lambert('#a16f59');
  const darkWood = lambert('#77554d');
  const gold = lambert('#e0a75f');
  makeSurface(land, random);

  const skyColors = {
    upper: { value: new THREE.Color('#5a5e8e') },
    lower: { value: new THREE.Color('#bc9cb0') },
    horizon: { value: new THREE.Color('#ffc68f') },
  };
  const evening = ['#58618c', '#b398a9', '#fbc091'].map(value => new THREE.Color(value));
  const nightColors = ['#24243f', '#373752', '#64607a'].map(value => new THREE.Color(value));
  mesh(scene, new THREE.SphereGeometry(110, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyColors,
    vertexShader: `
      varying vec3 direction;
      void main(){
        direction = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: `
      varying vec3 direction;
      uniform vec3 upper;
      uniform vec3 lower;
      uniform vec3 horizon;
      float grain(vec2 point) {
        return fract(sin(dot(point, vec2(12.9898, 78.233))) * 43758.5453);
      }
      void main(){
        vec3 d = normalize(direction);
        vec3 field = mix(lower, upper, smoothstep(-.12, .82, d.y));
        float band = exp(-abs(d.y - .01) * 5.9);
        float wash = .94 + .06 * sin(d.x * 18. + d.y * 29.) * cos(d.z * 21. + d.y * 43.);
        field = mix(field, horizon, band * wash);
        field += (grain(gl_FragCoord.xy) - .5) * .021;
        gl_FragColor = vec4(field, 1.);
        #include <colorspace_fragment>
      }
    `,
  }), 0, 0, 0, false);

  const starPoints = [];
  for (let i = 0; i < 740; i++) {
    const y = random() * 1.18 - 0.18;
    const angle = random() * TAU;
    const radius = Math.sqrt(1 - y * y) * 91;
    starPoints.push(radius * Math.cos(angle), y * 91, radius * Math.sin(angle));
  }
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(starPoints, 3));
  const starMaterial = new THREE.PointsMaterial({
    color: '#fff1cf', size: 0.15, transparent: true, opacity: 0.1, depthWrite: false,
  });
  scene.add(new THREE.Points(starGeometry, starMaterial));
  const sunOrigin = SUN.clone().multiplyScalar(73);
  const sun = group(scene, ...sunOrigin);
  mesh(sun, new THREE.SphereGeometry(3.5, 32, 16), new THREE.MeshBasicMaterial({ color: '#ffdf9d' }),
    0, 0, 0, false);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: colorHalo(), transparent: true, depthWrite: false, opacity: 0.8,
  }));
  halo.scale.set(27, 27, 1);
  sun.add(halo);

  const ambient = new THREE.HemisphereLight('#ffe9de', '#bc8b91', 1.52);
  const sunLight = new THREE.DirectionalLight('#ffce99', 2.25);
  const nightLight = new THREE.DirectionalLight('#a6adf3', 0.8);
  sunLight.position.copy(SUN).multiplyScalar(24);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  Object.assign(sunLight.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, far: 55 });
  sunLight.shadow.normalBias = 0.025;
  sunLight.shadow.bias = -0.00015;
  nightLight.position.set(4, 8, 3);
  scene.add(ambient, sunLight, nightLight);

  const fumaroles = [];
  const volcanoLocations = [
    [4.75, -4.3, 1.36, 1.63, true],
    [6.8, -1.3, 1.02, 1.08, true],
    [1.7, -6.6, 1.46, 1.78, false],
  ];
  const solidSpots = [...volcanoLocations, [3.3, -0.7, 0.68], [ROSE.x, ROSE.z, 0.77]];
  const solidAt = (point, margin = 0) =>
    solidSpots.some(([x, z, size]) => Math.hypot(x - point.x, z - point.z) < size + margin);
  for (const [x, z, radius, height, live] of volcanoLocations) {
    const volcano = makeVolcano(land, x, z, radius, height, live, stone, darkStone);
    if (live) {
      for (let i = 0; i < 5; i++) {
        const cloud = mesh(volcano, new THREE.IcosahedronGeometry(0.26, 0),
          new THREE.MeshStandardMaterial({
            color: '#e7c4b0', roughness: 1, transparent: true, depthWrite: false,
          }), 0, height, 0, false);
        fumaroles.push({ cloud, startY: height, phase: i / 5, speed: 0.22 + random() * 0.04 });
      }
    }
  }
  const carving = group(land, 1.7, 0.19, -7.79);
  box(carving, 0.98, 0.31, 0.15, darkStone, 0, 0, 0);
  const incision = lambert('#dfc4ac');
  for (let row = 0; row < 4; row++) {
    for (let column = 0; column < 11; column++) {
      const mark = box(carving, 0.014, 0.035, 0.004, incision,
        (column - 5) * 0.074, (row - 1.5) * 0.061, -0.077);
      mark.rotation.z = (random() - 0.5) * 0.7;
    }
  }
  const inscriptionFace = mesh(carving, new THREE.PlaneGeometry(0.98, 0.31),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), 0, 0, -0.085, false);
  inscriptionFace.rotation.y = Math.PI;
  ctx.register(inscriptionFace, {
    label: '四十四道刻痕',
    use: () => ctx.dialogue('有一天，我把每次日落都刻了下来。下一次，我想只看着它。', '小王子'),
  });

  for (let i = 0; i < 245; i++) {
    const angle = random() * TAU;
    const radius = 2.5 + random() * 7.6;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    if (volcanoLocations.some(([vx, vz, size]) => Math.hypot(vx - x, vz - z) < size)) continue;
    if (Math.hypot(x - OVERLOOK.x, z - OVERLOOK.z) < 1.5) continue;
    const size = 0.045 + random() ** 3 * 0.23;
    const scrap = mesh(land, new THREE.DodecahedronGeometry(size, 0), i % 4 === 0 ? clay : i % 3 === 0 ? moss : tuft,
      x, size * 0.16, z, false);
    scrap.scale.set(1.42, 0.45 + random() * 0.5, 0.84);
    scrap.rotation.y = random() * TAU;
  }
  for (let i = 0; i < 8; i++) {
    const steppingStone = mesh(land, new THREE.CylinderGeometry(0.22, 0.27, 0.05, 7), clay,
      -1.1 - i * 0.5, 0.01, 1.85 + Math.sin(i * 0.38) * 0.65, false);
    steppingStone.rotation.y = i * 0.7;
    steppingStone.scale.x = 1.23;
  }

  const bed = group(land, ...ROSE);
  mesh(bed, new THREE.CylinderGeometry(0.83, 0.9, 0.11, 13), lambert('#a46f65'), 0, 0.035, 0);
  const sunPoolMaterial = new THREE.MeshBasicMaterial({
    color: '#ffe6a0', transparent: true, opacity: 0.17, depthWrite: false, side: THREE.DoubleSide,
  });
  mesh(bed, new THREE.CircleGeometry(0.61, 20), sunPoolMaterial, 0, 0.092, 0, false).rotation.x = -Math.PI / 2;
  for (let i = 0; i < 13; i++) {
    const angle = i / 13 * TAU;
    const pebble = mesh(bed, new THREE.DodecahedronGeometry(0.12, 0), clay,
      Math.cos(angle) * 0.76, 0.09, Math.sin(angle) * 0.76);
    pebble.scale.set(1.3, 0.67, 0.8);
    pebble.rotation.y = -angle;
  }
  const rose = group(bed, 0, 0.09, 0);
  const stemMaterial = lambert('#526f56');
  mesh(rose, new THREE.CylinderGeometry(0.027, 0.039, 0.82, 6), stemMaterial, 0, 0.405, 0);
  for (const [direction, height] of [[1, 0.36], [-1, 0.51], [1, 0.65]]) {
    const leaf = mesh(rose, new THREE.SphereGeometry(0.19, 5, 3), moss, 0.156 * direction, height, 0.014);
    leaf.scale.set(1.2, 0.32, 0.57);
    leaf.rotation.z = direction * 0.51;
  }
  const petalColors = ['#ad3c54', '#d95568', '#f38885', '#f5ab93'].map(lambert);
  for (let ring = 0; ring < 3; ring++) {
    const quantity = 6 - ring;
    for (let i = 0; i < quantity; i++) {
      const angle = (i / quantity + ring * 0.1) * TAU;
      const radius = 0.185 - ring * 0.056;
      const petal = mesh(rose, new THREE.SphereGeometry(0.16 - ring * 0.025, 6, 4),
        petalColors[(i + ring) % petalColors.length],
        Math.cos(angle) * radius, 0.85 + ring * 0.053, Math.sin(angle) * radius);
      petal.scale.set(1, 0.6 + ring * 0.2, 0.47);
      petal.rotation.set(0.15, -angle + Math.PI / 2, 0.55 - ring * 0.12);
    }
  }
  const roseCenter = mesh(rose, new THREE.IcosahedronGeometry(0.083, 1), petalColors[0], 0, 1.02, 0);
  roseCenter.scale.y = 0.72;
  const roseTarget = ctx.register(bed, {
    label: '玫瑰',
    use: () => ctx.dialogue(state.covered
      ? '「晚安。风声绕过玻璃，也没有那么吵了。」'
      : '「我喜欢这点太阳。可是风吹起来，我总得把叶子拢紧。」', '玫瑰'),
  });

  const ribbonMaterial = new THREE.MeshStandardMaterial({
    color: '#d18062', side: THREE.DoubleSide, roughness: 1,
  });
  function windsock(x, z, height) {
    mesh(land, new THREE.CylinderGeometry(0.027, 0.042, height, 7), darkWood, x, height / 2, z);
    mesh(land, new THREE.IcosahedronGeometry(0.063, 1), gold, x, height, z);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(11 * 6), 3));
    const indices = [];
    for (let i = 0; i < 20; i += 2) indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
    geometry.setIndex(indices);
    const ribbon = mesh(land, geometry, ribbonMaterial, x, height - 0.1, z, false);
    ribbon.frustumCulled = false;
    return ribbon;
  }
  const highRibbon = windsock(-4.3, 0.27, 1.27);
  const roseRibbon = windsock(0.66, -0.59, 0.59);

  function makeSlot(position, material, label) {
    const slot = group(land, ...position);
    mesh(slot, new THREE.CylinderGeometry(0.31, 0.36, 0.065, 8), material, 0, 0.022, 0);
    mesh(slot, new THREE.TorusGeometry(0.233, 0.024, 5, 12), brass, 0, 0.07, 0).rotation.x = Math.PI / 2;
    box(slot, 0.29, 0.018, 0.08, darkStone, 0, 0.061, 0);
    return ctx.register(slot, {
      label,
      use: () => ctx.clue('石槽能支撑挡风板。丝带和板影会随位置与角度发生变化。'),
    });
  }
  const outerSlot = makeSlot(OUTER_SLOT, clay, '外侧石槽');
  const innerSlot = makeSlot(INNER_SLOT, stone, '内侧石槽');

  const board = group(land, 2.65, 0, 2.1);
  box(board, BOARD_WIDTH, 1.72, 0.11, lambert('#e6ae84'), 0, 1.03, 0);
  for (const x of [-1.18, 1.18]) {
    box(board, 0.105, BOARD_HEIGHT, 0.21, darkWood, x, BOARD_HEIGHT / 2, 0);
  }
  for (const y of [0.18, 1.83]) box(board, BOARD_WIDTH, 0.075, 0.17, wood, 0, y, 0);
  for (const x of [-0.79, -0.39, 0, 0.39, 0.79]) {
    box(board, 0.02, 1.57, 0.006, clay, x, 0.99, 0.056);
    box(board, 0.02, 1.57, 0.006, clay, x, 0.99, -0.056);
  }
  for (const z of [-0.09, 0.09]) {
    mesh(board, new THREE.TorusGeometry(0.12, 0.031, 6, 12), brass, 0, 1.15, z);
  }
  slideObjectToSavedPose(board, state.boardPose);

  const plinth = group(land, 3.3, 0, -0.7);
  mesh(plinth, new THREE.CylinderGeometry(0.66, 0.72, 0.35, 8), darkStone, 0, 0.175, 0);
  mesh(plinth, new THREE.CylinderGeometry(0.67, 0.66, 0.075, 8), clay, 0, 0.36, 0);

  const dome = group(land, 3.3, 0.4, -0.7);
  const domeGlass = new THREE.MeshPhysicalMaterial({
    color: '#cae1d5', roughness: 0.18, metalness: 0.05,
    transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide,
  });
  const shell = mesh(dome, new THREE.SphereGeometry(0.65, 16, 12, 0, TAU, 0, Math.PI / 2), domeGlass,
    0, 0.055, 0, false);
  shell.scale.y = 2.03;
  shell.renderOrder = 2;
  mesh(dome, new THREE.TorusGeometry(0.65, 0.035, 7, 20), brass, 0, 0.05, 0).rotation.x = Math.PI / 2;
  mesh(dome, new THREE.IcosahedronGeometry(0.096, 1), gold, 0, 1.4, 0);
  slideObjectToSavedPose(dome, state.coverPose);

  const chair = group(land, 0.25, 0, 3.2);
  chair.rotation.y = 0.72;
  for (const x of [-0.27, 0.27]) {
    for (const z of [-0.25, 0.25]) box(chair, 0.073, 0.54, 0.074, darkWood, x, 0.27, z);
  }
  for (const x of [-0.27, 0.27]) box(chair, 0.076, 0.62, 0.07, darkWood, x, 0.83, -0.25);
  for (const y of [0.73, 0.89, 1.035]) box(chair, 0.59, 0.1, 0.067, wood, 0, y, -0.25);
  for (const z of [-0.21, -0.07, 0.07, 0.21]) box(chair, 0.64, 0.091, 0.12, wood, 0, 0.55, z);
  slideObjectToSavedPose(chair, state.chairPose);

  const platform = group(land, ...OVERLOOK);
  mesh(platform, new THREE.CylinderGeometry(0.93, 1.02, 0.075, 12), clay, 0, 0.017, 0);
  mesh(platform, new THREE.TorusGeometry(0.74, 0.018, 5, 24), brass, 0, 0.06, 0, false).rotation.x = Math.PI / 2;
  for (let i = 0; i < 8; i++) {
    const angle = i / 8 * TAU;
    mesh(platform, new THREE.IcosahedronGeometry(0.049, 0), gold,
      0.818 * Math.cos(angle), 0.064, 0.818 * Math.sin(angle), false);
  }
  const overlookTarget = ctx.register(platform, {
    label: '西侧观景点',
    use: () => ctx.clue('脚下有一圈晒暖的石头。把椅子放在这里，还能追上太阳。'),
  });

  let dusk = state.night ? 1 : 0;
  let duskElapsed = 0;
  let sunsetElapsed = -1;
  let nightDelay = -1;

  function stageObjective() {
    if (state.replayed) ctx.objective('B 612 已记录 · 可以在旅行手记中回访');
    else if (sunsetElapsed >= 0) ctx.objective('抬头，看看西边的太阳');
    else if (state.covered) ctx.objective('把椅子搬到西侧观景点');
    else if (state.night && dusk >= 0.79) ctx.objective('入夜了 · 把玻璃罩扣在玫瑰上');
    else if (state.night) ctx.objective('天色正在转暗 · 找找玫瑰的玻璃罩');
    else if (nightDelay >= 0) ctx.objective('丝带垂下来了 · 留一会儿，等天色转暗');
    else ctx.objective('观察丝带和影子，替玫瑰挡住风');
  }

  function applyPlacement(object, position, yaw, property) {
    object.position.copy(position);
    object.rotation.y = yaw;
    state[property] = [position.x, position.y, position.z, yaw];
    ctx.save();
  }

  function floorPose(pose, clearance, allowPlinth = false) {
    const point = pose.position.clone();
    if (Math.hypot(point.x, point.z) > 9.5) {
      ctx.message('脚下的地面到尽头了。往星球里面放一点。');
      return null;
    }
    if (point.distanceTo(ROSE) < clearance) {
      ctx.message('别压到玫瑰。换块空地试试。');
      return null;
    }
    const atPlinth = Math.hypot(point.x - plinth.position.x, point.z - plinth.position.z) < 0.64;
    if (solidAt(point, 0.1) && !(allowPlinth && atPlinth)) {
      ctx.message('放在旁边的平地上吧。');
      return null;
    }
    point.y = 0;
    return point;
  }

  const boardEntry = ctx.register(board, {
    label: '挡风板',
    pickup: true,
    place: (_entry, pose) => {
      let position;
      if (pose.target === outerSlot || pose.position.distanceTo(OUTER_SLOT) < 0.36) position = OUTER_SLOT;
      else if (pose.target === innerSlot || pose.position.distanceTo(INNER_SLOT) < 0.32) position = INNER_SLOT;
      else position = floorPose(pose, 1.45);
      if (!position) return false;
      applyPlacement(board, position, pose.rotation, 'boardPose');
      ctx.sound('wood');
      const sheltered = Math.abs(Math.sin(board.rotation.y)) >= 0.68 && interceptsBoard(board, UPWIND, 0.57);
      const shaded = interceptsBoard(board, SUN, 0.9);
      if (sheltered && !shaded) {
        ctx.clue('近处的丝带垂下来了，花瓣上还有一小片阳光。');
        if (!state.night) nightDelay = 0;
      } else {
        if (!state.night) nightDelay = -1;
        const feedback = sheltered
          ? '风被挡住了，可玫瑰也落进了板影里。'
          : shaded
            ? '影子盖住了花，丝带却还在飘。'
            : '风绕过了木板。再看看两条丝带。';
        ctx.message(feedback);
      }
      stageObjective();
      return true;
    },
  });

  ctx.register(dome, {
    label: '玻璃罩',
    pickup: !state.covered,
    use: () => ctx.clue('玻璃罩下，玫瑰安静下来了。'),
    place: (entry, pose) => {
      if (pose.target === roseTarget || pose.position.distanceTo(ROSE) < 0.8) {
        if (!state.night || dusk < 0.79) {
          ctx.message('花瓣还在晒太阳。天黑后再给玫瑰罩上吧。');
          return false;
        }
        const position = ROSE.clone();
        position.y = 0.085;
        state.covered = true;
        entry.pickup = false;
        applyPlacement(dome, position, 0, 'coverPose');
        ctx.sound('glass');
        ctx.dialogue('「晚安。等你看完日落，也说给我听吧。」', '玫瑰');
        stageObjective();
      } else {
        const position = floorPose(pose, 0.85, true);
        if (!position) return false;
        if (Math.hypot(position.x - plinth.position.x, position.z - plinth.position.z) < 0.64) position.y = 0.4;
        applyPlacement(dome, position, pose.rotation, 'coverPose');
        ctx.sound('glass');
      }
      return true;
    },
  });

  ctx.register(chair, {
    label: '木椅',
    pickup: true,
    place: (_entry, pose) => {
      if (pose.target === overlookTarget || pose.position.distanceTo(OVERLOOK) < 0.92) {
        if (!state.covered) {
          ctx.message('先安顿好玫瑰，西边还留着一小片天光。');
          return false;
        }
        applyPlacement(chair, new THREE.Vector3(OVERLOOK.x, 0.065, OVERLOOK.z), -2.24, 'chairPose');
        sunsetElapsed = 0;
        ctx.message('走过几步，就又追上了日落。抬头往西边看。');
        ctx.sound('chime');
        stageObjective();
      } else {
        const position = floorPose(pose, 1.02);
        if (!position) return false;
        applyPlacement(chair, position, pose.rotation, 'chairPose');
        ctx.sound('wood');
      }
      return true;
    },
  });

  if (state.boardPose && !state.night && Math.abs(Math.sin(board.rotation.y)) >= 0.68 &&
      interceptsBoard(board, UPWIND, 0.57) && !interceptsBoard(board, SUN, 0.9)) nightDelay = 0;
  // If the page closes during the replay, returning the chair to its mark
  // is always possible. The ending only gets recorded after the sky settles.
  stageObjective();

  function updateRibbon(ribbon, air, time) {
    const position = ribbon.geometry.getAttribute('position');
    for (let i = 0; i <= 10; i++) {
      const fraction = i / 10;
      const wave = fraction * Math.sin(time * 6.8 - fraction * 6.7);
      const x = fraction * (0.1 + air * 0.76);
      const y = -fraction * (0.04 + (1 - air) * 0.45) + wave * (0.03 + air * 0.077);
      const z = wave * (0.045 + air * 0.09);
      const height = 0.105 - fraction * 0.039;
      position.setXYZ(i * 2, x, y, z);
      position.setXYZ(i * 2 + 1, x, y - height, z + 0.021);
    }
    position.needsUpdate = true;
    ribbon.geometry.computeVertexNormals();
  }

  function update(dt, time) {
    const boardInHand = ctx.held() === boardEntry;
    const sheltered = !boardInHand && Math.abs(Math.sin(board.rotation.y)) >= 0.68 &&
      interceptsBoard(board, UPWIND, 0.57);
    const shaded = !boardInHand && interceptsBoard(board, SUN, 0.9);
    if (nightDelay >= 0 && !state.night) {
      if (!sheltered || shaded) {
        nightDelay = -1;
        stageObjective();
      } else if ((nightDelay += dt) > 2.3) {
        state.night = true;
        ctx.save();
        stageObjective();
      }
    }
    if (state.night && dusk < 1) {
      duskElapsed += dt;
      const previousDusk = dusk;
      dusk = Math.min(duskElapsed / 3.9, 1);
      if (previousDusk < 0.79 && dusk >= 0.79) stageObjective();
    }
    let darkness = dusk;
    if (sunsetElapsed >= 0) {
      sunsetElapsed += dt;
      if (sunsetElapsed < 1.25) darkness = 1 - sunsetElapsed / 1.25 * 0.84;
      else darkness = Math.min(0.16 + (sunsetElapsed - 1.25) / 6.5, 1);
      if (sunsetElapsed >= 8) {
        sunsetElapsed = -1;
        if (!state.replayed) {
          state.replayed = true;
          ctx.save();
          ctx.complete();
        }
        ctx.sound('chime');
        ctx.message('同一颗星球上的第二次日落，记在手记里了。');
        stageObjective();
      }
    }
    const tone = THREE.MathUtils.smoothstep(darkness, 0, 1);
    Object.values(skyColors).forEach((uniform, i) => uniform.value.copy(evening[i]).lerp(nightColors[i], tone));
    sun.position.y = sunOrigin.y - darkness * 27;
    sun.position.x = sunOrigin.x - darkness * 4.5;
    sunLight.intensity = 2.25 * (1 - tone);
    nightLight.intensity = 0.12 + tone * 0.88;
    ambient.intensity = 1.52 - tone * 0.79;
    starMaterial.opacity = 0.16 + tone * 0.62;
    halo.material.opacity = 0.82 * (1 - tone);
    sun.visible = darkness < 0.86;
    sunPoolMaterial.opacity = (shaded ? 0 : 0.17) * (1 - tone);
    const air = sheltered || state.covered ? 0.06 : 1;
    updateRibbon(highRibbon, 1, time);
    updateRibbon(roseRibbon, air, time + 0.8);
    rose.rotation.z = -0.031 - (0.032 + 0.072 * Math.sin(time * 4.2)) * air;
    for (const { cloud, phase, startY, speed } of fumaroles) {
      const life = (time * speed + phase) % 1;
      cloud.position.set(life * 0.88, startY + life * 1.45, Math.sin(life * 3.1) * 0.11);
      cloud.scale.setScalar(0.25 + life * 1.1);
      cloud.material.opacity = Math.sin(life * Math.PI) * 0.38;
    }
  }

  return {
    spawn: new THREE.Vector3(1.05, 0, 7.05),
    yaw: 0.1,
    pitch: -0.07,
    radius: 10.05,
    canWalk: point => !solidAt(point, 0.09),
    update,
  };
}

function slideObjectToSavedPose(object, pose) {
  if (pose) {
    const [x, y, z, yaw] = pose;
    object.position.set(x, y, z);
    object.rotation.y = yaw;
  }
}
