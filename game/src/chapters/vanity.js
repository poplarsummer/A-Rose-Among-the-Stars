import * as THREE from 'three';

const RADIUS = 6.27;
const STAGE_Z = -1.78;
const BOARD_START = new THREE.Vector3(2.78, 0, .84);
const STONE_SLOT = new THREE.Vector3(0, 0, .58);
const AUDIENCE = new THREE.Vector3(0, 0, 2.82);
const WINGS = [new THREE.Vector3(-2.18, 0, 1.48), new THREE.Vector3(2.18, 0, 1.48)];
const PANEL_EDGES = [[-1.03, -.185], [-.34, .065], [.34, .065], [1.03, -.185]];
const UP = new THREE.Vector3(0, 1, 0);

function paint(color, options = {}) {
  return new THREE.MeshStandardMaterial({color, roughness: .88, flatShading: true, ...options});
}

function group(parent, x = 0, y = 0, z = 0) {
  const object = new THREE.Group();
  object.position.set(x, y, z);
  parent.add(object);
  return object;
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

function disk(parent, material, radius, height, sides, x, y, z) {
  return mesh(parent, new THREE.CylinderGeometry(radius, radius, height, sides), material, x, y, z);
}

function gem(parent, material, radius, x, y, z, detail = 0) {
  return mesh(parent, new THREE.IcosahedronGeometry(radius, detail), material, x, y, z);
}

function ring(parent, material, radius, width, x, y, z) {
  const rim = mesh(parent, new THREE.TorusGeometry(radius, width, 5, 36), material, x, y, z);
  rim.rotation.x = -Math.PI / 2;
  return rim;
}

function seededRandom() {
  let seed = 326;
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function landscape(scene, palette, random) {
  const ground = new THREE.BufferGeometry();
  const positions = [];
  const colors = [];
  const strata = [[.001, 0], [1.9, 0], [3.8, 0], [5.45, -.025], [6.5, -.14], [7.3, -1.25], [6.06, -3.4], [3.95, -4.6]];
  const sides = 36;
  const layers = strata.map(([radius, y], level) => Array.from({length: sides}, (_, index) => {
    const angle = (index + (level % 2) * .5) * Math.PI * 2 / sides;
    const r = radius * (.967 + random() * .066);
    return [Math.cos(angle) * r, y, Math.sin(angle) * r];
  }));
  const upper = ['#bd969d', '#c49ba0', '#ae8798', '#bf8f99', '#ad8499', '#ccaaa9'];
  const lower = ['#806580', '#69556f', '#7d5b76', '#9f7587'];
  function triangle(a, b, c, tones) {
    positions.push(...a, ...b, ...c);
    const tone = new THREE.Color(tones[Math.floor(random() * tones.length)]);
    for (let i = 0; i < 3; i++) colors.push(tone.r, tone.g, tone.b);
  }
  for (let i = 0; i < layers.length - 1; i++) {
    for (let k = 0; k < sides; k++) {
      const j = (k + 1) % sides;
      const a = layers[i][k], b = layers[i][j], c = layers[i + 1][k], d = layers[i + 1][j];
      const tones = i < 4 ? upper : lower;
      triangle(a, b, c, tones);
      triangle(b, d, c, tones);
    }
  }
  ground.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  ground.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  ground.computeVertexNormals();
  mesh(scene, ground, paint(0xffffff, {vertexColors: true}));

  const rockGeo = new THREE.IcosahedronGeometry(.16, 0);
  for (let index = 0; index < 69; index++) {
    const angle = random() * Math.PI * 2;
    const radius = 4.8 + random() * 1.83;
    const rock = mesh(scene, rockGeo, index % 5 ? palette.stone : palette.sand,
      Math.cos(angle) * radius, -.003, Math.sin(angle) * radius);
    const s = .36 + random() * 1.18;
    rock.scale.set(s * 1.24, s * .42, s * .65);
    rock.rotation.y = angle * 1.2;
  }

  for (const [x, z] of [[-4.8, -1.6], [4.65, -1.55], [-4.38, .5], [4.48, .76]]) {
    const plant = group(scene, x, 0, z);
    for (let i = 0; i < 3; i++) {
      const stem = box(plant, palette.stalk, .033, .52 + random() * .23, .032, (i - 1) * .16, .26, .02 * i);
      stem.rotation.z = (i - 1) * -.28;
      gem(plant, palette.coral, .078, (i - 1) * .24, .54 + i * .035, .03 * i).scale.set(1.16, .65, .92);
    }
  }
}

function sky(scene, random) {
  const skybox = new THREE.Mesh(new THREE.SphereGeometry(48, 40, 22), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      zenith: {value: new THREE.Color('#343b75')},
      horizon: {value: new THREE.Color('#edb29b')},
      bottom: {value: new THREE.Color('#67618b')}
    },
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 zenith;
      uniform vec3 horizon;
      uniform vec3 bottom;
      varying vec3 direction;
      void main() {
        vec3 view = normalize(direction);
        vec3 pigment = mix(horizon, zenith, smoothstep(-0.035, 0.84, view.y));
        pigment = mix(pigment, bottom, smoothstep(0.0, 0.53, -view.y));
        float grain = fract(sin(dot(floor(gl_FragCoord.xy), vec2(43.39, 17.14))) * 2857.19);
        float striation = sin(view.y * 31.0 + 4.0 * sin(view.x * 2.7)) * 0.012;
        vec3 light = vec3(1.0, .52, .31) * pow(max(dot(view, normalize(vec3(-.65, .098, -.85))), 0.0), 20.0);
        gl_FragColor = vec4(pigment * (0.97 + grain * .06 + striation) + light * .11, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  skybox.renderOrder = -10;
  scene.add(skybox);
  const stars = [];
  for (let i = 0; i < 165; i++) {
    const spin = random() * Math.PI * 2;
    const y = .10 + random() * .88;
    const r = Math.sqrt(1 - y * y) * 42;
    stars.push(Math.cos(spin) * r, y * 42, Math.sin(spin) * r);
  }
  const starField = new THREE.BufferGeometry();
  starField.setAttribute('position', new THREE.Float32BufferAttribute(stars, 3));
  scene.add(new THREE.Points(starField, new THREE.PointsMaterial({
    color: 0xffedd7, size: .11, transparent: true, opacity: .37, depthWrite: false
  })));

  const light = new THREE.DirectionalLight(0xffc6a4, 2.1);
  light.position.set(-4, 8, 5.5);
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  light.shadow.camera.left = -7;
  light.shadow.camera.right = 7;
  light.shadow.camera.top = 7;
  light.shadow.camera.bottom = -7;
  light.shadow.normalBias = .026;
  scene.add(light, new THREE.HemisphereLight(0xffe3da, 0x594278, 1.55));
  const stageLight = new THREE.PointLight(0xffc081, 13, 5, 2);
  stageLight.position.set(0, 2.7, -1.05);
  scene.add(stageLight);
}

function looseSign(parent, palette, label, x, y, z, width) {
  const stand = group(parent, x, y, z);
  box(stand, palette.darkWood, width, .22, .045, 0, 0, 0);
  const canvas = document.createElement('canvas');
  canvas.width = 372;
  canvas.height = 98;
  const brush = canvas.getContext('2d');
  brush.fillStyle = '#302638';
  brush.fillRect(0, 0, 372, 98);
  brush.strokeStyle = '#bc8b68';
  brush.lineWidth = 3;
  brush.strokeRect(5, 5, 362, 88);
  brush.fillStyle = '#ffe2b0';
  brush.font = '700 33px "Microsoft YaHei", sans-serif';
  brush.textAlign = 'center';
  brush.textBaseline = 'middle';
  brush.fillText(label, 186, 51);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const face = mesh(stand, new THREE.PlaneGeometry(width * .97, .209),
    new THREE.MeshBasicMaterial({map: texture, toneMapped: false}), 0, 0, .024);
  face.castShadow = false;
  return stand;
}

function stage(scene, p) {
  const platform = group(scene, 0, 0, STAGE_Z);
  disk(platform, p.darkWood, 2.13, .24, 14, 0, .116, 0).scale.z = .74;
  disk(platform, p.wood, 2.08, .12, 14, 0, .28, .02).scale.z = .73;

  for (let i = -5; i <= 5; i++) {
    const length = 2.79 * Math.sqrt(1 - (i / 6.2) ** 2);
    box(platform, i % 2 ? p.blushWood : p.wood, .352, .019, length, i * .363, .347, .02);
  }
  for (let i = -4; i <= 4; i++) {
    const x = i * .381;
    const z = 1.44 * Math.sqrt(1 - (x / 2.05) ** 2);
    const lamp = group(platform, x, .402, z);
    disk(lamp, p.brass, .099, .096, 7, 0, 0, 0);
    gem(lamp, p.bulb, .083, 0, .093, 0, 1).scale.y = .8;
  }

  const backdrop = group(platform, 0, 0, -.96);
  box(backdrop, p.tealDark, 3.93, 2.91, .1, 0, 1.89, -.05);
  const moon = disk(backdrop, p.sand, .46, .041, 26, -.77, 2.5, .029);
  moon.rotation.x = Math.PI / 2;
  moon.scale.y = .8;
  for (const [x, y, size] of [[.97, 2.5, .085], [.51, 2.83, .062], [-1.19, 2.93, .063], [.80, 1.97, .032], [-.29, 1.98, .049]]) {
    gem(backdrop, p.sand, size, x, y, .02).scale.set(.73, 1.23, .17);
  }
  for (const sign of [-1, 1]) {
    const wing = group(backdrop, sign * 1.63, 0, .09);
    box(wing, p.darkWood, .13, 3.22, .14, sign * .485, 1.91, .065);
    gem(wing, p.brass, .168, sign * .485, 3.56, .065, 1);
    for (let fold = 0; fold < 6; fold++) {
      const curtain = box(wing, fold % 2 ? p.tealDark : p.teal, .19, 2.71, .145,
        sign * (.21 + fold * .127), 1.79, .12 * Math.sin(fold * 1.1));
      curtain.rotation.z = sign * (.14 - fold * .022);
    }
    box(wing, p.brass, .62, .054, .24, sign * .36, 1.53, .014).rotation.z = -.18 * sign;
    gem(wing, p.sand, .075, sign * .095, 1.47, .19);
  }
  for (let fold = 0; fold <= 12; fold++) {
    const x = (fold - 6) * .293;
    const hanging = .32 + .29 * Math.pow(Math.abs(x) / 1.76, 2);
    box(backdrop, fold % 2 ? p.tealDark : p.teal, .302, hanging, .19, x, 3.26 - hanging * .5, .20);
    gem(backdrop, p.brass, .040, x, 3.24 - hanging, .259);
  }
  box(backdrop, p.darkWood, 4.15, .145, .18, 0, 3.31, .125);
  looseSign(backdrop, p, '今夜独演', 0, 3.52, .204, 1.03);
}

function performer(scene, p) {
  const root = group(scene, 0, .358, STAGE_Z + .29);
  for (const side of [-1, 1]) {
    box(root, p.boot, .235, .134, .411, side * .174, .074, .105);
    const shin = box(root, p.coat, .177, .565, .18, side * .168, .369, 0);
    shin.rotation.z = -.075 * side;
    box(root, p.brass, .095, .061, .018, side * .172, .143, .267);
  }

  const waist = group(root, 0, .69, 0);
  const jacket = gem(waist, p.coat, .49, 0, .375, -.017, 1);
  jacket.scale.set(.88, 1.20, .60);
  const vest = gem(waist, p.lapel, .40, 0, .392, .135);
  vest.scale.set(.56, 1.29, .34);
  for (let i = 0; i < 4; i++) gem(waist, p.brass, .041, 0, .22 + .116 * i, .257, 1);
  box(waist, p.cravat, .285, .142, .082, 0, .71, .164).rotation.z = .095;

  const head = group(waist, 0, .865, .027);
  gem(head, p.skin, .30, 0, .22, 0, 1).scale.set(.94, 1.08, .92);
  gem(head, p.skin, .126, 0, .198, .253).scale.set(.62, .69, .92);
  for (const side of [-1, 1]) {
    gem(head, p.skin, .087, side * .268, .207, .009);
    gem(head, p.boot, .035, side * .097, .271, .25, 1).scale.y = 1.32;
    box(head, p.hair, .106, .023, .024, side * .10, .325, .242).rotation.z = side * .12;
    gem(head, p.coral, .069, side * .18, .195, .211).scale.set(1.02, .53, .36);
  }
  box(head, p.hair, .145, .019, .015, 0, .116, .238).rotation.z = -.09;

  const hat = group(head, 0, .451, -.02);
  disk(hat, p.boot, .412, .064, 12, 0, 0, 0).scale.z = .83;
  disk(hat, p.coat, .239, .219, 10, 0, .116, 0).scale.z = .86;
  disk(hat, p.brass, .246, .051, 12, 0, .053, 0).scale.z = .85;
  const plume = gem(hat, p.cravat, .227, -.255, .256, .06, 1);
  plume.scale.set(.32, 1.42, .14);
  plume.rotation.z = .49;

  const saluteArm = group(waist, -.355, .624, -.024);
  const sweepArm = group(waist, .355, .628, -.024);
  for (const [arm, side] of [[saluteArm, -1], [sweepArm, 1]]) {
    box(arm, p.coat, .142, .31, .145, side * .034, -.12, .024);
    box(arm, p.lapel, .127, .246, .14, side * .066, -.33, .032);
    gem(arm, p.skin, .082, side * .071, -.485, .042, 1);
  }
  return {root, waist, hat, head, saluteArm, sweepArm};
}

function makeBoard(scene, p) {
  const object = group(scene, ...BOARD_START);
  object.rotation.y = Math.PI / 6;
  for (let i = 0; i < PANEL_EDGES.length - 1; i++) {
    const [ax, az] = PANEL_EDGES[i];
    const [bx, bz] = PANEL_EDGES[i + 1];
    const width = Math.hypot(bx - ax, bz - az);
    const facet = group(object, (ax + bx) / 2, 0, (az + bz) / 2);
    facet.rotation.y = Math.atan2(az - bz, bx - ax);
    box(facet, p.wood, width, .94, .093, 0, .704, 0);
    box(facet, i === 1 ? p.sand : p.brass, width * .87, .821, .037, 0, .704, .057);
    box(facet, p.wood, width, .057, .132, 0, 1.178, .034);
    box(facet, p.darkWood, width, .069, .127, 0, .252, .032);
    for (let j = -1; j <= 1; j++) {
      const ray = box(facet, p.blushWood, .021, .30, .016, j * .095, .737, .079);
      ray.rotation.z = j * -.19;
    }
    gem(facet, p.cravat, .049, 0, 1.001, .092).scale.z = .22;
    if (i !== 1) box(facet, p.darkWood, .14, .09, .412, 0, .064, -.064);
  }
  return object;
}

function markers(scene, p) {
  const slot = group(scene, ...STONE_SLOT);
  disk(slot, p.stone, .68, .039, 12, 0, .012, 0).scale.set(1.67, 1, .69);
  for (let i = -4; i <= 4; i++) {
    const x = i * .231;
    disk(slot, p.brass, .032, .022, 6, x, .035, .283 - .128 * (x / .93) ** 2);
  }
  ring(slot, p.sand, .083, .02, 0, .04, .031);

  const audience = group(scene, ...AUDIENCE);
  disk(audience, p.tealDark, .74, .045, 14, 0, .016, 0);
  ring(audience, p.brass, .654, .024, 0, .041, 0);
  const footprints = group(audience, 0, .041, -.045);
  const print = new THREE.MeshBasicMaterial({color: 0xe9c78e, transparent: true, opacity: .49});
  for (const sign of [-1, 1]) {
    const sole = group(footprints, sign * .145, 0, sign * .045);
    sole.rotation.y = sign * -.13;
    disk(sole, print, .115, .006, 10, 0, 0, -.078).scale.set(.8, 1, 1.5);
    disk(sole, print, .072, .006, 8, 0, 0, .095).scale.set(.84, 1, 1.07);
  }
  for (const sign of [-1, 1]) {
    const flourish = group(audience, sign * .47, .046, .09);
    for (let j = 0; j < 3; j++) {
      gem(flourish, p.sand, .036, sign * .037 * j, 0, -.095 + j * .104).scale.set(.87, .28, .67);
    }
  }
  looseSign(audience, p, '拍手处', -.71, .267, .019, .48).rotation.y = .28;
  box(audience, p.darkWood, .071, .25, .064, -.712, .128, .008);

  const wings = WINGS.map(point => {
    const wing = group(scene, ...point);
    disk(wing, p.tealDark, .584, .049, 12, 0, .016, 0);
    ring(wing, p.brass, .512, .023, 0, .043, 0);
    for (let vertex = 0; vertex < 7; vertex++) {
      const angle = vertex * Math.PI * 2 / 7;
      const petal = gem(wing, p.sand, .116, Math.cos(angle) * .26, .046, Math.sin(angle) * .26);
      petal.scale.set(1.57, .29, .64);
      petal.rotation.y = -angle;
    }
    const glowMaterial = new THREE.MeshBasicMaterial({color: 0xffe0ac, transparent: true, opacity: 0, depthWrite: false});
    const glow = ring(wing, glowMaterial, .62, .027, 0, .095, 0);
    glow.castShadow = false;
    glow.visible = false;
    return glow;
  });

  return {slot, audience, print, wings};
}

function panelEchoes(board, yaw = board.rotation.y) {
  // The two outer wooden facets scatter the clap into separate reflections.
  return [0, 2].map(index => {
    const [ax, az] = PANEL_EDGES[index];
    const [bx, bz] = PANEL_EDGES[index + 1];
    const panel = new THREE.Vector3((ax + bx) / 2, 0, (az + bz) / 2);
    panel.applyAxisAngle(UP, yaw).add(board.position);
    const normal = new THREE.Vector3(az - bz, 0, bx - ax).normalize().applyAxisAngle(UP, yaw);
    const incoming = panel.clone().sub(AUDIENCE);
    const distance = incoming.length();
    incoming.normalize();
    const front = Math.max(0, -incoming.dot(normal));
    const direction = incoming.clone().reflect(normal);
    const toRim = -panel.dot(direction)
      + Math.sqrt(Math.max(0, panel.dot(direction) ** 2 + (RADIUS - .40) ** 2 - panel.lengthSq()));
    const reach = Math.min(4.8, Math.max(.3, toRim));

    let hit = -1;
    let nearest = reach;
    if (front > .28) {
      for (let i = 0; i < WINGS.length; i++) {
        const offset = WINGS[i].clone().sub(panel);
        const along = offset.dot(direction);
        if (along <= .4 || along > nearest) continue;
        if (offset.addScaledVector(direction, -along).length() < .70) {
          nearest = along;
          hit = i;
        }
      }
    }
    const strength = front * front / (1 + .09 * (distance + nearest));
    const end = panel.clone().addScaledVector(direction, nearest);
    return {panel, end, hit, strength, distance: distance + nearest};
  });
}

function reachesBothSeats(echoes) {
  return new Set(echoes.filter(trace => trace.hit >= 0).map(trace => trace.hit)).size === WINGS.length;
}

function adjustmentHint(board, rotationStep) {
  const yaw = board.rotation.y;
  for (let offset = rotationStep; offset <= Math.PI + 1e-6; offset += rotationStep) {
    for (const [key, sign] of [['Q', -1], ['R', 1]]) {
      if (reachesBothSeats(panelEchoes(board, yaw + sign * offset))) {
        return `拿起反声板，按 ${key} 朝这个方向转，再放下拍手`;
      }
    }
  }
  return '这里光转板不够 · 先把反声板搬到舞台前的弧形石槽';
}

function makeEffects(scene) {
  const particle = new THREE.IcosahedronGeometry(.058, 0);
  const wave = new THREE.TorusGeometry(.54, .037, 6, 28);
  const pulses = Array.from({length: 3}, () => {
    const material = new THREE.MeshBasicMaterial({color: 0xffe0a5, transparent: true, opacity: 0, depthWrite: false});
    const pulse = new THREE.Mesh(wave, material);
    pulse.rotation.x = -Math.PI / 2;
    pulse.visible = false;
    pulse.renderOrder = 3;
    scene.add(pulse);
    return pulse;
  });
  const paths = Array.from({length: 2}, () => Array.from({length: 9}, () => {
    const material = new THREE.MeshBasicMaterial({color: 0xffd393, transparent: true, opacity: 0, depthWrite: false});
    const mote = new THREE.Mesh(particle, material);
    mote.visible = false;
    mote.renderOrder = 4;
    scene.add(mote);
    return mote;
  }));
  return {pulses, paths};
}

function showWave(wave, point, age, strength, bright) {
  wave.visible = age >= 0 && age < .74;
  if (!wave.visible) return;
  const progress = age / .74;
  wave.position.set(point.x, .068 + .28 * progress, point.z);
  wave.material.color.setHex(bright ? 0xffe3a8 : 0xd3c4fc);
  wave.material.opacity = (1 - progress) * strength;
  wave.scale.setScalar(.37 + progress * 1.86);
}

function showPath(motes, trace, elapsed) {
  const split = .35;
  const progress = elapsed / trace.at;
  for (const [index, mote] of motes.entries()) {
    const part = progress - index * .043;
    mote.visible = part > .02 && part < 1;
    if (!mote.visible) continue;
    if (part < split) {
      const t = part / split;
      mote.position.copy(AUDIENCE).lerp(trace.panel, t);
      mote.position.y = THREE.MathUtils.lerp(.14, .74, t) + .059 * Math.sin(t * Math.PI);
    } else {
      const t = (part - split) / (1 - split);
      mote.position.copy(trace.panel).lerp(trace.end, t);
      mote.position.y = THREE.MathUtils.lerp(.74, .12, t) + .23 * Math.sin(Math.PI * t);
    }
    mote.scale.setScalar((1.28 - index * .115) * (.57 + trace.strength * 1.13));
    mote.material.color.setHex(trace.hit >= 0 ? 0xffd393 : 0xddb8ed);
    mote.material.opacity = (.41 + trace.strength * .69) * Math.pow(1 - index / 12, 1.4);
  }
}

function animatePerformer(figure, animation, dt, time) {
  const yawDelta = Math.atan2(Math.sin(animation.yaw - figure.root.rotation.y),
    Math.cos(animation.yaw - figure.root.rotation.y));
  figure.root.rotation.y += yawDelta * (1 - Math.exp(-dt * 9));
  const bowProgress = THREE.MathUtils.clamp((time - animation.bowAt) / .72, 0, 1);
  const bow = Math.sin(bowProgress * Math.PI);
  const salute = Math.sin(Math.PI * THREE.MathUtils.clamp((time - animation.bowAt) / .92, 0, 1));
  const puzzled = Math.max(0, 1 - (time - animation.puzzledAt) / .9);
  const lookingDown = time - animation.noticeAt < 1.38;
  const down = lookingDown ? Math.sin(THREE.MathUtils.clamp((time - animation.noticeAt) / 1.38, 0, 1) * Math.PI * .76) : 0;
  figure.waist.rotation.x = .62 * bow + .19 * down;
  figure.head.rotation.x = .42 * down - bow * .14;
  figure.head.rotation.z = .2 * puzzled + Math.sin(time * 1.32) * .02;
  figure.hat.position.y = .451 + salute * .27;
  figure.hat.rotation.z = .29 * salute - .02;
  figure.saluteArm.rotation.x = -1.93 * salute;
  figure.saluteArm.rotation.z = -.22 - salute * .36;
  figure.sweepArm.rotation.z = .21 + .9 * bow;
  figure.sweepArm.rotation.x = -bow * .20;
}

export function createVanity(ctx) {
  const {scene, camera, state} = ctx;
  const p = {
    stone: paint('#876a85'), sand: paint('#f6d6a2'), teal: paint('#3f777f'),
    tealDark: paint('#34545f'), wood: paint('#ba775e'), darkWood: paint('#503341'),
    blushWood: paint('#cf8c70'), brass: paint('#d4a66f'), bulb: paint('#ffdc9a', {emissive: 0xf5ae67, emissiveIntensity: .67}),
    coat: paint('#5e3e7a'), lapel: paint('#a67fa2'), cravat: paint('#f2be9a'), skin: paint('#e3af9d'),
    coral: paint('#d68483'), boot: paint('#392d4a'), hair: paint('#624156'), stalk: paint('#7e686b')
  };
  const random = seededRandom();
  landscape(scene, p, random);
  sky(scene, random);
  stage(scene, p);
  const performerFigure = performer(scene, p);
  const board = makeBoard(scene, p);
  const props = markers(scene, p);
  const effects = makeEffects(scene);
  let show;
  let hint;
  let time = 0;
  const movement = {yaw: 0, bowAt: -10, puzzledAt: -10, noticeAt: -10};

  if (Array.isArray(state.boardPose) && state.boardPose.length === 3 && state.boardPose.every(Number.isFinite)) {
    const [x, z, yaw] = state.boardPose;
    board.position.set(x, 0, z);
    board.rotation.y = yaw;
  }
  if (state.complete) props.print.opacity = .87;

  function describe() {
    if (show) return show.final ? '留意他最后看向哪里' : '看他朝哪儿行礼';
    if (hint) return hint;
    if (state.complete) return '演出已写入手记 · 可以重访舞台';
    return state.tried
      ? '试着搬动或旋转反声板，再回拍手处比较回声'
      : '走到脚印旁，面向舞台拍一次手';
  }

  function blockedGround(point, allowance) {
    const {x, z} = point;
    const stageRadius = (x / (2.2 + allowance)) ** 2 + ((z - STAGE_Z) / (1.59 + allowance)) ** 2;
    return stageRadius < 1;
  }

  function pan(point) {
    const toward = point.clone().sub(camera.position);
    toward.y = 0;
    toward.normalize();
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    return THREE.MathUtils.clamp(toward.dot(right), -1, 1);
  }

  function face(point) {
    movement.yaw = Math.atan2(point.x - performerFigure.root.position.x, point.z - performerFigure.root.position.z);
  }

  function clap() {
    if (show) {
      ctx.message('台上的帽子还没戴回来。让这一声先落下吧。');
      return;
    }
    const echoes = panelEchoes(board);
    // Slow the pulse cadence slightly so each source and bow reads at this scale.
    for (const [i, trace] of echoes.entries()) {
      trace.at = 1.02 + i * .87 + .025 * trace.distance;
      trace.played = false;
    }
    const solved = reachesBothSeats(echoes);
    show = {elapsed: 0, echoes, solved, final: false};
    face(AUDIENCE);
    movement.bowAt = time + .10;
    ctx.sound('clap');
    if (!state.tried) {
      state.tried = true;
      ctx.save();
      ctx.dialogue('爱虚荣者摘下帽子。「欢迎，我当然认得最懂得鼓掌的客人。」', '爱虚荣者');
    }
    ctx.objective(describe());
  }

  const slot = ctx.register(props.slot, {
    label: '弧形石槽',
    use: () => ctx.clue('石面磨出一道浅弧，和木板的边很像。')
  });
  ctx.register(props.audience, {label: '拍手', use: clap});
  const clapTarget = new THREE.Mesh(new THREE.BoxGeometry(1.8, .78, .06),
    new THREE.MeshBasicMaterial({visible: false}));
  clapTarget.position.set(0, 1.55, 1.40);
  scene.add(clapTarget);
  ctx.register(clapTarget, {
    label: '拍手',
    canTarget: () => !ctx.held() && camera.position.z >= AUDIENCE.z - .2
      && Math.hypot(camera.position.x - AUDIENCE.x, camera.position.z - AUDIENCE.z) <= 1.65
      && camera.rotation.x > -.05,
    use: clap
  });
  const boardEntry = ctx.register(board, {
    label: '反声板',
    pickup: true,
    place(entry, pose) {
      const snapped = pose.target === slot || pose.position.distanceTo(STONE_SLOT) < .58;
      const point = snapped ? STONE_SLOT : pose.position;
      if (Math.hypot(point.x, point.z) > RADIUS - .57 || blockedGround(point, .30)
        || point.distanceTo(AUDIENCE) < 1.15 || WINGS.some(wing => point.distanceTo(wing) < .86)) {
        ctx.message('把演员和观众的位置留出来吧。附近有平地。');
        return false;
      }
      entry.object.position.set(point.x, 0, point.z);
      entry.object.rotation.y = pose.rotation;
      state.boardPose = [point.x, point.z, pose.rotation];
      hint = undefined;
      ctx.objective(describe());
      ctx.sound('wood');
      ctx.message('木板放稳了。回拍手处听听这一回。');
      return true;
    }
  });
  ctx.objective(describe());

  function updateShow(dt) {
    show.elapsed += dt;
    showWave(effects.pulses[0], AUDIENCE, show.elapsed, .95, true);
    for (const glow of props.wings) glow.visible = false;
    for (const [i, trace] of show.echoes.entries()) {
      showPath(effects.paths[i], trace, show.elapsed);
      const age = show.elapsed - trace.at;
      const hits = trace.hit >= 0;
      showWave(effects.pulses[i + 1], trace.end, age, hits ? .99 : .41, hits);
      if (age >= 0 && !trace.played) {
        trace.played = true;
        face(trace.end);
        ctx.sound('echo', {pan: pan(trace.end), gain: hits ? .46 + trace.strength * .50 : .20 + trace.strength * .38});
        if (hits) movement.bowAt = time + .12;
        else movement.puzzledAt = time;
      }
      if (hits && age >= 0 && age < 1.12) {
        const glow = props.wings[trace.hit];
        glow.visible = true;
        glow.material.opacity = .79 * (1 - age / 1.12);
        glow.scale.setScalar(1 + age * .64);
      }
    }

    if (show.elapsed < 3.25) return;
    if (!show.final) {
      show.final = true;
      if (show.solved) {
        face(AUDIENCE);
        movement.noticeAt = time;
        ctx.objective(describe());
        ctx.dialogue('他朝两边各行了一次礼，末了低头看了很久。「这儿……只有一双脚印？」', '爱虚荣者');
      } else {
        const landed = show.echoes.some(trace => trace.hit >= 0);
        ctx.dialogue(landed
          ? '爱虚荣者向一边行了礼，又转向另一边。「那位客人是不是站偏了？」'
          : '爱虚荣者追着回声转过头，又愣住了。「掌声怎么跑偏了？那里连个空位都没有。」', '爱虚荣者');
        for (const glow of props.wings) glow.visible = false;
        show = undefined;
        hint = adjustmentHint(board, ctx.rotationStep);
        ctx.objective(describe());
        return;
      }
    }
    props.print.opacity = THREE.MathUtils.damp(props.print.opacity, 1, 3.4, dt);
    if (show.elapsed >= 4.65) {
      show = undefined;
      ctx.complete();
      ctx.objective(describe());
    }
  }

  return {
    spawn: new THREE.Vector3(0, 0, 4.55),
    yaw: 0,
    pitch: -.06,
    radius: RADIUS,
    canWalk(point) {
      const nearBoard = ctx.held() !== boardEntry
        && Math.hypot(point.x - board.position.x, point.z - board.position.z) < .26;
      return !nearBoard && !blockedGround(point, 0);
    },
    update(dt, elapsed) {
      time = elapsed;
      if (show) updateShow(dt);
      animatePerformer(performerFigure, movement, dt, time);
    }
  };
}
