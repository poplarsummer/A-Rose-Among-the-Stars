import * as THREE from 'three';
import {createB612} from './chapters/b612.js';
import {createKing} from './chapters/king.js';
import {createVanity} from './chapters/vanity.js';
import {createDrunkard} from './chapters/drunkard.js';
import {createMerchant} from './chapters/merchant.js';
import {createLamp} from './chapters/lamp.js';
import {createGeographer} from './chapters/geographer.js';
import {createEarth} from './chapters/earth.js';
import {createCover} from './cover.js';
import {isUnlocked, readProgress, writeProgress} from './progress.js';
import {createSound} from './sound.js';

const rotationStep = Math.PI / 12;

const get = id => document.getElementById(id);
const ui = Object.fromEntries([
  'viewport', 'cover', 'start', 'coverJournal', 'hud', 'chapterNumber', 'chapterTitle',
  'objective', 'mute', 'openJournal', 'reticle', 'prompt', 'message', 'resumeCanvas', 'lookControl',
  'journal', 'journalNote', 'closeJournal', 'journalResume', 'entries', 'ending',
  'endingNote', 'endJournal', 'endStay'
].map(id => [id, get(id)]));

try {
  run();
} catch (error) {
  console.error(error);
  ui.start.disabled = true;
  ui.coverJournal.disabled = true;
  document.querySelector('.cover-description').textContent = '三维画面未能启动。请用启用了 WebGL 的桌面浏览器打开。';
}

