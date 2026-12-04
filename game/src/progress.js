const key = 'a-rose-among-the-stars-v1';

export function readProgress() {
  const empty = {current: 'b612', chapters: {}, muted: false};
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (!saved || typeof saved.chapters !== 'object' || !saved.chapters) return empty;
    const chapters = {};
    for (const id of ['b612', 'lamp']) {
      const data = saved.chapters[id];
      if (data && typeof data === 'object' && !Array.isArray(data)) chapters[id] = data;
    }
    return {
      chapters,
      current: saved.current === 'lamp' && chapters.b612?.complete ? 'lamp' : 'b612',
      muted: saved.muted === true
    };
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
