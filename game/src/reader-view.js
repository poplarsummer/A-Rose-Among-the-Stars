import {chapterCatalog} from './journal-catalog.js';
import {readerPassages} from './reader-passages.js';

const typeSizes = [16, 18, 20, 23, 26, 30];

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function option(text, value) {
  const node = element('option', text);
  node.value = value;
  return node;
}

function sourceLink({chapter, url}, label = `第 ${chapter} 章`) {
  const link = element('a', label);
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

export function createReaderView(root, {onClose, onBack}) {
  root.innerHTML = `
    <header class="reader-header">
      <button type="button" id="readerBack">返回地图</button>
      <h2 id="readerTitle">原著阅读</h2>
      <div class="panel-actions">
        <button type="button" class="restart-link" data-restart title="重新开始" aria-label="重新开始" aria-haspopup="dialog" aria-controls="restart">
          <span class="reader-restart-icon" aria-hidden="true">↻</span><span class="reader-restart-label">重新开始</span>
        </button>
        <button type="button" id="readerClose" aria-label="合上阅读器">合上</button>
      </div>
    </header>
    <div class="reader-layout">
      <nav class="reader-index" aria-label="原著目录">
        <label for="readerChapter">旅行章节</label>
        <select id="readerChapter"></select>
        <label class="reader-compact-label" for="readerSection">选段</label>
        <select class="reader-compact-select" id="readerSection"></select>
        <ul class="reader-index-list" id="readerSections"></ul>
      </nav>
      <div class="reader-page">
        <div class="reader-tools">
          <label for="readerParagraph">段落
            <select id="readerParagraph"></select>
          </label>
          <div class="reader-size" role="group" aria-label="阅读字号">
            <button type="button" id="readerFontDown" aria-label="缩小字号">字−</button>
            <output id="readerFontSize" aria-live="polite"></output>
            <button type="button" id="readerFontUp" aria-label="放大字号">字+</button>
          </div>
        </div>
        <div class="reader-content" id="readerContent" tabindex="0" aria-label="选段正文">
          <article class="reader-article" id="readerArticle"></article>
        </div>
        <nav class="reader-navigation" aria-label="相邻选段">
          <button type="button" id="readerPrevious">上一选段</button>
          <output id="readerPosition" aria-live="polite"></output>
          <button type="button" id="readerNext">下一选段</button>
        </nav>
      </div>
    </div>`;
  const get = id => root.querySelector('#' + id);
  const chapterSelect = get('readerChapter');
  const sectionSelect = get('readerSection');
  const paragraphSelect = get('readerParagraph');
  const sectionList = get('readerSections');
  const article = get('readerArticle');
  const scroller = get('readerContent');
  const previous = get('readerPrevious');
  const next = get('readerNext');
  const fontDown = get('readerFontDown');
  const fontUp = get('readerFontUp');
  let rows = [];
  let current;
  let chapterId;
  let selectedId;
  let size = 1;

  function atCurrentPlace(row) {
    return row.chapterId === current?.chapterId
      && (!current.areaId || row.areaId === current.areaId);
  }

  function setSize(index) {
    size = Math.min(typeSizes.length - 1, Math.max(0, index));
    article.style.setProperty('--reading-size', typeSizes[size] + 'px');
    get('readerFontSize').textContent = typeSizes[size] + ' px';
    fontDown.disabled = size === 0;
    fontUp.disabled = size === typeSizes.length - 1;
  }

  function adjacent(direction) {
    const index = rows.findIndex(row => row.id === selectedId);
    if (index !== -1) {
      return direction < 0
        ? rows.slice(0, index).findLast(row => row.unlocked)
        : rows.slice(index + 1).find(row => row.unlocked);
    }
    const start = rows.findIndex(row => row.chapterId === chapterId);
    const end = rows.findLastIndex(row => row.chapterId === chapterId);
    return direction < 0
      ? rows.slice(0, start).findLast(row => row.unlocked)
      : rows.slice(end + 1).find(row => row.unlocked);
  }

  function renderIndex() {
    chapterSelect.value = chapterId;
    const options = [];
    const entries = [];
    for (const row of rows.filter(item => item.chapterId === chapterId)) {
      const title = row.unlocked ? row.title : '未解锁选段';
      const item = element('li');
      const choice = option(title, row.unlocked ? row.id : '');
      choice.disabled = !row.unlocked;
      options.push(choice);
      if (row.unlocked) {
        const button = element('button', title, 'reader-index-entry');
        button.type = 'button';
        if (row.id === selectedId) button.setAttribute('aria-current', 'page');
        if (atCurrentPlace(row)) button.append(element('span', '当前地点', 'reader-index-place'));
        button.addEventListener('click', () => choose(row));
        item.append(button);
      } else {
        item.append(element('span', title, 'reader-index-entry reader-locked'));
      }
      entries.push(item);
    }
    if (selectedId === null && options.some(choice => !choice.disabled)) {
      const placeholder = option('选择已解锁选段', '');
      placeholder.disabled = true;
      options.unshift(placeholder);
    }
    sectionSelect.replaceChildren(...options);
    sectionSelect.value = selectedId ?? '';
    sectionSelect.disabled = options.every(choice => choice.disabled);
    sectionList.replaceChildren(...entries);
  }

  function renderPage() {
    renderIndex();
    const row = rows.find(item => item.unlocked && item.id === selectedId);
    scroller.scrollTop = 0;
    paragraphSelect.replaceChildren();
    previous.disabled = !adjacent(-1);
    next.disabled = !adjacent(1);
    if (!row) {
      article.replaceChildren(
        element('h3', '选段尚未解锁'),
        element('p', '推进对应章节后，就可以回来翻阅。')
      );
      paragraphSelect.disabled = true;
      fontDown.disabled = true;
      fontUp.disabled = true;
      get('readerPosition').textContent = '';
      return;
    }
    const passage = readerPassages[row.id];
    const sections = passage?.sections ?? [['导读', row.preview]];
    const location = row.areaId && atCurrentPlace(row) ? current.area : null;
    const context = element('p', row.chapters.map(chapter => `第 ${chapter} 章`).join(' · '), 'reader-original-chapter');
    if (atCurrentPlace(row)) {
      context.append(element('span', location ? `当前 · ${location}` : '当前章节', 'reader-place'));
    }
    const content = [context, element('h3', row.title)];
    const task = atCurrentPlace(row) && current.tasks?.pending[0];
    if (task) content.push(element('p', `当前进度 · ${task.label}`, 'reader-current-stage'));
    if (passage?.quote) {
      const figure = element('figure', null, 'reader-quote');
      const quote = element('blockquote', passage.quote.text);
      quote.lang = 'fr';
      const caption = element('figcaption', '法文短引 · ');
      const link = row.sources.find(item => item.chapter === passage.quote.chapter);
      if (link) caption.append(sourceLink(link));
      figure.append(quote, caption);
      content.push(figure);
    }
    content.push(element('p', '中文转述', 'reader-editorial-label'));
    sections.forEach(([title, body], index) => {
      const section = element('section', null, 'reader-segment');
      section.id = `reader-paragraph-${index}`;
      section.append(element('h4', title), element('p', body));
      paragraphSelect.append(option(title, String(index)));
      content.push(section);
    });

    const references = element('footer', null, 'reader-sources');
    references.append(element('span', '在线法文原著 · Project Gutenberg Australia'));
    for (const reference of row.sources) references.append(sourceLink(reference));
    content.push(references);
    article.replaceChildren(...content);
    setSize(size);
    paragraphSelect.disabled = sections.length < 2;
    const available = rows.filter(item => item.unlocked);
    get('readerPosition').textContent = `${available.indexOf(row) + 1} / ${available.length} 个已解锁选段`;
  }

  function choose(row) {
    if (!row?.unlocked) return;
    const previousFocus = document.activeElement;
    chapterId = row.chapterId;
    selectedId = row.id;
    renderPage();
    if (previousFocus?.closest('#readerSections')) {
      sectionList.querySelector('[aria-current="page"]')?.focus({preventScroll: true});
    } else if ((previousFocus === previous || previousFocus === next) && previousFocus.disabled) {
      scroller.focus({preventScroll: true});
    }
  }

  function chooseChapter(id, areaId) {
    chapterId = chapterCatalog.some(item => item.id === id) ? id : chapterCatalog[0].id;
    const available = rows.filter(row => row.unlocked && row.chapterId === chapterId
      && (!areaId || row.areaId === areaId));
    selectedId = available.at(-1)?.id ?? null;
    renderPage();
  }

  chapterSelect.addEventListener('change', () => chooseChapter(chapterSelect.value));
  sectionSelect.addEventListener('change', () => choose(rows.find(row => row.id === sectionSelect.value)));
  paragraphSelect.addEventListener('change', () => {
    const section = get(`reader-paragraph-${paragraphSelect.value}`);
    if (!section) return;
    const top = scroller.scrollTop + section.getBoundingClientRect().top - scroller.getBoundingClientRect().top - 16;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    scroller.scrollTo({top, behavior: reduced ? 'instant' : 'smooth'});
  });
  previous.addEventListener('click', () => choose(adjacent(-1)));
  next.addEventListener('click', () => choose(adjacent(1)));
  fontDown.addEventListener('click', () => setSize(size - 1));
  fontUp.addEventListener('click', () => setSize(size + 1));
  get('readerClose').addEventListener('click', onClose);
  get('readerBack').addEventListener('click', onBack);

  return {
    render(snapshot, context = {}) {
      rows = snapshot.originals;
      current = snapshot.current;
      chapterSelect.replaceChildren(...chapterCatalog.map(chapter => option(
        rows.some(row => row.chapterId === chapter.id && row.unlocked)
          ? chapter.name : `${chapter.location} · 未解锁`,
        chapter.id
      )));
      const requestedChapter = context.chapterId ?? current?.chapterId;
      const preferredArea = context.areaId ?? (requestedChapter === current?.chapterId ? current?.areaId : undefined);
      chooseChapter(requestedChapter, preferredArea);
    }
  };
}
