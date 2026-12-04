import * as THREE from 'three';

export function createCover(scene) {
  scene.background = new THREE.Color(0x181623);
  scene.add(new THREE.HemisphereLight(0xffdcbf, 0x72618c, 2.1));
  const sun = new THREE.DirectionalLight(0xffb975, 2.5);
  sun.position.set(-4, 7, 4);
  scene.add(sun);

  const planet = new THREE.Group();
  planet.rotation.set(.08, .08, -.14);
  planet.scale.setScalar(1.22);
  scene.add(planet);

  const rock = new THREE.IcosahedronGeometry(2.45, 3);
  const vertices = rock.attributes.position;
  const colors = [];
  const stone = new THREE.Color();
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i);
    const y = vertices.getY(i);
    const z = vertices.getZ(i);
    const ripple = Math.sin(x * 8 + y) * Math.cos(z * 5) * .037 + 1;
    vertices.setXYZ(i, x * ripple, y * ripple, z * ripple);
    const tone = y > 1.2 ? 0xc5a47e : y > -.4 ? 0xa37d80 : 0x5a4f72;
    stone.setHex(tone).multiplyScalar(1 + .09 * Math.sin(x * 10 + y * 3 + z * 6));
    colors.push(stone.r, stone.g, stone.b);
  }
  rock.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  rock.computeVertexNormals();
  planet.add(new THREE.Mesh(rock, new THREE.MeshStandardMaterial({vertexColors: true, flatShading: true, roughness: 1})));

  function mesh(geometry, color, x, y, z) {
    const object = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({color, roughness: 1, flatShading: true}));
    object.position.set(x, y, z);
    planet.add(object);
    return object;
  }

  mesh(new THREE.CylinderGeometry(.024, .033, 1.22, 7), 0x66816a, .15, 2.88, .95).rotation.z = -.13;
  mesh(new THREE.IcosahedronGeometry(.12, 0), 0x758f69, .02, 2.83, .99).scale.set(1.9, .4, .85);
  mesh(new THREE.IcosahedronGeometry(.13, 0), 0x758f69, .33, 3.01, 1.02).scale.set(1.65, .4, .8);
  for (let petal = 0; petal < 7; petal++) {
    const angle = petal * 2 * Math.PI / 7;
    const leaf = mesh(new THREE.IcosahedronGeometry(.22, 1), petal % 2 ? 0xc24c58 : 0xdf6570,
      .23 + Math.cos(angle) * .18, 3.48 + .025 * petal, .95 + Math.sin(angle) * .18);
    leaf.scale.set(.84, .85, .66);
    leaf.rotation.y = angle;
  }
  mesh(new THREE.IcosahedronGeometry(.16, 1), 0xf29476, .23, 3.56, .95);
  mesh(new THREE.CylinderGeometry(.26, .63, .95, 7), 0x685467, -1.36, 1.89, .52).rotation.z = .45;
  mesh(new THREE.CylinderGeometry(.17, .49, .6, 7), 0x7e6573, .98, 1.98, -.73).rotation.z = -.36;
  mesh(new THREE.CylinderGeometry(.13, .35, .43, 6), 0x6e596d, 1.33, 1.82, .79).rotation.z = -.48;

  const orbit = new THREE.Group();
  orbit.rotation.set(1.16, .1, -.29);
  orbit.scale.setScalar(1.22);
  scene.add(orbit);
  for (const [size, opacity] of [[3.05, .62], [3.34, .2], [3.67, .13]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(size, .009, 6, 132),
      new THREE.MeshBasicMaterial({color: 0xe4b78e, transparent: true, opacity}));
    orbit.add(ring);
  }
  const moon = new THREE.Mesh(new THREE.IcosahedronGeometry(.14, 1), new THREE.MeshStandardMaterial({color: 0xffdca0}));
  moon.position.set(3.28, -.65, 0);
  orbit.add(moon);

  const dots = [];
  for (let i = 1; i <= 380; i++) {
    const x = Math.sin(i * 18.382) * 21;
    const y = Math.sin(i * 7.23) * 13;
    dots.push(x, y, -4 - i % 17);
  }
  const stars = new THREE.BufferGeometry();
  stars.setAttribute('position', new THREE.Float32BufferAttribute(dots, 3));
  scene.add(new THREE.Points(stars, new THREE.PointsMaterial({
    color: 0xf3c59c, size: .065, transparent: true, opacity: .73
  })));

  return {
    update(time, camera) {
      const offset = THREE.MathUtils.clamp((camera.aspect - .56) * 3.9, .25, 5.3);
      planet.position.x = offset;
      orbit.position.x = offset;
      orbit.rotation.z = -.29 + Math.sin(time * .25) * .045;
      planet.rotation.y = .08 + Math.sin(time * .18) * .17;
      camera.position.set(0, 1.5, camera.aspect < 1.15 ? 13.9 : 12.7);
      camera.lookAt(0, .65, 0);
    }
  };
}
