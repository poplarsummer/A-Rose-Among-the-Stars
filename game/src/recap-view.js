import {chapterCatalog, earthPhases} from './journal-catalog.js';

const stageNames = {
  shelterRose: '给玫瑰挡风', coverRose: '扣上玻璃罩', watchSunset: '再看一次日落',
  askKing: '国王的日落令', readSundial: '寻找日影刻记', seeRoyalSunset: '安排皇家日落',
  firstApplause: '第一次掌声', studyEcho: '比较回声',
  revealPrints: '寻找杯印', returnBottle: '归还空瓶',
  reconcileCharts: '核对星图', listenMerchant: '账本旁的交谈',
  lightLamp: '日落亮灯', extinguishLamp: '日出熄灯', observeLamp: '观察昼夜交接',
  surveyRidge: '勘察岩脊', readSurvey: '阅读勘察记录', askDestination: '询问下一站',
  arrival: '初到地球', echo: '辨认回声', garden: '初访玫瑰园', fox: '与狐狸赴约',
  gardenReturn: '再访玫瑰园', foxFarewell: '向狐狸道别', pilot: '遇见飞行员',
  well: '井边提水', farewell: '沙漠告别', finished: '尾声', complete: '结语'
};
const localTime = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function stageName(id) {
  return stageNames[id] ?? earthPhases[id]?.name ?? '旅途片段';
}

function chronology(records) {
  return [...records].sort((a, b) => a.sequence - b.sequence);
}

function taskGroup(title, tasks, kind, empty) {
  const group = element('section', `recap-task-group recap-task-${kind}`);
  group.append(element('h3', '', title));
  if (!tasks.length) {
    group.append(element('p', 'recap-muted', empty));
    return group;
  }
  const list = element('ul', 'recap-tasks');
  for (const task of tasks) list.append(element('li', '', task.label));
  group.append(list);
  return group;
}

function progressView({current, resume}) {
  const header = element('h3', 'recap-section-title', '当前进度');
  const card = element('div', 'recap-current-card');
  const location = [current.location, current.area].filter(Boolean).join(' · ');
  const top = element('div', 'recap-current-meta');
  top.append(element('span', '', location));
  if (current.mode === 'revisit') top.append(element('span', 'recap-state', '回访中'));
  card.append(top, element('h4', '', current.name), element('p', 'recap-stage', stageName(current.stageId)));
  if (current.objective && current.objective !== stageName(current.stageId)) {
    card.append(element('p', 'recap-objective', current.objective));
  }
  if (current.tasks.details) {
    const {foxMeetings, wellTurns} = current.tasks.details;
    if (foxMeetings !== undefined) card.append(element('p', 'recap-meter', `已赴约 ${foxMeetings} 次`));
    if (wellTurns !== undefined) card.append(element('p', 'recap-meter', `已拉井绳 ${wellTurns} 次`));
  }
  if (current.mode === 'revisit' && resume.chapterId !== current.chapterId) {
    const resumedAt = [resume.name, resume.area].filter(Boolean).join(' · ');
    card.append(element('p', 'recap-resume', `继续旅行时回到 ${resumedAt}`));
  }
  return [
    header, card,
    taskGroup('已完成', current.tasks.completed, 'done', '还没有完成的节点。'),
    taskGroup('待完成', current.tasks.pending, 'pending', '这一页已经完成。')
  ];
}

function entryView(record, type) {
  const entry = element('li', 'recap-row');
  entry.tabIndex = -1;
  entry.dataset.sequence = record.sequence;
  entry.dataset.recordType = record.type;

  const header = element('div', 'recap-row-header');
  const role = type === 'dialogue' ? record.speaker?.trim() || '旁白'
    : record.type === 'clue' ? '环境线索'
    : record.source === 'operation' ? '操作提示' : '阶段提示';
  header.append(element('strong', 'recap-row-role', role));
  const when = new Date(record.at);
  if (Number.isFinite(when.valueOf())) {
    const time = element('time', 'recap-row-time', localTime.format(when));
    time.dateTime = when.toISOString();
    header.append(time);
  }
  const chapter = chapterCatalog.find(item => item.id === record.chapterId)?.name;
  const area = earthPhases[record.stageId]?.name;
  const context = [...new Set([chapter, area, stageName(record.stageId)].filter(Boolean))].join(' · ');
  entry.append(header, element('p', 'recap-row-context', context), element('p', 'recap-row-body', record.text));
  return entry;
}

