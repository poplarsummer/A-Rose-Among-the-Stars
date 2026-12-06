const source = 'https://www.gutenberg.net.au/ebooks03/0300771h.html';
const chapters = 'I II III IV V VI VII VIII IX X XI XII XIII XIV XV XVI XVII XVIII XIX XX XXI XXII XXIII XXIV XXV XXVI XXVII'.split(' ');

export const chapterCatalog = [
  {id: 'b612', name: 'B 612 的傍晚', location: 'B 612', originalChapters: ['IV', 'V', 'VI', 'VII', 'VIII', 'IX']},
  {id: 'king', name: '325 号星球的国王', location: '小行星 325', requires: 'b612', originalChapters: ['X']},
  {id: 'vanity', name: '326 号星球的爱虚荣者', location: '小行星 326', requires: 'king', originalChapters: ['XI']},
  {id: 'drunkard', name: '327 号星球的酒鬼', location: '小行星 327', requires: 'vanity', originalChapters: ['XII']},
  {id: 'merchant', name: '328 号星球的商人', location: '小行星 328', requires: 'drunkard', originalChapters: ['XIII']},
  {id: 'lamp', name: '329 号星球的点灯人', location: '小行星 329', requires: 'merchant', originalChapters: ['XIV']},
  {id: 'geographer', name: '330 号星球的地理学家', location: '小行星 330', requires: 'lamp', originalChapters: ['XV']},
  {id: 'earth', name: '地球 · 麦田与星光', location: '地球', requires: 'geographer',
    originalChapters: ['II', ...chapters.slice(15)]}
];

export const earthPhases = {
  arrival: {areaId: 'arrival-desert', name: '初抵沙漠', originalChapters: ['XVI', 'XVII']},
  echo: {areaId: 'echo-ridge', name: '回声岩脊', originalChapters: ['XVIII', 'XIX']},
  garden: {areaId: 'rose-garden', name: '玫瑰园', originalChapters: ['XX']},
  fox: {areaId: 'wheat-field', name: '麦田', originalChapters: ['XXI']},
  gardenReturn: {areaId: 'rose-garden', name: '玫瑰园', originalChapters: ['XXI']},
  foxFarewell: {areaId: 'wheat-field', name: '麦田', originalChapters: ['XXI']},
  pilot: {areaId: 'airplane', name: '飞机旁', originalChapters: ['II', 'XXII', 'XXIII', 'XXIV']},
  well: {areaId: 'well', name: '沙漠水井', originalChapters: ['XXIV', 'XXV']},
  farewell: {areaId: 'desert-wall', name: '沙漠断墙', originalChapters: ['XXVI']},
  finished: {areaId: 'desert-wall', name: '沙漠断墙', originalChapters: ['XXVII']}
};

const phaseOrder = Object.keys(earthPhases);
const reached = (state, phase) => state.complete === true
  || phaseOrder.indexOf(state.phase ?? 'arrival') >= phaseOrder.indexOf(phase);
const completed = state => state.complete === true;

