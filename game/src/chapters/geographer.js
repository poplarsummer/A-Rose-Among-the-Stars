import * as THREE from 'three';

const RADIUS = 12.4;
const TABLE_Y = .76;
const TRAY = new THREE.Vector3(.78, TABLE_Y, .43);
const ATLAS = new THREE.Vector3(-.57, TABLE_Y, .25);
const RIDGE_PROFILE = [
  [-1.40, .12], [-1.20, .41], [-.88, 1.12], [-.53, 1.12], [-.41, .63],
  [-.12, .59], [.31, .96], [.56, .85], [.82, .55], [1.19, .30], [1.40, .12]
];
const SAMPLES = [
  {x: -2.58, z: -5.46, color: '#9191aa', profile: [
    [-1.4, .12], [-1.16, .30], [-.8, .48], [-.22, .74], [.26, 1.04], [.60, .70], [1.10, .29], [1.40, .12]
  ]},
  {x: 0, z: -5.90, color: '#688e8e', profile: RIDGE_PROFILE, matches: true},
  {x: 2.84, z: -5.47, color: '#a795a2', profile: [
    [-1.4, .12], [-1.0, .41], [-.80, .69], [-.46, .83], [-.09, .93], [.51, .93], [.94, .47], [1.40, .12]
  ]}
];

function paint(color, options = {}) {
  return new THREE.MeshStandardMaterial({color, roughness: .9, flatShading: true, ...options});
}

function add(parent, geometry, material, x = 0, y = 0, z = 0, shadow = true) {
  const item = new THREE.Mesh(geometry, material);
  item.position.set(x, y, z);
  item.castShadow = shadow;
  item.receiveShadow = shadow;
  parent.add(item);
  return item;
}

function group(parent, x = 0, y = 0, z = 0) {
  const item = new THREE.Group();
  item.position.set(x, y, z);
  parent.add(item);
  return item;
}

function box(parent, material, w, h, d, x, y, z, shadow = true) {
  return add(parent, new THREE.BoxGeometry(w, h, d), material, x, y, z, shadow);
}

function ring(parent, material, radius, width, x, y, z) {
  const item = add(parent, new THREE.RingGeometry(radius - width, radius, 24), material, x, y, z, false);
  item.rotation.x = -Math.PI / 2;
  return item;
}

function stone(parent, material, size, x, y, z, detail = 0) {
  return add(parent, new THREE.IcosahedronGeometry(size, detail), material, x, y, z);
}

function seeded() {
  let value = 330;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function sky(scene, random) {
  const colors = {
    zenith: {value: new THREE.Color('#8798bc')},
    haze: {value: new THREE.Color('#e1cec5')},
    ground: {value: new THREE.Color('#786e9b')}
  };
  add(scene, new THREE.SphereGeometry(93, 32, 20), new THREE.ShaderMaterial({
    uniforms: colors,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec3 direction;
      uniform vec3 zenith, haze, ground;
      void main() {
        float horizon = smoothstep(-0.51, 0.04, direction.y);
        float overhead = smoothstep(0.02, 0.70, direction.y);
        vec3 color = mix(mix(ground, haze, horizon), zenith, overhead);
        float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233))) * 43758.5453);
        gl_FragColor = vec4(color + (grain - .5) * .018, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }), 0, 0, 0, false);
  const points = [];
  for (let i = 0; i < 115; i++) {
    const angle = random() * Math.PI * 2;
    const pitch = .13 + random() * 1.33;
    points.push(Math.sin(angle) * Math.cos(pitch) * 63, Math.sin(pitch) * 63,
      Math.cos(angle) * Math.cos(pitch) * 63);
  }
  const stars = new THREE.BufferGeometry();
  stars.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  scene.add(new THREE.Points(stars, new THREE.PointsMaterial({
    color: '#fff3e2', size: .12, transparent: true, opacity: .74, depthWrite: false
  })));
  const ambient = new THREE.HemisphereLight('#e2e9f3', '#807086', 1.62);
  const sun = new THREE.DirectionalLight('#ffe1b4', 2.00);
  sun.position.set(-8.0, 11.0, 5.0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {left: -15, right: 15, top: 15, bottom: -15, near: .5, far: 40});
  sun.shadow.bias = -.0004;
  sun.shadow.normalBias = .025;
  scene.add(ambient, sun);
}

