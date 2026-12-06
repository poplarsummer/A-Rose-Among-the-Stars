import assert from 'node:assert/strict';
import test from 'node:test';
import {chapterCatalog} from '../game/src/journal-catalog.js';
import {createJournal} from '../game/src/journal.js';
import {createProgress, isUnlocked, readProgress, writeProgress} from '../game/src/progress.js';

const storage = new Map();
const storageKey = 'a-rose-among-the-stars-v1';
globalThis.localStorage = {
  getItem: key => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value)
};

function load(saved) {
  storage.clear();
  if (saved) storage.set(storageKey, JSON.stringify(saved));
  return readProgress(chapterCatalog);
}

test('v0.1–v0.6 saves retain route, local chapter data and previous 329 access', () => {
  const lamp = chapterCatalog.find(chapter => chapter.id === 'lamp');
  const versions = [[undefined, 'b612'], [2, 'king'], [3, 'vanity'], [4, 'drunkard'], [5, 'merchant']];
  for (const [version, prerequisite] of versions) {
    const old = {
      version, current: 'lamp', muted: true,
      chapters: {[prerequisite]: {complete: true}, lamp: {duskTab: 1, dawnTab: 2, manualOn: true}}
    };
    const progress = load(old);
    assert.equal(isUnlocked(lamp, progress), true);
    assert.equal(progress.current, 'lamp');
    assert.equal(progress.muted, true);
    assert.deepEqual(progress.chapters, old.chapters);
    assert.deepEqual(progress.journal.timeline, []);
    assert.equal(writeProgress(progress), true);
    assert.equal(isUnlocked(lamp, readProgress(chapterCatalog)), true);
  }

  const progress = load({
    version: 5, current: 'earth', chapters: {
      geographer: {complete: true, verified: true},
      earth: {phase: 'fox', foxMet: true, foxMeetings: 1}
    }
  });
  assert.equal(progress.current, 'earth');
  assert.equal(progress.chapters.earth.foxMeetings, 1);
});

test('restarting keeps mute and opens a clean journey', () => {
  const previous = load({current: 'lamp', muted: true, chapters: {b612: {complete: true}}});
  const lamp = chapterCatalog.find(chapter => chapter.id === 'lamp');
  assert.equal(isUnlocked(lamp, previous), true);

  const fresh = createProgress(chapterCatalog, previous.muted);
  assert.equal(writeProgress(fresh), true);
  const restored = readProgress(chapterCatalog);
  assert.equal(restored.current, 'b612');
  assert.equal(restored.muted, true);
  assert.deepEqual(restored.chapters, {});
  assert.deepEqual(restored.journal.timeline, []);
  assert.equal(isUnlocked(lamp, restored), false);
});

test('records keep sequence and triggering scope, with hints available by stage after reload', () => {
  const progress = load({version: 5, current: 'earth', chapters: {geographer: {complete: true}, earth: {phase: 'arrival'}}});
  const journal = createJournal(progress);
  const visit = journal.enter('earth');
  journal.dispatch(visit, {type: 'dialogue', text: '这里是地球。', speaker: '蛇'});
  journal.dispatch(visit, {type: 'hint', source: 'operation', text: '环顾'});
  assert.equal(journal.dispatch(visit, {type: 'hint', source: 'operation', text: '环顾'}), false);
  visit.state.phase = 'echo';
  journal.dispatch(visit, {type: 'objective', text: '听回声'});
  journal.dispatch(visit, {type: 'clue', text: '岩缝另一侧有回声。'});
  journal.dispatch(visit, {type: 'checkpoint'});
  assert.equal(writeProgress(progress), true);

  const restored = createJournal(readProgress(chapterCatalog)).snapshot();
  assert.equal(restored.resume.chapterId, 'earth');
  assert.equal(restored.resume.stageId, 'echo');
  assert.equal(restored.resume.objective, '听回声');
  assert.ok(restored.resume.areaId);
  assert.ok(restored.resume.tasks.pending.length);
  assert.deepEqual(restored.timeline.map(record => record.sequence), [1, 2, 3]);
  assert.deepEqual(restored.dialogue.map(({stageId, speaker}) => [stageId, speaker]), [['arrival', '蛇']]);
  assert.equal(restored.hintHistory.length, 2);
  assert.deepEqual(restored.currentHints.map(record => record.type), ['clue']);
});

