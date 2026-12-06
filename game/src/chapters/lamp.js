import * as THREE from 'three'

const TAU = Math.PI * 2
const CYCLE_SECONDS = 18
const SETTINGS = ['偏早', '准时', '偏晚']
const OFFSET = [-0.078, 0, 0.078]
const DUSK = new THREE.Color('#eda38b')
const DAWN = new THREE.Color('#f9b276')
const DAY = new THREE.Color('#618ec0')
const NIGHT = new THREE.Color('#121e45')
const DAYLIGHT = new THREE.Color('#ffe3b9')
const FILL_LIGHT = new THREE.Color('#fff2d8')
const MOON_OFFSET = new THREE.Vector3(-6, 3.5, -7)
const PERSON_STANDING = new THREE.Vector3(1.15, 0, -1.19)

function standard(color, options = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.87, flatShading: true, ...options })
}

function object(parent, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

function box(parent, material, size, position) {
  return object(parent, new THREE.BoxGeometry(...size), material, ...position)
}

function cylinder(parent, material, dimensions, position) {
  return object(parent, new THREE.CylinderGeometry(...dimensions), material, ...position)
}

function randomGenerator(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function brushedTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const brush = canvas.getContext('2d')
  const pixels = brush.createImageData(128, 128)
  const random = randomGenerator(228)
  for (let i = 0; i < pixels.data.length; i += 4) {
    const value = Math.floor(194 + random() * 59)
    pixels.data.set([value, value, value, 255], i)
  }
  brush.putImageData(pixels, 0, 0)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  return texture
}

function terrain(scene, random) {
  const palette = ['#8a8295', '#747c96', '#665e77', '#9a8994', '#77758e', '#817e98']
    .map(color => new THREE.Color(color))
  const positions = []
  const colors = []
  const uvs = []
  const sections = 28
  const radii = [0.05, 1.2, 2.6, 3.85, 5.0, 4.7, 3.05, 0.1]
  const elevations = [0, 0, 0, -0.05, -0.33, -1.35, -2.85, -3.65]
  const rings = radii.map((radius, band) => Array.from({ length: sections }, (_, i) => {
    const angle = (i + (band % 2) * 0.35) / sections * TAU
    const distance = radius * (0.955 + random() * 0.09)
    return [
      Math.sin(angle) * distance,
      elevations[band] - (band > 2 ? random() * 0.13 : 0),
      Math.cos(angle) * distance,
    ]
  }))
  function triangle(a, b, c, band) {
    const color = palette[Math.floor(random() * palette.length)].clone()
    if (band > 3) color.multiplyScalar(0.83)
    for (const point of [a, b, c]) {
      positions.push(...point)
      colors.push(color.r, color.g, color.b)
      uvs.push(point[0] / 1.8, point[2] / 1.8 - point[1] / 2)
    }
  }
  for (let band = 0; band < rings.length - 1; band++) {
    const inner = rings[band]
    const outer = rings[band + 1]
    for (let i = 0; i < sections; i++) {
      const next = (i + 1) % sections
      triangle(inner[i], outer[i], outer[next], band)
      triangle(inner[i], outer[next], inner[next], band)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.computeVertexNormals()
  const ground = object(scene, geometry, standard('#ffffff', {
    vertexColors: true, side: THREE.DoubleSide, map: brushedTexture(),
  }))
  ground.castShadow = false

  const stone = standard('#9d91a0')
  const rockGeometry = new THREE.IcosahedronGeometry(1, 0)
  for (let i = 0; i < 42; i++) {
    const angle = (i / 42 + random() * 0.034) * TAU
    const distance = i < 30 ? 3.15 + random() * 1.69 : 1.4 + random() * 1.9
    const scale = distance > 4.1 ? 0.13 + random() * 0.24 : 0.035 + random() * 0.055
    const rock = object(scene, rockGeometry, stone,
      Math.sin(angle) * distance, distance > 4.1 ? -0.21 : -0.02, Math.cos(angle) * distance)
    rock.scale.set(scale * 1.7, scale * 0.75, scale)
    rock.rotation.y = random() * TAU
  }

  const pathMaterial = standard('#aca0a0')
  for (let i = 0; i < 22; i++) {
    const angle = i / 22 * TAU
    const path = cylinder(scene, pathMaterial, [0.175, 0.203, 0.047, 6],
      [1.92 * Math.sin(angle), 0.005, 1.92 * Math.cos(angle)])
    path.scale.x = 0.72 + random() * 0.4
    path.rotation.y = angle + random()
  }
}

function paintedSky(scene, random) {
  const skyMaterial = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      zenith: { value: new THREE.Color() },
      horizon: { value: new THREE.Color() },
      pair: { value: new THREE.Color('#222f50') },
      sunDirection: { value: new THREE.Vector3() },
      dusk: { value: 0 },
    },
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec3 direction;
      uniform vec3 zenith;
      uniform vec3 horizon;
      uniform vec3 pair;
      uniform vec3 sunDirection;
      uniform float dusk;
      void main() {
        vec3 p = normalize(direction);
        float grain = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
        float bands = sin(p.x * 13.0 + p.z * 6.0 + sin(p.y * 9.0)) * 0.035;
        float height = pow(clamp(p.y * 2.8 + 0.09 + bands, 0.0, 1.0), 0.65);
        float radiance = pow(max(0.0, dot(p, sunDirection)), 5.0);
        vec3 pigment = mix(horizon, zenith, height);
        pigment = mix(pigment, pair, smoothstep(0.0, 0.8, -p.y));
        pigment += vec3(0.31, 0.12, 0.033) * dusk * radiance;
        gl_FragColor = vec4(pigment * (0.92 + 0.15 * grain), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const sky = new THREE.Mesh(new THREE.SphereGeometry(55, 24, 14), skyMaterial)
  sky.renderOrder = -100
  scene.add(sky)

  const starGeometry = new THREE.BufferGeometry()
  const points = []
  const colors = []
  for (let i = 0; i < 630; i++) {
    const angle = random() * TAU
    const y = random() * 0.99 + 0.01
    const r = Math.sqrt(1 - y * y) * 40
    const intensity = 0.55 + random() * 0.45
    points.push(Math.cos(angle) * r, y * 40, Math.sin(angle) * r)
    colors.push(intensity, intensity * (0.8 + random() * 0.2), intensity * 0.84)
  }
  starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  starGeometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  const stars = new THREE.Points(starGeometry, new THREE.PointsMaterial({
    size: 1.7, sizeAttenuation: false, transparent: true, vertexColors: true,
    opacity: 0, depthWrite: false,
  }))
  scene.add(stars)

  const sun = new THREE.Mesh(new THREE.SphereGeometry(1.12, 24, 12),
    new THREE.MeshBasicMaterial({ color: '#ffe6a5', toneMapped: false }))
  scene.add(sun)
  const moon = new THREE.Mesh(new THREE.SphereGeometry(0.89, 9, 6), standard('#a8b9ed', {
    emissive: '#5e75af', emissiveIntensity: 0.65,
  }))
  scene.add(moon)
  return { uniforms: skyMaterial.uniforms, stars, sun, moon }
}

function sign(parent, text, width, height, position, tint = '#ffdeb0') {
  const canvas = document.createElement('canvas')
  canvas.width = 320
  canvas.height = Math.round(320 * height / width)
  const painter = canvas.getContext('2d')
  const aspect = canvas.height
  painter.fillStyle = '#282b3a'
  painter.fillRect(0, 0, canvas.width, aspect)
  painter.strokeStyle = '#bb946f'
  painter.lineWidth = 3
  painter.strokeRect(4, 4, canvas.width - 8, aspect - 8)
  painter.textAlign = 'center'
  painter.textBaseline = 'middle'
  painter.font = 'bold 43px "Microsoft YaHei", "Noto Sans CJK SC", sans-serif'
  painter.fillStyle = tint
  painter.fillText(text, canvas.width / 2, aspect / 2, canvas.width - 18)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: texture }))
  plate.position.set(...position)
  parent.add(plate)
  return plate
}

function softGlow() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const painter = canvas.getContext('2d')
  const gradient = painter.createRadialGradient(64, 64, 0, 64, 64, 64)
  gradient.addColorStop(0, 'rgba(255,219,131,0.85)')
  gradient.addColorStop(0.25, 'rgba(255,191,97,0.48)')
  gradient.addColorStop(0.65, 'rgba(255,157,75,0.10)')
  gradient.addColorStop(1, 'rgba(255,155,51,0)')
  painter.fillStyle = gradient
  painter.fillRect(0, 0, 128, 128)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function lamppost(scene) {
  const iron = standard('#273148', { roughness: 0.63, metalness: 0.22 })
  const brass = standard('#ab7650', { roughness: 0.57, metalness: 0.18 })
  const base = standard('#565575')
  const enamel = standard('#eb8d45', { emissive: '#692507', emissiveIntensity: 0.4 })
  cylinder(scene, base, [0.59, 0.73, 0.15, 8], [0, 0.075, 0])
  cylinder(scene, iron, [0.36, 0.51, 0.19, 8], [0, 0.22, 0])
  cylinder(scene, iron, [0.085, 0.13, 2.02, 8], [0, 1.22, 0])
  for (const height of [0.38, 1.56, 2.13]) {
    cylinder(scene, brass, [0.113, 0.14, 0.07, 8], [0, height, 0])
  }

  cylinder(scene, iron, [0.36, 0.13, 0.15, 6], [0, 2.23, 0])
  cylinder(scene, brass, [0.33, 0.37, 0.045, 6], [0, 2.305, 0])
  cylinder(scene, iron, [0.07, 0.42, 0.25, 6], [0, 2.89, 0])
  object(scene, new THREE.IcosahedronGeometry(0.093, 1), brass, 0, 3.038, 0)
  const glass = standard('#637284', { emissive: '#ffa329', emissiveIntensity: 0 })
  const panes = cylinder(scene, glass, [0.37, 0.28, 0.48, 6], [0, 2.55, 0])
  panes.castShadow = false
  for (let i = 0; i < 6; i++) {
    const angle = i / 6 * TAU
    const rail = cylinder(scene, iron, [0.018, 0.021, 0.51, 5],
      [0.325 * Math.sin(angle), 2.55, 0.325 * Math.cos(angle)])
    rail.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(0.09 * Math.sin(angle), 0.48, 0.09 * Math.cos(angle)).normalize())
  }

  const light = new THREE.PointLight('#ffbf68', 0, 8, 1.7)
  light.position.set(0, 2.49, 0)
  scene.add(light)
  const glowTexture = softGlow()
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture, transparent: true, opacity: 0, depthWrite: false,
    blending: THREE.AdditiveBlending,
  }))
  halo.scale.set(2.12, 2.12, 1)
  halo.position.copy(light.position)
  scene.add(halo)
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 7.5), new THREE.MeshBasicMaterial({
    map: glowTexture, transparent: true, opacity: 0, depthWrite: false,
    blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -1,
  }))
  pool.rotation.x = -Math.PI / 2
  pool.position.y = 0.016
  scene.add(pool)

  box(scene, iron, [1.26, 0.63, 0.26], [0, 0.75, 0.41])
  box(scene, brass, [1.22, 0.55, 0.045], [0, 0.75, 0.55])
  box(scene, iron, [1.15, 0.49, 0.06], [0, 0.75, 0.58])
  for (const x of [-0.51, 0.51]) {
    for (const y of [0.54, 0.96]) {
      const screw = cylinder(scene, brass, [0.021, 0.021, 0.027, 6], [x, y, 0.62])
      screw.rotation.x = Math.PI / 2
    }
  }
  box(scene, iron, [0.37, 0.3, 0.14], [0, 1.35, 0.23])
  const handle = new THREE.Group()
  handle.position.set(0, 1.34, 0.33)
  scene.add(handle)
  box(handle, brass, [0.041, 0.18, 0.07], [0, 0.043, 0.033])
  object(handle, new THREE.IcosahedronGeometry(0.064, 1), enamel, 0, 0.131, 0.056)
  sign(scene, '手动灯闸', 0.36, 0.079, [0, 1.18, 0.301])

  const tabs = [-0.31, 0.31].map((x, i) => {
    sign(scene, i === 0 ? '落日亮灯' : '日出熄灯', 0.43, 0.113, [x, 0.91, 0.618],
      i === 0 ? '#ffc99b' : '#c3dafa')
    for (const mark of [-1, 0, 1]) {
      const color = mark === 0 ? brass : base
      box(scene, color, [0.021, mark === 0 ? 0.042 : 0.025, 0.016],
        [x + mark * 0.11, 0.585, 0.621])
    }
    const lever = new THREE.Group()
    lever.position.set(x, 0.65, 0.658)
    scene.add(lever)
    box(lever, brass, [0.038, 0.2, 0.054], [0, 0.066, 0.025])
    object(lever, new THREE.IcosahedronGeometry(0.056, 1),
      i === 0 ? enamel : standard('#8cb0c7'), 0, 0.157, 0.049)
    return lever
  })

  const targetMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  const handTarget = box(scene, targetMaterial, [0.43, 0.41, 0.078], [0, 1.35, 0.43])
  const tabTargets = [-0.31, 0.31].map(x =>
    box(scene, targetMaterial, [0.44, 0.44, 0.094], [x, 0.76, 0.72]))
  for (const target of [handTarget, ...tabTargets]) target.castShadow = false

  return { glass, light, halo, pool, handle, tabs, handTarget, tabTargets, iron }
}

