import * as THREE from 'three';

const TIMES = ['18:30', '18:45', '19:00', '19:15'];
const SUNSET_INDEX = 2;
const SUNSET_TIME = TIMES[SUNSET_INDEX];
const SUNSET_LENGTH = 9.6;
const SUN_DIRECTION = new THREE.Vector3(-.44, 0, -.898).normalize();
const KING_Z = -.74;

function matte(color, options = {}) {
  return new THREE.MeshStandardMaterial({color, roughness: .91, flatShading: true, ...options});
}

function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(x, y, z);
  object.castShadow = true;
  object.receiveShadow = true;
  parent.add(object);
  return object;
}

function box(parent, material, w, h, d, x, y, z) {
  return mesh(parent, new THREE.BoxGeometry(w, h, d), material, x, y, z);
}

function round(parent, material, radius, height, sides, x, y, z) {
  return mesh(parent, new THREE.CylinderGeometry(radius, radius, height, sides), material, x, y, z);
}

function sphere(parent, material, radius, x, y, z) {
  return mesh(parent, new THREE.IcosahedronGeometry(radius, 1), material, x, y, z);
}

function group(parent, x = 0, y = 0, z = 0) {
  const object = new THREE.Group();
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}

function inscription(parent, lines, width, height, x, y, z, options = {}) {
  const {angle = 0, paper = '#292238', ink = '#ffe2ad'} = options;
  const canvas = document.createElement('canvas');
  canvas.width = 440;
  canvas.height = Math.round(canvas.width * height / width);
  const brush = canvas.getContext('2d');
  brush.fillStyle = paper;
  brush.fillRect(0, 0, canvas.width, canvas.height);
  brush.strokeStyle = ink;
  brush.lineWidth = 2.4;
  brush.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);
  brush.textAlign = 'center';
  brush.textBaseline = 'middle';
  brush.fillStyle = ink;
  const line = canvas.height / (lines.length + .45);
  for (const [i, label] of lines.entries()) {
    brush.font = '700 ' + line * .72 + 'px "Microsoft YaHei", Arial, sans-serif';
    brush.fillText(label, canvas.width / 2, line * (i + .74), canvas.width - 32);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const sign = mesh(parent, new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({map: texture, toneMapped: false}), x, y, z);
  sign.rotation.y = angle;
  sign.castShadow = false;
  sign.receiveShadow = false;
  return sign;
}

