import {readJournal} from './journal.js';

const key = 'a-rose-among-the-stars-v1';
const version = 5;

export function isUnlocked(chapter, progress) {
  return !chapter.requires
    || progress.chapters[chapter.requires]?.complete === true
    || (chapter.id === 'lamp' && progress.legacyLampUnlocked);
}

export function createProgress(route, muted = false) {
  return {
    version, current: route[0].id, chapters: {}, muted, legacyLampUnlocked: false,
    journal: readJournal()
  };
}

export function readProgress(route) {
  const empty = createProgress(route);
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (!saved || typeof saved.chapters !== 'object' || !saved.chapters) return empty;
    const chapters = {};
    for (const {id} of route) {
      const data = saved.chapters[id];
      if (data && typeof data === 'object' && !Array.isArray(data)) chapters[id] = data;
    }
    const progress = {
      ...empty,
      chapters,
      journal: readJournal(saved.journal, chapters),
      muted: saved.muted === true,
      legacyLampUnlocked: saved.legacyLampUnlocked === true
        || (saved.version === undefined && chapters.b612?.complete === true)
        || (saved.version === 2 && chapters.king?.complete === true)
        || (saved.version === 3 && chapters.vanity?.complete === true)
        || (saved.version === 4 && chapters.drunkard?.complete === true)
    };
    const chapter = route.find(({id}) => id === saved.current);
    if (chapter && isUnlocked(chapter, progress)) progress.current = chapter.id;
    return progress;
  } catch {
    return empty;
  }
}

export function writeProgress(progress) {
  try {
    localStorage.setItem(key, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}