function caretaker(scene, metal) {
  const wool = standard('#8d748d')
  const darkWool = standard('#363450')
  const skin = standard('#cc9e85')
  const felt = standard('#484a6b')
  const scarf = standard('#d3654c')
  const wooden = standard('#64516b')
  const seat = new THREE.Group()
  seat.position.set(1.58, 0, -0.91)
  seat.rotation.y = -0.54
  scene.add(seat)
  box(seat, wooden, [0.57, 0.105, 0.46], [0, 0.47, 0])
  for (const x of [-0.2, 0.2]) {
    for (const z of [-0.157, 0.157]) {
      box(seat, wooden, [0.075, 0.42, 0.075], [x, 0.21, z])
    }
  }

  const figure = new THREE.Group()
  figure.position.copy(PERSON_STANDING)
  figure.rotation.y = -0.43
  scene.add(figure)
  const body = object(figure, new THREE.IcosahedronGeometry(0.34, 1), wool, 0, 1.04, 0)
  body.scale.set(0.78, 1.19, 0.65)
  const head = new THREE.Group()
  head.position.set(0, 1.5, 0.009)
  figure.add(head)
  const face = object(head, new THREE.IcosahedronGeometry(0.19, 1), skin)
  face.scale.set(0.92, 1.14, 0.9)
  object(head, new THREE.IcosahedronGeometry(0.051, 0), skin, 0, -0.008, 0.168)
  const eyes = [-0.062, 0.062].map(x => {
    const eye = box(head, metal, [0.023, 0.014, 0.012], [x, 0.035, 0.153])
    eye.rotation.z = x * 2.6
    return eye
  })
  const brim = cylinder(head, felt, [0.225, 0.238, 0.048, 8], [0, 0.121, 0.01])
  brim.rotation.z = 0.1
  const hat = cylinder(head, felt, [0.147, 0.19, 0.14, 8], [0, 0.208, 0])
  hat.rotation.z = 0.13
  cylinder(head, scarf, [0.174, 0.19, 0.035, 8], [0, 0.159, 0])
  cylinder(figure, scarf, [0.15, 0.163, 0.098, 8], [0, 1.304, 0.01])
  const scarfTail = box(figure, scarf, [0.106, 0.31, 0.042], [0.119, 1.19, 0.17])
  scarfTail.rotation.z = 0.34

  const arms = []
  const legs = []
  const boots = []
  for (const side of [-1, 1]) {
    const arm = new THREE.Group()
    arm.position.set(0.23 * side, 1.2, 0.011)
    figure.add(arm)
    cylinder(arm, wool, [0.082, 0.06, 0.36, 6], [0, -0.17, 0])
    object(arm, new THREE.IcosahedronGeometry(0.071, 1), skin, 0, -0.36, 0)
    arms.push(arm)
    const leg = new THREE.Group()
    leg.position.set(0.121 * side, 0.77, 0.005)
    figure.add(leg)
    cylinder(leg, darkWool, [0.088, 0.073, 0.38, 6], [0, -0.186, 0])
    const shin = new THREE.Group()
    shin.position.set(0, -0.375, 0)
    leg.add(shin)
    cylinder(shin, darkWool, [0.072, 0.066, 0.31, 6], [0, -0.14, 0])
    box(shin, metal, [0.146, 0.106, 0.223], [0, -0.331, 0.049])
    legs.push(leg)
    boots.push(shin)
  }

  const book = new THREE.Group()
  book.position.set(1.97, 0.15, -0.75)
  book.rotation.y = -0.42
  scene.add(book)
  box(book, wooden, [0.34, 0.095, 0.26], [0, 0, 0])
  box(book, standard('#dfc0a1'), [0.289, 0.056, 0.237], [0.011, 0.005, 0.009])
  box(book, scarf, [0.03, 0.011, 0.175], [0.068, 0.052, 0.019])
  return { figure, head, eyes, arms, legs, boots, seat, scarfTail }
}

