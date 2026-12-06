import * as THREE from 'three';

const SNAKE = [-2.15, 22];
const RIDGE = [1, 11.15];
const PILOT = [-14, -7];
const WELL = [-20.2, -11.4];
const WALL = [-23.8, -17];
const BUCKET_BOTTOM = .03;
const BUCKET_TOP = .91;
const PULLS = 3;

function material(color, options = {}) {
  return new THREE.MeshStandardMaterial({color, flatShading: true, roughness: .88, ...options});
}

function group(parent, x, y, z) {
  const object = new THREE.Group();
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}

function mesh(parent, geometry, paint, x, y, z) {
  const object = new THREE.Mesh(geometry, paint);
  object.position.set(x, y, z);
  object.castShadow = true;
  object.receiveShadow = true;
  parent.add(object);
  return object;
}

function box(parent, paint, size, x, y, z) {
  return mesh(parent, new THREE.BoxGeometry(...size), paint, x, y, z);
}

function cylinder(parent, paint, top, bottom, height, x, y, z, sides = 10) {
  return mesh(parent, new THREE.CylinderGeometry(top, bottom, height, sides), paint, x, y, z);
}

function stone(parent, paint, size, x, y, z, rotation = 0) {
  const object = mesh(parent, new THREE.DodecahedronGeometry(1, 0), paint, x, y, z);
  object.scale.set(...size);
  object.rotation.y = rotation;
  return object;
}

function disk(parent, paint, radius, x, y, z) {
  const object = mesh(parent, new THREE.CircleGeometry(radius, 18), paint, x, y, z);
  object.rotation.x = -Math.PI / 2;
  object.castShadow = false;
  return object;
}

function hitbox(scene, size, x, y, z) {
  const box = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial({
    visible: false,
  }));
  box.position.set(x, y, z);
  scene.add(box);
  return box;
}

function makeSnake(scene, colors) {
  const body = group(scene, SNAKE[0], 0, SNAKE[1]);
  const path = new THREE.CatmullRomCurve3([
    [.82, .028, -.11], [.55, .041, -.37], [.06, .052, -.42], [-.55, .061, -.18],
    [-.56, .064, .3], [-.17, .067, .55], [.35, .081, .48], [.47, .123, .18],
    [.19, .20, .05], [.05, .31, .055],
  ].map(point => new THREE.Vector3(...point)));
  const snake = mesh(body, new THREE.TubeGeometry(path, 34, .052, 5), colors.gold, 0, 0, 0);
  snake.receiveShadow = false;
  const head = mesh(body, new THREE.IcosahedronGeometry(.122, 0), colors.ochre, .05, .33, .095);
  head.scale.set(.76, .55, 1.18);
  for (const x of [.006, .094]) {
    const eye = mesh(body, new THREE.IcosahedronGeometry(.018, 0), colors.ink, x, .349, .178);
    eye.scale.y = 1.22;
  }
  const base = cylinder(body, colors.chalk, .78, .87, .075, .01, .011, -.02, 14);
  base.rotation.y = .4;
  return head;
}

function makeRidge(scene, colors) {
  const root = group(scene, RIDGE[0], 0, RIDGE[1]);
  const blocks = [
    [[2.46, 1.2, 1.29], -5.49, .37, -.37, .3],
    [[1.33, 2.13, 1.02], -3.55, .93, .18, .27],
    [[.77, 1.66, .85], -2.94, 1.18, -.55, .3],
    [[1.77, .88, .85], -1.78, 2.42, -.52, -.27],
    [[1.31, .65, .78], -.31, 2.15, -.63, .2],
    [[1.24, 1.39, .79], 1.78, .75, -.58, .37],
    [[2.54, 1.18, 1.17], 4.2, .44, -.07, .16],
    [[1.08, .77, .86], 6.43, .24, -.59, .35],
  ];
  blocks.forEach(([size, x, y, z, rotation], index) => {
    stone(root, index % 3 ? colors.stone : colors.stoneDark, size, x, y, z, rotation);
  });
  stone(root, colors.stoneDark, [.53, .87, .37], 0, .39, .07, .22);
  const lip = stone(root, colors.chalk, [.53, .31, .35], 0, .8, .33, -.25);
  lip.rotation.z = .18;
  const stars = [
    [1.00, 11.88], [1.13, 9.15], [.32, 6.2],
  ];
  return stars.map(([x, z], i) => {
    const ring = mesh(scene, new THREE.TorusGeometry(.35 + i * .13, .022, 5, 28),
      new THREE.MeshBasicMaterial({color: '#fce2a4', transparent: true, opacity: 0, depthWrite: false}),
      x, .044 + .001 * i, z);
    ring.rotation.x = -Math.PI / 2;
    ring.castShadow = false;
    ring.visible = false;
    return ring;
  });
}

