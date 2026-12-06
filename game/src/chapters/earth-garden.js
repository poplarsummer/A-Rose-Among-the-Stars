import * as THREE from 'three';

const GARDEN_ROSE = new THREE.Vector3(0, 0, 2.8);
const FOX = new THREE.Vector3(13.6, 0, -4.5);
const APPLE_TREE = new THREE.Vector3(14.8, 0, -6.9);
const SEATS = [
  new THREE.Vector3(8.65, 0, -2.1),
  new THREE.Vector3(10.4, 0, -2.1),
  new THREE.Vector3(12.1, 0, -2.1)
];
const VISIT_TIME = 2.35;
const UP = new THREE.Vector3(0, 1, 0);

function paint(color) {
  return new THREE.MeshStandardMaterial({color, flatShading: true, roughness: .88});
}

function mesh(parent, geometry, material, x, y, z, solid = false) {
  const item = new THREE.Mesh(geometry, material);
  item.position.set(x, y, z);
  item.castShadow = solid;
  item.receiveShadow = true;
  parent.add(item);
  return item;
}

function group(parent, x, y, z) {
  const item = new THREE.Group();
  item.position.set(x, y, z);
  parent.add(item);
  return item;
}

function branch(parent, material, from, to, startRadius, endRadius) {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const axis = b.clone().sub(a);
  const center = a.clone().lerp(b, .5);
  const limb = mesh(parent, new THREE.CylinderGeometry(endRadius, startRadius, axis.length(), 7),
    material, center.x, center.y, center.z, true);
  limb.quaternion.setFromUnitVectors(UP, axis.normalize());
  return limb;
}

function disk(parent, material, x, y, z, width, depth, sides = 27) {
  const item = mesh(parent, new THREE.CircleGeometry(1, sides), material, x, y, z);
  item.rotation.x = -Math.PI / 2;
  item.scale.set(width, depth, 1);
  return item;
}

