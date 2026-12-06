import * as THREE from 'three';
import {createEarthDesert} from './earth-desert.js';
import {createEarthGarden} from './earth-garden.js';

const radius = 34;
const phases = {
  arrival: {start: [0, 27], goal: '沿着沙丘走走，看看这里有什么', night: .82},
  echo: {start: [-1, 21], goal: '听听岩脊附近的回声', night: .63},
  garden: {start: [0, 8], goal: '去看看岩脊另一边的花', night: .16},
  fox: {start: [4, 1], goal: '麦田里有动静 · 去看看', night: .08},
  gardenReturn: {start: [8, -2], goal: '沿原路回到玫瑰园', night: .12},
  foxFarewell: {start: [4, 1], goal: '回到麦田，和狐狸道别', night: .32},
  pilot: {start: [-11.3, -7], yaw: 1.4, goal: '去西边的沙漠，看看那架飞机', night: .74},
  well: {start: [-12, -7], yaw: 1.08, goal: '和飞行员一起找水', night: .94},
  farewell: {start: [-17.8, -11.1], yaw: .68, goal: '和飞行员再走一段', night: .86},
  finished: {start: [-21.9, -16.4], yaw: .52, goal: '地球这一页已经写好了', night: .35}
};

function randomFrom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function makeTerrain(scene, random) {
  // Triangulate inward from several irregular rings to keep the surface flat to walk on.
  const positions = [];
  const colors = [];
  const sand = new THREE.Color('#ba927e');
  const meadow = new THREE.Color('#8f9a78');
  const roseEarth = new THREE.Color('#ad887c');
  const earth = new THREE.Color();
  const sides = 72;
  const ringCount = 21;
  const rings = Array.from({length: ringCount + 1}, (_, ring) =>
    Array.from({length: sides}, (_, i) => {
      if (ring === 0) return [0, 0];
      const angle = (i + (ring % 2) * .5) * Math.PI * 2 / sides;
      const distance = ring / ringCount * (radius + 2) + (random() - .5) * 1.26;
      return [distance * Math.cos(angle), distance * Math.sin(angle)];
    })
  );

  function triangle(a, b, c) {
    const x = (a[0] + b[0] + c[0]) / 3;
    const z = (a[1] + b[1] + c[1]) / 3;
    const grass = 1 - THREE.MathUtils.smoothstep(Math.hypot(x - 11, z + 3), 5, 13);
    const garden = 1 - THREE.MathUtils.smoothstep(Math.hypot(x, z), 3, 9);
    earth.copy(sand).lerp(roseEarth, garden * .82).lerp(meadow, grass * .86)
      .multiplyScalar(.90 + .22 * random());
    for (const point of [a, b, c]) {
      positions.push(point[0], -.035, point[1]);
      colors.push(earth.r, earth.g, earth.b);
    }
  }

  for (let ring = 1; ring <= ringCount; ring++) {
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides;
      triangle(rings[ring - 1][i], rings[ring][next], rings[ring][i]);
      if (ring > 1) triangle(rings[ring - 1][i], rings[ring - 1][next], rings[ring][next]);
    }
  }
  const surface = new THREE.BufferGeometry();
  surface.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  surface.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  surface.computeVertexNormals();
  const ground = new THREE.Mesh(surface, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 1, flatShading: true, side: THREE.DoubleSide
  }));
  ground.receiveShadow = true;
  scene.add(ground);

  const stone = new THREE.IcosahedronGeometry(1, 0);
  const shades = ['#ad8d87', '#997d7f', '#caa992'].map(color =>
    new THREE.MeshStandardMaterial({color, roughness: 1, flatShading: true}));
  for (let i = 0; i < 80; i++) {
    const angle = random() * Math.PI * 2;
    const distance = 28.5 + random() * 5.2;
    const scale = .25 + random() * .85;
    const rock = new THREE.Mesh(stone, shades[i % shades.length]);
    rock.position.set(distance * Math.cos(angle), -.22, distance * Math.sin(angle));
    rock.scale.set(scale * 1.55, scale * .55, scale);
    rock.rotation.y = angle;
    scene.add(rock);
  }

  const tracks = [
    [[1.9, 17], [1.3, 12], [.3, 8], [.9, 5.2]],
    [[4.6, -1.4], [7, -2.4], [9, -3], [10.1, -3]],
    [[-5.2, -4.8], [-8.4, -5.3], [-10.3, -6.2], [-12, -6.5]]
  ];
  const pebble = new THREE.IcosahedronGeometry(.15, 0);
  for (const route of tracks) {
    for (let i = 0; i < route.length - 1; i++) {
      for (let j = 0; j < 5; j++) {
        const t = j / 5;
        const x = THREE.MathUtils.lerp(route[i][0], route[i + 1][0], t);
        const z = THREE.MathUtils.lerp(route[i][1], route[i + 1][1], t);
        const rock = new THREE.Mesh(pebble, shades[i % shades.length]);
        rock.position.set(x + (random() - .5) * .86, .015, z + (random() - .5) * .53);
        rock.scale.set(.8 + random() * .9, .36, .7 + random() * .6);
        scene.add(rock);
      }
    }
  }
}