function trail(scene, colors, points) {
  const marker = new THREE.DodecahedronGeometry(1);
  for (let i = 0; i < points.length; i++) {
    const [x, z] = points[i];
    const rock = mesh(scene, marker, i % 3 ? colors.pebble : colors.chalk, x, .039, z);
    rock.scale.set(.22 + .04 * (i % 4), .092, .14 + .06 * (i % 3));
    rock.rotation.y = .35 * i;
    if (i % 3 === 0) {
      const small = mesh(scene, marker, colors.pebble, x + .31, .025, z + .25);
      small.scale.set(.13, .06, .15);
    }
  }
}

function makePlane(scene, colors) {
  const plane = group(scene, -16.8, .04, -6.35);
  plane.rotation.y = .2;
  const shell = mesh(plane, new THREE.CylinderGeometry(.34, .52, 3.65, 8), colors.linen, 0, .57, 0);
  shell.rotation.x = Math.PI / 2;
  const cowling = cylinder(plane, colors.planeRed, .47, .43, .36, 0, .57, 1.71, 9);
  cowling.rotation.x = Math.PI / 2;
  const hub = cylinder(plane, colors.stoneDark, .15, .15, .29, 0, .57, 1.99, 7);
  hub.rotation.x = Math.PI / 2;
  const prop = box(plane, colors.wood, [.085, 1.87, .045], 0, .57, 2.11);
  prop.rotation.z = -.85;
  box(plane, colors.planeRed, [.075, .72, .53], 0, .89, -1.42).rotation.x = -.24;
  box(plane, colors.planeRed, [1.47, .075, .48], 0, .56, -1.51).rotation.z = .16;
  box(plane, colors.linen, [3.11, .09, .74], -1.44, .61, .5).rotation.z = -.14;
  box(plane, colors.linen, [2.86, .09, .72], 1.39, .51, .45).rotation.z = -.24;
  for (const side of [-1, 1]) {
    const wing = box(plane, colors.linen, [2.80, .10, .77], side * 1.39, 1.32, .38);
    wing.rotation.z = side * .08;
    for (const x of [.82, 2.27]) {
      const spar = box(plane, colors.wood, [.041, .71, .038], side * x, .94, .61);
      spar.rotation.z = .12 * side;
    }
    const wheel = cylinder(plane, colors.ink, .237, .237, .133, side * .482, .218, .87, 9);
    wheel.rotation.z = Math.PI / 2;
  }
  box(plane, colors.planeRed, [.62, .06, .43], -2.50, 1.41, .39).rotation.z = -.12;
  const hatch = box(plane, colors.ink, [.55, .045, .67], 0, .943, .04);
  hatch.rotation.x = .06;
}

function makePilot(scene, colors) {
  const root = group(scene, PILOT[0], 0, PILOT[1]);
  root.rotation.y = .88;
  box(root, colors.wood, [.48, .25, .44], 0, .15, -.14);
  const figure = group(root, 0, .34, 0);
  const body = stone(figure, colors.coat, [.29, .36, .205], 0, .36, -.012);
  body.rotation.x = .11;
  for (const sign of [-1, 1]) {
    const knee = box(figure, colors.coat, [.16, .16, .39], sign * .128, .09, .105);
    knee.rotation.x = -.25;
    box(figure, colors.boot, [.151, .36, .15], sign * .128, -.105, .24).rotation.x = -.29;
    box(figure, colors.boot, [.17, .102, .243], sign * .128, -.267, .27);
    box(figure, colors.coat, [.13, .39, .15], sign * .268, .283, .04).rotation.x = -.67;
    stone(figure, colors.skin, [.078, .07, .085], sign * .28, .126, .155);
  }
  const head = group(figure, 0, .74, .022);
  stone(head, colors.skin, [.199, .234, .182], 0, 0, 0);
  stone(head, colors.cap, [.211, .165, .185], 0, .106, -.02);
  for (const sign of [-1, 1]) {
    const frame = cylinder(head, colors.cap, .071, .071, .028, sign * .086, .075, .153, 7);
    frame.rotation.x = Math.PI / 2;
    const glass = cylinder(head, colors.glass, .049, .049, .011, sign * .086, .075, .172, 7);
    glass.rotation.x = Math.PI / 2;
    stone(head, colors.ink, [.017, .020, .014], sign * .071, -.028, .171);
  }
  stone(head, colors.skin, [.050, .047, .048], 0, -.049, .167);
  const scarf = box(figure, colors.planeRed, [.335, .080, .245], 0, .57, .072);
  scarf.rotation.z = .14;
  box(figure, colors.planeRed, [.118, .295, .052], -.082, .445, .196).rotation.z = -.23;
  return {root, head};
}