function terrain(scene, stone, gold) {
  let seed = 325;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const shades = ['#8a7185', '#93798b', '#a68896', '#7b6b83', '#a18a9b', '#887592'].map(color => new THREE.Color(color));
  const height = [0, 0, 0, -.06, -.43, -1.76, -3.45, -4.18];
  const radii = [.025, 1.8, 3.8, 5.95, 7.15, 6.62, 4.74, .07];
  const sides = 34;
  const rings = radii.map((radius, row) => Array.from({length: sides}, (_, i) => {
    const a = (i + .4 * (row % 2)) * Math.PI * 2 / sides;
    const r = radius * (1 + .065 * (random() - .5));
    return [Math.sin(a) * r, height[row] * (1 + .21 * random()), Math.cos(a) * r];
  }));
  const positions = [];
  const colors = [];
  function triangle(points, band) {
    positions.push(...points.flat());
    const color = shades[Math.floor(random() * shades.length)].clone();
    if (band >= 3) color.multiplyScalar(.86);
    for (const point of points) colors.push(color.r, color.g, color.b);
  }
  for (let ring = 0; ring < rings.length - 1; ring++) {
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides;
      const inner = rings[ring];
      const outer = rings[ring + 1];
      triangle([inner[i], outer[i], outer[next]], ring);
      triangle([inner[i], outer[next], inner[next]], ring);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  mesh(scene, geometry, matte(0xffffff, {vertexColors: true, side: THREE.DoubleSide})).castShadow = false;

  const stoneGeometry = new THREE.IcosahedronGeometry(.22, 0);
  for (let i = 0; i < 45; i++) {
    const angle = (i + random()) / 45 * Math.PI * 2;
    const radius = 4.55 + random() * 2.28;
    const rock = mesh(scene, stoneGeometry, stone,
      Math.sin(angle) * radius, radius > 6.1 ? -.14 : .01, Math.cos(angle) * radius);
    const size = .55 + random() * 1.75;
    rock.scale.set(size * 1.5, size * .43, size);
    rock.rotation.y = angle;
  }

  const plant = matte('#6d777b');
  const blossom = matte('#d8a292');
  for (const [x, z] of [[-3.9, 1.7], [-4.6, -.9], [-2, 4.55], [1.1, 4.6], [4.15, 1.26], [3.3, -3.9], [-1.6, -4.5]]) {
    for (let stem = 0; stem < 3; stem++) {
      const h = .09 + random() * .18;
      const offset = stem * .095;
      round(scene, plant, .012, h, 4, x + offset, h / 2, z);
      sphere(scene, blossom, .038, x + offset, h, z);
    }
  }

  for (const [x, z] of [[.7, 3.9], [1.24, 3.72], [1.75, 3.46], [2.26, 3.18],
    [2.78, 2.78], [3.16, 2.31], [3.46, 1.81], [3.57, 1.29], [3.65, .73],
    [3.65, .16], [3.62, -.39], [3.57, -.95], [3.51, -1.52], [3.47, -2.07],
    [3.40, -2.63], [3.18, -3.12]]) {
    const tile = round(scene, stone, .177, .035, 7, x, .002, z);
    tile.scale.x = 1.28;
    tile.rotation.y = random() * Math.PI;
    const inlay = box(scene, gold, .094, .009, .033, x, .022, z);
    inlay.rotation.y = -.36 - z * .175;
  }
}

function throne(scene, material) {
  const {gold, brass, wood, silk, cream, walnut, skin, shadow, beard, rock} = material;
  const base = group(scene, 0, 0, KING_Z);
  round(base, rock, 1.40, .145, 12, 0, .065, .08);
  round(base, brass, 1.27, .034, 12, 0, .14, .08);
  round(base, wood, 1.20, .125, 12, 0, .17, .08);
  box(base, rock, 1.32, .085, .43, 0, .043, 1.13);
  box(base, wood, 1.30, .42, .77, 0, .45, -.15);
  box(base, gold, 1.39, .045, .85, 0, .659, -.13);
  box(base, silk, 1.10, .14, .74, 0, .72, -.09);
  box(base, walnut, 1.42, 1.80, .25, 0, 1.41, -.52);
  box(base, gold, 1.25, 1.63, .07, 0, 1.45, -.36);
  box(base, silk, 1.15, 1.50, .067, 0, 1.45, -.303);
  sphere(base, gold, .22, 0, 2.35, -.43).scale.set(1.38, 1.1, .60);
  for (const x of [-.67, .67]) {
    round(base, walnut, .067, 1.85, 6, x, 1.44, -.36);
    sphere(base, gold, .105, x, 2.40, -.36);
    round(base, wood, .064, .42, 6, x, .79, .22);
    box(base, brass, .135, .080, .71, x, 1.003, -.03);
    sphere(base, gold, .10, x, 1.045, .316);
  }

  const cloakRows = [
    [0, .53, 1.58, -.14],
    [-.10, .92, 1.31, -.36],
    [-.24, 1.20, .92, -.64],
    [-.41, 1.51, .61, -.90],
    [-.66, 1.76, .32, -1.20],
    [-.84, 1.90, .12, -1.66],
    [-1.03, 2.12, .044, -2.08]
  ];
  const cloth = [];
  const shades = [];
  const trim = [];
  const tint = new THREE.Color();
  const folds = 18;
  const points = cloakRows.map(([x, width, y, z], row) => Array.from({length: folds + 1}, (_, i) => {
    const u = i / folds;
    const wave = Math.sin(u * Math.PI * 7 + row * .07);
    return [
      x + width * (u * 2 - 1),
      y + wave * Math.min(y * .53, .14) + (2 * u - 1) ** 2 * Math.min(y * .38, .17),
      z - .26 * (1 - (2 * u - 1) ** 2) + wave * .074 - (1 - u) * row * .034
    ];
  }));
  function fabric(a, b, c, column) {
    cloth.push(...a, ...b, ...c);
    tint.set(column < 2 || column > folds - 3 ? '#b47482' : '#742e61')
      .multiplyScalar(.75 + .24 * Math.sin(column * 1.21 + a[2]) ** 2);
    for (const point of [a, b, c]) shades.push(tint.r, tint.g, tint.b);
  }
  for (let row = 1; row < points.length; row++) {
    for (let i = 0; i < folds; i++) {
      fabric(points[row - 1][i], points[row][i], points[row][i + 1], i);
      fabric(points[row - 1][i], points[row][i + 1], points[row - 1][i + 1], i);
    }
  }
  for (let i = 0; i < folds; i++) {
    const a = points.at(-1)[i];
    const b = points.at(-1)[i + 1];
    const c = [a[0], a[1] + .018, a[2] + .096];
    const d = [b[0], b[1] + .018, b[2] + .096];
    trim.push(...a, ...b, ...c, ...c, ...b, ...d);
  }
  const clothGeometry = new THREE.BufferGeometry();
  clothGeometry.setAttribute('position', new THREE.Float32BufferAttribute(cloth, 3));
  clothGeometry.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3));
  clothGeometry.computeVertexNormals();
  mesh(base, clothGeometry, matte(0xffffff, {vertexColors: true, side: THREE.DoubleSide}));
  const trimGeometry = new THREE.BufferGeometry();
  trimGeometry.setAttribute('position', new THREE.Float32BufferAttribute(trim, 3));
  trimGeometry.computeVertexNormals();
  mesh(base, trimGeometry, matte('#e8bb9c', {side: THREE.DoubleSide}));

  const king = group(base, 0, 0, .09);
  for (const x of [-.235, .235]) {
    sphere(king, walnut, .16, x, .286, .35).scale.set(.83, .53, 1.30);
    box(king, silk, .28, .53, .29, x, .534, .22).rotation.x = -.23;
  }
  sphere(king, silk, .49, 0, 1.074, -.03).scale.set(1.11, .81, .72);
  sphere(king, cream, .275, 0, 1.36, .075).scale.set(1.54, .44, .69);
  sphere(king, gold, .059, 0, 1.251, .317);
  const head = group(king, 0, 1.66, .12);
  sphere(head, skin, .27, 0, 0, 0).scale.set(.9, 1, .86);
  sphere(head, beard, .23, 0, -.155, .109).scale.set(.92, .88, .62);
  for (const x of [-.125, .125]) {
    sphere(head, beard, .092, x, -.06, .185).scale.set(1, .35, .57);
    sphere(head, shadow, .024, x * .86, .037, .208);
    const brow = box(head, beard, .076, .021, .026, x * .89, .082, .19);
    brow.rotation.z = x * .95;
  }
  sphere(head, skin, .065, 0, -.024, .242).scale.set(.78, 1.05, .87);
  round(head, brass, .244, .067, 10, 0, .222, 0);
  for (let point = 0; point < 8; point++) {
    const angle = point * Math.PI / 4;
    const tip = mesh(head, new THREE.ConeGeometry(.076, .194, 3), gold,
      Math.sin(angle) * .214, .31, Math.cos(angle) * .214);
    tip.rotation.y = angle;
  }
  sphere(head, silk, .038, 0, .255, .247);

  const left = group(king, -.389, 1.23, -.026);
  box(left, silk, .198, .37, .20, -.078, -.12, .070).rotation.z = -.44;
  sphere(left, skin, .088, -.173, -.288, .17);
  const scepterArm = group(king, .383, 1.24, .035);
  box(scepterArm, silk, .20, .372, .226, .072, -.124, .02).rotation.z = .39;
  sphere(scepterArm, skin, .084, .139, -.288, .132);
  round(scepterArm, gold, .025, .645, 7, .15, -.074, .161).rotation.z = -.17;
  sphere(scepterArm, brass, .105, .199, .248, .164);
  sphere(scepterArm, gold, .057, .199, .343, .164);

  const hit = box(base, new THREE.MeshBasicMaterial({transparent: true, opacity: 0, depthWrite: false}),
    .73, 1.51, .36, 0, 1.39, .20);
  hit.castShadow = false;
  hit.receiveShadow = false;
  return {head, scepterArm, hit};
}

