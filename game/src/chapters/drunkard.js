import * as THREE from 'three';

const TABLE_HEIGHT = .76;
const TABLE_FRONT = 1.46;
const TABLE_BACK = -.39;
const TABLE_HALF_WIDTH = 1.56;
const RADIUS = 6.1;
const HOME = new THREE.Vector3(-.44, TABLE_HEIGHT, .92);
const TRAY = new THREE.Vector3(-.48, TABLE_HEIGHT, .14);
const START_YAW = Math.PI / 6;
const SUN = new THREE.Vector3(-.78, .50, -.26).normalize();
const UP = new THREE.Vector3(0, 1, 0);
const PRINT_POINTS = [
  [.04, 1.13], [.69, 1.10], [1.06, .76],
  [.95, .29], [.42, .13], [-.02, .43]
];
const PRINT_NAMES = ['起点', '右下方的杯印', '最右侧的杯印', '靠里的杯印', '后方的杯印', '回到起点前的杯印'];
const BODY_PARTS = [
  {size: [.54, .37, .19], y: .185},
  {size: [.28, .06, .164], y: .40},
  {size: [.152, .15, .148], y: .505}
];
const SHADOW_BOXES = BODY_PARTS.map(({size, y}) => new THREE.Box3(
  new THREE.Vector3(-size[0] / 2, y - size[1] / 2, -size[2] / 2),
  new THREE.Vector3(size[0] / 2, y + size[1] / 2, size[2] / 2)
));
const PRINT_COLORS = {shadow: 0x62596a, paper: 0xe7d0af, lit: 0xfff1bb, first: 0xffd491};

function paint(color, options = {}) {
  return new THREE.MeshStandardMaterial({color, roughness: .88, flatShading: true, ...options});
}

function add(parent, geometry, material, x = 0, y = 0, z = 0) {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(x, y, z);
  object.castShadow = true;
  object.receiveShadow = true;
  parent.add(object);
  return object;
}

function box(parent, material, width, height, depth, x, y, z) {
  return add(parent, new THREE.BoxGeometry(width, height, depth), material, x, y, z);
}

function disk(parent, material, radius, height, sides, x, y, z) {
  return add(parent, new THREE.CylinderGeometry(radius, radius, height, sides), material, x, y, z);
}

function gem(parent, material, radius, x, y, z, detail = 0) {
  return add(parent, new THREE.IcosahedronGeometry(radius, detail), material, x, y, z);
}

function group(parent, x = 0, y = 0, z = 0) {
  const object = new THREE.Group();
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}