function randomSource(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function instanceField(parent, geometry, material, items) {
  const field = new THREE.InstancedMesh(geometry, material, items.length);
  const transform = new THREE.Object3D();
  const color = new THREE.Color();
  for (const [index, item] of items.entries()) {
    transform.position.set(...item.position);
    transform.rotation.set(...(item.rotation ?? [0, 0, 0]));
    transform.scale.set(...item.scale);
    transform.updateMatrix();
    field.setMatrixAt(index, transform.matrix);
    field.setColorAt(index, color.set(item.color));
  }
  parent.add(field);
  return field;
}

function roses(parent, points, materials, random) {
  const stems = [];
  const leaves = [];
  const heads = [];
  const petals = [];
  const shades = ['#ba515f', '#d56870', '#dc8e86', '#ad495c', '#e7a28c'];
  for (const [x, z, height] of points) {
    const top = ['#bd5264', '#d56b76', '#c86a70'][Math.floor(random() * 3)];
    const lean = (random() - .5) * .12;
    stems.push({position: [x + lean / 2, .04 + height / 2, z], scale: [.021, height, .021],
      rotation: [0, 0, -lean / height], color: '#3d6251'});
    for (const side of [-1, 1]) {
      leaves.push({position: [x + lean / 2 + side * .10, height * (side < 0 ? .51 : .66), z],
        scale: [.13, .034, .074], rotation: [0, z, side * .31], color: side < 0 ? '#709267' : '#537550'});
    }
    const radius = .092 + height * .036;
    heads.push({position: [x + lean, height + .051, z], scale: [radius, radius * .7, radius],
      color: top});
    const start = random() * Math.PI;
    for (let i = 0; i < 5; i++) {
      const turn = start + i * Math.PI * .4;
      petals.push({position: [x + lean + Math.cos(turn) * radius * .69, height + .077, z + Math.sin(turn) * radius * .69],
        scale: [radius * .69, radius * .57, radius * .50], rotation: [.25, -turn, .22],
        color: shades[Math.floor(random() * shades.length)]});
    }
  }
  instanceField(parent, new THREE.CylinderGeometry(.75, 1, 1, 5), materials.instance, stems);
  instanceField(parent, new THREE.IcosahedronGeometry(1, 0), materials.instance, leaves);
  instanceField(parent, new THREE.IcosahedronGeometry(1, 1), materials.instance, heads);
  instanceField(parent, new THREE.IcosahedronGeometry(1, 0), materials.instance, petals);
}

function makeGarden(scene, materials, random) {
  const garden = group(scene, 0, 0, 0);
  disk(garden, materials.edge, 0, .012, .2, 5.15, 4.75, 32);
  disk(garden, materials.lawn, 0, .015, .2, 4.96, 4.58, 32);
  disk(garden, materials.path, 0, .020, 1.27, 1.32, 3.07, 26);
  disk(garden, materials.path, 2.48, .022, .18, 2.48, .91);
  disk(garden, materials.path, 0, .025, -.52, 2.4, 1.36);
  const points = [];
  const stones = [];
  for (const side of [-1, 1]) {
    for (const z of [-2.55, -.43, 2.05]) {
      if (side === 1 && z === -.43) continue;
      const x = side * 2.70;
      disk(garden, materials.soil, x, .024, z, 1.37, .93, 22);
      disk(garden, materials.earth, x, .027, z, 1.18, .77, 20);
      for (let i = 0; i < 14; i++) {
        const a = random() * Math.PI * 2;
        const r = Math.sqrt(random());
        points.push([x + Math.cos(a) * r, z + Math.sin(a) * r * .67, .33 + random() * .43]);
      }
      for (let i = 0; i < 15; i++) {
        const a = i * Math.PI * 2 / 15 + .2;
        stones.push({position: [x + Math.cos(a) * 1.34, .055, z + Math.sin(a) * .90],
          scale: [.14, .052, .09], rotation: [0, a, 0], color: i % 3 === 0 ? '#a79c87' : '#c8b899'});
      }
    }
  }
  const {x, z} = GARDEN_ROSE;
  const center = disk(garden, materials.soil, x, .029, z, .61, .48, 18);
  center.receiveShadow = true;
  points.push([x, z, .85], [x - .29, z + .07, .59], [x + .25, z - .13, .63]);
  instanceField(garden, new THREE.IcosahedronGeometry(1, 0), materials.instance, stones);
  roses(garden, points, materials, random);

  for (const side of [-1, 1]) {
    branch(garden, materials.wood, [side * 1.23, 0, 4.38], [side * 1.17, 1.94, 4.38], .082, .070);
    branch(garden, materials.wood, [side * 1.17, 1.94, 4.38], [side * .74, 2.36, 4.38], .071, .062);
    branch(garden, materials.wood, [side * .74, 2.36, 4.38], [0, 2.57, 4.38], .064, .062);
  }
  const reach = mesh(garden, new THREE.BoxGeometry(.96, .91, .80), new THREE.MeshBasicMaterial({visible: false}),
    x, .52, z + .08);
  return reach;
}

function orchardWalk(scene, materials, random) {
  const path = [];
  for (let i = 0; i < 16; i++) {
    const x = 4.74 + i * .48;
    path.push({position: [x, .034, .22 - Math.min(2.36, (x - 4.72) * .59) + (random() - .5) * .36],
      scale: [.21 + random() * .17, .041, .115 + random() * .11],
      rotation: [0, random() * 3, 0], color: i % 3 === 0 ? '#d3b68d' : '#b59f85'});
  }
  instanceField(scene, new THREE.IcosahedronGeometry(1, 0), materials.instance, path);
}

function makeOrchard(scene, materials, random) {
  disk(scene, materials.field, 14.1, .012, -4.5, 5.04, 4.31, 26);
  disk(scene, materials.path, 10.7, .019, -1.99, 3.93, .84);
  const stalks = [];
  const heads = [];
  for (let i = 0; i < 106; i++) {
    const x = 12.8 + random() * 4.9;
    const z = -7.2 + random() * 5.9;
    if ((x < 14.3 && z > -5.55 && z < -2.80) || Math.hypot(x - APPLE_TREE.x, z - APPLE_TREE.z) < .95) continue;
    const height = .38 + random() * .43;
    const lean = (random() - .4) * .16;
    stalks.push({position: [x + lean / 2, height / 2, z], scale: [.012, height, .013],
      rotation: [0, 0, -lean / height], color: i % 2 ? '#a88350' : '#c0a165'});
    heads.push({position: [x + lean, height + .048, z], scale: [.042, .104, .044],
      rotation: [0, 0, -.22 - random() * .24], color: i % 2 ? '#e9bc75' : '#c6a56c'});
  }
  instanceField(scene, new THREE.CylinderGeometry(.66, 1, 1, 4), materials.instance, stalks);
  instanceField(scene, new THREE.IcosahedronGeometry(1, 0), materials.instance, heads);

  const tree = group(scene, APPLE_TREE.x, 0, APPLE_TREE.z);
  branch(tree, materials.wood, [0, 0, 0], [.08, 1.57, .08], .24, .15);
  branch(tree, materials.wood, [.08, 1.57, .08], [-.31, 2.76, .10], .15, .095);
  branch(tree, materials.wood, [.02, 1.68, .07], [1.02, 2.63, .45], .135, .068);
  branch(tree, materials.wood, [.03, 1.38, .08], [-1.08, 2.28, .47], .13, .061);
  branch(tree, materials.wood, [0, 1.92, .10], [.49, 2.70, -.86], .097, .062);
  const foliage = [[-.84, 2.77, .35, .95], [.82, 3.04, .45, .86], [-.29, 3.52, -.14, .97],
    [.46, 3.20, -.80, .92], [-1.22, 2.66, .4, .59], [.52, 2.59, .83, .54]];
  for (const [index, [x, y, z, radius]] of foliage.entries()) {
    const crown = mesh(tree, new THREE.IcosahedronGeometry(radius, 1), index % 2 ? materials.canopy : materials.lawn,
      x, y, z, true);
    crown.scale.set(1.18, .80, 1);
  }
  for (const [x, y, z] of [[-.90, 2.40, 1.04], [.68, 2.56, 1.04], [.20, 3.07, .65], [-1.14, 2.50, .80], [.87, 2.73, .83]]) {
    mesh(tree, new THREE.IcosahedronGeometry(.068, 1), materials.apple, x, y, z);
  }

  const seats = SEATS.map((point, index) => {
    const stone = mesh(scene, new THREE.DodecahedronGeometry(.32), index === 0 ? materials.lightStone : materials.stone,
      point.x, .13, point.z, true);
    stone.scale.set(1.34, .67, .92);
    stone.rotation.y = .4 + index * .81;
    const shade = new THREE.MeshBasicMaterial({color: 0x574b61, transparent: true, opacity: 0, depthWrite: false});
    const shadow = disk(scene, shade, point.x + .6, .032, point.z + .05, .53, .23, 22);
    return {stone, shadow};
  });
  orchardWalk(scene, materials, random);
  return seats;
}

function makeFox(scene, materials) {
  const fox = group(scene, FOX.x, 0, FOX.z);
  const posture = group(fox, 0, 0, 0);
  const faceted = new THREE.IcosahedronGeometry(1, 1);
  const shape = (parent, material, x, y, z, sx, sy, sz) => {
    const item = mesh(parent, faceted, material, x, y, z, true);
    item.scale.set(sx, sy, sz);
    return item;
  };
  shape(posture, materials.coat, 0, .38, -.13, .22, .22, .45);
  shape(posture, materials.cream, 0, .39, .24, .17, .18, .16);
  for (const x of [-.13, .13]) {
    for (const z of [-.38, .22]) {
      shape(posture, materials.coat, x, .22, z, .075, .17, .081);
      shape(posture, materials.paw, x, .065, z + .039, .073, .071, .092);
    }
  }
  const head = group(posture, 0, .55, .30);
  shape(head, materials.coat, 0, .055, 0, .207, .170, .198);
  shape(head, materials.cream, 0, -.005, .109, .159, .096, .133);
  shape(head, materials.coat, 0, .026, .171, .114, .072, .11);
  shape(head, materials.paw, 0, .008, .263, .044, .032, .041);
  const ears = [];
  for (const side of [-1, 1]) {
    const ear = group(head, .118 * side, .142, -.048);
    ear.rotation.z = -.27 * side;
    mesh(ear, new THREE.ConeGeometry(.10, .235, 4), materials.coat, 0, .108, 0, true).rotation.y = Math.PI / 4;
    shape(ear, materials.inner, 0, .09, .053, .043, .078, .019);
    shape(head, materials.paw, .102 * side, .067, .145, .022, .029, .021);
    ears.push(ear);
  }
  const tail = group(posture, 0, .35, -.49);
  shape(tail, materials.coat, -.06, .051, -.16, .13, .12, .23).rotation.y = .39;
  shape(tail, materials.coat, -.24, .10, -.31, .155, .128, .251).rotation.y = .71;
  shape(tail, materials.cream, -.408, .132, -.400, .116, .107, .18).rotation.y = .90;
  const reach = mesh(fox, new THREE.BoxGeometry(.75, .87, 1.03), new THREE.MeshBasicMaterial({visible: false}),
    0, .47, .05);
  return {fox, posture, head, ears, tail, reach};
}

export function createEarthGarden(ctx, journey) {
  const {scene, camera, state} = ctx;
  const materials = {
    instance: paint('#ffffff'), edge: paint('#7b8468'), lawn: paint('#879470'),
    path: paint('#c4ab87'), soil: paint('#9b756a'), earth: paint('#775b57'),
    field: paint('#9c8f65'), wood: paint('#765445'), apple: paint('#b34f51'),
    canopy: paint('#6c8a63'), stone: paint('#a79b88'), lightStone: paint('#cfc2a2'),
    coat: paint('#c3734e'), cream: paint('#e7ceaa'), paw: paint('#493e42'), inner: paint('#9e5961')
  };
  const random = randomSource(3289);
  const rose = makeGarden(scene, materials, random);
  const seats = makeOrchard(scene, materials, random);
  const figure = makeFox(scene, materials);
  let sitting = null;
  const meetings = () => Number.isInteger(state.foxMeetings) ? Math.max(0, Math.min(3, state.foxMeetings)) : 0;

  ctx.register(rose, {
    label: '看看玫瑰',
    use() {
      if (journey.phase() === 'garden') {
        ctx.dialogue('一园子都是玫瑰。小王子在小径上站了一会儿。东边的麦穗动了动，有谁轻声说了句你好。');
        journey.advance('fox');
      } else if (journey.phase() === 'gardenReturn') {
        ctx.dialogue('花还是那样多。他想起替自己的玫瑰挡过风，也记得她夜里盖着玻璃罩的样子。那些傍晚只发生在他们两个之间。', '小王子');
        journey.advance('foxFarewell');
      } else {
        ctx.clue('风一来，花香先越过了小径。');
      }
    }
  });

  ctx.register(figure.reach, {
    label: () => journey.phase() === 'foxFarewell' ? '向狐狸道别' : '和狐狸说话',
    use() {
      if (journey.phase() === 'foxFarewell') {
        ctx.dialogue('「以后听见风吹过麦田，我就会想起你的脚步。」狐狸把尾巴绕到脚边。远处西边的沙地里，露出了一片机翼。', '狐狸');
        journey.advance('pilot');
      } else if (journey.phase() === 'fox' && !state.foxMet) {
        state.foxMet = true;
        ctx.save();
        ctx.dialogue('「你愿意让我熟悉你的脚步吗？先坐远一些，从那块浅色石头开始。」狐狸把耳朵朝向麦田，「等影子走过去，我们再坐近一点。」', '狐狸');
      } else if (journey.phase() === 'fox') {
        ctx.clue('狐狸没有催你。麦穗擦着麦穗，响了一阵又停了。');
      } else {
        ctx.clue('狐狸抬起耳朵，听了听麦田里的风。');
      }
    }
  });

  for (const [index, {stone}] of seats.entries()) {
    ctx.register(stone, {
      label: '坐一会儿',
      canTarget: () => journey.phase() === 'fox' && state.foxMet === true && meetings() === index && sitting === null,
      use() {
        const {x, z} = camera.position;
        const point = SEATS[index];
        if (Math.abs(x - point.x) > .77 || Math.hypot(x - point.x, z - point.z) > 1.65) {
          ctx.message('狐狸望着你，像是在等你走到石边。');
          return;
        }
        sitting = {index, time: 0, x, z};
        ctx.message('小王子安静地坐在石头边。');
      }
    });
  }

  function updateVisit(dt) {
    if (!sitting) return;
    const {index, x, z} = sitting;
    const {shadow} = seats[index];
    if (Math.hypot(camera.position.x - x, camera.position.z - z) > .49) {
      shadow.material.opacity = 0;
      sitting = null;
      return;
    }
    sitting.time += dt;
    const t = Math.min(1, sitting.time / VISIT_TIME);
    shadow.material.opacity = Math.sin(t * Math.PI) * .30;
    shadow.position.x = SEATS[index].x + .60 - t * .82;
    if (t < 1) return;
    shadow.material.opacity = 0;
    sitting = null;
    state.foxMeetings = index + 1;
    if (state.foxMeetings < SEATS.length) {
      ctx.save();
      if (index === 0) {
        ctx.dialogue('树影从石边滑了过去。狐狸没有躲开。「下一次，你可以坐近一点。」', '狐狸');
      } else {
        ctx.dialogue('这回狐狸早已望着这边。它认出了你的脚步声。');
      }
      return;
    }
    ctx.sound('chime');
    ctx.dialogue('狐狸在近处趴了下来。「你再去看看那些玫瑰吧。回来时，我还在这儿。」', '狐狸');
    journey.advance('gardenReturn');
  }

  return {
    canWalk(point) {
      const nearTrunk = Math.hypot(point.x - APPLE_TREE.x, point.z - APPLE_TREE.z) < .43;
      return !nearTrunk;
    },
    update(dt, time) {
      updateVisit(dt);
      const {fox, posture, ears, head, tail} = figure;
      const near = Math.hypot(camera.position.x - FOX.x, camera.position.z - FOX.z) < 8;
      const greetYaw = near ? Math.atan2(camera.position.x - FOX.x, camera.position.z - FOX.z) : -.58;
      const delta = Math.atan2(Math.sin(greetYaw - fox.rotation.y), Math.cos(greetYaw - fox.rotation.y));
      fox.rotation.y += delta * (1 - Math.exp(-3.8 * dt));
      const familiarity = meetings() / SEATS.length;
      const settles = 1 - familiarity * .22;
      posture.scale.y += (settles - posture.scale.y) * (1 - Math.exp(-2.3 * dt));
      head.rotation.x = -.09 + Math.sin(time * 2.3) * .04 + familiarity * .15;
      head.rotation.z = Math.sin(time * 1.2) * .06;
      ears[0].rotation.x = Math.sin(time * 3.8) * .085;
      ears[1].rotation.x = Math.sin(time * 3.8 + 1.4) * .10;
      tail.rotation.y = Math.sin(time * 1.52) * (.11 + familiarity * .13);
      tail.rotation.x = -.10 - familiarity * .28;
    }
  };
}