function landscape(scene, m, random) {
  const rockColors = ['#9da8a4', '#a9b5b0', '#8fa0a1', '#a1a8aa', '#84999e', '#9ba6a3'];
  const sideColors = ['#747f91', '#808b96', '#74788e', '#8c929e', '#8c929c'];
  const positions = [];
  const colors = [];
  const sides = 40;
  const radii = [0, 2.3, 4.2, 6.5, 8.8, 10.5, RADIUS - .4, RADIUS + .43, RADIUS - .7, 6.6, .28];
  const heights = [0, 0, 0, 0, 0, -.01, -.04, -.35, -1.75, -4.0, -4.8];
  const rows = radii.map((radius, index) => Array.from({length: sides}, (_, i) => {
    const a = Math.PI * 2 / sides * (i + .45 * (index % 2));
    const r = radius * (1 + (random() - .5) * .068);
    return [Math.cos(a) * r, heights[index], Math.sin(a) * r];
  }));
  function triangle(a, b, c, tone) {
    positions.push(...a, ...b, ...c);
    const col = new THREE.Color(tone);
    colors.push(col.r, col.g, col.b, col.r, col.g, col.b, col.r, col.g, col.b);
  }
  for (let j = 1; j < rows.length; j++) {
    const palette = j < 7 ? rockColors : sideColors;
    for (let i = 0; i < sides; i++) {
      const n = (i + 1) % sides;
      const tone = () => palette[Math.floor(random() * palette.length)];
      triangle(rows[j - 1][i], rows[j][n], rows[j][i], tone());
      if (j > 1) triangle(rows[j - 1][i], rows[j - 1][n], rows[j][n], tone());
    }
  }
  const terrain = new THREE.BufferGeometry();
  terrain.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  terrain.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  terrain.computeVertexNormals();
  add(scene, terrain, paint('#ffffff', {vertexColors: true, side: THREE.DoubleSide}), 0, 0, 0);

  for (let i = 0; i < 90; i++) {
    const angle = random() * Math.PI * 2;
    const radius = 3.2 + Math.sqrt(random()) * 8.5;
    const x = Math.sin(angle) * radius;
    const z = Math.cos(angle) * radius;
    if (Math.abs(x) < 3.8 && z < 4.8 && z > -8.4) continue;
    const size = .06 + random() * .20;
    const item = stone(scene, i % 3 === 0 ? m.mineral : m.gravel, size, x, size * .18, z);
    item.scale.set(1.15, .47, .81);
    item.rotation.y = angle;
  }

  for (let i = 0; i < 13; i++) {
    const z = 2.22 - i * .57;
    const x = 2.46 + .11 * Math.sin(i * .7);
    const tile = stone(scene, m.path, .18 + random() * .10, x, .009, z);
    tile.scale.set(.98, .13, .59);
    tile.rotation.y = i * .68;
  }

  for (const [x, z] of [[-5.8, 1.83], [4.9, .42], [-4.65, -3.35], [5.0, -5.55], [7.35, -2.8], [-5.1, -7.95]]) {
    for (let i = 0; i < 4; i++) {
      const height = .22 + random() * .39;
      const xx = x + (random() - .5) * .53;
      const zz = z + (random() - .5) * .43;
      const blade = add(scene, new THREE.CylinderGeometry(.016, .022, height, 5), m.stem, xx, height / 2, zz);
      blade.rotation.z = (random() - .5) * .45;
      stone(scene, i % 2 ? m.bloom : m.gravel, .069, xx, height, zz).scale.set(.60, 1.48, .62);
    }
  }

  for (const [x, z, h] of [[-6.2, -7.0, .72], [5.5, -7.7, .90], [7.0, 4.5, .64], [-6.7, 5.1, .7]]) {
    stone(scene, m.gravel, .96, x, .30, z).scale.set(1.35, h, .71);
    stone(scene, m.mineral, .77, x + .73, .21, z + .49).scale.set(.91, h * .72, .87);
  }
}

function silhouette(parent, material, profile, width, height, depth, x, y, z) {
  const shape = new THREE.Shape();
  shape.moveTo(profile[0][0] * width, 0);
  for (const [px, py] of profile) shape.lineTo(px * width, py * height);
  shape.lineTo(profile[profile.length - 1][0] * width, 0);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {depth, bevelEnabled: false, steps: 1});
  geometry.translate(0, 0, -depth / 2);
  return add(parent, geometry, material, x, y, z);
}

