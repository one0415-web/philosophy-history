import { GROUPS, figures } from './data.js';

const app = document.getElementById('app');
const tabs = Array.from(document.querySelectorAll('.tab'));
const STATS_KEY = 'philo-quiz-stats-v1';
const FAVORITES_KEY = 'philo-favorites-v1';
const NOTES_KEY = 'philo-wrong-notes-v1';

const GROUPS_BY_ID = Object.fromEntries(GROUPS.map((group) => [group.id, group]));
const groupOf = (figure) => GROUPS_BY_ID[figure.group];

function shuffle(items) {
  const copy = [...items];

  for (let index = copy.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    const current = copy[index];
    copy[index] = copy[randomIndex];
    copy[randomIndex] = current;
  }

  return copy;
}

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 저장이 막힌 환경에서는 현재 상태만 유지한다.
  }
}

function readStats() {
  const parsed = readJson(STATS_KEY, null);

  if (parsed && typeof parsed.correct === 'number' && typeof parsed.total === 'number') {
    return {
      correct: parsed.correct,
      total: parsed.total,
      bestStreak: typeof parsed.bestStreak === 'number' ? parsed.bestStreak : 0,
    };
  }

  return { correct: 0, total: 0, bestStreak: 0 };
}

function saveStats(stats) {
  writeJson(STATS_KEY, stats);
}

function readFavorites() {
  const parsed = readJson(FAVORITES_KEY, []);
  return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'number') : [];
}

function readNotes() {
  const parsed = readJson(NOTES_KEY, []);

  if (!Array.isArray(parsed)) {
    return [];
  }

  return parsed.filter(
    (note) => note && typeof note.key === 'string' && typeof note.figureId === 'number' && typeof note.title === 'string',
  );
}

function makeQuiz() {
  const pool = [];

  for (const figure of figures) {
    for (const idea of figure.ideas) {
      const text = `${idea.name} ${idea.detail}`;
      const mentionsFigure = figures.some((other) => text.includes(other.name));

      if (!mentionsFigure) {
        pool.push({ idea, figure });
      }
    }
  }

  const pick = pool[Math.floor(Math.random() * pool.length)];
  const others = shuffle(figures.filter((figure) => figure.id !== pick.figure.id)).slice(0, 3);

  return {
    idea: pick.idea,
    answerId: pick.figure.id,
    options: shuffle([pick.figure, ...others]),
    selectedId: null,
    noteKey: null,
  };
}

function makeQuizFromNote(note) {
  const figure = figures.find((item) => item.id === note.figureId);

  if (!figure) {
    return makeQuiz();
  }

  const others = shuffle(figures.filter((item) => item.id !== figure.id)).slice(0, 3);

  return {
    idea: { name: note.title, detail: note.detail ?? '' },
    answerId: figure.id,
    options: shuffle([figure, ...others]),
    selectedId: null,
    noteKey: note.key,
  };
}

function dailyPick(offset) {
  const pool = figures.flatMap((figure) => figure.ideas.map((idea) => ({ idea, figure })));
  const now = new Date();
  const seed = now.getFullYear() * 372 + (now.getMonth() + 1) * 31 + now.getDate() + offset;

  return pool[((seed % pool.length) + pool.length) % pool.length];
}

function formatYear(year) {
  return year > 0 ? `${year}` : `기원전 ${-year}`;
}

function periodLabel(figure) {
  if (!figure.life) {
    return figure.periodText || '연대 미상';
  }

  const [birth, death] = figure.life;

  if (birth < 0 && death < 0) {
    return `기원전 ${-birth}–${-death}`;
  }

  if (birth < 0) {
    return `기원전 ${-birth}–${death}`;
  }

  return `${birth}–${death}`;
}

function timelineYear(figure) {
  if (figure.life) {
    return formatYear(figure.life[0]);
  }

  return figure.periodText || '?';
}

function sortYear(figure) {
  return figure.life ? figure.life[0] : figure.sortYear ?? 0;
}

