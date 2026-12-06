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
import {createProgress, isUnlocked, readProgress, writeProgress} from './progress.js';
import {chapterCatalog, earthPhases} from './journal-catalog.js';
import {createJournal} from './journal.js';
import {createSound} from './sound.js';
import {createBookView} from './book-view.js';
import {createRecapView} from './recap-view.js';
import {createReaderView} from './reader-view.js';

const rotationStep = Math.PI / 12;

const get = id => document.getElementById(id);
const ui = Object.fromEntries([
  'viewport', 'cover', 'start', 'coverJournal', 'coverRecap', 'hud', 'chapterNumber', 'chapterTitle',
  'objective', 'mute', 'openJournal', 'reticle', 'prompt', 'message', 'resumeCanvas', 'lookControl',
  'journal', 'journalBook', 'recap', 'recapPanel', 'openRecap', 'reader', 'readerPanel', 'ending',
  'endingNote', 'endJournal', 'endStay', 'restart', 'restartError', 'cancelRestart', 'confirmRestart'
].map(id => [id, get(id)]));

try {
  run();
} catch (error) {
  console.error(error);
  ui.start.disabled = true;
  ui.coverJournal.disabled = true;
  ui.coverRecap.disabled = true;
  document.querySelector('#cover [data-restart]').disabled = true;
  document.querySelector('.cover-description').textContent = '三维画面未能启动。请用启用了 WebGL 的桌面浏览器打开。';
}