function ridge(scene, m) {
  const base = group(scene, 0, 0, -8.65);
  silhouette(base, m.ridge, RIDGE_PROFILE, 2.33, 1.99, 1.72, 0, 0, 0);
  silhouette(base, m.ridgeShade, RIDGE_PROFILE, 2.55, 1.39, 1.15, -.12, 0, -.91);
  silhouette(base, m.ridgeLight, RIDGE_PROFILE, 2.27, .36, .31, 0, 0, .81);
  for (const [x, tilt] of [[-1.44, .11], [-.31, -.17], [1.43, .15], [2.26, .32]]) {
    box(base, m.ridgeShade, .036, .61, .008, x, .48, .867).rotation.z = tilt;
  }
  return base;
}

function fieldSpecimen(scene, m, spec) {
  const platform = group(scene, spec.x, 0, spec.z);
  const footing = add(platform, new THREE.CylinderGeometry(.47, .55, .20, 6), m.mineral, 0, .10, 0);
  footing.rotation.y = Math.PI / 6;
  const column = add(platform, new THREE.CylinderGeometry(.32, .38, .47, 6), m.ridgeShade, 0, .44, 0);
  column.rotation.y = Math.PI / 6;
  const cap = add(platform, new THREE.CylinderGeometry(.44, .36, .12, 6), m.path, 0, .70, 0);
  cap.rotation.y = Math.PI / 6;
  ring(platform, new THREE.MeshBasicMaterial({color: '#dec9a2'}), .335, .012, 0, .764, 0);
  const sample = group(scene, spec.x, TABLE_Y, spec.z);
  const face = paint(spec.color);
  const edge = paint(spec.color, {roughness: .95});
  silhouette(sample, face, spec.profile, .233, .377, .32, 0, 0, 0);
  silhouette(sample, edge, spec.profile, .225, .080, .023, 0, 0, .158);
  return {sample, platform};
}

function readingTable(scene, m) {
  const desk = group(scene);
  box(desk, m.darkWood, 3.58, .13, 1.62, 0, .58, .11);
  box(desk, m.wood, 3.72, .12, 1.74, 0, .70, .11);
  box(desk, m.inlay, 3.50, .015, .045, 0, .756, .902);
  for (const x of [-1.57, 1.57]) {
    for (const z of [-.51, .75]) {
      box(desk, m.darkWood, .17, .61, .16, x, .32, z);
      box(desk, m.inlay, .185, .048, .179, x, .095, z);
    }
  }
  for (const x of [-1.34, 1.34]) {
    box(desk, m.darkWood, .53, .20, .062, x, .47, .927);
    box(desk, m.inlay, .12, .036, .066, x, .47, .964);
  }
  const support = group(desk, 1.28, TABLE_Y, -.37);
  add(support, new THREE.CylinderGeometry(.16, .19, .071, 12), m.inlay, 0, .038, 0);
  box(support, m.darkWood, .065, .19, .075, 0, .14, 0);
  const globe = group(support, 0, .47, 0);
  globe.rotation.z = -.31;
  stone(globe, m.globe, .25, 0, 0, 0, 1).scale.set(.98, 1.04, .96);
  for (const rotation of [0, Math.PI / 2]) {
    add(globe, new THREE.TorusGeometry(.297, .014, 6, 27), m.inlay, 0, 0, 0).rotation.y = rotation;
  }
  add(globe, new THREE.TorusGeometry(.325, .016, 6, 27), m.inlay, 0, 0, 0).rotation.x = Math.PI / 2;
  for (const [i, hue] of [m.rosewood, m.cloth, m.darkWood].entries()) {
    const sideBook = box(desk, hue, .55, .084, .41, -1.33, .803 + i * .08, -.37);
    sideBook.rotation.y = .12 - i * .11;
    box(sideBook, m.paper, .515, .052, .402, .017, 0, .001);
  }
  const tray = group(desk, ...TRAY);
  box(tray, m.darkWood, .77, .040, .58, 0, .020, 0);
  box(tray, m.tray, .68, .019, .49, 0, .043, 0);
  for (const x of [-.36, .36]) box(tray, m.inlay, .025, .028, .58, x, .05, 0);
  for (const z of [-.275, .275]) box(tray, m.inlay, .74, .028, .024, 0, .05, z);
  for (const x of [-.30, .30]) {
    for (const z of [-.21, .21]) stone(tray, m.inlay, .034, x, .062, z).scale.set(.69, .54, .69);
  }
  const pen = group(desk, -.58, TABLE_Y + .06, -.25);
  pen.rotation.y = -.32;
  box(pen, m.inlay, .026, .023, .46, 0, 0, .05);
  const point = add(pen, new THREE.ConeGeometry(.016, .070, 5), m.darkWood, 0, 0, -.22);
  point.rotation.x = -Math.PI / 2;
  return {desk, tray};
}

