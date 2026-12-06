import {chapterCatalog, earthPhases, getOriginalPassages} from './journal-catalog.js';
import {getTaskProgress} from './journal-tasks.js';

const version = 1;
const recordTypes = new Set(['dialogue', 'hint', 'clue']);

function scope(chapterId, state) {
  const tasks = getTaskProgress(chapterId, state);
  const phase = chapterId === 'earth' ? earthPhases[tasks.stageId] : null;
  return {chapterId, stageId: tasks.stageId, areaId: phase?.areaId ?? null, tasks};
}

export function readJournal(value, chapters = {}) {
  const objectives = {};
  const timeline = [];
  if (value?.version !== version) return {version, objectives, timeline};

  for (const id of Object.keys(chapters)) {
    const objective = value.objectives?.[id];
    if (typeof objective?.stageId === 'string' && typeof objective.text === 'string') {
      objectives[id] = {stageId: objective.stageId, text: objective.text};
    }
  }

  if (Array.isArray(value.timeline)) {
    let lastSequence = 0;
    for (const record of value.timeline) {
      if (!record || !Object.hasOwn(chapters, record.chapterId)
        || !recordTypes.has(record.type) || typeof record.stageId !== 'string'
        || typeof record.text !== 'string' || !record.text
        || !Number.isSafeInteger(record.sequence) || record.sequence <= lastSequence
        || !Number.isSafeInteger(record.at) || record.at < 0) continue;
      const {sequence, at, chapterId, stageId, type, text} = record;
      const areaId = typeof record.areaId === 'string' ? record.areaId : null;
      const speaker = typeof record.speaker === 'string' ? record.speaker : undefined;
      const source = record.source === 'operation' ? 'operation' : 'chapter';
      timeline.push({sequence, at, chapterId, stageId, areaId, type, text, speaker, source});
      lastSequence = sequence;
    }
  }
  return {version, objectives, timeline};
}

export function createJournal(progress) {
  const data = progress.journal ??= readJournal(null, progress.chapters);
  let active = null;

  function checkpoint(visit) {
    progress.chapters[visit.chapterId] = structuredClone(visit.state);
  }

  function enter(chapterId) {
    const saved = progress.chapters[chapterId] ?? {};
    const mode = saved.complete === true ? 'revisit' : 'story';
    active = {chapterId, mode, state: structuredClone(saved), objective: null};
    if (mode === 'story') {
      progress.current = chapterId;
      checkpoint(active);
    }
    return active;
  }

  function dispatch(visit, event) {
    if (!visit || visit !== active) return false;

    if (event.type === 'review') {
      if (visit.state.complete) visit.mode = 'revisit';
      return false;
    }

    if (event.type === 'objective') {
      const {stageId} = scope(visit.chapterId, visit.state);
      visit.objective = {stageId, text: event.text};
      if (visit.mode === 'revisit') return false;
      const previous = data.objectives[visit.chapterId];
      if (previous?.text === event.text && previous.stageId === stageId) return false;
      data.objectives[visit.chapterId] = visit.objective;
      return true;
    }

    if (visit.mode === 'revisit') return false;

    if (event.type === 'checkpoint') {
      if (progress.chapters[visit.chapterId]?.complete === true) return false;
      checkpoint(visit);
      return true;
    }

    if (event.type === 'complete') {
      if (visit.state.complete) return false;
      visit.state.complete = true;
      checkpoint(visit);
      return true;
    }

    if (!recordTypes.has(event.type) || typeof event.text !== 'string' || !event.text) return false;
    const {chapterId, stageId, areaId} = scope(visit.chapterId, visit.state);
    const {type, text, speaker, source = 'chapter'} = event;
    if (type !== 'dialogue' && data.timeline.some(record =>
      record.chapterId === chapterId && record.stageId === stageId
      && record.type === type && record.source === source && record.text === text)) return false;
    data.timeline.push({
      sequence: (data.timeline.at(-1)?.sequence ?? 0) + 1,
      at: Date.now(), chapterId, stageId, areaId, type, text, speaker, source
    });
    return true;
  }

  function describe(chapterId, state, objective) {
    const chapter = chapterCatalog.find(item => item.id === chapterId);
    const node = scope(chapterId, state);
    return {
      ...node,
      name: chapter.name,
      location: chapter.location,
      area: chapterId === 'earth' ? earthPhases[node.stageId]?.name ?? null : null,
      objective: objective?.stageId === node.stageId ? objective.text : null,
      complete: state.complete === true
    };
  }

  function snapshot() {
    const resumeId = progress.current;
    const resume = describe(resumeId, progress.chapters[resumeId] ?? {}, data.objectives[resumeId]);
    const current = active ? {...describe(active.chapterId, active.state, active.objective), mode: active.mode} : resume;
    const timeline = data.timeline.map(record => ({...record}));
    const dialogue = timeline.filter(record => record.type === 'dialogue');
    const hintHistory = timeline.filter(record => record.type !== 'dialogue');
    const currentHints = active?.mode === 'revisit' ? [] : hintHistory.filter(record =>
      record.chapterId === current.chapterId && record.stageId === current.stageId);
    return {current, resume, timeline, dialogue, hintHistory, currentHints, originals: getOriginalPassages(progress)};
  }

  return {enter, dispatch, snapshot};
}