test('revisiting or continuing to manipulate a completed scene leaves its saved checkpoint intact', () => {
  const progress = load({
    version: 5, current: 'king', chapters: {b612: {complete: true, boardPose: [0, 0, 0, 0]}, king: {}}
  });
  const journal = createJournal(progress);
  const visit = journal.enter('b612');
  assert.equal(visit.mode, 'revisit');
  assert.equal(journal.snapshot().current.chapterId, 'b612');
  visit.state.boardPose[0] = 9;
  journal.dispatch(visit, {type: 'checkpoint'});
  journal.dispatch(visit, {type: 'dialogue', text: '旧时的日落。'});
  journal.dispatch(visit, {type: 'objective', text: '在家园走走'});
  assert.equal(journal.snapshot().resume.chapterId, 'king');
  assert.equal(journal.snapshot().current.objective, '在家园走走');
  assert.deepEqual(progress.chapters.b612.boardPose, [0, 0, 0, 0]);
  assert.deepEqual(progress.journal.timeline, []);
  assert.deepEqual(progress.journal.objectives, {});

  const king = journal.enter('king');
  assert.equal(journal.dispatch(visit, {type: 'dialogue', text: '迟到的旧对白'}), false);
  king.state.dialIndex = 2;
  assert.equal(journal.dispatch(king, {type: 'complete'}), true);
  king.state.dialIndex = 0;
  assert.equal(journal.dispatch(king, {type: 'checkpoint'}), false);
  journal.dispatch(king, {type: 'dialogue', text: '结尾对白'});
  journal.dispatch(king, {type: 'review'});
  journal.dispatch(king, {type: 'dialogue', text: '重读'});
  assert.equal(progress.chapters.king.dialIndex, 2);
  assert.deepEqual(journal.snapshot().dialogue.map(record => record.text), ['结尾对白']);
});

test('original passages hide content until the corresponding chapter and Earth section are reached', () => {
  const progress = load();
  const journal = createJournal(progress);
  const original = () => journal.snapshot().originals;
  const locked = original();
  assert.ok(locked.length >= 8);
  assert.ok(locked.every(row => !row.unlocked && !row.title && !row.sources && !row.preview));

  journal.enter('b612');
  const atHome = original();
  assert.ok(atHome.some(row => row.chapterId === 'b612' && row.unlocked && row.sources?.length));
  assert.ok(atHome.every(row => row.chapterId === 'b612' || !row.unlocked));
  const unvisited = load({chapters: {b612: {complete: true}}});
  assert.equal(unvisited.legacyLampUnlocked, true);
  assert.ok(createJournal(unvisited).snapshot().originals
    .filter(row => row.chapterId === 'lamp').every(row => !row.unlocked));

  const reachedEarth = load({version: 5, current: 'earth', chapters: {geographer: {complete: true}, earth: {phase: 'arrival'}}});
  const earthJournal = createJournal(reachedEarth);
  const earth = earthJournal.enter('earth');
  const countOpened = () => earthJournal.snapshot().originals.filter(row => row.chapterId === 'earth' && row.unlocked).length;
  const atArrival = countOpened();
  assert.ok(atArrival > 0);
  earth.state.phase = 'fox';
  earthJournal.dispatch(earth, {type: 'checkpoint'});
  const atFox = countOpened();
  assert.ok(atFox > atArrival);
  earth.state.phase = 'finished';
  earthJournal.dispatch(earth, {type: 'complete'});
  const finalRows = earthJournal.snapshot().originals.filter(row => row.chapterId === 'earth');
  assert.ok(finalRows.length > atFox);
  assert.ok(finalRows.every(row => row.unlocked));
  const mappedEarthChapters = chapterCatalog.find(chapter => chapter.id === 'earth').originalChapters;
  assert.deepEqual(new Set(finalRows.flatMap(row => row.chapters)), new Set(mappedEarthChapters));
});