function atlas(scene, m) {
  const book = group(scene, ...ATLAS);
  box(book, m.rosewood, 1.62, .036, .93, 0, .018, 0);
  box(book, m.paper, 1.55, .026, .86, 0, .039, 0);
  const paper = document.createElement('canvas');
  paper.width = 1010;
  paper.height = 580;
  const pen = paper.getContext('2d');
  const texture = new THREE.CanvasTexture(paper);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const leaf = add(book, new THREE.PlaneGeometry(1.54, .855), new THREE.MeshBasicMaterial({
    map: texture, toneMapped: false
  }), 0, .055, 0, false);
  leaf.rotation.x = -Math.PI / 2;

  function draw(progress) {
    const gradient = pen.createLinearGradient(0, 0, 1010, 580);
    gradient.addColorStop(0, '#eadbb6');
    gradient.addColorStop(.46, '#f8eacc');
    gradient.addColorStop(.50, '#d5b98e');
    gradient.addColorStop(.54, '#f8eacc');
    gradient.addColorStop(1, '#e8d6af');
    pen.fillStyle = gradient;
    pen.fillRect(0, 0, 1010, 580);
    pen.fillStyle = '#98795b';
    pen.strokeStyle = '#bca480';
    pen.lineWidth = 3;
    pen.strokeRect(26, 24, 956, 527);
    pen.beginPath();
    pen.moveTo(504, 25);
    pen.lineTo(504, 554);
    pen.stroke();
    pen.font = '700 40px "Microsoft YaHei", sans-serif';
    pen.fillText('岩脊查勘稿', 60, 87);
    pen.font = '28px "Microsoft YaHei", sans-serif';
    pen.fillText('南面所见', 60, 133);
    pen.fillText(progress >= 1 ? '岩样已核验' : '暂记 · 铅笔', 565, 97);

    pen.lineWidth = 2;
    pen.strokeStyle = '#c6b292';
    for (let i = 0; i < 4; i++) {
      const yy = 191 + i * 83;
      pen.beginPath();
      pen.moveTo(58, yy);
      pen.lineTo(450, yy);
      pen.moveTo(565, yy);
      pen.lineTo(944, yy);
      pen.stroke();
    }

    function curve() {
      pen.beginPath();
      for (const [i, [x, y]] of RIDGE_PROFILE.entries()) {
        (i ? pen.lineTo : pen.moveTo).call(pen, 255 + x * 137, 464 - y * 238);
      }
      pen.stroke();
    }
    pen.lineJoin = 'round';
    pen.lineCap = 'round';
    pen.lineWidth = 6;
    pen.strokeStyle = '#a9988b';
    pen.setLineDash([16, 12]);
    curve();
    pen.setLineDash([]);
    pen.save();
    pen.beginPath();
    pen.rect(54, 150, 405 * progress, 343);
    pen.clip();
    pen.lineWidth = 10;
    pen.strokeStyle = '#4a5a64';
    curve();
    pen.restore();
    if (progress >= 1) {
      pen.font = '32px "Microsoft YaHei", sans-serif';
      pen.fillStyle = '#4a5a64';
      pen.fillText('高台 · 缺口 · 尖峰', 566, 233);
      pen.fillText('记录：仍可重访', 567, 319);
      pen.fillStyle = '#a56f66';
      pen.fillText('花', 569, 412);
      pen.strokeStyle = '#a56f66';
      pen.lineWidth = 3;
      pen.beginPath();
      pen.moveTo(562, 399);
      pen.lineTo(614, 399);
      pen.stroke();
    }
    texture.needsUpdate = true;
  }

  return {book, draw};
}