function calendar(scene, material) {
  const {gold, brass, wood, walnut, cream} = material;
  const base = group(scene, 2.56, 0, .83);
  box(base, wood, 1.36, .09, .55, 0, .15, 0);
  for (const x of [-.57, .57]) {
    box(base, walnut, .092, .99, .11, x, .54, -.16).rotation.x = -.16;
    box(base, walnut, .092, .75, .11, x, .39, .24).rotation.x = .24;
  }
  box(base, walnut, 1.39, 1.21, .105, 0, .99, -.016);
  box(base, brass, 1.33, 1.15, .048, 0, .99, .049);
  box(base, cream, 1.25, 1.09, .026, 0, .99, .079);

  inscription(base, ['皇家历 · 日落令'], 1.20, .185, 0, 1.405, .096,
    {paper: '#43304c'});
  const dial = round(base, wood, .343, .055, 28, 0, .905, .104);
  dial.rotation.x = Math.PI / 2;
  const inner = round(base, cream, .306, .061, 28, 0, .905, .119);
  inner.rotation.x = Math.PI / 2;

  const needle = group(base, 0, .905, .169);
  const stem = mesh(needle, new THREE.ConeGeometry(.025, .24, 4), brass, 0, .134, 0);
  stem.scale.z = .28;
  sphere(needle, gold, .041, 0, 0, 0).scale.z = .40;

  const tags = [];
  for (let i = 0; i < TIMES.length; i++) {
    const ang = i * Math.PI / 2;
    const x = Math.sin(ang) * .387;
    const y = .905 + Math.cos(ang) * .349;
    const tag = inscription(base, [TIMES[i]], .253, .119, x, y, .167,
      {paper: '#4b3650'});
    tags.push(tag);
  }

  const hit = box(base, new THREE.MeshBasicMaterial({transparent: true, opacity: 0, depthWrite: false}),
    1.32, 1.22, .145, 0, .995, .147);
  hit.castShadow = false;
  hit.receiveShadow = false;
  return {needle, tags, hit};
}

