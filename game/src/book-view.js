const planets = {
  b612: {x: 14, y: 71, label: 'B 612'},
  king: {x: 24, y: 45, label: '325'},
  vanity: {x: 40, y: 25, label: '326'},
  drunkard: {x: 59, y: 32, label: '327'},
  merchant: {x: 77, y: 21, label: '328'},
  lamp: {x: 87, y: 47, label: '329'},
  geographer: {x: 69, y: 65, label: '330'},
  earth: {x: 87, y: 79, label: '地球'}
};

const regions = {
  'arrival-desert': {x: 17, y: 73, label: '沙丘'},
  'echo-ridge': {x: 32, y: 54, label: '岩脊'},
  'rose-garden': {x: 47, y: 28, label: '玫瑰园'},
  'wheat-field': {x: 72, y: 31, label: '麦田'},
  airplane: {x: 83, y: 53, label: '飞机旁'},
  well: {x: 66, y: 70, label: '井'},
  'desert-wall': {x: 86, y: 78, label: '断墙'}
};

const bookMarkup = `
  <div class="atlas-case">
    <div class="atlas-volume">
      <header class="atlas-header">
        <div class="atlas-brand">
          <span class="atlas-seal" aria-hidden="true">✧</span>
          <h2 id="journalTitle">星间旅行手记</h2>
        </div>
        <div class="panel-actions">
          <button type="button" class="atlas-control restart-link" data-restart aria-haspopup="dialog" aria-controls="restart">重新开始</button>
          <button type="button" class="atlas-control atlas-close" data-atlas-action="close" aria-label="合上手记"><span aria-hidden="true">×</span><kbd>J</kbd></button>
        </div>
      </header>
      <div class="atlas-spread">
        <section class="atlas-map-page" aria-label="旅程路线">
          <div class="atlas-map-heading">
            <div class="atlas-map-controls" role="group" aria-label="选择路线图">
              <button type="button" data-atlas-map="stars">星间航线</button>
              <button type="button" data-atlas-map="earth">地球分区</button>
            </div>
            <span class="atlas-map-total"></span>
          </div>
          <div class="atlas-map"></div>
          <div class="atlas-map-footer">
            <small><span class="atlas-legend-mark atlas-legend-recorded"></span>已到访</small>
            <small><span class="atlas-legend-mark atlas-legend-open"></span>可前往</small>
            <small><span class="atlas-legend-mark"></span>待解锁</small>
            <button type="button" class="atlas-here" data-atlas-action="current">回到当前位置</button>
          </div>
        </section>
        <section class="atlas-reading-page" aria-labelledby="atlasPageTitle">
          <div class="atlas-leaf" aria-live="polite">
            <div class="atlas-page-meta"><span class="atlas-page-location"></span><span class="atlas-page-status"></span></div>
            <div class="atlas-page-main">
              <h3 id="atlasPageTitle"></h3>
              <p class="atlas-page-text"></p>
              <dl class="atlas-page-facts"></dl>
            </div>
            <div class="atlas-page-actions">
              <button type="button" class="atlas-control atlas-travel" data-atlas-action="travel"></button>
              <button type="button" class="atlas-control" data-atlas-action="read">读原著</button>
            </div>
          </div>
          <nav aria-label="手记翻页" class="atlas-pager">
            <button type="button" class="atlas-control" data-atlas-action="previous">上一页</button>
            <span class="atlas-page-count" aria-live="polite"></span>
            <button type="button" class="atlas-control" data-atlas-action="next">下一页</button>
          </nav>
        </section>
      </div>
      <p class="atlas-storage-note" role="status" hidden></p>
    </div>
  </div>`;