function geographer(scene, m) {
  const root = group(scene, 0, 0, -1.45);
  box(root, m.darkWood, .62, .58, .14, 0, .95, -.24);
  box(root, m.wood, .67, .11, .49, 0, .52, -.04);
  for (const x of [-.239, .239]) {
    for (const z of [-.22, .19]) box(root, m.darkWood, .075, .52, .077, x, .264, z);
    const leg = box(root, m.cloth, .16, .48, .17, x * .62, .34, .21);
    leg.rotation.x = -.27;
    box(root, m.darkWood, .18, .10, .31, x * .64, .10, .29);
  }
  const waist = group(root, 0, .58, 0);
  stone(waist, m.cloth, .39, 0, .36, 0, 1).scale.set(.94, 1.18, .72);
  const fold = stone(waist, m.scaffold, .28, 0, .39, .158, 0);
  fold.scale.set(.60, 1.12, .47);
  box(waist, m.paper, .054, .23, .041, 0, .50, .258).rotation.z = -.10;
  for (const side of [-1, 1]) {
    const arm = group(waist, .285 * side, .525, -.05);
    arm.rotation.z = -.21 * side;
    box(arm, m.cloth, .12, .265, .14, .066 * side, -.108, .03);
    box(arm, m.scaffold, .115, .127, .14, .087 * side, -.235, .091);
    stone(arm, m.skin, .076, .084 * side, -.302, .116).scale.y = .74;
  }
  const head = group(waist, 0, .736, .056);
  stone(head, m.skin, .249, 0, .215, 0, 1).scale.set(.93, 1.12, .94);
  stone(head, m.hair, .235, 0, .315, -.055, 1).scale.set(.98, .67, .98);
  stone(head, m.skin, .112, 0, .202, .229).scale.set(.61, .71, .92);
  for (const x of [-.093, .093]) {
    add(head, new THREE.TorusGeometry(.078, .011, 6, 18), m.inlay, x, .265, .218);
    stone(head, m.darkWood, .025, x, .262, .229).scale.y = 1.28;
  }
  box(head, m.inlay, .054, .014, .013, 0, .272, .21);
  stone(head, m.hair, .091, 0, .104, .205).scale.set(1.7, .40, .51);
  return {root, waist, head};
}