function run() {
  const chapters = [
    {id: 'b612', name: 'B 612 的傍晚', location: 'B 612', create: createB612},
    {id: 'king', name: '325 号星球的国王', location: '小行星 325', requires: 'b612', create: createKing},
    {id: 'vanity', name: '326 号星球的爱虚荣者', location: '小行星 326', requires: 'king', create: createVanity},
    {id: 'drunkard', name: '327 号星球的酒鬼', location: '小行星 327', requires: 'vanity', create: createDrunkard},
    {id: 'merchant', name: '328 号星球的商人', location: '小行星 328', requires: 'drunkard', create: createMerchant},
    {id: 'lamp', name: '329 号星球的点灯人', location: '小行星 329', requires: 'merchant', create: createLamp},
    {id: 'geographer', name: '330 号星球的地理学家', location: '小行星 330', requires: 'lamp', create: createGeographer},
    {id: 'earth', name: '地球 · 麦田与星光', location: '地球', requires: 'geographer', create: createEarth}
  ];
  const progress = readProgress(chapters);
  const audio = createSound();
  audio.mute(progress.muted);

  const renderer = new THREE.WebGLRenderer({antialias: true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.32;
  ui.viewport.append(renderer.domElement);

  const coverScene = new THREE.Scene();
  const coverArt = createCover(coverScene);
  const camera = new THREE.PerspectiveCamera(60, 1, .05, 160);
  camera.rotation.order = 'YXZ';
  const carryScene = new THREE.Scene();
  const carryView = new THREE.Group();
  carryView.matrixAutoUpdate = false;
  carryScene.add(carryView, new THREE.HemisphereLight(0xffedda, 0xc3b4d5, 2.2));
  const keys = new Set();
  const ray = new THREE.Raycaster();
  ray.far = 3.15;
  const center = new THREE.Vector2(0, 0);
  const placementPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const walk = new THREE.Vector3();
  const clock = new THREE.Clock();

  let scene = coverScene;
  let level;
  let current;
  let entries = [];
  let held = null;
  let carryModel;
  let carryRotation = 0;
  let yaw = 0;
  let pitch = 0;
  let elapsed = 0;
  let messageUntil = 0;
  let completeAt = Infinity;
  let dragLook = false;
  let dragging = false;

  function resize() {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  }
  window.addEventListener('resize', resize);
  resize();

  function save() {
    ui.journalNote.textContent = writeProgress(progress)
      ? '从 B 612 出发，沿着手记回到走过的星球。'
      : '这个浏览器暂时无法写入存档。进度会保留到关闭或刷新页面前。';
  }

  function message(text) {
    ui.message.textContent = text;
    messageUntil = elapsed + Math.max(4, Math.min(8, text.length * .16));
  }

  function updateMute() {
    ui.mute.setAttribute('aria-pressed', String(progress.muted));
    ui.mute.textContent = progress.muted ? '静音' : '声音';
  }
  updateMute();
  ui.mute.onclick = () => {
    progress.muted = !progress.muted;
    audio.start();
    audio.mute(progress.muted);
    updateMute();
    save();
  };

  function release() {
    if (!held) return;
    held.object.visible = true;
    carryModel.removeFromParent();
    held = null;
    carryModel = undefined;
  }

  function disposeScene(oldScene) {
    const geometries = new Set();
    const materials = new Set();
    const textures = new Set();
    oldScene.traverse(object => {
      if (object.geometry) geometries.add(object.geometry);
      if (object.material) {
        for (const material of [object.material].flat()) materials.add(material);
      }
      object.shadow?.dispose();
    });
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if (value?.isTexture) textures.add(value);
      }
      material.dispose();
    }
    if (oldScene.background?.isTexture) textures.add(oldScene.background);
    for (const texture of textures) texture.dispose();
    for (const geometry of geometries) geometry.dispose();
  }

  function enter(chapter) {
    level?.onExit?.();
    release();
    scene.remove(camera);
    if (scene !== coverScene) disposeScene(scene);
    keys.clear();
    current = chapter;
    progress.current = chapter.id;
    const state = progress.chapters[chapter.id] ??= {};
    elapsed = 0;
    completeAt = Infinity;
    scene = new THREE.Scene();
    scene.add(camera);
    entries = [];
    ui.cover.hidden = true;
    ui.hud.hidden = false;
    ui.chapterNumber.textContent = chapter.location;
    ui.chapterTitle.textContent = chapter.name;
    ui.message.textContent = '';
    ui.objective.textContent = '';
    ui.prompt.textContent = '';
    level = chapter.create({
      scene, camera, state, rotationStep,
      register(object, options) {
        const entry = {object, ...options};
        entries.push(entry);
        return entry;
      },
      message,
      objective: text => { ui.objective.textContent = text; },
      save,
      sound: audio.sound,
      held: () => held,
      complete() {
        if (state.complete) return;
        state.complete = true;
        save();
        audio.sound('chime');
        completeAt = elapsed + (chapter.id === 'lamp' || chapter.id === 'earth' ? 4 : 2.4);
      }
    });
    camera.position.copy(level.spawn);
    camera.position.y += 1.32;
    yaw = level.yaw ?? 0;
    pitch = level.pitch ?? -.08;
    updateView();
    audio.breeze(chapter.id === 'b612' ? .54 : .24);
    save();
    requestLook();
  }

  function renderJournal() {
    const next = chapters.find(chapter => isUnlocked(chapter, progress) && !progress.chapters[chapter.id]?.complete);
    ui.entries.replaceChildren(...chapters.map(chapter => {
      const row = document.createElement('button');
      row.className = 'entry';
      const title = document.createElement('strong');
      const badge = document.createElement('span');
      title.textContent = chapter.name;
      const state = progress.chapters[chapter.id];
      const unlocked = isUnlocked(chapter, progress);
      badge.textContent = !unlocked ? '待解锁'
        : state?.complete ? '已到访'
        : state ? '继续探索'
        : chapter === next && chapter.requires ? '推荐下一站' : '出发';
      row.disabled = !unlocked;
      row.append(title, badge);
      row.onclick = () => {
        ui.journal.close();
        if (current === chapter) requestLook();
        else enter(chapter);
      };
      return row;
    }));
  }

  function pauseFor(dialog) {
    keys.clear();
    dragging = false;
    if (document.pointerLockElement) document.exitPointerLock();
    audio.breeze(0);
    dialog.showModal();
    syncPointer();
  }

  function showJournal() {
    renderJournal();
    pauseFor(ui.journal);
  }

  function closeJournal() {
    ui.journal.close();
    if (current) requestLook();
  }

  function requestLook() {
    if (!current || ui.journal.open || ui.ending.open) return;
    audio.start();
    audio.breeze(current.id === 'b612' ? .54 : .24);
    if (cameraLocked()) return;
    if (dragLook) {
      syncPointer();
      return;
    }
    try {
      const request = renderer.domElement.requestPointerLock?.();
      request?.catch(enableDragLook);
      if (!renderer.domElement.requestPointerLock) enableDragLook();
    } catch {
      enableDragLook();
    }
  }

  function cameraLocked() {
    return document.pointerLockElement === renderer.domElement;
  }

  function gameplayActive() {
    return current && !ui.journal.open && !ui.ending.open && (cameraLocked() || dragLook);
  }

  function enableDragLook() {
    if (dragLook) return;
    dragLook = true;
    ui.lookControl.textContent = '按住左键拖动 环顾';
    syncPointer();
    if (current) message('按住鼠标左键拖动画面可以环顾。');
  }

  function syncPointer() {
    keys.clear();
    ui.resumeCanvas.hidden = !current || cameraLocked() || dragLook || ui.journal.open || ui.ending.open;
  }

  ui.start.textContent = progress.chapters.b612 ? '继续旅行' : '开始旅行';
  ui.start.onclick = () => enter(chapters.find(chapter => chapter.id === progress.current));
  ui.coverJournal.onclick = showJournal;
  ui.openJournal.onclick = showJournal;
  ui.closeJournal.onclick = closeJournal;
  ui.journalResume.onclick = closeJournal;
  ui.journal.oncancel = event => {
    event.preventDefault();
    closeJournal();
  };
  ui.endJournal.onclick = () => {
    ui.ending.close();
    showJournal();
  };
  ui.endStay.onclick = () => {
    ui.ending.close();
    requestLook();
  };
  ui.ending.oncancel = event => {
    event.preventDefault();
    ui.endStay.click();
  };
  ui.resumeCanvas.onclick = requestLook;
  renderer.domElement.addEventListener('mousedown', () => {
    if (!current) return;
    if (dragLook) dragging = true;
    else requestLook();
  });
  document.addEventListener('mouseup', () => { dragging = false; });
  document.addEventListener('pointerlockchange', syncPointer);
  document.addEventListener('pointerlockerror', enableDragLook);
  window.addEventListener('blur', () => {
    dragging = false;
    keys.clear();
  });

  function updateView() {
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
    camera.updateMatrixWorld();
  }

  document.addEventListener('mousemove', event => {
    if (!gameplayActive() || (!cameraLocked() && !dragging)) return;
    yaw -= event.movementX * .0026;
    pitch = THREE.MathUtils.clamp(pitch - event.movementY * .0026, -1.43, 1.43);
    updateView();
  });

  document.addEventListener('keydown', event => {
    if (event.code === 'KeyJ' && !event.repeat && current && !ui.ending.open) {
      event.preventDefault();
      if (ui.journal.open) closeJournal();
      else showJournal();
      return;
    }
    if (!gameplayActive()) return;
    keys.add(event.code);
    if (event.repeat) return;
    if (event.code === 'KeyE') interact();
    if (held && (event.code === 'KeyQ' || event.code === 'KeyR')) {
      carryRotation += (event.code === 'KeyQ' ? -1 : 1) * rotationStep;
    }
  });
  document.addEventListener('keyup', event => keys.delete(event.code));

  function targetAtCenter() {
    ray.setFromCamera(center, camera);
    const roots = entries.filter(entry => entry !== held && entry.object.visible && entry.canTarget?.() !== false);
    const hits = ray.intersectObjects(roots.map(entry => entry.object), true);
    for (const hit of hits) {
      let node = hit.object;
      while (node?.visible) {
        const entry = roots.find(item => item.object === node);
        if (entry) return entry;
        node = node.parent;
      }
    }
    return null;
  }

  function targetLabel(entry) {
    return typeof entry.label === 'function' ? entry.label(entry) : entry.label;
  }

  function pickup(entry) {
    held = entry;
    carryRotation = entry.object.rotation.y;
    carryModel = entry.object.clone(true);
    if (entry.inspectCarry) {
      carryModel.position.set(.28, -.13, -.93);
      carryModel.scale.multiplyScalar(.33);
      carryView.add(carryModel);
    } else {
      carryModel.position.set(.44, -.45, -1.24);
      carryModel.scale.multiplyScalar(.37);
      camera.add(carryModel);
    }
    carryModel.traverse(child => { child.castShadow = false; });
    entry.object.visible = false;
    audio.sound('wood');
  }

  function interact() {
    const target = targetAtCenter();
    if (!held) {
      if (target?.pickup) pickup(target);
      else target?.use?.(target);
      return;
    }

    const placementY = held.placementY ?? 0;
    placementPlane.constant = -placementY;
    const position = ray.ray.intersectPlane(placementPlane, new THREE.Vector3());
    const reach = position && ray.ray.origin.distanceTo(position);
    if (!position || reach > ray.far) {
      message(placementY === 0 ? '低头对准附近的地面或安放点。' : '请把准星对准附近的安放位置。');
      return;
    }
    const pose = {position, rotation: carryRotation, target};
    if (held.place) {
      if (!held.place(held, pose)) return;
    } else {
      if (Math.hypot(position.x, position.z) > level.radius - .2) {
        message('这里已经是星球边缘了。');
        return;
      }
      held.object.position.copy(position);
      held.object.rotation.y = carryRotation;
      audio.sound('wood');
    }
    release();
    save();
  }

  function move(dt) {
    const x = Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
    const z = Number(keys.has('KeyS')) - Number(keys.has('KeyW'));
    if (!x && !z) return;
    walk.set(x, 0, z).normalize().applyAxisAngle(THREE.Object3D.DEFAULT_UP, yaw).multiplyScalar(2.65 * dt);
    walk.add(camera.position);
    const distance = Math.hypot(walk.x, walk.z);
    if (distance > level.radius) {
      walk.x *= level.radius / distance;
      walk.z *= level.radius / distance;
    }
    if (level.canWalk?.(walk) !== false) camera.position.copy(walk);
    camera.updateMatrixWorld();
  }

  const inverseCamera = new THREE.Quaternion();
  const carryHeading = new THREE.Quaternion();
  const inspectionTilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 3);
  function updatePrompt() {
    const target = targetAtCenter();
    if (held) {
      if (held.inspectCarry) {
        carryHeading.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, carryRotation - yaw);
        carryModel.quaternion.copy(inspectionTilt).multiply(carryHeading);
      } else {
        inverseCamera.copy(camera.quaternion).invert();
        carryHeading.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, carryRotation);
        carryModel.quaternion.copy(inverseCamera).multiply(carryHeading);
      }
    }
    const label = target && targetLabel(target);
    const text = held
      ? `E 安放${label ? ' · ' + label : ''}　Q / R 旋转`
      : label ? `E ${label}` : '';
    if (ui.prompt.textContent !== text) ui.prompt.textContent = text;
    ui.reticle.classList.toggle('target', Boolean(target));
  }

  renderer.setAnimationLoop(() => {
    const dt = Math.min(.2, clock.getDelta());
    if (!level) {
      coverArt.update(clock.elapsedTime, camera);
    } else if (gameplayActive()) {
      elapsed += dt;
      move(Math.min(.05, dt));
      level.update(dt, elapsed);
      scene.updateMatrixWorld();
      updatePrompt();
      if (elapsed >= messageUntil) ui.message.textContent = '';
      if (elapsed >= completeAt) {
        completeAt = Infinity;
        if (current.id === 'earth') {
          const next = chapters.find(chapter => !progress.chapters[chapter.id]?.complete);
          ui.endingNote.textContent = next
            ? `手记里还有一页空着。你可以回到「${next.name}」。`
            : '八页手记都写好了。你随时可以翻回走过的星球。';
          pauseFor(ui.ending);
        } else showJournal();
      }
    }
    renderer.render(scene, camera);
    if (held?.inspectCarry) {
      carryView.matrix.copy(camera.matrixWorld);
      carryView.matrixWorldNeedsUpdate = true;
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(carryScene, camera);
      renderer.autoClear = true;
    }
  });
}