function atmosphere(scene) {
  const fill = new THREE.HemisphereLight('#cbbade', '#6d616f', 1.5)
  scene.add(fill)
  const direct = new THREE.DirectionalLight('#ffe0b6', 2.1)
  direct.castShadow = true
  direct.shadow.mapSize.set(1024, 1024)
  direct.shadow.camera.left = direct.shadow.camera.bottom = -5.5
  direct.shadow.camera.right = direct.shadow.camera.top = 5.5
  direct.shadow.camera.near = 0.1
  direct.shadow.camera.far = 23
  direct.shadow.normalBias = 0.023
  direct.shadow.bias = -0.00021
  direct.shadow.radius = 2
  scene.add(direct, direct.target)
  return { fill, direct }
}

function animatePerson(person, dozing, time, blend) {
  const { figure, head, eyes, arms, legs, boots, seat, scarfTail } = person
  const sleep = blend
  figure.position.lerpVectors(PERSON_STANDING, seat.position, sleep)
  figure.position.y = -0.24 * sleep
  figure.rotation.y = -0.43 + 0.13 * sleep
  head.rotation.x = (0.23 + Math.sin(time * 1.4) * 0.09) * sleep
  head.rotation.z = 0.035 * Math.sin(time * 1.3) - 0.16 * sleep
  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? -1 : 1
    arms[i].rotation.z = side * (0.21 - 0.09 * sleep)
    arms[i].rotation.x = -0.58 * sleep + Math.sin(time * 1.65 + i) * (dozing ? 0.01 : 0.06)
    legs[i].rotation.x = -sleep * 1.28
    boots[i].rotation.x = sleep * 1.28
    eyes[i].scale.y = 1 - 0.66 * sleep
  }
  scarfTail.rotation.x = -0.09 + 0.055 * Math.sin(time * 2.4)
}