function escapeAttr(value) {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function noteKeyFor(figureId, idea) {
  return `${figureId}|${idea.name}`;
}

function addWrongNote(figureId, idea) {
  const key = noteKeyFor(figureId, idea);
  const existing = state.wrongNotes.find((note) => note.key === key);

  if (existing) {
    existing.count += 1;
  } else {
    state.wrongNotes.unshift({
      key,
      figureId,
      title: idea.name,
      detail: idea.detail,
      count: 1,
    });
  }

  writeJson(NOTES_KEY, state.wrongNotes);
}

function removeWrongNote(key) {
  state.wrongNotes = state.wrongNotes.filter((note) => note.key !== key);
  writeJson(NOTES_KEY, state.wrongNotes);
}

function toggleFavorite(id) {
  if (state.favorites.has(id)) {
    state.favorites.delete(id);
  } else {
    state.favorites.add(id);
  }

  writeJson(FAVORITES_KEY, [...state.favorites]);
}

const state = {
  view: 'kings',
  query: '',
  groupFilter: 'all',
  expanded: new Set(),
  favorites: new Set(readFavorites()),
  favoritesOnly: false,
  filter: 'all',
  quiz: makeQuiz(),
  stats: readStats(),
  combo: 0,
  wrongNotes: readNotes(),
  dailyOffset: 0,
};

function figureIllustration(figure) {
  if (figure.image) {
    return `<img class="king-art king-photo" src="${figure.image}" alt="${figure.name} 초상" loading="lazy" />`;
  }

  const accent = groupOf(figure).accent;

  return `
    <svg class="king-art" viewBox="0 0 120 120" role="img" aria-label="${figure.name} 삽화">
      <rect width="120" height="120" rx="26" fill="${accent}" fill-opacity="0.10" />
      <circle cx="60" cy="106" r="42" fill="${accent}" fill-opacity="0.14" />
      <path d="M28 120 Q34 86 60 86 Q86 86 92 120 Z" fill="${accent}" />
      <path d="M50 88 L60 104 L70 88 L66 84 L60 92 L54 84 Z" fill="#F8F2E5" />
      <circle cx="60" cy="66" r="17" fill="#F1D2B0" />
      <path d="M48 78 Q60 85 72 78" stroke="#D9A97F" stroke-width="2" fill="none" stroke-linecap="round" />
      <path d="M42 46 H78 V52 H42 Z" fill="#26313A" />
      <path d="M46 46 Q60 24 74 46 Z" fill="#26313A" />
      <rect x="26" y="47" width="14" height="4" rx="2" fill="#26313A" />
      <rect x="80" y="47" width="14" height="4" rx="2" fill="#26313A" />
      <rect x="54" y="49" width="12" height="8" rx="2" fill="#F1D2B0" />
    </svg>`;
}

function groupChips() {
  const chip = (value, label, accent) => `
    <button class="chip group${state.groupFilter === value ? ' is-active' : ''}" data-group="${value}"${
      accent ? ` style="--accent: ${accent}"` : ''
    }>${label}</button>`;

  return [
    chip('all', '전체', '#B4412B'),
    ...GROUPS.map((group) => chip(group.id, group.name, group.accent)),
  ].join('');
}

function todayCard() {
  const pick = dailyPick(state.dailyOffset);
  const group = groupOf(pick.figure);

  return `
    <section class="today-card">
      <div class="today-top">
        <span class="today-eyebrow">오늘의 사상</span>
        <span class="today-year">${periodLabel(pick.figure)}</span>
      </div>
      <h2 class="today-title">${pick.idea.name}</h2>
      <p class="today-detail">${pick.idea.detail}</p>
      <div class="today-foot">
        <span>${group.name} · ${pick.figure.name}</span>
        <button class="today-next" data-daily-next>다른 사상 보기</button>
      </div>
    </section>`;
}

function filteredFigures() {
  const query = state.query.trim().toLowerCase();

  return figures
    .filter((figure) => {
      if (state.groupFilter !== 'all' && figure.group !== state.groupFilter) {
        return false;
      }

      if (state.favoritesOnly && !state.favorites.has(figure.id)) {
        return false;
      }

      if (!query) {
        return true;
      }

      const group = groupOf(figure);
      const text = [
        figure.name,
        figure.realName ?? '',
        figure.title,
        figure.region,
        figure.era,
        figure.periodText,
        group.name,
        figure.summary,
        figure.works ?? '',
        figure.quote ?? '',
        ...figure.ideas.flatMap((idea) => [idea.name, idea.detail]),
      ]
        .join(' ')
        .toLowerCase();

      return text.includes(query);
    })
    .sort((a, b) => sortYear(a) - sortYear(b));
}

function ideaRow(idea) {
  return `
    <li class="idea-row">
      <strong>${idea.name}</strong>
      <span>${idea.detail}</span>
    </li>`;
}

function figureCard(figure) {
  const expanded = state.expanded.has(figure.id);
  const favorite = state.favorites.has(figure.id);
  const group = groupOf(figure);

  return `
    <article class="king-card${expanded ? ' is-open' : ''}">
      <div class="king-head">
        <button class="king-toggle" data-king="${figure.id}" aria-expanded="${expanded}">
          <span class="seal" style="background: ${group.accent}">${figure.name[0]}</span>
          <span class="king-head-main">
            <span class="king-name">${figure.name}<span class="king-rank">${group.name} · ${figure.title}</span>${
              figure.realName ? `<span class="king-realname">본명 ${figure.realName}</span>` : ''
            }<span class="king-life">${periodLabel(figure)}</span></span>
            <span class="king-reign">${figure.region} · ${figure.life ? figure.periodText || figure.era : figure.era}</span>
          </span>
          <span class="chevron" aria-hidden="true">${expanded ? '▴' : '▾'}</span>
        </button>
        <button class="star${favorite ? ' is-fav' : ''}" data-fav="${figure.id}" aria-pressed="${favorite}" aria-label="${figure.name} 즐겨찾기">
          ${favorite ? '★' : '☆'}
        </button>
      </div>
      ${
        expanded
          ? `<div class="king-body">
              <div class="king-portrait">
                ${figureIllustration(figure)}
                <div class="king-portrait-text">
                  <span class="king-portrait-label">${figure.name} · ${figure.title}</span>
                  <p>${figure.summary}</p>
                </div>
              </div>
              <h3 class="event-heading">핵심 사상</h3>
              <ul class="event-list">${figure.ideas.map(ideaRow).join('')}</ul>
              ${
                figure.works
                  ? `<h3 class="event-heading world">대표 저작</h3>
              <p class="works-line">${figure.works}</p>`
                  : ''
              }
              ${figure.quote ? `<blockquote class="quote-box">“${figure.quote}”</blockquote>` : ''}
              ${
                figure.legacy
                  ? `<h3 class="event-heading world">의의와 영향</h3>
              <p class="works-line">${figure.legacy}</p>`
                  : ''
              }
            </div>`
          : ''
      }
    </article>`;
}

function figureListHtml() {
  const list = filteredFigures();
  const tools = `
    <div class="list-tools">
      <span class="list-count">${list.length}명의 철학자</span>
      <button class="fav-filter${state.favoritesOnly ? ' is-active' : ''}" data-fav-filter>
        ★ 즐겨찾기 ${state.favorites.size}
      </button>
    </div>`;

  if (list.length === 0) {
    return `${tools}<p class="empty">${
      state.favoritesOnly ? '즐겨찾기한 인물이 없어요. 카드의 별을 눌러 추가해 보세요.' : '검색 결과가 없어요. 다른 단어나 연도로 찾아보세요.'
    }</p>`;
  }

  return tools + list.map(figureCard).join('');
}

function renderKings() {
  app.innerHTML = `
    <header class="hero">
      <p class="hero-eyebrow">고대 – 현대 · 동양과 서양</p>
      <h1>동서양 철학사</h1>
      <p class="mnemonic-line">동양과 서양, 같은 시기의 사상가를 나란히 비교</p>
      <p class="hero-desc">36명의 철학자와 그 사상, 그리고 동시대 세계의 흐름.</p>
    </header>

    ${todayCard()}

    <section class="section">
      <div class="section-title">
        <h2>철학자 열전</h2>
        <span>동양과 서양 골라 보기</span>
      </div>
      <div class="mnemonic-chips">${groupChips()}</div>
    </section>

    <section class="section">
      <label class="search">
        <span aria-hidden="true">⌕</span>
        <input id="search-input" type="search" placeholder="철학자 이름, 사상, 연도로 검색" value="${escapeAttr(state.query)}" />
      </label>
      <div id="king-list">${figureListHtml()}</div>
      <p class="footnote">대표 철학자를 간추린 학습용 앱입니다. 생몰 연도는 통용되는 연대 기준입니다.</p>
    </section>`;

  document.getElementById('search-input').addEventListener('input', (event) => {
    state.query = event.target.value;
    document.getElementById('king-list').innerHTML = figureListHtml();
  });
}

function timelineItems() {
  return figures
    .filter((figure) => state.filter === 'all' || figure.group === state.filter)
    .map((figure) => ({ figure, group: groupOf(figure) }))
    .sort((a, b) => sortYear(a.figure) - sortYear(b.figure));
}

function renderTimeline() {
  const items = timelineItems();
  const centuries = [...new Set(items.map((item) => Math.floor(sortYear(item.figure) / 100) * 100))];
  const rows = [];
  let currentCentury = null;

  for (const item of items) {
    const year = sortYear(item.figure);
    const centuryStart = Math.floor(year / 100) * 100;

    if (centuryStart !== currentCentury) {
      currentCentury = centuryStart;
      const centuryLabel =
        centuryStart < 0
          ? `기원전 ${-centuryStart}–${-(centuryStart + 100) + 1}년`
          : `${centuryStart + 1}–${centuryStart + 100}년`;
      const centuryName =
        centuryStart < 0 ? `기원전 ${Math.floor(-centuryStart / 100)}세기` : `${Math.floor(centuryStart / 100) + 1}세기`;
      rows.push(`
        <li class="century-row" id="century-${centuryStart}">
          <span>${centuryLabel}</span>
          <small>${centuryName}</small>
        </li>`);
    }

    rows.push(`
      <li class="timeline-item ${item.group.id}">
        <span class="timeline-year">${timelineYear(item.figure)}</span>
        <span class="timeline-dot" aria-hidden="true"></span>
        <div class="timeline-body">
          <span class="timeline-meta">${item.group.name} · ${item.figure.region} · ${periodLabel(item.figure)}</span>
          <strong>${item.figure.name} <small class="timeline-title">${item.figure.title}</small></strong>
          <p>${item.figure.summary}</p>
        </div>
      </li>`);
  }

  app.innerHTML = `
    <header class="page-head">
      <h1>연표</h1>
      <p>동양과 서양의 철학자를 한 줄기 시간에 나란히 놓았습니다. 세기를 골라 바로 이동해 보세요.</p>
    </header>

    <div class="segmented" role="tablist" aria-label="연표 필터">
      ${[
        ['all', '전체'],
        ['east', '동양'],
        ['west', '서양'],
      ]
        .map(([value, label]) => `<button class="${state.filter === value ? 'is-active' : ''}" data-filter="${value}">${label}</button>`)
        .join('')}
    </div>

    <div class="century-chips" aria-label="세기 바로가기">
      ${centuries.map((start) => `<button data-century="${start}">${start < 0 ? `기원전 ${Math.floor(-start / 100)}세기` : `${Math.floor(start / 100) + 1}세기`}</button>`).join('')}
    </div>

    <ol class="timeline">${rows.join('')}</ol>`;

  window.scrollTo(0, 0);
}

function notesSection() {
  return `
    <section class="notes-card">
      <div class="notes-head">
        <h2>오답노트 <span class="notes-count">${state.wrongNotes.length}</span></h2>
        ${state.wrongNotes.length ? '<button class="notes-clear" data-clear-notes>비우기</button>' : ''}
      </div>
      ${
        state.wrongNotes.length === 0
          ? '<p class="empty small">틀린 문제가 여기에 쌓여요.</p>'
          : `<ul class="note-list">
              ${state.wrongNotes
                .map((note, index) => {
                  const figure = figures.find((item) => item.id === note.figureId);

                  return `<li class="note-item">
                    <div class="note-main">
                      <strong>${note.title}</strong>
                      <span>${figure ? figure.name : '?'}${note.count > 1 ? ` · ${note.count}번 틀림` : ''}</span>
                    </div>
                    <button class="note-retry" data-retry-note="${index}">다시 풀기</button>
                  </li>`;
                })
                .join('')}
            </ul>`
      }
    </section>`;
}

function renderQuiz() {
  const quiz = state.quiz;
  const answer = figures.find((figure) => figure.id === quiz.answerId);
  const answered = quiz.selectedId !== null;
  const correct = quiz.selectedId === quiz.answerId;
  const accuracy = state.stats.total === 0 ? 0 : Math.round((state.stats.correct / state.stats.total) * 100);

  app.innerHTML = `
    <header class="page-head">
      <h1>퀴즈</h1>
      <p>사상을 보고 그것을 말한 철학자를 맞혀보세요.</p>
    </header>

    <section class="quiz-card">
      <div class="quiz-top">
        <span class="quiz-score">정답 ${state.stats.correct} / ${state.stats.total} · 정답률 ${accuracy}%</span>
        <span class="quiz-streak">연속 ${state.combo} · 최고 ${state.stats.bestStreak}</span>
      </div>

      <p class="quiz-label">이 사상은 누구의 것?</p>
      <h2 class="quiz-title">${quiz.idea.name}</h2>
      <p class="quiz-detail">${quiz.idea.detail}</p>

      <div class="quiz-options">
        ${quiz.options
          .map((figure) => {
            let className = '';

            if (answered) {
              if (figure.id === quiz.answerId) {
                className = ' is-correct';
              } else if (figure.id === quiz.selectedId) {
                className = ' is-wrong';
              }
            }

            return `<button class="quiz-option${className}" data-option="${figure.id}" ${answered ? 'disabled' : ''}>
              ${figure.name}
              <span>${groupOf(figure).name} · ${periodLabel(figure)}</span>
            </button>`;
          })
          .join('')}
      </div>

      ${
        answered
          ? `<div class="quiz-result ${correct ? 'ok' : 'no'}">
              ${correct ? '정답!' : '아쉬워요.'} 정답은 <strong>${answer.name}</strong> (${groupOf(answer).name}, ${periodLabel(answer)}).
              ${quiz.noteKey && correct ? ' 오답노트에서 지웠어요.' : ''}
            </div>
            <button class="primary-btn" data-next>다음 문제</button>`
          : ''
      }
    </section>

    ${notesSection()}

    <button class="ghost-btn" data-reset-quiz>퀴즈 기록 초기화</button>`;
}

function render() {
  tabs.forEach((tab) => tab.classList.toggle('is-active', tab.dataset.view === state.view));

  if (state.view === 'kings') {
    renderKings();
  } else if (state.view === 'timeline') {
    renderTimeline();
  } else {
    renderQuiz();
  }
}

function rerenderKeepingScroll() {
  const scrollY = window.scrollY;
  render();
  window.scrollTo(0, scrollY);
}

document.addEventListener('click', (event) => {
  const target = event.target;
  const tab = target.closest('[data-view]');

  if (tab) {
    state.view = tab.dataset.view;
    render();
    window.scrollTo(0, 0);
    return;
  }

  const favorite = target.closest('[data-fav]');

  if (favorite) {
    toggleFavorite(Number(favorite.dataset.fav));
    rerenderKeepingScroll();
    return;
  }

  const favoriteFilter = target.closest('[data-fav-filter]');

  if (favoriteFilter) {
    state.favoritesOnly = !state.favoritesOnly;
    rerenderKeepingScroll();
    return;
  }

  const dailyNext = target.closest('[data-daily-next]');

  if (dailyNext) {
    state.dailyOffset += 1;
    rerenderKeepingScroll();
    return;
  }

  const groupChip = target.closest('[data-group]');

  if (groupChip) {
    state.groupFilter = groupChip.dataset.group;
    rerenderKeepingScroll();
    return;
  }

  const figureHead = target.closest('[data-king]');

  if (figureHead) {
    const id = Number(figureHead.dataset.king);

    if (state.expanded.has(id)) {
      state.expanded.delete(id);
    } else {
      state.expanded.add(id);
    }

    rerenderKeepingScroll();
    return;
  }

  const filter = target.closest('[data-filter]');

  if (filter) {
    state.filter = filter.dataset.filter;
    rerenderKeepingScroll();
    return;
  }

  const century = target.closest('[data-century]');

  if (century) {
    document.getElementById(`century-${century.dataset.century}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }

  const option = target.closest('[data-option]');

  if (option && state.quiz.selectedId === null) {
    const id = Number(option.dataset.option);
    state.quiz.selectedId = id;

    if (id === state.quiz.answerId) {
      state.combo += 1;
      state.stats.bestStreak = Math.max(state.stats.bestStreak, state.combo);

      if (state.quiz.noteKey) {
        removeWrongNote(state.quiz.noteKey);
      }
    } else {
      state.combo = 0;
      addWrongNote(state.quiz.answerId, state.quiz.idea);
    }

    state.stats.total += 1;
    if (id === state.quiz.answerId) {
      state.stats.correct += 1;
    }
    saveStats(state.stats);
    rerenderKeepingScroll();
    return;
  }

  if (target.closest('[data-next]')) {
    state.quiz = makeQuiz();
    rerenderKeepingScroll();
    return;
  }

  const retryNote = target.closest('[data-retry-note]');

  if (retryNote) {
    const note = state.wrongNotes[Number(retryNote.dataset.retryNote)];

    if (note) {
      state.quiz = makeQuizFromNote(note);
      rerenderKeepingScroll();
    }
    return;
  }

  if (target.closest('[data-clear-notes]')) {
    if (window.confirm('오답노트를 비울까요?')) {
      state.wrongNotes = [];
      writeJson(NOTES_KEY, state.wrongNotes);
      rerenderKeepingScroll();
    }
    return;
  }

  if (target.closest('[data-reset-quiz]')) {
    if (window.confirm('퀴즈 기록을 초기화할까요?')) {
      state.stats = { correct: 0, total: 0, bestStreak: 0 };
      state.combo = 0;
      saveStats(state.stats);
      state.quiz = makeQuiz();
      rerenderKeepingScroll();
    }
  }
});

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

render();