export function createGeographer(ctx) {
  const {scene, state} = ctx;
  const random = seeded();
  const m = {
    gravel: paint('#8a969c'), mineral: paint('#7c888d'), path: paint('#c4b9a1'),
    ridge: paint('#63828a'), ridgeShade: paint('#55707f'), ridgeLight: paint('#789297'),
    stem: paint('#827a86'), bloom: paint('#caa8a4'), inlay: paint('#c29d69'),
    wood: paint('#966f61'), darkWood: paint('#5b4850'), rosewood: paint('#8b6465'),
    cloth: paint('#5d7180'), scaffold: paint('#899699'), paper: paint('#eddbb1'),
    globe: paint('#789dad'), tray: paint('#b4ac90'), skin: paint('#d7ab91'), hair: paint('#6e646d')
  };
  sky(scene, random);
  landscape(scene, m, random);
  const outcrop = ridge(scene, m);
  const {tray} = readingTable(scene, m);
  const volume = atlas(scene, m);
  const person = geographer(scene, m);
  const petal = stone(scene, paint('#c8858c', {side: THREE.DoubleSide}), .092, 0, 0, 0, 1);
  petal.scale.set(1.17, .113, .77);
  petal.visible = false;

  let writing = state.verified ? (state.readInk || state.complete ? 2.65 : 0) : null;
  let inkFrame = -1;
  let petalStart = null;

  function objective() {
    if (state.complete) return '查勘记录已写入手记';
    if (state.readInk) return '问问下一站';
    if (writing !== null && writing >= 2.65) return '看看墨线旁的新记录';
    if (state.verified) return '等巨册的墨线干一干';
    return '核对巨册和岩脊';
  }

  function sayNext() {
    ctx.dialogue('地理学家推来一张图。「沿这里去地球。」小王子在手记里补了一句：还想再见到那朵花。', '地理学家');
  }

  function renderInk() {
    const frame = Math.floor(16 * THREE.MathUtils.clamp((writing ?? 0) / 2.25, 0, 1));
    if (inkFrame === frame) return;
    inkFrame = frame;
    volume.draw(frame / 16);
  }

  const trayEntry = ctx.register(tray, {
    label: '核验槽',
    use: () => ctx.clue(state.verified ? '样石已经留在巨册旁了。' : '槽底压着一道未填的样本编号。')
  });
  ctx.register(volume.book, {
    label: '读巨册',
    use() {
      if (writing === null) {
        ctx.clue('页上是一道南面的铅笔轮廓。旁边留出一处，等有人带回能核验的样石。');
      } else if (writing < 2.65) {
        ctx.clue('他沿着铅笔线慢慢描过去。');
      } else {
        if (!state.readInk) {
          state.readInk = true;
          ctx.save();
          ctx.objective(objective());
        }
        ctx.dialogue('一瓣花落在页边，又被风吹起。「石头下次还找得到。花可能等不到下一次查勘。」小王子想到自己的玫瑰。', '地理学家');
      }
    }
  });
  ctx.register(person.root, {
    label: '和地理学家说话',
    use() {
      if (state.readInk || state.complete) {
        sayNext();
        ctx.complete();
        ctx.objective(objective());
      } else if (state.verified) {
        ctx.dialogue('「先看清墨线，再把下一站记进你自己的手记。」', '地理学家');
      } else {
        ctx.dialogue('「探险者把证据带回来，我才敢用墨水。桌上那页，还是铅笔写的。」', '地理学家');
      }
    }
  });
  ctx.register(outcrop, {
    label: '查看岩脊',
    use: () => ctx.clue('从南边看，岩台平平地停了一截，折成缺口。再往右是一座尖峰。')
  });

  for (const spec of SAMPLES) {
    const {sample, platform} = fieldSpecimen(scene, m, spec);
    if (spec.matches && state.verified) sample.position.copy(TRAY).add(new THREE.Vector3(0, .060, 0));
    const home = ctx.register(platform, {
      label: '岩样座',
      use: () => ctx.clue('凿下的样石保留了露出地面的轮廓。')
    });
    ctx.register(sample, {
      label: '样石',
      pickup: true,
      placementY: TABLE_Y,
      canTarget: () => !spec.matches || !state.verified,
      place(entry, pose) {
        if (pose.target === home || Math.hypot(pose.position.x - spec.x, pose.position.z - spec.z) < .39) {
          entry.object.position.set(spec.x, TABLE_Y, spec.z);
          entry.object.rotation.y = pose.rotation;
          ctx.sound('wood');
          return true;
        }
        if (pose.target !== trayEntry && pose.position.distanceTo(TRAY) > .41) {
          ctx.message('样石在这里放不稳。岩样座和桌上的核验槽都有托边。');
          return false;
        }
        if (!spec.matches) {
          ctx.dialogue('他拿铅笔在页边比了比。「和查勘稿上的轮廓对不上。」', '地理学家');
          ctx.sound('click');
          return false;
        }
        entry.object.position.set(TRAY.x, TABLE_Y + .060, TRAY.z);
        entry.object.rotation.y = 0;
        state.verified = true;
        writing = 0;
        renderInk();
        ctx.save();
        ctx.sound('wood');
        ctx.objective(objective());
        ctx.clue('岩样的高台、缺口和尖峰对上了铅笔线。地理学家揭开墨水瓶。');
        return true;
      }
    });
  }

  renderInk();
  ctx.objective(objective());
  return {
    spawn: new THREE.Vector3(0, 0, 4.20),
    yaw: 0,
    pitch: -.065,
    radius: RADIUS,
    canWalk(point) {
      const desk = Math.abs(point.x) < 1.99 && point.z > -.89 && point.z < 1.10;
      const chair = Math.hypot(point.x, point.z + 1.45) < .69;
      const ridgeBody = Math.abs(point.x) < 3.52 && point.z < -7.57 && point.z > -10.57;
      const sampleBase = SAMPLES.some(spec => Math.hypot(point.x - spec.x, point.z - spec.z) < .60);
      return !desk && !chair && !ridgeBody && !sampleBase;
    },
    update(dt, elapsed) {
      person.head.rotation.y = Math.sin(elapsed * 1.32) * .061;
      person.waist.rotation.x = writing !== null && writing < 2.65 ? .105 + Math.sin(elapsed * 9.6) * .020 : .038;
      if (writing !== null && writing < 2.65) {
        writing = Math.min(2.65, writing + dt);
        renderInk();
        if (writing >= 2.65) {
          ctx.sound('glass');
          ctx.objective(objective());
          petalStart = elapsed;
        }
      }
      if (petalStart !== null) {
        const flight = elapsed - petalStart;
        petal.visible = flight < 7.4;
        if (flight < 1.7) {
          const t = flight / 1.7;
          petal.position.set(-1.84 + t * 1.76, 2.13 - 1.30 * t, .05 + Math.sin(t * Math.PI * 2) * .20);
          petal.rotation.set(t * 3.4, t * 2.5, Math.sin(t * Math.PI) * .73);
        } else if (flight < 6) {
          petal.position.set(-.08, .823, .05);
          petal.rotation.set(.13, .42, .05);
        } else if (flight < 7.4) {
          const t = (flight - 6) / 1.4;
          petal.position.set(-.08 + t * .86, .823 + Math.sin(t * Math.PI * .78) * .67, .05 - .36 * t);
          petal.rotation.set(t * 2.6, t * 2.9, t * .60);
        }
      }
    }
  };
}