function skyAndLamp(sky, lighting, lamp, turns, bulb) {
  const orbit = turns * TAU
  const altitude = -Math.sin(orbit)
  const day = THREE.MathUtils.smoothstep(altitude, -0.12, 0.44)
  const twilight = 1 - THREE.MathUtils.smoothstep(Math.abs(altitude), 0.06, 0.57)
  const direction = sky.uniforms.sunDirection.value
  direction.set(-0.91 * Math.cos(orbit), altitude * 0.85 + 0.043, -0.414 * Math.cos(orbit)).normalize()

  sky.uniforms.zenith.value.copy(NIGHT).lerp(DAY, day)
  sky.uniforms.horizon.value.copy(NIGHT).lerp(DAY, day).lerp(Math.cos(orbit) > 0 ? DUSK : DAWN, twilight * 0.88)
  sky.uniforms.dusk.value = twilight
  sky.stars.material.opacity = (1 - day) * (1 - 0.36 * twilight)
  sky.sun.position.copy(direction).multiplyScalar(36)
  sky.moon.position.copy(direction).multiplyScalar(-31).add(MOON_OFFSET)
  sky.sun.visible = altitude > -0.065
  sky.moon.visible = altitude < 0.05

  lighting.direct.position.copy(direction).multiplyScalar(8)
  lighting.direct.position.y = Math.max(lighting.direct.position.y, 1.1)
  lighting.direct.intensity = 0.16 + 1.38 * day + 0.69 * twilight
  lighting.direct.color.set('#9eacd9').lerp(DAYLIGHT, day).lerp(DAWN, twilight * 0.52)
  lighting.fill.color.set('#a5b4ea').lerp(FILL_LIGHT, day)
  lighting.fill.intensity = 0.94 + day * 1.11 + twilight * 0.2
  lamp.light.intensity = bulb * 13.6
  lamp.glass.emissiveIntensity = bulb * 2.5
  lamp.halo.material.opacity = bulb * 0.79
  lamp.pool.material.opacity = bulb * (0.92 - day * 0.55)
}

