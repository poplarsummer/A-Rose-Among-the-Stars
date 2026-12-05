import * as THREE from 'three';

const TABLE_Y = .76;
const DESK_X = 2.24;
const DESK_BACK = -.67;
const DESK_FRONT = 1.57;
const RADIUS = 6.02;
const BLUE_START = [-.36, .60, 0];
const GOLD_START = [1.30, .60, Math.PI / 6];
const SHARED = [[-.37, .24], [-.10, .01], [.21, .26], [.34, -.22]];
const BLUE_ONLY = [[-.49, -.19], [-.20, -.33]];
const GOLD_ONLY = [[-.49, .02], [.06, -.28], [.48, .12]];
const CHART_WIDTH = 1.14;
const CHART_DEPTH = .83;
const MAP_HALF_WIDTH = .62;
const MAP_HALF_DEPTH = .46;
const PAIR_REACH = .063;
const RAW_COUNT = SHARED.length * 2 + BLUE_ONLY.length + GOLD_ONLY.length;
const UNIQUE_COUNT = RAW_COUNT - SHARED.length;

function paint(color, options = {}) {
  return new THREE.MeshStandardMaterial({color, flatShading: true, roughness: .84, ...options});
}

function mesh(parent, geometry, material, x = 0, y = 0, z = 0, shadow = true) {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(x, y, z);
  object.castShadow = shadow;
  object.receiveShadow = shadow;
  parent.add(object);
  return object;
}

function group(parent, x = 0, y = 0, z = 0) {
  const object = new THREE.Group();
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}

function box(parent, material, width, height, depth, x, y, z, shadow = true) {
  return mesh(parent, new THREE.BoxGeometry(width, height, depth), material, x, y, z, shadow);
}

function jewel(parent, material, size, x, y, z) {
  return mesh(parent, new THREE.IcosahedronGeometry(size, 0), material, x, y, z);
}

function round(parent, material, top, bottom, height, x, y, z, sides = 12) {
  return mesh(parent, new THREE.CylinderGeometry(top, bottom, height, sides), material, x, y, z);
}

function flatRing(parent, color, radius, stroke, x, y, z) {
  const material = new THREE.MeshBasicMaterial({color, transparent: true, opacity: 1, depthWrite: false});
  const ring = mesh(parent, new THREE.RingGeometry(radius - stroke, radius, 28), material, x, y, z, false);
  ring.rotation.x = -Math.PI / 2;
  return ring;
}

function rectangularTrim(parent, material, width, depth, height, thick, y, x = 0, z = 0) {
  for (const side of [-1, 1]) {
    box(parent, material, width, height, thick, x, y, z + side * (depth - thick) / 2);
    box(parent, material, thick, height, depth - thick * 2, x + side * (width - thick) / 2, y, z);
  }
}