function sundial(scene, material) {
  const {gold, brass, wood, walnut, rock, cream} = material;
  const base = group(scene, 1.90, 0, -3.52);
  round(base, rock, .72, .12, 12, 0, .062, 0);
  round(base, wood, .62, .06, 12, 0, .125, 0);
  round(base, cream, .58, .041, 20, 0, .161, 0);
  const pin = mesh(base, new THREE.ConeGeometry(.105, .47, 4), brass, 0, .40, 0);
  pin.rotation.y = Math.PI * .25;
  const pathAngle = Math.atan2(-SUN_DIRECTION.x, -SUN_DIRECTION.z);
  for (let i = -3; i <= 3; i++) {
    const angle = pathAngle + i * .28;
    const x = Math.sin(angle) * .48;
    const z = Math.cos(angle) * .48;
    const tick = box(base, gold, .027, .013, .12, x, .186, z);
    tick.rotation.y = angle;
  }
  for (const offset of [-.035, .035]) {
    const x = Math.sin(pathAngle) * .55 + offset;
    const z = Math.cos(pathAngle) * .55;
    box(base, brass, .018, .017, .078, x, .199, z).rotation.y = pathAngle;
  }

  box(base, wood, .107, .53, .084, .16, .448, .61);
  box(base, wood, .107, .53, .084, .16, .448, 1.05);
  box(base, brass, .088, .378, .714, .21, .741, .83);
  const plaque = inscription(base, ['地平线 · 日落刻记', SUNSET_TIME], .692, .353, .26, .741, .83,
    {angle: Math.PI / 2, paper: '#382842'});
  const post = group(scene, 3.55, 0, -.80);
  box(post, walnut, .082, .66, .096, 0, .33, 0);
  inscription(post, ['沿金线测影'], .605, .176, 0, .635, .061, {paper: '#392638'});
  return plaque;
}