const topo = `
  <path d="M-2 27C6 14 14 15 22 9S34-2 46 3 60 16 70 9 86-6 103 7M-3 33C7 20 17 21 24 13S35 3 46 8 60 22 73 14 89 2 103 12M-4 39C8 25 17 27 26 19S37 8 47 13 63 26 75 19 90 7 105 17M-2 45C12 31 21 34 28 26S37 15 48 20 62 32 76 24 93 14 103 23"/>
  <path d="M-5 88C16 80 19 87 32 78s11-19 21-21 14 6 24 2 13-9 26-4M-6 93C14 86 22 94 36 84s10-18 21-22 13 4 23 1 12-7 26-3M-6 98C15 92 26 99 41 89s11-17 22-21 13 4 23 0 10-7 18-2M4 101c18-6 33-1 42-9s12-14 23-17 12 4 21-1 9-6 16-6"/>
  <path d="M3 55c7-6 13-2 10 5S2 68 0 62s2-9 5-9m1 3c5 0 4 5 0 7s-5-2-2-6M87 35c7-4 12-1 14 4s-3 10-9 9-10-10-5-13m3 1c6-3 11 2 8 8s-10 1-9-3 0-4 1-5"/>
`;

const orbits = `
  <ellipse cx="42" cy="45" rx="34" ry="23" transform="rotate(-24 42 45)"/>
  <ellipse cx="61" cy="50" rx="37" ry="19" transform="rotate(30 61 50)"/>
  <ellipse cx="60" cy="51" rx="40" ry="30" transform="rotate(-18 60 51)"/>
  <path d="M2 71C24 33 47 14 68 5M10 94C34 87 61 91 95 68"/>
`;

const starMarks = [[7, 38], [15, 29], [28, 70], [36, 9], [43, 77], [51, 17], [56, 52],
  [68, 12], [74, 41], [79, 81], [93, 70], [93, 32], [6, 87]];

function artwork(positions, terrestrial) {
  const route = positions.map(({x, y}) => `${x},${y}`).join(' ');
  const stars = terrestrial ? '' : starMarks.map(([x, y]) =>
    `<path d="M${x - .65} ${y}h1.3m-.65 -.9v1.8"/>`
  ).join('');
  return `<svg class="atlas-art" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <pattern id="atlasGrid" width="10" height="13" patternUnits="userSpaceOnUse">
        <path d="M0 0H10M0 0V13" fill="none" stroke="#826953" stroke-opacity=".25" stroke-width=".26"/>
      </pattern>
    </defs>
    <rect width="100" height="100" fill="url(#atlasGrid)"/>
    <g class="atlas-contours">${terrestrial ? topo : orbits}</g>
    <g class="atlas-drawn-stars">${stars}</g>
    <polyline class="atlas-route-shadow" points="${route}"/>
    <polyline class="atlas-route" points="${route}"/>
  </svg>
  <span class="atlas-compass" aria-hidden="true"><i>北</i><em>◈</em></span>`;
}

function stateLabel(state, area = false) {
  if (state.complete) return '已记录 · 可回访';
  if (state.visited) return area ? '已到访' : '已到访 · 可继续';
  if (state.unlocked) return '已解锁';
  return '待解锁';
}