function makeWell(scene, colors) {
  const root = group(scene, WELL[0], 0, WELL[1]);
  cylinder(root, colors.stoneDark, .95, 1.02, .19, 0, .083, 0, 12);
  const ring = mesh(root, new THREE.CylinderGeometry(.78, .88, .62, 12, 1, true),
    colors.chalkDouble, 0, .40, 0);
  ring.receiveShadow = true;
  disk(root, colors.ink, .75, 0, .174, 0);
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6;
    const tile = box(root, i % 4 ? colors.chalk : colors.pebble, [.26, .12, .39],
      Math.cos(angle) * .74, .708, Math.sin(angle) * .74);
    tile.rotation.y = -angle;
    const joint = box(root, colors.stoneDark, [.024, .13, .038],
      Math.cos(angle) * .794, i % 2 ? .43 : .325, Math.sin(angle) * .794);
    joint.rotation.y = -angle;
  }
  for (const side of [-1, 1]) {
    box(root, colors.stone, [.20, 1.53, .22], side * .83, .975, 0).rotation.z = side * .025;
    box(root, colors.chalk, [.29, .13, .32], side * .83, 1.766, 0);
  }
  const beam = cylinder(root, colors.wood, .078, .095, 1.88, 0, 1.49, 0, 8);
  beam.rotation.z = Math.PI / 2;
  box(root, colors.wood, [.15, .12, .46], .06, 1.50, .18);
  const crank = group(root, .966, 1.49, 0);
  box(crank, colors.stoneDark, [.072, .289, .063], 0, -.121, 0);
  cylinder(crank, colors.wood, .057, .067, .257, .082, -.267, .01, 7).rotation.z = Math.PI / 2;
  const rope = cylinder(root, colors.rope, .023, .025, 1, .06, 1.07, .36, 5);
  const bucket = group(root, .06, BUCKET_BOTTOM, .36);
  for (let i = 0; i < 11; i++) {
    const angle = i * 2 * Math.PI / 11;
    box(bucket, i % 3 ? colors.wood : colors.cap, [.074, .213, .024],
      Math.cos(angle) * .141, .108, Math.sin(angle) * .141).rotation.y = -angle + Math.PI / 2;
  }
  const rim = mesh(bucket, new THREE.TorusGeometry(.143, .018, 4, 11), colors.stoneDark, 0, .212, 0);
  rim.rotation.x = Math.PI / 2;
  const water = disk(bucket, colors.water, .125, 0, .186, 0);
  disk(bucket, colors.waterLight, .044, .036, .190, -.03);
  const bail = mesh(bucket, new THREE.TorusGeometry(.132, .012, 4, 12, Math.PI), colors.stoneDark, 0, .217, 0);
  bail.castShadow = false;
  return {bucket, rope, crank, water};
}

function makeWall(scene, colors) {
  const root = group(scene, WALL[0], 0, WALL[1]);
  root.rotation.y = .53;
  const stones = [
    [-1.62, .22, 1.16, .42], [-.47, .21, 1.10, .44], [.72, .21, 1.21, .44], [1.61, .21, .52, .40],
    [-1.74, .65, .75, .40], [-.77, .66, 1.12, .38], [.28, .64, .92, .43], [1.20, .65, .63, .39],
    [-1.46, 1.06, 1.11, .40], [-.32, 1.06, 1.07, .41], [-1.71, 1.47, .63, .38], [-.91, 1.47, .79, .36],
  ];
  for (const [i, [x, y, width, height]] of stones.entries()) {
    const block = box(root, i % 4 ? colors.chalk : colors.pebble, [width, height, .56 - .03 * (i % 3)],
      x, y, .024 * (i % 4));
    block.rotation.y = .044 * ((i % 5) - 2);
    block.rotation.z = .023 * ((i % 3) - 1);
  }
  stone(root, colors.stoneDark, [.41, .22, .28], -2.26, .17, .57, .23);
  stone(root, colors.pebble, [.41, .25, .37], 1.77, .17, .75, .42);
}

