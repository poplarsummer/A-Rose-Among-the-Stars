import {earthPhases} from './journal-catalog.js';

const chapterTasks = {
  b612: [
    ['shelterRose', '替玫瑰挡风', state => state.night || state.covered || state.replayed],
    ['coverRose', '给玫瑰盖上玻璃罩', state => state.covered || state.replayed],
    ['watchSunset', '再看一次日落', state => state.replayed]
  ],
  vanity: [
    ['firstApplause', '在舞台前拍手', state => state.tried],
    ['studyEcho', '试着改变回声']
  ],
  drunkard: [
    ['revealPrints', '找出被瓶影挡住的杯印', state => state.seenLoop],
    ['returnBottle', '把空瓶放回原处']
  ],
  merchant: [
    ['reconcileCharts', '核对星图和账本', state => state.ledgerCorrected],
    ['listenMerchant', '听完小王子与商人的交谈']
  ],
  lamp: [
    ['lightLamp', '在日落时亮灯', state => state.manualOn || state.manualOff || state.asleep],
    ['extinguishLamp', '在日出时熄灯', state => state.manualOff || state.asleep],
    ['observeLamp', '让路灯自行交接昼夜', state => state.asleep]
  ],
  geographer: [
    ['surveyRidge', '对照巨册和岩脊', state => state.verified || state.readInk],
    ['readSurvey', '阅读新记录', state => state.readInk],
    ['askDestination', '向地理学家询问下一站']
  ]
};

function task(id, label) {
  return {id, label};
}

function royalProgress(state) {
  const meeting = task('askKing', '请国王下一道日落令');
  const sundial = task('readSundial', '查看日影刻记');
  const sunset = task('seeRoyalSunset', '用皇家历安排日落');
  if (state.complete) {
    return {
      stageId: 'complete',
      completed: state.observed ? [meeting, sundial, sunset] : [meeting, sunset],
      pending: []
    };
  }
  if (state.observed) {
    return {
      stageId: sunset.id,
      completed: state.metKing ? [meeting, sundial] : [sundial],
      pending: [sunset]
    };
  }
  return {
    stageId: state.metKing ? sundial.id : meeting.id,
    completed: state.metKing ? [meeting] : [],
    pending: [state.metKing ? sundial : meeting]
  };
}

const earthOrder = Object.keys(earthPhases);
const earthTasks = {
  arrival: [['exploreDunes', '探索沙丘']],
  echo: [['hearRidge', '听岩脊附近的回声']],
  garden: [['visitFirstGarden', '走进玫瑰园']],
  fox: [['meetFox', '去看看麦田里的动静'], ['keepVisits', '在麦田赴约']],
  gardenReturn: [['returnGarden', '重访玫瑰园']],
  foxFarewell: [['leaveFox', '回麦田道别']],
  pilot: [['meetPilot', '去看看沙漠里的飞机']],
  well: [['drawWater', '和飞行员一起找水']],
  farewell: [['leaveDesert', '和飞行员再走一段']],
  finished: []
};

function earthProgress(state) {
  const phase = state.complete ? 'finished' : state.phase;
  const index = Math.max(0, earthOrder.indexOf(phase));
  const stageId = earthOrder[index];
  const active = earthTasks[stageId];
  const completed = earthOrder.slice(0, index).flatMap(id =>
    earthTasks[id].map(([taskId, label]) => task(taskId, label))
  );
  let current = active[0];
  let details;
  if (stageId === 'fox') {
    const foxMeetings = Number.isInteger(state.foxMeetings) ? Math.max(0, state.foxMeetings) : 0;
    if (state.foxMet || foxMeetings > 0) {
      completed.push(task(...active[0]));
      current = active[1];
      details = {foxMeetings};
    }
  } else if (stageId === 'well') {
    const wellTurns = Number.isInteger(state.earthWellTurns) ? Math.max(0, state.earthWellTurns) : 0;
    details = {wellTurns};
  }
  return {stageId, completed, pending: current ? [task(...current)] : [], ...(details && {details})};
}

// Reconstruct milestones from gameplay saves so older saves need no event backfill.
export function getTaskProgress(chapterId, state = {}) {
  if (chapterId === 'earth') return earthProgress(state);
  if (chapterId === 'king') return royalProgress(state);
  const completed = [];
  const pending = [];
  for (const [id, label, done] of chapterTasks[chapterId] ?? []) {
    if (state.complete || done?.(state)) completed.push(task(id, label));
    else if (!pending.length) pending.push(task(id, label));
  }
  return {stageId: pending[0]?.id ?? 'complete', completed, pending};
}