function makeSky(scene, random) {
  const palette = {
    horizon: {value: new THREE.Color('#eeb698')},
    zenith: {value: new THREE.Color('#7d93b2')}
  };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(108, 36, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: palette,
    vertexShader: `
      varying vec3 ray;
      void main() {
        ray = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 horizon;
      uniform vec3 zenith;
      varying vec3 ray;
      void main() {
        float y = normalize(ray).y;
        float t = smoothstep(-0.08, .65, y);
        float haze = sin(17.0 * y + .027 * ray.z) * .024 * (1.0 - t);
        gl_FragColor = vec4(mix(horizon, zenith, t) + haze, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  }));
  sky.renderOrder = -5;
  scene.add(sky);

  const points = [];
  for (let i = 0; i < 600; i++) {
    const azimuth = random() * Math.PI * 2;
    const y = .06 + random() * .91;
    const distance = 90 * Math.sqrt(1 - y * y);
    points.push(Math.cos(azimuth) * distance, y * 90, Math.sin(azimuth) * distance);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  const stars = new THREE.PointsMaterial({
    color: '#fff0d7', size: .13, transparent: true, depthWrite: false, fog: false
  });
  scene.add(new THREE.Points(geometry, stars));
  const moon = new THREE.Mesh(new THREE.SphereGeometry(2.05, 24, 14),
    new THREE.MeshBasicMaterial({color: '#fff1ce', fog: false, toneMapped: false}));
  moon.position.set(-42, 19, -42);
  scene.add(moon);
  const ambient = new THREE.HemisphereLight(0xffe0bd, 0x60516f, 1.8);
  const sun = new THREE.DirectionalLight(0xffddad, 1.65);
  sun.position.set(-16, 22, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {left: -32, right: 32, top: 32, bottom: -32, near: .1, far: 90});
  sun.shadow.bias = -.0007;
  const moonlight = new THREE.DirectionalLight(0xa7bbf6, .6);
  moonlight.position.set(-16, 19, -19);
  scene.add(ambient, sun, moonlight);
  scene.fog = new THREE.FogExp2('#9388a4', .021);

  const dusk = new THREE.Color('#eeb698');
  const twilight = new THREE.Color('#655d86');
  const blue = new THREE.Color('#7d93b2');
  const dark = new THREE.Color('#182441');
  return function applySky(night) {
    palette.horizon.value.copy(dusk).lerp(twilight, night);
    palette.zenith.value.copy(blue).lerp(dark, night);
    scene.fog.color.copy(palette.horizon.value);
    stars.opacity = night * .88;
    moon.visible = night > .36;
    sun.intensity = 1.55 - night * 1.32;
    ambient.intensity = 1.66 - night * .57;
    moonlight.intensity = .19 + night * .91;
  };
}

export function createEarth(ctx) {
  const {scene, state} = ctx;
  if (!Object.hasOwn(phases, state.phase)) state.phase = state.complete ? 'finished' : 'arrival';
  const checkpoint = phases[state.phase];
  const [x, z] = checkpoint.start;
  const random = randomFrom(2027);
  makeTerrain(scene, random);
  const applySky = makeSky(scene, random);
  let night = phases[state.phase].night;
  applySky(night);

  const journey = {
    phase: () => state.phase,
    advance(next) {
      if (!Object.hasOwn(phases, next) || state.phase === next) return;
      state.phase = next;
      ctx.objective(phases[next].goal);
      ctx.save();
    }
  };
  const desert = createEarthDesert(ctx, journey);
  const garden = createEarthGarden(ctx, journey);
  ctx.objective(phases[state.phase].goal);

  return {
    spawn: new THREE.Vector3(x, 0, z),
    yaw: checkpoint.yaw ?? 0,
    pitch: -.064,
    radius,
    canWalk(point) {
      return desert.canWalk?.(point) !== false && garden.canWalk?.(point) !== false;
    },
    update(dt, time) {
      desert.update(dt, time);
      garden.update(dt, time);
      night = THREE.MathUtils.damp(night, phases[state.phase].night, 1.35, dt);
      applySky(night);
    }
  };
}