export function createBookView(root, {onTravel, onRead, onClose}) {
  root.innerHTML = bookMarkup;
  const find = selector => root.querySelector(selector);
  const map = find('.atlas-map');
  const main = find('.atlas-leaf');
  const volume = find('.atlas-volume');
  const chapterTitle = find('#atlasPageTitle');
  const pageText = find('.atlas-page-text');
  const facts = find('.atlas-page-facts');
  const pagerCount = find('.atlas-page-count');
  const here = find('[data-atlas-action="current"]');
  const previous = find('[data-atlas-action="previous"]');
  const next = find('[data-atlas-action="next"]');
  const travel = find('[data-atlas-action="travel"]');
  const read = find('[data-atlas-action="read"]');
  const storage = find('.atlas-storage-note');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const noTilt = window.matchMedia('(pointer: coarse), (max-width: 760px)');
  let context;
  let chapterId;
  let areaId;
  let actualPage;
  let mode;
  let leafMotion;

  function nodes() {
    return mode === 'earth' ? context.earthAreas : context.chapters;
  }

  function selectedId() {
    return mode === 'earth' ? areaId : chapterId;
  }

  function goToCurrent() {
    chapterId = context.snapshot.current.chapterId;
    if (chapterId === 'earth' && context.snapshot.current.areaId) {
      areaId = context.snapshot.current.areaId;
      mode = 'earth';
    } else {
      areaId = null;
      mode = 'stars';
    }
  }

  function paintMap() {
    const terrestrial = mode === 'earth';
    const positions = terrestrial ? regions : planets;
    const items = nodes().filter(item => positions[item.id]);
    map.classList.toggle('atlas-terrestrial', terrestrial);
    map.innerHTML = artwork(items.map(item => positions[item.id]), terrestrial);
    const current = context.snapshot.current;
    for (const item of items) {
      const position = positions[item.id];
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'atlas-pin';
      button.dataset[terrestrial ? 'atlasArea' : 'atlasChapter'] = item.id;
      button.dataset.status = item.complete || item.visited ? 'recorded' : item.unlocked ? 'open' : 'locked';
      if (terrestrial ? item.current : item.id === current.chapterId) {
        button.setAttribute('aria-current', 'location');
      }
      button.style.setProperty('--pin-x', position.x + '%');
      button.style.setProperty('--pin-y', position.y + '%');
      button.setAttribute('aria-label', `${terrestrial ? item.name : position.label}，${stateLabel(item, terrestrial)}`);
      const symbol = document.createElement('span');
      symbol.className = 'atlas-pin-symbol';
      symbol.setAttribute('aria-hidden', 'true');
      const label = document.createElement('span');
      label.className = 'atlas-pin-label';
      label.textContent = position.label;
      button.append(symbol, label);
      map.append(button);
    }
    const available = items.filter(item => item.complete || item.visited).length;
    find('.atlas-map-total').textContent = `已到访 ${available} / ${items.length}`;
    for (const button of root.querySelectorAll('[data-atlas-map]')) {
      button.setAttribute('aria-pressed', String(button.dataset.atlasMap === mode));
    }
  }

  function fact(label, value) {
    const term = document.createElement('dt');
    term.textContent = label;
    const description = document.createElement('dd');
    description.textContent = value;
    facts.append(term, description);
  }

  function animatePage(direction) {
    if (!direction || reduceMotion.matches) return;
    leafMotion?.cancel();
    leafMotion = main.animate([
      {transform: `rotateY(${direction * -27}deg)`, opacity: .16, filter: 'brightness(.88)'},
      {transform: 'rotateY(0deg)', opacity: 1, filter: 'brightness(1)'}
    ], {duration: 310, easing: 'cubic-bezier(.21,.78,.22,1)'});
  }

  function paintPage(direction = 0) {
    const terrestrial = mode === 'earth';
    const items = nodes();
    const index = Math.max(0, items.findIndex(item => item.id === selectedId()));
    const page = items[index];
    const chapter = context.chapters.find(item => item.id === (terrestrial ? 'earth' : page?.id || chapterId));
    if (!page || !chapter) return;
    const node = context.snapshot.current;
    const current = terrestrial ? node.chapterId === 'earth' && node.areaId === page.id : node.chapterId === page.id;
    const passages = context.snapshot.originals.filter(row => row.unlocked && row.chapterId === chapter.id
      && (!terrestrial || row.areaId === page.id));
    find('.atlas-page-location').textContent = terrestrial ? chapter.location : (page.unlocked ? chapter.location : '旅程下一页');
    const status = find('.atlas-page-status');
    status.textContent = stateLabel(page, terrestrial);
    status.dataset.complete = String(Boolean(page.complete || page.visited));
    chapterTitle.textContent = terrestrial || page.unlocked ? page.name : chapter.location;
    if (current && node.mode === 'revisit') pageText.textContent = '你正在重读这一段旅程。';
    else if (current && node.objective) pageText.textContent = node.objective;
    else if (!page.unlocked) pageText.textContent = terrestrial ? '地球篇会在抵达此处后记下这一页。' : '沿着航线完成前一站后，就能开启这一页。';
    else if (terrestrial && !current) pageText.textContent = '回到地球时，会继续你最近的故事阶段。';
    else pageText.textContent = '';
    pageText.hidden = !pageText.textContent;
    facts.replaceChildren();
    if (page.unlocked && (page.originalChapters?.length || passages.length)) {
      const numbers = [...new Set(passages.flatMap(row => row.chapters))];
      fact('原著选段', numbers.length ? `第 ${numbers.join('、')} 章` : '随旅程开启');
    }

    travel.disabled = !page.unlocked || !chapter.unlocked;
    travel.textContent = chapter.complete ? '回访章节' : chapter.visited ? '继续探索' : '前往章节';
    read.disabled = !page.unlocked;
    previous.disabled = index === 0;
    next.disabled = index === items.length - 1;
    pagerCount.textContent = `${index + 1} / ${items.length}`;
    here.hidden = current;
    for (const pin of map.querySelectorAll('[data-atlas-chapter], [data-atlas-area]')) {
      const id = pin.dataset.atlasChapter ?? pin.dataset.atlasArea;
      pin.setAttribute('aria-pressed', String(id === page.id));
    }
    animatePage(direction);
  }

  function showMap(nextMode) {
    mode = nextMode;
    if (mode === 'earth') {
      chapterId = 'earth';
      areaId ??= context.snapshot.current.areaId ?? context.earthAreas[0]?.id;
    }
    paintMap();
    paintPage(1);
  }

  function select(id) {
    const items = nodes();
    const previousIndex = items.findIndex(item => item.id === selectedId());
    const nextIndex = items.findIndex(item => item.id === id);
    if (nextIndex === -1 || previousIndex === nextIndex) return;
    if (mode === 'earth') areaId = id;
    else chapterId = id;
    paintPage(Math.sign(nextIndex - previousIndex));
  }

  function flip(offset) {
    const items = nodes();
    const index = items.findIndex(item => item.id === selectedId());
    if (items[index + offset]) select(items[index + offset].id);
  }

  root.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || button.disabled || !context) return;
    const {atlasChapter, atlasArea, atlasMap, atlasAction} = button.dataset;
    if (atlasChapter || atlasArea) select(atlasChapter || atlasArea);
    else if (atlasMap && atlasMap !== mode) showMap(atlasMap);
    else if (atlasAction === 'previous') flip(-1);
    else if (atlasAction === 'next') flip(1);
    else if (atlasAction === 'current') {
      goToCurrent();
      paintMap();
      paintPage(1);
    } else if (atlasAction === 'close') onClose();
    else if (atlasAction === 'travel') onTravel(chapterId);
    else if (atlasAction === 'read') onRead({chapterId, ...(mode === 'earth' && {areaId})});
  });

  root.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const direction = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
    if (!direction || !context) return;
    event.preventDefault();
    event.stopPropagation();
    flip(direction);
  });

  function clearTilt() {
    volume.style.setProperty('--tilt-x', '0deg');
    volume.style.setProperty('--tilt-y', '0deg');
  }

  root.addEventListener('pointermove', event => {
    if (noTilt.matches || reduceMotion.matches) return;
    const bounds = root.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - .5;
    const y = (event.clientY - bounds.top) / bounds.height - .5;
    volume.style.setProperty('--tilt-x', `${-y * 3.2}deg`);
    volume.style.setProperty('--tilt-y', `${x * 3.8}deg`);
  });
  root.addEventListener('pointerleave', clearTilt);

  return {
    resetSelection() {
      actualPage = undefined;
    },
    render(data) {
      context = data;
      const current = data.snapshot.current;
      const key = current.chapterId + ':' + (current.areaId ?? '');
      if (key !== actualPage) {
        goToCurrent();
        actualPage = key;
      }
      storage.textContent = data.storageNote ?? '';
      storage.hidden = !storage.textContent;
      clearTilt();
      paintMap();
      paintPage();
    }
  };
}