const selections = [
  {id: 'home', chapterId: 'b612', title: '很小的家园', chapters: ['IV', 'V', 'VI'],
    preview: '叙述者猜想小王子的来处。小王子谈起家园的日常，以及在很小的地方看日落的办法。'},
  {id: 'rose', chapterId: 'b612', title: '玫瑰与玻璃罩', chapters: ['VII', 'VIII'],
    preview: '花的处境牵动小王子的心思。玫瑰怎样来到他的星球，两人又说过些什么。',
    available: state => state.covered === true || state.replayed === true || completed(state)},
  {id: 'departure', chapterId: 'b612', title: '离开 B 612', chapters: ['IX'],
    preview: '小王子准备离开，整理家园并与玫瑰告别。', available: completed},
  {id: 'king', chapterId: 'king', title: '国王的命令', chapters: ['X'],
    preview: '国王希望每道命令都有可以执行的时机。', available: completed},
  {id: 'vanity', chapterId: 'vanity', title: '摘帽行礼', chapters: ['XI'],
    preview: '掌声和行礼一遍遍重复。', available: completed},
  {id: 'drunkard', chapterId: 'drunkard', title: '空瓶与满瓶', chapters: ['XII'],
    preview: '问答绕回原处。桌边的人渐渐不再说话。', available: completed},
  {id: 'merchant', chapterId: 'merchant', title: '把星星写在纸上', chapters: ['XIII'],
    preview: '商人反复计算星星的数目，小王子追问这样的占有有什么用处。', available: completed},
  {id: 'lamp', chapterId: 'lamp', title: '点灯人的守则', chapters: ['XIV'],
    preview: '小星球转得越来越快，点灯人仍按守则亮灯和熄灯。', available: completed},
  {id: 'geographer', chapterId: 'geographer', title: '先写铅笔，再写墨水', chapters: ['XV'],
    preview: '地理学家等待探险者提供证据，也解释什么东西难以记进地理书。', available: completed},
  {id: 'earth-arrival', chapterId: 'earth', areaId: 'arrival-desert',
    title: '第七站', chapters: ['XVI'], preview: '故事把旅途引向地球。'},
  {id: 'earth-snake', chapterId: 'earth', areaId: 'arrival-desert',
    title: '沙漠里的相遇', chapters: ['XVII'],
    preview: '小王子在沙漠里遇到蛇，并询问人在哪里。', available: state => reached(state, 'echo')},
  {id: 'earth-ridge', chapterId: 'earth', areaId: 'echo-ridge',
    title: '山峰的回声', chapters: ['XVIII', 'XIX'],
    preview: '路过小花后，他在山顶听见自己的话从远处被重复。', available: state => reached(state, 'garden')},
  {id: 'earth-garden', chapterId: 'earth', areaId: 'rose-garden',
    title: '初访玫瑰园', chapters: ['XX'],
    preview: '他发现花园里有许多外表相似的玫瑰。', available: state => reached(state, 'fox')},
  {id: 'earth-fox', chapterId: 'earth', areaId: 'wheat-field', title: '遇见狐狸', chapters: ['XXI'],
    preview: '在苹果树边，狐狸和小王子谈起如何建立联系。', focus: 'apparut le renard',
    available: state => (state.phase === 'fox' && state.foxMet === true) || reached(state, 'gardenReturn')},
  {id: 'earth-garden-return', chapterId: 'earth', areaId: 'rose-garden',
    title: '再看那些花', chapters: ['XXI'],
    preview: '小王子回到花园，想起自己曾替家里的花做过什么。', focus: "s'en fut revoir les roses",
    available: state => reached(state, 'foxFarewell')},
  {id: 'earth-fox-farewell', chapterId: 'earth', areaId: 'wheat-field',
    title: '向狐狸道别', chapters: ['XXI'],
    preview: '他回来向狐狸告别，记下相处的时间给那朵花带来的分量。', focus: 'Voici mon secret',
    available: state => reached(state, 'pilot')},
  {id: 'earth-interlude', chapterId: 'earth', areaId: 'airplane',
    title: '路上的两次谈话', chapters: ['XXII', 'XXIII'],
    preview: '原著在这里安排了扳道工和商贩的两次相遇，随后回到飞行员的故事。', available: state => reached(state, 'pilot')},
  {id: 'earth-pilot', chapterId: 'earth', areaId: 'airplane', title: '在撒哈拉相遇', chapters: ['II'],
    preview: '飞行员先在故事开头回忆两人在撒哈拉相遇。', available: state => reached(state, 'well')},
  {id: 'earth-well', chapterId: 'earth', areaId: 'well', title: '寻水与井边的晨光', chapters: ['XXIV', 'XXV'],
    preview: '他们一起走过沙漠，在井边分享了从水桶里打来的水。', available: state => reached(state, 'farewell')},
  {id: 'earth-wall', chapterId: 'earth', areaId: 'desert-wall', title: '断墙边的告别', chapters: ['XXVI'],
    preview: '在断墙附近，小王子和飞行员谈到离开之后怎样记住彼此。', available: completed},
  {id: 'earth-epilogue', chapterId: 'earth', areaId: 'desert-wall', title: '飞行员眼里的星空', chapters: ['XXVII'],
    preview: '多年以后，飞行员仍会想起那段沙漠里的经历。', available: completed}
];

export function getOriginalPassages(progress) {
  return selections.map(({id, chapterId, areaId, title, chapters: numbers, preview, focus, available}) => {
    const state = progress.chapters[chapterId];
    if (!state || (available && !available(state))) return {id, chapterId, unlocked: false};

    const sources = numbers.map(chapter => {
      const anchor = '#ppchap' + (chapters.indexOf(chapter) + 1);
      const fragment = focus ? ':~:text=' + encodeURIComponent(focus) : '';
      return {chapter, url: source + anchor + fragment};
    });
    return {id, chapterId, areaId, title, chapters: [...numbers], preview, sources, unlocked: true};
  });
}