function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function sky(scene, random) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      zenith: {value: new THREE.Color('#102140')},
      horizon: {value: new THREE.Color('#827e9f')},
      ground: {value: new THREE.Color('#382c56')}
    },
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 direction;
      uniform vec3 zenith;
      uniform vec3 horizon;
      uniform vec3 ground;
      void main() {
        vec3 ray = normalize(direction);
        float height = max(ray.y, 0.0);
        vec3 color = mix(horizon, zenith, smoothstep(0.0, 0.77, height));
        color = mix(color, ground, smoothstep(0.0, 0.22, -ray.y));
        float dusk = pow(max(dot(ray, normalize(vec3(-0.72,0.035,-0.95))),0.0), 13.0);
        gl_FragColor = vec4(color + dusk * vec3(.13,.064,.03), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const dome = mesh(scene, new THREE.SphereGeometry(83, 26, 14), material, 0, 0, 0, false);
  dome.renderOrder = -100;
  for (let layer = 0; layer < 2; layer++) {
    const coordinates = [];
    for (let i = 0; i < (layer === 0 ? 365 : 46); i++) {
      const heading = random() * Math.PI * 2;
      const altitude = .038 + random() * 1.47;
      coordinates.push(Math.cos(heading) * Math.cos(altitude) * 70,
        Math.sin(altitude) * 70, Math.sin(heading) * Math.cos(altitude) * 70);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(coordinates, 3));
    scene.add(new THREE.Points(geometry, new THREE.PointsMaterial({
      color: layer === 0 ? '#bbcfed' : '#ffdfa8', size: layer === 0 ? .12 : .22,
      transparent: true, opacity: layer === 0 ? .56 : .77, depthWrite: false, toneMapped: false
    })));
  }
  const ambient = new THREE.HemisphereLight('#c5d7ff', '#584161', 1.62);
  scene.add(ambient);
  const lastLight = new THREE.DirectionalLight('#ffd5ae', 2.20);
  lastLight.position.set(-5, 8, -3);
  lastLight.castShadow = true;
  lastLight.shadow.mapSize.set(1024, 1024);
  lastLight.shadow.camera.left = -8;
  lastLight.shadow.camera.right = 8;
  lastLight.shadow.camera.top = 8;
  lastLight.shadow.camera.bottom = -8;
  lastLight.shadow.normalBias = .025;
  scene.add(lastLight);
  const lamp = new THREE.PointLight('#ffbd78', 6.2, 6, 1.8);
  lamp.position.set(-1.48, 1.73, -.27);
  scene.add(lamp);
}

function planet(scene, materials, random) {
  const colorStops = ['#606171', '#716c7d', '#666479', '#6d6578', '#5e657a'].map(hex => new THREE.Color(hex));
  const radii = [.045, 1.95, 4.12, 5.94, 6.63, 6.04, 4.33, .05];
  const heights = [0, 0, -.025, -.095, -.48, -1.9, -3.47, -4.21];
  const points = radii.map((radius, r) => Array.from({length: 34}, (_, i) => {
    const angle = (i + .38 * (r % 2)) / 34 * Math.PI * 2;
    const distance = radius * (1 + (random() - .5) * .076);
    return [Math.sin(angle) * distance, heights[r] - (r > 2 ? random() * .085 : 0), Math.cos(angle) * distance];
  }));
  const coordinates = [];
  const colors = [];
  function face(a, b, c, ring) {
    const color = colorStops[Math.floor(random() * colorStops.length)].clone().multiplyScalar(1 - Math.max(0, ring - 3) * .14);
    for (const point of [a, b, c]) {
      coordinates.push(...point);
      colors.push(color.r, color.g, color.b);
    }
  }
  for (let r = 0; r < radii.length - 1; r++) {
    for (let i = 0; i < 34; i++) {
      const next = (i + 1) % 34;
      face(points[r][i], points[r + 1][i], points[r + 1][next], r);
      face(points[r][i], points[r + 1][next], points[r][next], r);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(coordinates, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const terrain = mesh(scene, geometry, paint('#ffffff', {vertexColors: true, side: THREE.DoubleSide}));
  terrain.castShadow = false;
  for (let i = 0; i < 67; i++) {
    const a = random() * Math.PI * 2;
    const r = 2.62 + random() * 3.15;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (Math.abs(x) < 2.65 && z > -2.1 && z < 3.9) continue;
    const stone = jewel(scene, i % 3 ? materials.rock : materials.lilac,
      .055 + random() * .17, x, r > 4.1 ? -.058 : -.016, z);
    stone.rotation.y = random() * 5;
    stone.scale.set(.8 + random(), .31 + random() * .45, .6 + random() * .67);
  }
  for (const [x, z] of [[-3.5, 1.1], [-2.7, -2.6], [2.93, 1.75], [3.76, -.46], [1.73, -3.54]]) {
    for (let s = 0; s < 5; s++) {
      const height = .17 + random() * .37;
      const along = x + (random() - .5) * .41;
      const back = z + (random() - .5) * .36;
      const stem = round(scene, materials.stem, .008, .012, height, along, height * .5, back, 5);
      stem.rotation.z = (random() - .5) * .53;
      const bud = jewel(scene, s % 3 === 0 ? materials.gold : materials.lilac, .047,
        along - stem.rotation.z * height * .5, height, back);
      bud.scale.set(.69, 1.61, .69);
    }
  }
}

function desk(scene, m) {
  const table = group(scene);
  box(table, m.edge, DESK_X * 2 + .05, .105, DESK_FRONT - DESK_BACK + .05, 0, TABLE_Y - .06, .45);
  box(table, m.walnut, DESK_X * 2, .060, DESK_FRONT - DESK_BACK, 0, TABLE_Y - .03, .45);
  box(table, m.darkWood, 4.28, .159, 2.02, 0, .641, .445);
  for (const x of [-1.99, 1.99]) {
    for (const z of [-.38, 1.27]) box(table, m.darkWood, .18, .68, .16, x, .34, z);
  }
  for (const x of [-1.65, -.55, .55, 1.65]) {
    box(table, m.walnut, .96, .11, .028, x, .64, 1.464);
    round(table, m.gold, .030, .037, .045, x, .64, 1.495, 8).rotation.x = Math.PI / 2;
  }
  const pad = group(table, -.37, TABLE_Y + .001, .60);
  box(pad, m.trim, 1.46, .008, 1.09, 0, .002, 0, false);
  box(pad, m.baize, 1.414, .010, 1.047, 0, .006, 0, false);
  rectangularTrim(pad, m.linen, 1.39, 1.02, .005, .008, .012);
  for (const x of [-.60, .60]) {
    for (const z of [-.43, .43]) {
      box(pad, m.linen, .08, .003, .010, x, .015, z, false);
      box(pad, m.linen, .010, .003, .064, x, .015, z, false);
    }
  }
  const shelf = group(table, 1.29, TABLE_Y, .60);
  rectangularTrim(shelf, m.trim, 1.41, 1.03, .011, .022, .012);
  for (const z of [.49, -.46]) box(shelf, m.gold, .23, .009, .018, 0, .019, z, false);
}

function deskObjects(scene, m) {
  const lamp = group(scene, -1.52, TABLE_Y, -.27);
  round(lamp, m.edge, .15, .19, .065, 0, .033, 0, 10);
  round(lamp, m.gold, .046, .072, .53, 0, .302, 0, 8);
  round(lamp, m.glow, .139, .142, .216, 0, .644, 0, 8);
  round(lamp, m.edge, .067, .190, .12, 0, .81, 0, 8);
  jewel(lamp, m.gold, .051, 0, .875, 0);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2;
    round(lamp, m.edge, .010, .010, .242, Math.sin(a) * .147, .646, Math.cos(a) * .147, 5);
  }
  round(lamp, m.edge, .169, .155, .040, 0, .521, 0);
  const abacus = group(scene, 1.62, TABLE_Y, -.34);
  rectangularTrim(abacus, m.edge, .90, .47, .065, .036, .047);
  for (let row = 0; row < 4; row++) {
    const z = -.154 + row * .104;
    round(abacus, m.gold, .008, .008, .805, 0, .054, z, 6).rotation.z = Math.PI / 2;
    for (let i = 0; i < 6; i++) {
      const x = -.288 + i * .090 + (i > 2 ? .064 : 0) + (row % 2) * .028;
      const bead = jewel(abacus, i < 3 ? m.beet : m.linen, .049, x, .052, z);
      bead.scale.set(.66, .88, .88);
    }
  }
  const paper = group(scene, .15, TABLE_Y + .011, -.475);
  for (let i = 0; i < 3; i++) box(paper, m.paper, .294, .010, .205, i * .027, i * .011, 0, false).rotation.y = -.17 + i * .08;
  const pencil = round(paper, m.beet, .013, .013, .35, .34, .04, .055, 7);
  pencil.rotation.set(1.32, 0, .32);
  const file = group(scene, 2.85, 0, -1.18);
  file.rotation.y = -.18;
  box(file, m.darkWood, .70, .85, .61, 0, .45, 0);
  box(file, m.walnut, .76, .06, .65, 0, .89, 0);
  for (const y of [.23, .485, .740]) {
    box(file, m.edge, .61, .198, .031, 0, y, .319);
    box(file, m.gold, .143, .023, .037, 0, y + .026, .347);
    round(file, m.darkWood, .015, .015, .02, 0, y - .037, .342, 8).rotation.x = Math.PI / 2;
  }
  const ribbons = group(scene, -2.81, 0, -1.45);
  rectangularTrim(ribbons, m.edge, .65, .53, .33, .039, .211);
  box(ribbons, m.darkWood, .62, .067, .52, 0, .058, 0);
  for (let i = 0; i < 5; i++) {
    const scroll = round(ribbons, i % 3 ? m.paper : m.linen, .061, .061, .37 + i * .035,
      (i - 2) * .106, .254 + i * .025, 0, 9);
    scroll.rotation.x = -.32 + i * .09;
    round(scroll, m.beet, .065, .065, .035, 0, .02, 0, 9);
  }
}

function merchant(scene, m) {
  const root = group(scene, -.47, 0, -1.09);
  root.rotation.y = .16;
  box(root, m.edge, .67, .103, .61, 0, .48, -.09);
  box(root, m.darkWood, .69, .90, .12, 0, .81, -.356);
  box(root, m.beet, .56, .46, .055, 0, .90, -.282);
  for (const x of [-.26, .26]) {
    for (const z of [-.32, .15]) box(root, m.darkWood, .101, .47, .101, x, .24, z);
    box(root, m.suit, .19, .43, .19, x * .61, .285, .247);
    box(root, m.edge, .211, .104, .33, x * .61, .072, .335);
  }
  const torso = group(root, 0, .77, 0);
  const jacket = jewel(torso, m.suit, .433, 0, .24, -.028);
  jacket.scale.set(.93, 1.08, .72);
  const shirt = jewel(torso, m.paper, .255, 0, .305, .194);
  shirt.scale.set(.45, 1.34, .35);
  const tie = box(torso, m.beet, .085, .249, .024, 0, .284, .283);
  tie.rotation.z = .063;
  for (const direction of [-1, 1]) {
    const lapel = box(torso, m.lapel, .12, .248, .050, direction * .144, .319, .225);
    lapel.rotation.z = direction * .29;
    const arm = group(torso, direction * .31, .23, .112);
    arm.rotation.z = direction * -.18;
    box(arm, m.suit, .15, .257, .173, 0, -.12, 0);
    box(arm, m.suit, .152, .165, .42, 0, -.18, .179);
    box(arm, m.paper, .134, .132, .079, .013, -.176, .386);
    const hand = jewel(arm, m.skin, .10, .012, -.176, .429);
    hand.scale.set(.76, .42, 1.34);
  }
  const head = group(torso, 0, .559, .025);
  jewel(head, m.skin, .264, 0, .13, 0).scale.set(1.01, 1.12, .9);
  jewel(head, m.hair, .264, 0, .278, -.039).scale.set(1.07, .47, .92);
  jewel(head, m.skin, .092, 0, .111, .248).scale.set(.54, .70, .86);
  for (const side of [-1, 1]) {
    jewel(head, m.skin, .070, side * .236, .123, .012);
    jewel(head, m.edge, .032, side * .106, .179, .215);
    const glasses = mesh(head, new THREE.TorusGeometry(.082, .009, 5, 12), m.gold, side * .112, .176, .223, false);
    glasses.scale.y = .82;
    box(head, m.hair, .11, .019, .027, side * .107, .24, .216).rotation.z = side * -.095;
  }
  box(head, m.gold, .067, .009, .033, 0, .175, .228);
  box(head, m.hair, .103, .018, .021, 0, .044, .195).rotation.z = .033;
  return {root, head};
}

function sheetLabel(parent, text, color, x, y, z) {
  const canvas = document.createElement('canvas');
  canvas.width = 260;
  canvas.height = 62;
  const pen = canvas.getContext('2d');
  pen.fillStyle = color;
  pen.font = 'bold 36px "Microsoft YaHei", sans-serif';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillText(text, 130, 33);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const label = mesh(parent, new THREE.PlaneGeometry(.38, .09), new THREE.MeshBasicMaterial({
    map: texture, transparent: true, depthWrite: false, toneMapped: false
  }), x, y, z, false);
  label.rotation.x = -Math.PI / 2;
}

function starField(parent, points, isGold, shared) {
  const tint = isGold ? '#ffe4a0' : '#a8f3ff';
  const color = new THREE.MeshBasicMaterial({color: tint, toneMapped: false});
  const top = isGold ? .054 : .053;
  for (const [x, z] of points) {
    if (isGold && shared) {
      flatRing(parent, tint, .043, .010, x, top, z).material.toneMapped = false;
    } else {
      const star = mesh(parent, new THREE.CircleGeometry(shared ? .033 : .021, 4), color, x, top, z, false);
      star.rotation.x = -Math.PI / 2;
    }
  }
}

function constellationLines(parent, isGold) {
  const tint = isGold ? '#c9a46e' : '#6aabbf';
  const material = new THREE.MeshBasicMaterial({color: tint, transparent: true,
    opacity: isGold ? .63 : .75, depthWrite: false});
  const height = isGold ? .052 : .050;
  for (let i = 0; i < 3; i++) {
    const [ax, az] = SHARED[i];
    const [bx, bz] = SHARED[(i + 1) % 3];
    const length = Math.hypot(bx - ax, bz - az);
    for (let j = 3; j < 13; j++) {
      const t = j / 16;
      const dash = box(parent, material, length / 35, .001, .006,
        ax + (bx - ax) * t, height, az + (bz - az) * t, false);
      dash.rotation.y = Math.atan2(az - bz, bx - ax);
    }
  }
}

function makeChart(scene, m, isGold, saved) {
  const starting = isGold ? GOLD_START : BLUE_START;
  const [x, z, yaw] = Array.isArray(saved) && saved.length === 3
    && saved.every(Number.isFinite) && canRest(saved[0], saved[1], saved[2]) ? saved : starting;
  const chart = group(scene, x, TABLE_Y, z);
  chart.rotation.y = yaw;
  if (isGold) {
    const film = new THREE.MeshBasicMaterial({color: '#be9b53', transparent: true, opacity: .13,
      depthWrite: false});
    box(chart, film, CHART_WIDTH, .006, CHART_DEPTH, 0, .035, 0, false);
    rectangularTrim(chart, m.gold, CHART_WIDTH + .03, CHART_DEPTH + .025, .025, .023, .035);
    box(chart, m.edge, .085, .035, .16, MAP_HALF_WIDTH - .045, .032, 0);
    box(chart, m.gold, .060, .005, .109, MAP_HALF_WIDTH - .045, .052, 0);
  } else {
    box(chart, m.blueEdge, CHART_WIDTH, .017, CHART_DEPTH, 0, .010, 0);
    box(chart, m.blue, CHART_WIDTH - .026, .008, CHART_DEPTH - .026, 0, .021, 0, false);
    rectangularTrim(chart, m.blueEdge, CHART_WIDTH, CHART_DEPTH, .010, .020, .023);
    box(chart, m.blueEdge, .100, .017, .18, -MAP_HALF_WIDTH + .050, .011, 0);
    box(chart, m.azure, .071, .004, .131, -MAP_HALF_WIDTH + .050, .022, 0);
    const grid = new THREE.MeshBasicMaterial({color: '#345771', toneMapped: false});
    for (const vx of [-.34, -.17, 0, .17, .34]) box(chart, grid, .003, .001, .75, vx, .0253, 0, false);
    for (const vz of [-.25, -.125, 0, .125, .25]) box(chart, grid, 1.07, .001, .004, 0, .0253, vz, false);
  }
  constellationLines(chart, isGold);
  starField(chart, SHARED, isGold, true);
  starField(chart, isGold ? GOLD_ONLY : BLUE_ONLY, isGold, false);
  flatRing(chart, isGold ? '#fae5b0' : '#78bacf', .018, .006, 0, isGold ? .053 : .030, 0);
  sheetLabel(chart, isGold ? '西天 · 7' : '东天 · 6', isGold ? '#ffe3a0' : '#bdeaff',
    isGold ? .279 : -.278, isGold ? .055 : .036, .354);
  return chart;
}

function makeLedger(scene, m) {
  const ledger = group(scene, .76, TABLE_Y, -.22);
  box(ledger, m.beet, .79, .055, .46, 0, .031, 0);
  box(ledger, m.paper, .746, .035, .419, 0, .059, 0);
  box(ledger, m.edge, .015, .012, .415, 0, .078, 0, false);
  const leaf = document.createElement('canvas');
  leaf.width = 790;
  leaf.height = 460;
  const pen = leaf.getContext('2d');
  const texture = new THREE.CanvasTexture(leaf);
  texture.colorSpace = THREE.SRGBColorSpace;
  const text = mesh(ledger, new THREE.PlaneGeometry(.735, .405), new THREE.MeshBasicMaterial({
    map: texture, toneMapped: false
  }), 0, .078, 0, false);
  text.rotation.x = -Math.PI / 2;
  function draw(corrected) {
    pen.fillStyle = '#efdbb3';
    pen.fillRect(0, 0, leaf.width, leaf.height);
    pen.strokeStyle = '#d5b88c';
    pen.lineWidth = 3;
    for (let y = 77; y < 437; y += 58) {
      for (const x of [28, 417]) {
        pen.beginPath();
        pen.moveTo(x, y);
        pen.lineTo(x + 345, y);
        pen.stroke();
      }
    }
    pen.textBaseline = 'top';
    pen.font = '700 49px "Microsoft YaHei", sans-serif';
    pen.fillStyle = '#463240';
    pen.fillText('星星账本', 32, 28);
    pen.font = '46px "Microsoft YaHei", sans-serif';
    pen.fillText(`东天  ${SHARED.length + BLUE_ONLY.length}`, 39, 145);
    pen.fillText(`西天  ${SHARED.length + GOLD_ONLY.length}`, 39, 225);
    pen.fillText(corrected ? '剔除重复' : '待核对', 426, 48);
    pen.font = 'bold 142px Georgia, serif';
    pen.fillText(corrected ? String(UNIQUE_COUNT) : String(RAW_COUNT), 480, 153);
    if (corrected) {
      pen.font = '700 41px "Microsoft YaHei", sans-serif';
      pen.fillStyle = '#914d42';
      pen.fillText(`重复 ${SHARED.length}`, 427, 344);
    }
    texture.needsUpdate = true;
  }
  return {ledger, draw};
}

function canRest(x, z, yaw) {
  const angleX = Math.abs(Math.cos(yaw));
  const angleZ = Math.abs(Math.sin(yaw));
  const halfWidth = MAP_HALF_WIDTH * angleX + MAP_HALF_DEPTH * angleZ;
  const halfDepth = MAP_HALF_WIDTH * angleZ + MAP_HALF_DEPTH * angleX;
  return Math.abs(x) + halfWidth < DESK_X && z + halfDepth < DESK_FRONT && z - halfDepth > DESK_BACK
    && z >= .23;
}

function projectedPoint(chart, [x, z], target) {
  const yaw = chart.rotation.y;
  const cosine = Math.cos(yaw);
  const sine = Math.sin(yaw);
  return target.set(chart.position.x + x * cosine + z * sine, TABLE_Y + .056,
    chart.position.z - x * sine + z * cosine);
}

function makePairs(scene) {
  return SHARED.map((_, i) => {
    const material = new THREE.MeshBasicMaterial({color: '#ffbc8b', transparent: true,
      opacity: .59, depthWrite: false, toneMapped: false});
    const line = box(scene, material, 1, .0015, .010, 0, 0, 0, false);
    return {
      label: i === 3 ? '靠里的亮星' : '三角星组',
      blue: new THREE.Vector3(),
      gold: new THREE.Vector3(),
      line,
      ring: flatRing(scene, '#fff4b3', .060, .009, 0, 0, 0),
      distance: 0
    };
  });
}

function compare(blue, gold, pairs, held) {
  const centerDistance = Math.hypot(blue.position.x - gold.position.x, blue.position.z - gold.position.z);
  for (const [i, pair] of pairs.entries()) {
    projectedPoint(blue, SHARED[i], pair.blue);
    projectedPoint(gold, SHARED[i], pair.gold);
    const dx = pair.gold.x - pair.blue.x;
    const dz = pair.gold.z - pair.blue.z;
    pair.distance = Math.hypot(dx, dz);
    pair.line.visible = !held && centerDistance < 1.22 && pair.distance > PAIR_REACH;
    pair.line.position.copy(pair.blue).lerp(pair.gold, .5);
    pair.line.rotation.y = Math.atan2(-dz, dx);
    pair.line.scale.x = pair.distance;
    pair.ring.visible = !held && pair.distance <= PAIR_REACH;
    pair.ring.position.copy(pair.line.position);
  }
  return !held && pairs.every(pair => pair.distance <= PAIR_REACH);
}

export function createMerchant(ctx) {
  const {scene, state} = ctx;
  const m = {
    rock: paint('#73728b'), lilac: paint('#9f839c'), stem: paint('#60597d'),
    gold: paint('#b98854'), paper: paint('#d8c2a0'), linen: paint('#dac3a3'),
    edge: paint('#664253'), walnut: paint('#936870'), darkWood: paint('#48394d'),
    baize: paint('#486d7b'), trim: paint('#917274'), glow: paint('#f4bc78', {emissive: '#ffa350', emissiveIntensity: .76}),
    beet: paint('#a05c72'), suit: paint('#38415d'), lapel: paint('#5d597a'), skin: paint('#dc9d85'),
    hair: paint('#4f384c'), azure: paint('#619ab6'), blueEdge: paint('#52789a'), blue: paint('#213d57')
  };
  const random = seeded(328);
  sky(scene, random);
  planet(scene, m, random);
  desk(scene, m);
  deskObjects(scene, m);
  const figure = merchant(scene, m);
  const blue = makeChart(scene, m, false, state.bluePose);
  const gold = makeChart(scene, m, true, state.goldPose);
  const {ledger, draw} = makeLedger(scene, m);
  const pairs = makePairs(scene);
  let aligned = compare(blue, gold, pairs, false);
  let wasHolding = false;
  let closeTime = state.ledgerCorrected && !state.complete ? 0 : null;
  draw(Boolean(state.ledgerCorrected || state.complete));

  function instructions() {
    if (state.complete) return '更正后的账目已经写进手记';
    if (state.ledgerCorrected) return '听小王子和商人说完';
    if (aligned) return '重合的星点只数一次 · 去更正账本';
    if (!state.lastChart) return '把金色星图叠到蓝色星图上，找两张图都有的星';
    const active = state.lastChart === 'blue' ? blue : gold;
    const other = active === blue ? gold : blue;
    const title = active === blue ? '蓝色星图' : '金色星图';
    const farthest = pairs.reduce((furthest, pair) => pair.distance > furthest.distance ? pair : furthest);
    const distance = Math.hypot(blue.position.x - gold.position.x, blue.position.z - gold.position.z);
    if (distance > .08) return `${farthest.label}有两点还没重合 · 挪动${title}，靠近另一张图`;
    const angle = other.rotation.y - active.rotation.y;
    const direction = Math.atan2(Math.sin(angle), Math.cos(angle)) < 0 ? 'Q' : 'R';
    return `${farthest.label}有两点还没重合 · 拿起${title}按 ${direction} 转`;
  }

  function chartOptions(color, other) {
    const title = color === 'blue' ? '蓝色星图' : '金色星图';
    return {
      label: title,
      pickup: true,
      placementY: TABLE_Y,
      place(entry, pose) {
        const near = Math.hypot(pose.position.x - other.position.x, pose.position.z - other.position.z) < .155;
        const position = near ? other.position : pose.position;
        if (!canRest(position.x, position.z, pose.rotation)) {
          ctx.message('星图的角还伸在桌外。换到桌面宽些的地方吧。');
          return false;
        }
        entry.object.position.copy(position);
        entry.object.rotation.y = pose.rotation;
        state[`${color}Pose`] = [position.x, position.z, pose.rotation];
        state.lastChart = color;
        aligned = compare(blue, gold, pairs, false);
        ctx.objective(instructions());
        if (!state.ledgerCorrected && !state.complete) {
          ctx.sound(aligned ? 'chime' : 'glass');
          ctx.message(aligned
            ? `四对星点重合了。每对都是同一颗星，账本里该少记 ${SHARED.length} 次。`
            : '金环和蓝点标着同一颗星。两边牵着线的光点还没对上。');
        }
        return true;
      }
    };
  }

  const blueEntry = ctx.register(blue, chartOptions('blue', gold));
  const goldEntry = ctx.register(gold, chartOptions('gold', blue));
  ctx.register(figure.root, {
    label: '和商人说话',
    use() {
      ctx.message(state.ledgerCorrected || state.complete
        ? '商人捏着纸条。「这些可都是我的星星。」他把算盘拨回了第一格。'
        : '他没抬头。「东边六颗，西边七颗。一共十三颗，当然一颗也没错。」');
    }
  });
  ctx.register(ledger, {
    label: () => state.ledgerCorrected || state.complete ? '查看账本' : aligned ? '更正账本' : '核对账本',
    use() {
      if (state.ledgerCorrected || state.complete) {
        ctx.message(`账本写着 ${UNIQUE_COUNT} 颗。小王子想起自己的花和火山：「那些星星从你这里得到了什么？」`);
      } else if (!aligned) {
        ctx.message('两张图的星空有一部分重叠。先把金环和蓝点对到一起，再决定该数几次。');
      } else {
        state.ledgerCorrected = true;
        closeTime = 0;
        draw(true);
        ctx.save();
        ctx.sound('wood');
        ctx.objective(instructions());
        ctx.message(`商人把 ${RAW_COUNT} 改成 ${UNIQUE_COUNT}，折好纸条，又低头去拨算盘。`);
      }
    }
  });

  ctx.objective(instructions());
  return {
    spawn: new THREE.Vector3(0, 0, 3.66),
    yaw: 0,
    pitch: -.14,
    radius: RADIUS,
    canWalk(point) {
      const desk = Math.abs(point.x) < DESK_X + .13 && point.z > DESK_BACK - .13 && point.z < DESK_FRONT + .17;
      const chair = Math.hypot(point.x - figure.root.position.x, point.z - figure.root.position.z) < .54;
      return !desk && !chair;
    },
    update(dt, elapsed) {
      const held = ctx.held() === blueEntry || ctx.held() === goldEntry;
      if (held !== wasHolding) {
        compare(blue, gold, pairs, held);
        wasHolding = held;
      }
      for (const pair of pairs) {
        pair.ring.material.opacity = .62 + .23 * Math.sin(elapsed * 3.2);
      }
      figure.head.rotation.x = .12 + .056 * Math.sin(elapsed * 2.32);
      figure.head.rotation.y = .12 * Math.sin(elapsed * 1.21);
      if (closeTime !== null) {
        const before = closeTime;
        closeTime += dt;
        if (before < 1.15 && closeTime >= 1.15) {
          ctx.message('小王子想起自己的花和火山。「那些星星从你这里得到了什么？」');
        }
        if (closeTime >= 4.20) {
          closeTime = null;
          ctx.complete();
          ctx.objective(instructions());
        }
      }
    }
  };
}