function run() {
  const factories = {
    b612: createB612, king: createKing, vanity: createVanity, drunkard: createDrunkard,
    merchant: createMerchant, lamp: createLamp, geographer: createGeographer, earth: createEarth
  };
  const chapters = chapterCatalog.map(chapter => ({...chapter, create: factories[chapter.id]}));
  let progress = readProgress(chapters);
  let journal = createJournal(progress);
  const dialogs = [ui.journal, ui.recap, ui.reader, ui.ending, ui.restart];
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
  let visit;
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
  let lookAttempt = 0;
  let legacyLookPending = false;
  let storageNote = '';

  const book = createBookView(ui.journalBook, {
    onTravel(id) {
      const chapter = chapters.find(item => item.id === id);
      if (!chapter || !isUnlocked(chapter, progress)) return;
      ui.journal.close();
      if (current === chapter) requestLook();
      else enter(chapter);
    },
    onRead(selection) {
      reader.render(journal.snapshot(), selection);
      pauseFor(ui.reader);
    },
    onClose: () => closePanel(ui.journal)
  });
  const recap = createRecapView(ui.recapPanel, {onClose: () => closePanel(ui.recap)});
  const reader = createReaderView(ui.readerPanel, {
    onClose: () => closePanel(ui.reader),
    onBack: () => pauseFor(ui.journal)
  });

  function resize() {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  }
  window.addEventListener('resize', resize);
  resize();

  function save() {
    storageNote = writeProgress(progress) ? '' : '浏览器暂时无法写入存档。进度会保留到本次会话结束。';
  }

  function displayMessage(text) {
    ui.message.textContent = text;
    messageUntil = elapsed + Math.max(4, Math.min(8, text.length * .16));
  }

  function dispatch(chapterVisit, event) {
    const changed = journal.dispatch(chapterVisit, event);
    if (changed) save();
    return changed;
  }

  function message(chapterVisit, event) {
    if (chapterVisit !== visit) return;
    displayMessage(event.text);
    dispatch(chapterVisit, event);
  }

  function operationHint(text) {
    message(visit, {type: 'hint', source: 'operation', text});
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
    const chapterVisit = journal.enter(chapter.id);
    visit = chapterVisit;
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
      scene, camera, state: chapterVisit.state, rotationStep,
      register(object, options) {
        const entry = {object, ...options};
        entries.push(entry);
        return entry;
      },
      message: text => message(chapterVisit, {type: 'hint', text}),
      dialogue: (text, speaker) => message(chapterVisit, {type: 'dialogue', text, speaker}),
      clue: text => message(chapterVisit, {type: 'clue', text}),
      objective(text) {
        if (chapterVisit !== visit) return;
        ui.objective.textContent = text;
        dispatch(chapterVisit, {type: 'objective', text});
      },
      save: () => dispatch(chapterVisit, {type: 'checkpoint'}),
      sound: audio.sound,
      held: () => held,
      complete() {
        if (!dispatch(chapterVisit, {type: 'complete'})) return;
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
    dispatch(chapterVisit, {type: 'checkpoint'});
    requestLook();
  }

  function earthRoute(snapshot) {
    const state = progress.chapters.earth;
    const phases = Object.entries(earthPhases);
    const reached = state?.complete ? phases.length - 1
      : state ? Math.max(0, phases.findIndex(([id]) => id === state.phase)) : -1;
    const areas = new Map();
    for (const [index, [, phase]] of phases.entries()) {
      const {areaId: id, name, originalChapters} = phase;
      if (!areas.has(id)) {
        const visited = index <= reached;
        areas.set(id, {
          id, name, unlocked: visited, visited, complete: state?.complete === true, originalChapters: [],
          current: snapshot.current.chapterId === 'earth' && snapshot.current.areaId === id
        });
      }
      const area = areas.get(id);
      for (const number of originalChapters) {
        if (!area.originalChapters.includes(number)) area.originalChapters.push(number);
      }
    }
    return [...areas.values()];
  }

  function panelOpen() {
    return dialogs.some(dialog => dialog.open);
  }

  function pauseFor(dialog, {keepOpen = false} = {}) {
    if (dialog.open) return;
    keys.clear();
    dragging = false;
    lookAttempt++;
    legacyLookPending = false;
    if (document.pointerLockElement) document.exitPointerLock();
    audio.breeze(0);
    if (!keepOpen) {
      for (const other of dialogs) {
        if (other.open) other.close();
      }
    }
    dialog.showModal();
    syncPointer();
  }

  function showJournal() {
    dispatch(visit, {type: 'review'});
    const snapshot = journal.snapshot();
    const pages = chapterCatalog.map(chapter => ({
      ...chapter,
      unlocked: isUnlocked(chapter, progress),
      visited: Boolean(progress.chapters[chapter.id]),
      complete: progress.chapters[chapter.id]?.complete === true
    }));
    book.render({chapters: pages, snapshot, earthAreas: earthRoute(snapshot), storageNote});
    pauseFor(ui.journal);
  }

  function showRecap() {
    recap.render(journal.snapshot());
    pauseFor(ui.recap);
  }

  function closePanel(dialog) {
    dialog.close();
    keys.clear();
    dragging = false;
    requestLook();
  }

  function showRestart() {
    ui.restartError.textContent = '';
    pauseFor(ui.restart, {keepOpen: true});
  }

  function restartJourney() {
    const fresh = createProgress(chapters, progress.muted);
    if (!writeProgress(fresh)) {
      ui.restartError.textContent = '无法写入新存档。你可以重试，或者取消并继续当前旅程。';
      return;
    }
    progress = fresh;
    journal = createJournal(progress);
    book.resetSelection();
    for (const dialog of dialogs) {
      if (dialog.open) dialog.close();
    }
    enter(chapters[0]);
  }

  function requestLook() {
    if (!current || panelOpen()) return;
    audio.start();
    audio.breeze(current.id === 'b612' ? .54 : .24);
    if (cameraLocked()) return;
    if (dragLook) {
      syncPointer();
      return;
    }
    const attempt = ++lookAttempt;
    const fallback = () => {
      if (attempt === lookAttempt && !panelOpen() && !cameraLocked()) enableDragLook();
    };
    try {
      const request = renderer.domElement.requestPointerLock?.();
      legacyLookPending = Boolean(renderer.domElement.requestPointerLock && !request?.catch);
      if (request?.catch) request.catch(fallback);
      if (!renderer.domElement.requestPointerLock) fallback();
    } catch {
      fallback();
    }
  }

  function cameraLocked() {
    return document.pointerLockElement === renderer.domElement;
  }

  function gameplayActive() {
    return current && !panelOpen() && (cameraLocked() || dragLook);
  }

  function enableDragLook() {
    if (dragLook) return;
    dragLook = true;
    ui.lookControl.textContent = '按住左键拖动 环顾';
    syncPointer();
    if (current) operationHint('按住鼠标左键拖动画面可以环顾。');
  }

  function syncPointer() {
    keys.clear();
    ui.resumeCanvas.hidden = !current || cameraLocked() || dragLook || panelOpen();
  }

  ui.start.textContent = progress.chapters.b612 ? '继续旅行' : '开始旅行';
  ui.start.onclick = () => enter(chapters.find(chapter => chapter.id === progress.current));
  ui.coverJournal.onclick = showJournal;
  ui.coverRecap.onclick = showRecap;
  ui.openJournal.onclick = showJournal;
  ui.openRecap.onclick = showRecap;
  for (const button of document.querySelectorAll('[data-restart]')) button.onclick = showRestart;
  ui.cancelRestart.onclick = () => closePanel(ui.restart);
  ui.confirmRestart.onclick = restartJourney;
  ui.restart.oncancel = event => {
    event.preventDefault();
    closePanel(ui.restart);
  };
  for (const panel of [ui.journal, ui.recap, ui.reader]) {
    panel.oncancel = event => {
      event.preventDefault();
      if (panel === ui.reader) pauseFor(ui.journal);
      else closePanel(panel);
    };
  }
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
  renderer.domElement.addEventListener('mousedown', event => {
    if (event.button !== 0 || !current || panelOpen()) return;
    if (dragLook) dragging = true;
    else requestLook();
  });
  document.addEventListener('mouseup', () => { dragging = false; });
  document.addEventListener('pointerlockchange', () => {
    legacyLookPending = false;
    if (panelOpen() && cameraLocked()) document.exitPointerLock();
    syncPointer();
  });
  document.addEventListener('pointerlockerror', () => {
    if (!legacyLookPending || panelOpen()) return;
    legacyLookPending = false;
    enableDragLook();
  });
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
    if (ui.restart.open) return;
    if ((event.code === 'KeyJ' || event.code === 'KeyL') && !event.repeat
      && !event.altKey && !event.ctrlKey && !event.metaKey && !ui.ending.open) {
      event.preventDefault();
      if (event.code === 'KeyJ') {
        if (ui.journal.open) closePanel(ui.journal);
        else if (ui.reader.open) pauseFor(ui.journal);
        else showJournal();
      } else if (ui.recap.open) closePanel(ui.recap);
      else showRecap();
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
      operationHint(placementY === 0 ? '低头对准附近的地面或安放点。' : '请把准星对准附近的安放位置。');
      return;
    }
    const pose = {position, rotation: carryRotation, target};
    if (held.place) {
      if (!held.place(held, pose)) return;
    } else {
      if (Math.hypot(position.x, position.z) > level.radius - .2) {
        operationHint('这里已经是星球边缘了。');
        return;
      }
      held.object.position.copy(position);
      held.object.rotation.y = carryRotation;
      audio.sound('wood');
    }
    release();
    dispatch(visit, {type: 'checkpoint'});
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
        dispatch(visit, {type: 'review'});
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