export function createEarthDesert(ctx, journey) {
  const {scene, state} = ctx;
  const colors = {
    stone: material('#987573'),
    stoneDark: material('#705762'),
    chalk: material('#bc9b85'),
    chalkDouble: material('#bc9b85', {side: THREE.DoubleSide}),
    pebble: material('#ab7c6f'),
    gold: material('#b78543'),
    ochre: material('#d9a958'),
    ink: material('#312c3c'),
    wood: material('#9b6454'),
    rope: material('#b5a58c'),
    linen: material('#dfb993'),
    planeRed: material('#ae685f'),
    coat: material('#5d7180'),
    cap: material('#765753'),
    boot: material('#4f424d'),
    skin: material('#bc8d75'),
    glass: material('#89ada3'),
    water: material('#74adac', {roughness: .29, emissive: '#33505c', emissiveIntensity: .23}),
    waterLight: new THREE.MeshBasicMaterial({color: '#e0e3b8', transparent: true, opacity: .68}),
  };
  const snakeHead = makeSnake(scene, colors);
  const rings = makeRidge(scene, colors);
  trail(scene, colors, [
    [-.73, 25.44], [-1.36, 24.62], [-1.75, 23.75], [-1.42, 20.54], [-.95, 19.2],
    [-.13, 17.76], [.28, 16.1], [.52, 14.53], [.68, 13.11], [1.18, 10.03],
    [.75, 8.93], [.42, 7.56], [.11, 6.41],
  ]);
  const finale = group(scene, 0, 0, 0);
  const finalePhases = new Set(['pilot', 'well', 'farewell', 'finished']);
  const inFinale = () => finalePhases.has(journey.phase());
  finale.visible = inFinale();
  trail(finale, colors, [
    [8.28, -5.55], [6.79, -6.30], [4.77, -6.77], [2.77, -6.89], [.56, -7.02],
    [-1.84, -7.06], [-4.43, -7], [-6.9, -6.98], [-9.45, -7.03], [-12.12, -7.1],
    [-14.62, -8.97], [-16.34, -9.68], [-18.02, -10.36], [-18.73, -10.84],
    [-19.09, -13.01], [-20.28, -14.39], [-21.55, -15.55], [-22.37, -16.46],
  ]);
  makePlane(finale, colors);
  const pilot = makePilot(finale, colors);
  const well = makeWell(finale, colors);
  makeWall(finale, colors);

  let turns = Math.max(0, Math.min(PULLS, Math.floor(Number(state.earthWellTurns) || 0)));
  let shownTurns = turns;
  let echoTime = null;
  let endTime = null;
  const inPhase = phase => () => journey.phase() === phase;
  const effects = [false, false, false];

  ctx.register(hitbox(scene, [1.4, .55, .76], -2.1, .29, 22.05), {
    label: '看那条金蛇',
    canTarget: inPhase('arrival'),
    use() {
      ctx.dialogue('金蛇抬起头。「这里是地球。要找人，可以先穿过石脊。等你想家了，再回来看看这片沙地。」', '金蛇');
      ctx.sound('wind');
      journey.advance('echo');
    },
  });

  ctx.register(hitbox(scene, [.94, .77, .50], 1, .92, 11.55), {
    label: '听岩缝里的回声',
    canTarget: inPhase('echo'),
    use() {
      if (echoTime !== null) return;
      echoTime = 0;
      ctx.sound('clap', {gain: .45});
      ctx.dialogue('小王子问：「附近有人吗？」岩缝把最后几个字送向了另一边。', '小王子');
    },
  });

  ctx.register(hitbox(scene, [.78, .97, .72], -14, 1.13, -7), {
    label: '和飞行员说话',
    canTarget: inPhase('pilot'),
    use() {
      ctx.dialogue('飞行员翻过空水壶。「飞机还没修好。我们先顺着这些石头去找水吧。」', '飞行员');
      journey.advance('well');
    },
  });

  ctx.register(hitbox(scene, [.44, .54, .62], -19.4, 1.18, -11.10), {
    label: () => shownTurns < turns - .06 ? '井绳正在移动' : turns < PULLS ? '拉井绳' : '取一捧水',
    canTarget: inPhase('well'),
    use() {
      if (shownTurns < turns - .06) return;
      if (turns < PULLS) {
        turns += 1;
        state.earthWellTurns = turns;
        ctx.save();
        ctx.sound(turns === PULLS ? 'glass' : 'wood');
        if (turns === 1) ctx.clue('绳轮轻轻响了一声，井底有水声。');
        if (turns === PULLS) ctx.clue('木桶升到了石沿。水面盛着一点晨光。');
        return;
      }
      ctx.sound('glass');
      ctx.dialogue('两个人分着喝了水。小王子望着更远处的断墙：「我还记得来时那片沙地。」', '小王子');
      journey.advance('farewell');
    },
  });

  ctx.register(hitbox(scene, [1.34, .84, .66], -23.8, 1.08, -17), {
    label: () => journey.phase() === 'finished' ? '望向星空' : '在断墙边停下',
    canTarget: () => journey.phase() === 'farewell' || journey.phase() === 'finished',
    use() {
      if (journey.phase() === 'finished') {
        ctx.dialogue('飞行员后来常常抬头。他想，在某颗很小的星星上，也许还亮着一扇窗。', '飞行员');
        return;
      }
      if (endTime !== null) return;
      endTime = 0;
      ctx.sound('wind');
      ctx.dialogue('小王子对飞行员说：「以后听到长长的风声，就当我在另一头笑。」夜色漫过脚边的石块。', '小王子');
    },
  });

  function updateEcho(dt) {
    if (echoTime === null) return;
    echoTime += dt;
    for (const [i, ring] of rings.entries()) {
      const age = echoTime - (.17 + i * .46);
      ring.visible = age >= 0 && age < .65;
      if (!ring.visible) continue;
      if (!effects[i]) {
        ctx.sound('echo', {pan: (i - 1) * .35, gain: .64 - i * .13});
        effects[i] = true;
      }
      ring.scale.setScalar(.69 + age * 1.5);
      ring.material.opacity = .68 * (1 - age / .65);
    }
    if (echoTime >= 1.85) {
      echoTime = null;
      journey.advance('garden');
      ctx.clue('回声慢慢散开。石缝另一侧，地面留下了一列向北的浅石。');
    }
  }

  function updateWell(dt) {
    shownTurns = Math.min(turns, shownTurns + dt * 1.75);
    const height = THREE.MathUtils.lerp(BUCKET_BOTTOM, BUCKET_TOP, shownTurns / PULLS);
    well.bucket.position.y = height;
    well.crank.rotation.x = shownTurns * Math.PI * 1.65;
    const bottom = height + .337;
    well.rope.position.y = (1.49 + bottom) / 2;
    well.rope.scale.y = Math.max(.01, 1.49 - bottom);
  }

  function updateEnding(dt) {
    if (endTime === null) return;
    const last = endTime;
    endTime += dt;
    if (last < 2.2 && endTime >= 2.2) {
      ctx.dialogue('沙地上安静下来。飞行员只记得，那天夜里星星一直都在。', '飞行员');
    }
    if (endTime >= 4.2) {
      endTime = null;
      journey.advance('finished');
      ctx.complete();
    }
  }

  updateWell(0);
  return {
    update(dt, time) {
      finale.visible = inFinale();
      snakeHead.rotation.y = .18 * Math.sin(time * .93);
      pilot.head.rotation.x = .10 + .036 * Math.sin(time * 1.52);
      const returning = journey.phase() === 'farewell' || journey.phase() === 'finished';
      pilot.root.position.set(returning ? -24.25 : PILOT[0], 0, returning ? -16.0 : PILOT[1]);
      pilot.root.rotation.y = returning ? 1.55 : .88;
      well.water.material.emissiveIntensity = .20 + .045 * Math.sin(time * 1.48);
      updateEcho(dt);
      updateWell(dt);
      updateEnding(dt);
      if (journey.phase() === 'finished' && !state.complete) ctx.complete();
    },
    canWalk(point) {
      const plane = Math.abs(point.x + 16.8) < 2.85 && Math.abs(point.z + 6.35) < .86;
      const atWell = Math.hypot(point.x - WELL[0], point.z - WELL[1]) < .97;
      const atWall = Math.abs(point.x - WALL[0]) < 1.14 && Math.abs(point.z - WALL[1]) < .56;
      const leftRidge = point.x < -.90 && point.x > -6.85 && point.z > 10.58 && point.z < 11.92;
      const rightRidge = point.x > 2.10 && point.x < 8.35 && point.z > 10.47 && point.z < 11.83;
      return !leftRidge && !rightRidge && (!inFinale() || (!plane && !atWell && !atWall));
    },
  };
}