function makeSeededRandom() {
  let seed = 327;
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function landscape(scene, colors, random) {
  const shades = ['#747182', '#7c7687', '#686d82', '#83778a', '#74697e']
    .map(value => new THREE.Color(value));
  const rings = [0, 2.1, 4.25, 6.03, 7.12, 6.73, 4.58, .04];
  const heights = [0, 0, -.014, -.116, -.49, -1.62, -3.34, -4.1];
  const sides = 36;
  const vertices = [];
  const tints = [];
  const rows = rings.map((radius, row) => Array.from({length: sides}, (_, column) => {
    const angle = (column + .38 * (row % 2)) / sides * Math.PI * 2;
    const distance = radius * (1 + (random() - .5) * .085);
    return new THREE.Vector3(
      Math.cos(angle) * distance,
      heights[row] - (row >= 3 ? random() * .11 : 0),
      Math.sin(angle) * distance
    );
  }));
  function triangle(a, b, c, row) {
    const tint = shades[Math.floor(random() * shades.length)].clone();
    tint.multiplyScalar(1 - Math.max(0, row - 2) * .095);
    for (const vertex of [a, b, c]) {
      vertices.push(vertex.x, vertex.y, vertex.z);
      tints.push(tint.r, tint.g, tint.b);
    }
  }
  for (let row = 0; row < rows.length - 1; row++) {
    for (let column = 0; column < sides; column++) {
      const next = (column + 1) % sides;
      const [inner, outer] = [rows[row], rows[row + 1]];
      triangle(inner[column], outer[next], outer[column], row);
      if (row) triangle(inner[column], inner[next], outer[next], row);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(tints, 3));
  geometry.computeVertexNormals();
  const planet = add(scene, geometry, paint('#ffffff', {vertexColors: true, side: THREE.DoubleSide}));
  planet.castShadow = false;

  for (let i = 0; i < 86; i++) {
    const angle = random() * Math.PI * 2;
    const distance = 2.5 + random() * 3.73;
    const x = Math.cos(angle) * distance;
    const z = Math.sin(angle) * distance;
    if (Math.abs(x) < 1.5 && z > -.95 && z < 3.64) continue;
    const stone = gem(scene, i % 4 ? colors.rock : colors.lilac, .047 + random() * .17,
      x, distance < 4.25 ? -.01 : -.08, z);
    stone.scale.set(.71 + random(), .40 + random() * .29, .67 + random() * .55);
    stone.rotation.y = random() * Math.PI;
  }

  for (const [x, z, size] of [[-3.7,-2.1,1.22], [3.66,-1.43,.95], [-4.52,1.91,.72], [2.42,-3.87,.83]]) {
    const stalks = group(scene, x, -.033, z);
    stalks.scale.setScalar(size);
    for (let i = 0; i < 9; i++) {
      const angle = random() * Math.PI * 2;
      const distance = random() * .29;
      const h = .19 + random() * .45;
      const stalk = add(stalks, new THREE.CylinderGeometry(.008, .014, h, 5), colors.stalk,
        Math.cos(angle) * distance, h * .445, Math.sin(angle) * distance);
      stalk.rotation.set((random() - .5) * .33, angle, (random() - .5) * .47);
      gem(stalk, i % 3 ? colors.lilac : colors.wheat, .072, 0, h * .47, 0).scale.set(.69, 1.54, .57);
    }
  }
}

function evening(scene, random) {
  const shader = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      sun: {value: SUN},
      zenith: {value: new THREE.Color('#4c567e')},
      dusk: {value: new THREE.Color('#b693a0')},
      horizon: {value: new THREE.Color('#e7b999')}
    },
    vertexShader: `
      varying vec3 vDirection;
      void main() {
        vDirection = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec3 vDirection;
      uniform vec3 sun;
      uniform vec3 zenith;
      uniform vec3 dusk;
      uniform vec3 horizon;
      void main() {
        vec3 dir = normalize(vDirection);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 color = mix(horizon, dusk, smoothstep(.015, .37, h));
        color = mix(color, zenith, smoothstep(.15, .79, h));
        float dist = max(0.0, dot(dir, sun));
        float haze = pow(dist, 22.0);
        float disc = smoothstep(.99937, .99973, dist);
        color += vec3(.17, .11, .069) * haze + vec3(.72, .48, .25) * disc;
        float wave = sin(dir.y * 44.0 + sin(dir.x * 6.0) * 1.75 + dir.z * 8.0);
        color += vec3(.058, .039, .039) * smoothstep(.23, .88, wave) * (1.0 - smoothstep(.12, .43, h));
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(86, 32, 19), shader);
  dome.renderOrder = -50;
  scene.add(dome);

  const ambient = new THREE.HemisphereLight('#f2d2c3', '#69738a', 1.25);
  const sun = new THREE.DirectionalLight('#ffddab', 2.05);
  sun.position.copy(SUN).multiplyScalar(13);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -4.8;
  sun.shadow.camera.right = 4.8;
  sun.shadow.camera.top = 4.8;
  sun.shadow.camera.bottom = -4.8;
  sun.shadow.normalBias = .008;
  sun.shadow.bias = -.0003;
  const rim = new THREE.DirectionalLight('#a4bdff', .38);
  rim.position.set(3, 2, -4.7);
  scene.add(ambient, sun, rim);

  const points = [];
  for (let i = 0; i < 102; i++) {
    const azimuth = random() * Math.PI * 2;
    const y = 13 + random() * 50;
    const r = Math.sqrt(70 ** 2 - y ** 2);
    points.push(Math.cos(azimuth) * r, y, Math.sin(azimuth) * r);
  }
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  scene.add(new THREE.Points(starGeometry, new THREE.PointsMaterial({
    color: '#fff3dd', size: .11, transparent: true, opacity: .50, depthWrite: false
  })));
}

function makeBottle(parent, x, y, z, primary, accent, lip, empty = false) {
  const bottle = group(parent, x, y, z);
  for (const part of BODY_PARTS) box(bottle, primary, ...part.size, 0, part.y, 0);
  const mouth = add(bottle, new THREE.TorusGeometry(.065, .016, 6, 12), lip,
    0, BODY_PARTS[2].y + BODY_PARTS[2].size[1] / 2, 0);
  mouth.rotation.x = -Math.PI / 2;
  disk(bottle, lip, .052, .008, 9, 0, .57, 0);
  if (!empty) disk(bottle, accent, .055, .063, 7, 0, .611, 0).rotation.z = .041;
  const band = box(bottle, accent, .385, .115, .008, 0, .172, .098);
  band.castShadow = false;
  const mark = gem(bottle, lip, .035, 0, .175, .106);
  mark.scale.set(.79, 1, .26);
  mark.castShadow = false;
  return bottle;
}

function surfaceRing(parent, material, radius, thickness, x, y, z) {
  const ring = add(parent, new THREE.TorusGeometry(radius, thickness, 6, 30), material, x, y, z);
  ring.rotation.x = -Math.PI / 2;
  ring.castShadow = false;
  return ring;
}

function makePlacements(scene, colors) {
  const home = group(scene, HOME.x, TABLE_HEIGHT - .016, HOME.z);
  const pad = disk(home, colors.cork, .30, .035, 12, 0, 0, 0);
  pad.scale.set(1.08, 1, .83);
  surfaceRing(home, colors.wheat, .237, .009, 0, .021, 0).scale.y = .83;
  for (const x of [-.21, .21]) {
    const dot = gem(home, colors.wheat, .021, x, .022, 0);
    dot.scale.y = .32;
  }

  const tray = group(scene, TRAY.x, TABLE_HEIGHT - .018, TRAY.z);
  box(tray, colors.tray, .685, .040, .317, 0, 0, 0);
  for (const z of [-.15, .15]) box(tray, colors.wheat, .68, .013, .019, 0, .025, z);
  for (const x of [-.33, .33]) box(tray, colors.wheat, .018, .013, .32, x, .025, 0);
  for (const x of [-.248, .248]) box(tray, colors.cork, .032, .009, .167, x, .024, 0);
  return {home, tray};
}

function table(scene, colors) {
  const furniture = group(scene);
  const centerZ = (TABLE_FRONT + TABLE_BACK) / 2;
  const depth = TABLE_FRONT - TABLE_BACK;
  box(furniture, colors.rim, TABLE_HALF_WIDTH * 2 + .11, .148, depth + .085, 0, .662, centerZ);
  box(furniture, colors.table, TABLE_HALF_WIDTH * 2, .044, depth, 0, TABLE_HEIGHT - .022, centerZ);
  for (const x of [-1.33, 1.33]) {
    for (const z of [-.225, 1.30]) {
      const leg = box(furniture, colors.rim, .135, .604, .149, x, .29, z);
      leg.rotation.z = -.064 * Math.sign(x);
      box(furniture, colors.wheat, .144, .021, .168, x, .113, z);
    }
    box(furniture, colors.wood, .099, .073, 1.37, x, .31, centerZ);
  }
  box(furniture, colors.wood, 2.68, .096, .112, 0, .327, 1.24);
  for (const x of [-1.44,-.91,.91,1.44]) {
    const pin = gem(furniture, colors.wheat, .031, x, .656, TABLE_FRONT + .044);
    pin.scale.z = .52;
  }

  const glass = box(furniture, colors.glass, 1.49, .009, 1.38, .599, TABLE_HEIGHT - .001, .651);
  glass.castShadow = false;
  for (const x of [-.149, 1.347]) {
    const trim = box(furniture, colors.glassEdge, .018, .009, 1.402, x, TABLE_HEIGHT + .001, .651);
    trim.castShadow = false;
  }
  for (const z of [-.042, 1.35]) {
    const trim = box(furniture, colors.glassEdge, 1.51, .009, .018, .599, TABLE_HEIGHT + .001, z);
    trim.castShadow = false;
  }

  const bottleColors = [colors.russet, colors.plum, colors.slate];
  for (const [i, z] of [-.22, .34, .96].entries()) {
    const bottle = makeBottle(furniture, -1.26, TABLE_HEIGHT, z, bottleColors[i], colors.cork, colors.rim);
    bottle.rotation.y = [0.46, -.17, -.39][i];
    bottle.scale.setScalar([.78, .91, .64][i]);
  }
  const cup = add(furniture, new THREE.CylinderGeometry(.104, .073, .133, 8), colors.clay, 1.36, TABLE_HEIGHT + .067, -.233);
  disk(cup, colors.rim, .075, .007, 8, 0, .067, 0);
  surfaceRing(cup, colors.wheat, .091, .012, 0, .067, 0);
}

function person(scene, colors) {
  const figure = group(scene, .16, -.02, -1.64);
  figure.rotation.y = .125;
  const stool = group(figure);
  disk(stool, colors.wood, .38, .095, 9, 0, .432, -.04);
  for (const x of [-.22,.22]) {
    for (const z of [-.21,.09]) {
      box(stool, colors.rim, .079, .40, .09, x, .203, z).rotation.z = -.13 * Math.sign(x);
    }
  }
  for (const x of [-.185,.185]) {
    const knee = gem(figure, colors.pants, .205, x, .415, .136, 1);
    knee.scale.set(.77, .64, 1.54);
    const shin = box(figure, colors.pants, .155, .25, .168, x, .244, .286);
    shin.rotation.x = -.17;
    gem(figure, colors.boot, .151, x, .091, .354, 1).scale.set(.78, .51, 1.62);
  }
  const body = group(figure, 0, .50, .05);
  const vest = gem(body, colors.coat, .374, 0, .276, 0, 1);
  vest.scale.set(.92, 1.06, .64);
  gem(body, colors.coatLight, .30, 0, .276, .116, 1).scale.set(.79, 1.13, .38);
  for (const x of [-.108,.108]) {
    box(body, colors.shirt, .071, .241, .071, x, .397, .189).rotation.z = x * 2.3;
  }
  for (const y of [.153, .245]) gem(body, colors.wheat, .027, 0, y, .23);
  disk(body, colors.skin, .076, .098, 8, 0, .562, .046);

  const face = group(body, 0, .623, .043);
  gem(face, colors.skin, .253, 0, .157, .002, 1).scale.set(.93, 1.05, .93);
  for (const x of [-.209,.209]) gem(face, colors.ear, .060, x, .14, .008, 1);
  gem(face, colors.hair, .252, 0, .268, -.052, 1).scale.set(1.01, .73, .92);
  gem(face, colors.hair, .151, -.142, .213, -.104).scale.set(.52, .77, .79);
  gem(face, colors.ear, .082, 0, .131, .207, 1).scale.set(.62, .86, .77);
  for (const x of [-.083,.083]) {
    const eyelid = box(face, colors.boot, .062, .019, .018, x, .187, .199);
    eyelid.rotation.z = .19 * Math.sign(x);
    box(face, colors.hair, .069, .020, .017, x, .228, .194).rotation.z = .13 * Math.sign(x);
  }
  gem(face, colors.hair, .143, 0, .046, .12, 1).scale.set(1.03, .54, .67);
  box(face, colors.boot, .056, .015, .017, 0, .064, .213).rotation.z = .11;

  const arms = [];
  for (const side of [-1, 1]) {
    const arm = group(body, side * .28, .415, -.013);
    const sleeve = box(arm, colors.shirt, .141, .288, .172, side * .013, -.113, .012);
    sleeve.rotation.z = side * .22;
    box(arm, colors.shirt, .121, .117, .246, side * .027, -.263, .085).rotation.x = -.21;
    const palm = gem(arm, colors.skin, .097, side * .024, -.253, .215, 1);
    palm.scale.set(.62, .68, .99);
    arms.push(arm);
  }
  return {figure, body, face, arms};
}

function makePrints(scene) {
  const marks = PRINT_POINTS.map(([x, z], i) => {
    const tint = new THREE.MeshBasicMaterial({color: '#decdae'});
    const ring = surfaceRing(scene, tint, i ? .075 : .099, i ? .012 : .016, x, TABLE_HEIGHT + .012, z);
    let startGem;
    if (i === 0) {
      startGem = gem(scene, tint, .039, x, TABLE_HEIGHT + .022, z);
      startGem.scale.y = .22;
      startGem.castShadow = false;
    }
    return {ring, tint, startGem};
  });

  const connections = PRINT_POINTS.map(([x, z], i) => {
    const [nx, nz] = PRINT_POINTS[(i + 1) % PRINT_POINTS.length];
    const color = new THREE.MeshBasicMaterial({color: '#decdae'});
    const direction = new THREE.Vector3(nx - x, 0, nz - z).normalize();
    const bullets = Array.from({length: 3}, (_, index) => {
      const a = (index + 1) / 4;
      const arrow = add(scene, new THREE.ConeGeometry(.024, .057, 3), color,
        THREE.MathUtils.lerp(x, nx, a), TABLE_HEIGHT + .013, THREE.MathUtils.lerp(z, nz, a));
      arrow.quaternion.setFromUnitVectors(UP, direction);
      arrow.castShadow = false;
      return arrow;
    });
    return {color, bullets};
  });

  const shadowTint = new THREE.MeshBasicMaterial({color: '#ff8875', transparent: true, opacity: .8});
  const pinpoint = surfaceRing(scene, shadowTint, .146, .009, 0, TABLE_HEIGHT + .018, 0);
  pinpoint.visible = false;
  return {marks, connections, pinpoint};
}

function blockFromSun(position, yaw) {
  const inverseYaw = -yaw;
  const direction = SUN.clone().applyAxisAngle(UP, inverseYaw);
  const ray = new THREE.Ray();
  const local = new THREE.Vector3();
  const hit = new THREE.Vector3();
  return PRINT_POINTS.map(([x, z]) => {
    local.set(x, TABLE_HEIGHT + .014, z).sub(position).applyAxisAngle(UP, inverseYaw);
    ray.set(local, direction);
    return SHADOW_BOXES.some(bounds => ray.intersectBox(bounds, hit) !== null);
  });
}

function validSavePose(state) {
  return Array.isArray(state.bottlePose) && state.bottlePose.length === 3 && state.bottlePose.every(Number.isFinite);
}

function placementHint(position, yaw, step) {
  for (let turns = 1; turns <= 12; turns++) {
    const offset = turns * step;
    if (!blockFromSun(position, yaw - offset).some(Boolean)) return '拿起空瓶按 Q 转，再放回原处';
    if (!blockFromSun(position, yaw + offset).some(Boolean)) return '拿起空瓶按 R 转，再放回原处';
  }
  return '把空瓶移到桌上的浅色晾瓶托';
}

export function createDrunkard(ctx) {
  const {scene, state, rotationStep = Math.PI / 12} = ctx;
  const colors = {
    rock: paint('#786b7d'), lilac: paint('#9e8296'), stalk: paint('#655b78'),
    wheat: paint('#dcc19d'), cork: paint('#bd8e73'), tray: paint('#d9cca9'),
    rim: paint('#4f3c50'), table: paint('#8c6670'), wood: paint('#755164'),
    glass: paint('#6f8493', {roughness: .46, metalness: .08}), glassEdge: paint('#a3aab5'),
    slate: paint('#3f586a'), plum: paint('#61516d'), russet: paint('#8a554c'),
    green: paint('#4b8272'), clay: paint('#b97e80'), skin: paint('#cf9e89'), ear: paint('#ba8277'),
    coat: paint('#4a5264'), coatLight: paint('#62657b'), shirt: paint('#aaa2a7'),
    pants: paint('#4e4a62'), boot: paint('#383244'), hair: paint('#504354')
  };
  const random = makeSeededRandom();
  landscape(scene, colors, random);
  evening(scene, random);
  table(scene, colors);
  const placements = makePlacements(scene, colors);
  const figure = person(scene, colors);
  const marks = makePrints(scene);
  const empty = makeBottle(scene, HOME.x, TABLE_HEIGHT, HOME.z, colors.green, colors.cork, colors.rim, true);
  const hasSavedPose = validSavePose(state);
  if (hasSavedPose) {
    const [x, z, yaw] = state.bottlePose;
    empty.position.set(x, TABLE_HEIGHT, z);
    empty.rotation.y = yaw;
  } else {
    empty.rotation.y = START_YAW;
  }

  let cover = blockFromSun(empty.position, empty.rotation.y);
  let sight = state.seenLoop ? PRINT_POINTS.length + 1 : 0;
  let revealTime = cover.some(Boolean) || state.seenLoop ? null : 0;
  let pinpoint = hasSavedPose && !state.seenLoop ? cover.findIndex(Boolean) : -1;
  let hint = pinpoint < 0 ? '' : placementHint(empty.position, empty.rotation.y, rotationStep);
  let objective = state.complete
    ? '杯印的故事已经写进手记'
    : state.seenLoop
      ? '把空瓶放回软木瓶垫'
      : hint || (revealTime === null ? '挪开左边的空瓶，查看桌上的杯印' : '看桌上的杯印如何绕回起点');

  function sayGoal(text) {
    objective = text;
    ctx.objective(objective);
  }

  const homeEntry = ctx.register(placements.home, {
    label: '软木瓶垫',
    use: () => ctx.message('空瓶原先就搁在这块软木垫上。')
  });
  const trayEntry = ctx.register(placements.tray, {
    label: '浅色晾瓶托',
    use: () => ctx.message('浅色木托上有一条窄槽，形状和空瓶的底一样。')
  });
  ctx.register(figure.figure, {
    label: '和酒鬼说话',
    use: () => ctx.message(state.seenLoop
      ? '他看了看桌面，又把手放在膝上。「我也记不得是从哪个杯印开始的。」'
      : '他没有抬头。「我想把上一次忘了。」他的手又停在空瓶旁。')
  });

  const bottleEntry = ctx.register(empty, {
    label: '空瓶',
    pickup: true,
    placementY: TABLE_HEIGHT,
    place(entry, pose) {
      const home = pose.target === homeEntry || pose.position.distanceTo(HOME) < .15;
      const tray = pose.target === trayEntry || pose.position.distanceTo(TRAY) < .19;
      const point = home ? HOME : tray ? TRAY : pose.position;
      if (Math.abs(point.x) > TABLE_HALF_WIDTH - .31 || point.z > TABLE_FRONT - .31
        || point.z < TABLE_BACK + .31 || point.x < -.93) {
        ctx.message('瓶子会滑下去。把它放在桌面平坦的地方。');
        return false;
      }
      if (!home && !tray && PRINT_POINTS.some(([x, z]) => Math.hypot(x - point.x, z - point.z) < .32)) {
        ctx.message('这里有一道杯印。再往旁边挪一点。');
        return false;
      }
      entry.object.position.set(point.x, TABLE_HEIGHT, point.z);
      entry.object.rotation.y = pose.rotation;
      state.bottlePose = [point.x, point.z, pose.rotation];
      cover = blockFromSun(entry.object.position, pose.rotation);
      pinpoint = -1;
      hint = '';
      ctx.sound('glass');

      if (state.seenLoop) {
        if (home && !state.complete) {
          sayGoal('空瓶放回去了 · 可以翻开手记');
          ctx.message('他把手收回膝上。小王子轻轻放好空瓶，陪他坐了一小会儿。');
          ctx.complete();
        } else if (!state.complete) {
          sayGoal('把空瓶放回软木瓶垫');
          ctx.message('桌面左边那块软木垫是空瓶原来的位置。');
        }
        return true;
      }

      pinpoint = cover.findIndex(Boolean);
      if (pinpoint === -1) {
        revealTime = 0;
        sight = 0;
        sayGoal('看桌上的杯印如何绕回起点');
        ctx.message('瓶影挪开了。沿着杯印之间的短划，看看它们通向哪里。');
      } else {
        revealTime = null;
        hint = placementHint(entry.object.position, pose.rotation, rotationStep);
        sayGoal(hint);
        ctx.message(`${PRINT_NAMES[pinpoint]}还在瓶影里。留意桌面上标红的位置。`);
      }
      return true;
    }
  });

  function animatePrints(elapsed, held) {
    const count = marks.marks.length;
    marks.marks.forEach(({tint}, i) => {
      tint.color.setHex(!held && cover[i] && !state.seenLoop ? PRINT_COLORS.shadow
        : sight > i ? PRINT_COLORS.lit : i === 0 ? PRINT_COLORS.first : PRINT_COLORS.paper);
    });
    marks.connections.forEach(({color}, i) => {
      const inShade = !held && !state.seenLoop && (cover[i] || cover[(i + 1) % count]);
      color.color.setHex(inShade ? PRINT_COLORS.shadow : sight > i + 1 ? PRINT_COLORS.lit : PRINT_COLORS.paper);
    });
    const last = marks.connections[count - 1];
    if (sight > count) last.color.color.setHex(0xfff4c6);
    marks.pinpoint.visible = pinpoint >= 0 && !held && !state.seenLoop;
    if (marks.pinpoint.visible) {
      const [x, z] = PRINT_POINTS[pinpoint];
      marks.pinpoint.position.set(x, TABLE_HEIGHT + .020, z);
      marks.pinpoint.material.opacity = .59 + .27 * Math.sin(elapsed * 5.1);
    }
  }

  function finishReveal() {
    revealTime = null;
    state.seenLoop = true;
    ctx.save();
    sayGoal('把空瓶放回软木瓶垫');
    ctx.message('亮痕绕回了起点。他低头说：「我本来只想忘掉上一次。」这回他的手没去拿瓶。');
    ctx.sound('chime');
  }

  ctx.objective(objective);
  animatePrints(0, false);
  return {
    spawn: new THREE.Vector3(0, 0, 3.60),
    yaw: 0,
    pitch: -.105,
    radius: RADIUS,
    canWalk(point) {
      const atTable = Math.abs(point.x) < TABLE_HALF_WIDTH + .12
        && point.z > TABLE_BACK - .12 && point.z < TABLE_FRONT + .18;
      const atChair = Math.hypot(point.x - figure.figure.position.x, point.z - figure.figure.position.z) < .49;
      return !atTable && !atChair;
    },
    update(dt, elapsed) {
      const held = ctx.held() === bottleEntry;
      if (held && !state.seenLoop) {
        if (revealTime !== null) {
          revealTime = null;
          sight = 0;
        }
        if (!hint && objective !== '放稳空瓶，再看杯印和瓶影') sayGoal('放稳空瓶，再看杯印和瓶影');
      }
      if (revealTime !== null && !held) {
        revealTime += dt;
        sight = Math.floor(1 + revealTime / .34);
        if (revealTime >= 2.65) finishReveal();
      }
      const settle = state.seenLoop ? 1 : 0;
      figure.body.rotation.x = .13 + .08 * settle + Math.sin(elapsed * 1.32) * .022;
      figure.face.rotation.x = .14 + .27 * settle + Math.sin(elapsed * 1.17) * .032;
      figure.face.rotation.y = .07 + settle * .17 + Math.sin(elapsed * .82) * .086;
      figure.arms[1].rotation.x = -.18 + .47 * settle + Math.sin(elapsed * 1.43) * .039 * (1 - settle);
      animatePrints(elapsed, held);
    }
  };
}