function recordsView(container, records, type, empty) {
  const rows = records.length
    ? chronology(records).map(record => entryView(record, type))
    : [element('li', 'recap-empty', empty)];
  container.replaceChildren(...rows);
}

export function createRecapView(root, {onClose}) {
  root.innerHTML = `
    <header class="recap-top">
      <h2 id="recapTitle">旅程回顾</h2>
      <div class="panel-actions">
        <button type="button" class="restart-link" data-restart aria-haspopup="dialog" aria-controls="restart">重新开始</button>
        <button type="button" class="recap-close" id="recapClose" aria-label="关闭旅程回顾" autofocus>×</button>
      </div>
    </header>
    <div class="recap-workspace">
      <section class="recap-progress" data-recap-progress aria-label="当前进度"></section>
      <div class="recap-records">
        <div class="recap-tabs" role="tablist" aria-label="旅程记录">
          <button type="button" role="tab" id="recapDialogueTab" data-recap-tab="dialogue" aria-controls="recapDialoguePanel">对话回顾</button>
          <button type="button" role="tab" id="recapHintsTab" data-recap-tab="hints" aria-controls="recapHintsPanel">提示与线索</button>
        </div>
        <section class="recap-pane" role="tabpanel" id="recapDialoguePanel" aria-labelledby="recapDialogueTab" tabindex="0">
          <div class="recap-timeline-header">
            <h3 class="recap-section-title">对话时间线</h3>
            <button type="button" class="recap-jump" data-recap-latest>查看最新对白</button>
          </div>
          <ol class="recap-log" data-recap-dialogue></ol>
        </section>
        <section class="recap-pane" role="tabpanel" id="recapHintsPanel" aria-labelledby="recapHintsTab" tabindex="0" hidden>
          <section class="recap-hints-group" aria-labelledby="recapCurrentTitle">
            <h3 class="recap-section-title" id="recapCurrentTitle">当前提示</h3>
            <ul class="recap-log" data-recap-current></ul>
          </section>
          <section class="recap-hints-group" aria-labelledby="recapHistoryTitle">
            <h3 class="recap-section-title" id="recapHistoryTitle">提示历史</h3>
            <ol class="recap-log" data-recap-history></ol>
          </section>
        </section>
      </div>
    </div>`;

  const tabs = [...root.querySelectorAll('[data-recap-tab]')];
  const panels = tabs.map(tab => root.querySelector('#' + tab.getAttribute('aria-controls')));
  const close = root.querySelector('#recapClose');
  const latest = root.querySelector('[data-recap-latest]');
  const dialogue = root.querySelector('[data-recap-dialogue]');
  let activeTab = 0;

  function selectTab(index, focus = false) {
    activeTab = index;
    tabs.forEach((tab, position) => {
      const selected = position === index;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      panels[position].hidden = !selected;
    });
    if (focus) tabs[index].focus();
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectTab(index));
    tab.addEventListener('keydown', event => {
      const targets = {ArrowLeft: (index + tabs.length - 1) % tabs.length, ArrowRight: (index + 1) % tabs.length,
        Home: 0, End: tabs.length - 1};
      if (!Object.hasOwn(targets, event.key)) return;
      event.preventDefault();
      selectTab(targets[event.key], true);
    });
  });
  close.addEventListener('click', onClose);
  latest.addEventListener('click', () => {
    const item = dialogue.lastElementChild;
    if (!item?.matches('[data-sequence]')) return;
    item.focus({preventScroll: true});
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    item.scrollIntoView({block: 'nearest', behavior});
  });

  function render(snapshot) {
    root.querySelector('[data-recap-progress]').replaceChildren(...progressView(snapshot));
    recordsView(dialogue, snapshot.dialogue, 'dialogue', '旅途中遇到的对白会收在这里。');
    latest.hidden = snapshot.dialogue.length === 0;
    recordsView(root.querySelector('[data-recap-current]'), snapshot.currentHints, 'hint', '这一阶段还没有记录到提示。');
    const currentIds = new Set(snapshot.currentHints.map(record => record.sequence));
    const previousHints = snapshot.hintHistory.filter(record => !currentIds.has(record.sequence));
    recordsView(root.querySelector('[data-recap-history]'), previousHints, 'hint', '还没有更早的提示记录。');
    selectTab(activeTab);
  }

  selectTab(activeTab);
  return {render};
}