function crossed(from, to, threshold) {
  return Math.floor(to - threshold + 1e-9) > Math.floor(from - threshold + 1e-9)
}

export function createLamp(ctx) {
  const { state, scene } = ctx
  const random = randomGenerator(329)
  const sky = paintedSky(scene, random)
  terrain(scene, random)
  const lamp = lamppost(scene)
  const person = caretaker(scene, lamp.iron)
  const lighting = atmosphere(scene)
  const controls = [
    { key: 'duskTab', name: '落日亮灯', threshold: 0, on: true },
    { key: 'dawnTab', name: '日出熄灯', threshold: 0.5, on: false },
  ]
  state.duskTab ??= 0
  state.dawnTab ??= 2
  let turns = state.manualOff ? 0.5 : state.manualOn ? 0.25 : -0.11
  let powered = Boolean(state.manualOn && !state.manualOff)
  let bulb = powered ? 1 : 0
  let verified = 0
  let dozing = Boolean(state.asleep)
  let seated = dozing ? 1 : 0
  let sleepDelay = 0

  function describeGoal() {
    if (dozing) return '路灯自己守着昼夜。点灯人睡着了。'
    if (state.manualOff) {
      return verified > 0
        ? `观察下一次交接 · 已见到 ${verified}/3 次准时切换`
        : '拨动灯座两片拨片，让灯光和日落、日出同步'
    }
    if (state.manualOn) return '看灯柱另一侧。太阳升起来时，熄灯'
    return '看天色和灯柱的长影。太阳落下时，亮灯'
  }

  function switchLamp(on) {
    powered = on
    ctx.sound('click')
  }

  function useSwitch() {
    if (dozing || state.manualOff) {
      ctx.dialogue('点灯人：手闸歇一会儿吧。落日和日出，现在各有一片拨片。', '点灯人')
      return
    }
    if (!state.manualOn) {
      if (turns < -0.0001) {
        ctx.dialogue('点灯人：西边还露着太阳的一角。再等一下。', '点灯人')
        return
      }
      switchLamp(true)
      state.manualOn = true
      ctx.dialogue('点灯人：亮得正好。等影子倒向另一侧，还得麻烦你一次。', '点灯人')
    } else {
      if (turns < 0.4999) {
        ctx.dialogue('点灯人：天边还留着一点夜色。天亮了再收灯。', '点灯人')
        return
      }
      switchLamp(false)
      state.manualOff = true
      ctx.dialogue('点灯人：这两片沿着刻线拨。中间那道铜刻线，恰好对着地平线。', '点灯人')
    }
    ctx.save()
    ctx.objective(describeGoal())
  }

  ctx.register(lamp.handTarget, {
    label: () => state.manualOff
      ? '查看手闸'
      : state.manualOn ? (turns < 0.4999 ? '手闸 · 等待日出' : '手闸 · 熄灯')
        : (turns < -0.0001 ? '手闸 · 等待日落' : '手闸 · 亮灯'),
    use: useSwitch,
  })

  for (let i = 0; i < controls.length; i++) {
    const control = controls[i]
    ctx.register(lamp.tabTargets[i], {
      label: () => `${control.name}拨片 · ${SETTINGS[state[control.key]]}`,
      use: () => {
        if (!state.manualOff) {
          ctx.dialogue('点灯人：先用手闸亮一次、熄一次。看过两边的天色，就会认拨片上的刻痕了。', '点灯人')
          return
        }
        if (dozing) {
          ctx.clue('两片拨片顺着日出和日落准时交接。')
          return
        }
        state[control.key] = (state[control.key] + 1) % SETTINGS.length
        verified = 0
        ctx.sound('click')
        ctx.save()
        ctx.objective(describeGoal())
        ctx.message(`${control.name}拨片 · ${SETTINGS[state[control.key]]}。看下一轮的灯光和天色。`)
      },
    })
  }

  const talkTarget = box(scene, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
    [0.56, 1.18, 0.36], [1.15, 1.12, -1.17])
  talkTarget.castShadow = false
  ctx.register(talkTarget, {
    label: () => dozing ? '看看点灯人' : '和点灯人说话',
    use() {
      if (dozing) ctx.clue('点灯人的帽檐轻轻晃着。他总算能闭一会儿眼了。')
      else ctx.dialogue('点灯人：以前我还来得及泡茶。如今，影子刚走到脚边，又掉头跑回去了。', '点灯人')
    },
  })

  function runMechanism(previous) {
    for (const control of controls) {
      const setting = state[control.key]
      if (!crossed(previous, turns, control.threshold + OFFSET[setting])) continue
      const changed = powered !== control.on
      if (changed) switchLamp(control.on)
      if (dozing) continue
      verified = setting === 1 && changed ? verified + 1 : 0
      const moment = control.on ? '日落' : '日出'
      const action = control.on ? '亮灯' : '熄灯'
      if (verified === 3) {
        dozing = true
        sleepDelay = 2.8
        ctx.dialogue('灯光准时走完了一整轮。点灯人坐下，把帽檐拉低了些。')
      } else if (changed) {
        const feedback = ['太阳还在地平线上方', '太阳正好落到地平线', '四周已经入夜'][setting]
        const morningFeedback = ['天边还没亮', '太阳正好升到地平线', '太阳已经爬起来了'][setting]
        ctx.message(`路灯${action}了。${control.on ? feedback : morningFeedback}。`)
      } else {
        ctx.message(`${moment}的拨片到了刻线。再看一次完整的亮灯和熄灯。`)
      }
      ctx.objective(describeGoal())
    }
  }

  ctx.objective(describeGoal())
  if (dozing) ctx.dialogue('你又回到灯下了。点灯人还在打盹。')
  else ctx.dialogue('点灯人：这颗星转得太快了。来，我把手闸借给你。', '点灯人')
  skyAndLamp(sky, lighting, lamp, turns, bulb)
  animatePerson(person, dozing, 0, seated)

  return {
    spawn: new THREE.Vector3(0, 0, 3.02),
    yaw: 0,
    pitch: 0.01,
    radius: 4.12,
    canWalk(position) {
      return Math.hypot(position.x, position.z) > 0.87
        && Math.hypot(position.x - person.figure.position.x, position.z - person.figure.position.z) > 0.45
        && Math.hypot(position.x - person.seat.position.x, position.z - person.seat.position.z) > 0.36
    },
    update(dt, time) {
      const from = turns
      if (state.manualOff) {
        turns += dt / CYCLE_SECONDS
        runMechanism(from)
      } else if (state.manualOn) {
        turns = Math.min(0.5, turns + dt / (CYCLE_SECONDS * 0.64))
      } else {
        turns = Math.min(0, turns + dt / (CYCLE_SECONDS * 1.8))
      }

      if (sleepDelay > 0) {
        sleepDelay -= dt
        if (sleepDelay <= 0) finishDozing()
      }
      bulb = THREE.MathUtils.damp(bulb, powered ? 1 : 0, 9, dt)
      seated = THREE.MathUtils.damp(seated, dozing ? 1 : 0, 2.3, dt)
      lamp.handle.rotation.x = THREE.MathUtils.damp(lamp.handle.rotation.x, powered ? -0.6 : 0.71, 12, dt)
      for (let i = 0; i < controls.length; i++) {
        const tab = lamp.tabs[i]
        tab.rotation.z = THREE.MathUtils.damp(tab.rotation.z, (1 - state[controls[i].key]) * 0.76, 14, dt)
      }
      talkTarget.position.x = person.figure.position.x
      talkTarget.position.z = person.figure.position.z + 0.02
      talkTarget.position.y = dozing ? 0.98 : 1.12
      skyAndLamp(sky, lighting, lamp, turns, bulb)
      animatePerson(person, dozing, time, seated)
    },
    onExit() {
      if (sleepDelay > 0) finishDozing()
    },
  }

  function finishDozing() {
    state.asleep = true
    ctx.save()
    ctx.complete()
  }
}