function atmosphere(scene) {
  const elevation = new THREE.Vector3(-.44, .21, -.898).normalize();
  const skyMaterial = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      direction: {value: elevation},
      dusk: {value: 0}
    },
    vertexShader: `
      varying vec3 ray;
      void main() {
        ray = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 ray;
      uniform vec3 direction;
      uniform float dusk;
      void main() {
        vec3 view = normalize(ray);
        float above = smoothstep(-0.07, 0.65, view.y);
        vec3 horizon = mix(vec3(0.83, 0.41, 0.31), vec3(0.10, 0.049, 0.105), dusk);
        vec3 high = mix(vec3(0.27, 0.23, 0.44), vec3(0.023, 0.028, 0.094), dusk);
        vec3 col = mix(horizon, high, above);
        float alignment = max(0.0, dot(view, direction));
        float lower = smoothstep(-0.25, -0.013, view.y);
        float rim = pow(alignment, 18.0) * lower * (1.0 - dusk);
        float halo = pow(alignment, 92.0) * lower * (1.0 - dusk);
        float cloud = sin(view.y * 59.0 + sin(view.x * 8.0) * 2.0)
                    * sin(view.y * 25.0 + sin(view.z * 11.0));
        col += vec3(0.20, 0.10, 0.13) * smoothstep(0.28, 0.88, cloud) * rim;
        col += vec3(0.44, 0.21, 0.065) * halo + vec3(0.13, 0.053, 0.03) * rim;
        float sun = smoothstep(0.99955, 0.99968, alignment) * smoothstep(-0.026, -0.019, view.y);
        col = mix(col, vec3(2.0, 1.1, 0.49), sun * (1.0 - dusk));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const sky = mesh(scene, new THREE.SphereGeometry(81, 38, 22), skyMaterial);
  sky.castShadow = false;
  sky.receiveShadow = false;
  sky.renderOrder = -10;

  const stars = [];
  for (let i = 1; i < 240; i++) {
    const latitude = .029 + .92 * ((i * .6793) % 1);
    const longitude = i * 2.39996;
    const radius = 65 * Math.sqrt(1 - latitude ** 2);
    stars.push(radius * Math.cos(longitude), 65 * latitude, radius * Math.sin(longitude));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(stars, 3));
  const starMaterial = new THREE.PointsMaterial({color: 0xffddc0, size: .11, transparent: true, opacity: .16, depthWrite: false});
  scene.add(new THREE.Points(geometry, starMaterial));

  const ambient = new THREE.HemisphereLight(0xffd6ca, 0x7b6389, 1.58);
  const sunlight = new THREE.DirectionalLight(0xffbf7c, 2.35);
  sunlight.castShadow = true;
  sunlight.shadow.mapSize.set(1024, 1024);
  sunlight.shadow.camera.left = sunlight.shadow.camera.bottom = -7;
  sunlight.shadow.camera.right = sunlight.shadow.camera.top = 7;
  sunlight.shadow.camera.near = 1;
  sunlight.shadow.camera.far = 35;
  sunlight.shadow.normalBias = .018;
  const moonlight = new THREE.DirectionalLight(0xa4c1ff, .15);
  moonlight.position.set(1, 3, 6);
  scene.add(ambient, sunlight, moonlight);
  return {
    set(phase) {
      const dim = THREE.MathUtils.smoothstep(phase, .36, 1);
      const height = .21 - .313 * THREE.MathUtils.smoothstep(phase, .06, .89);
      elevation.set(SUN_DIRECTION.x, height, SUN_DIRECTION.z).normalize();
      skyMaterial.uniforms.dusk.value = dim;
      sunlight.position.set(SUN_DIRECTION.x * 17, Math.max(.036, height) * 17, SUN_DIRECTION.z * 17);
      sunlight.intensity = 2.35 * (1 - dim);
      ambient.intensity = 1.58 - dim * .49;
      moonlight.intensity = .15 + dim * .95;
      starMaterial.opacity = .16 + dim * .64;
    }
  };
}

export function createKing(ctx) {
  const {scene, state, camera} = ctx;
  const material = {
    rock: matte('#947a91'), stone: matte('#b196a1'), gold: matte('#dbac6c'),
    brass: matte('#a96552'), wood: matte('#623853'), walnut: matte('#3f2742'),
    silk: matte('#903f70'), cream: matte('#eedabe'), skin: matte('#e1aa92'),
    beard: matte('#f8e1c6'), shadow: matte('#3b3045')
  };
  terrain(scene, material.stone, material.gold);
  const sky = atmosphere(scene);
  const king = throne(scene, material);
  const dial = calendar(scene, material);
  const plaque = sundial(scene, material);
  const savedIndex = state.dialIndex;
  let index = Number.isInteger(savedIndex) && savedIndex >= 0 && savedIndex < TIMES.length ? savedIndex : 0;
  let angle = -index * Math.PI / 2;
  let sunTime = null;
  let flourish = 0;
  let dim = state.complete ? 1 : 0;
  sky.set(dim);
  dial.needle.rotation.z = angle;

  function describe() {
    if (sunTime !== null) return '转向王座左边的天际，看这场日落';
    if (state.complete) return '日落已写入手记 · 可以再请国王重演';
    if (state.observed && index === SUNSET_INDEX) return '时辰对上了 · 回去请国王下令';
    if (state.observed) return '回到皇家历，把时辰盘拨到 ' + SUNSET_TIME;
    if (state.metKing) return '在王座周围找一找，确认日落的时辰';
    return '走近王座，请国王下一道日落令';
  }

  function updateDial() {
    for (const [i, tag] of dial.tags.entries()) tag.material.color.setHex(i === index ? 0xffe3a4 : 0xd1bfcc);
  }
  updateDial();
  ctx.objective(describe());

  ctx.register(king.hit, {
    label: () => state.complete ? '请国王重演日落' : '请国王下令',
    use() {
      if (sunTime !== null) {
        ctx.dialogue('国王：嘘，太阳正在往它该去的地方走。', '国王');
        return;
      }
      if (!state.complete && index !== SUNSET_INDEX) {
        state.metKing = true;
        ctx.save();
        flourish = 1.15;
        ctx.sound('wood');
        ctx.dialogue(index < SUNSET_INDEX
          ? '国王举起权杖。太阳一动不动。「刚才是彩排！皇家历归我，影子倒有自己的主意。」'
          : '国王敲了敲历页。「这个时辰，太阳早已回家。本王要下达它赶得上的命令。」', '国王');
        ctx.objective(describe());
        return;
      }
      sunTime = 0;
      flourish = 1.25;
      sky.set(0);
      ctx.sound('chime');
      ctx.dialogue('国王：「请面向王座左边。本王准许傍晚先走到地平线。」', '国王');
      ctx.objective(describe());
    }
  });

  ctx.register(dial.hit, {
    label: () => '旋转时辰盘 · ' + TIMES[index],
    use() {
      if (state.complete || sunTime !== null) {
        ctx.message('历页上的 ' + SUNSET_TIME + ' 已经留给这场日落。');
        return;
      }
      index = (index + 1) % TIMES.length;
      angle -= Math.PI / 2;
      state.dialIndex = index;
      updateDial();
      ctx.sound('click');
      ctx.save();
      ctx.message('时辰盘转到 ' + TIMES[index] + '。可以回到王座前试这道命令。');
      ctx.objective(describe());
    }
  });

  ctx.register(plaque, {
    label: '查看日落刻记',
    canTarget: () => camera.position.z < -1.94,
    use() {
      state.observed = true;
      ctx.save();
      ctx.sound('wood');
      ctx.clue('铜钉拉出长影。石旁的双刻线记着太阳碰到地平线的时辰：' + SUNSET_TIME + '。');
      ctx.objective(describe());
    }
  });

  return {
    spawn: new THREE.Vector3(0, 0, 4.62),
    yaw: 0,
    pitch: .014,
    radius: 5.92,
    canWalk(position) {
      const {x, z} = position;
      const dais = Math.hypot(x, z - KING_Z - .08) < 1.08;
      const calendarBase = Math.abs(x - 2.56) < .76 && Math.abs(z - .83) < .44;
      const drape = z < -1.27 && z > -2.31 && x > -2.78 && x < .91;
      const clockStone = Math.hypot(x - 1.90, z + 3.52) < .70;
      return !(dais || calendarBase || drape || clockStone);
    },
    update(dt, time) {
      dial.needle.rotation.z = THREE.MathUtils.damp(dial.needle.rotation.z, angle, 14, dt);
      flourish = Math.max(0, flourish - dt);
      king.scepterArm.rotation.x = -.76 * Math.sin(Math.min(1, flourish / 1.15) * Math.PI);
      king.scepterArm.rotation.z = -.09 + .06 * Math.sin(time * 1.8);
      king.head.rotation.z = Math.sin(time * 1.6) * .024;

      if (sunTime === null) return;
      const previous = sunTime;
      sunTime = Math.min(SUNSET_LENGTH, sunTime + dt);
      dim = sunTime / SUNSET_LENGTH;
      sky.set(dim);
      if (previous < 4.55 && sunTime >= 4.55) {
        flourish = 1.10;
        ctx.sound('wood');
        ctx.dialogue('国王：「时辰到了。我命令太阳，从容地落下！」', '国王');
      }
      if (sunTime >= SUNSET_LENGTH) {
        sunTime = null;
        ctx.complete();
        ctx.objective('日落已写入手记 · 可以再请国王重演');
        ctx.dialogue('国王抚平历页：「今晚的太阳，十分守时。」', '国王');
      }
    }
  };
}
