// Shared /blog/ behaviour: sticky TOC and the mobile section nav.
// Post-specific data (tables, calculators) stays beside that article.

export function bindSectionNav(root) {
  if (!root || !('IntersectionObserver' in window)) return;
  const links = [...root.querySelectorAll("a[href^='#']")];
  const ids = links.map((a) => a.getAttribute('href').slice(1)).filter((id) => document.getElementById(id));
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      const id = en.target.id;
      document.querySelectorAll('.toc-card a, .secnav a').forEach((a) => {
        a.classList.toggle('on', a.getAttribute('href') === '#' + id);
      });
    });
  }, { rootMargin: '-18% 0px -70% 0px', threshold: 0 });
  ids.forEach((id) => io.observe(document.getElementById(id)));
}

export function initBlog() {
  bindSectionNav(document.querySelector('.toc-card'));
  bindSectionNav(document.querySelector('.secnav'));
  initBlogIndex();
}

// Case-insensitive match against the prebuilt data-search haystack.
// `search` is already lowercased by the blog builder; the query is folded here.
export function postMatches(entry, filter = {}) {
  const topic = filter.topic || '';
  const needle = String(filter.q || '').trim().toLowerCase();
  const topics = entry.topics || [];
  const search = String(entry.search || '').toLowerCase();
  return (!topic || topics.includes(topic)) && (!needle || search.includes(needle));
}

function readFilter() {
  const params = new URLSearchParams(location.search);
  return { topic: params.get('topic') || '', q: params.get('q') || '' };
}

function writeFilter(topic, q) {
  const params = new URLSearchParams(location.search);
  if (topic) params.set('topic', topic);
  else params.delete('topic');
  const query = q.trim();
  if (query) params.set('q', query);
  else params.delete('q');
  const qs = params.toString();
  const next = `${location.pathname}${qs ? `?${qs}` : ''}${location.hash}`;
  const current = `${location.pathname}${location.search}${location.hash}`;
  if (next !== current) history.replaceState(null, '', next);
}

export function initBlogIndex(root = document) {
  const tools = root.querySelector('[data-blog-index]');
  const list = root.querySelector('[data-post-list]');
  if (!tools || !list) return;

  const pills = [...tools.querySelectorAll('.topic-pill')];
  const input = tools.querySelector('#blog-q');
  const countEl = tools.querySelector('[data-result-n]');
  const empty = tools.querySelector('[data-empty]');
  const items = [...list.querySelectorAll('.post-item')];
  const form = tools.querySelector('.blog-search');

  const apply = ({ topic, q, fillInput = false }) => {
    let shown = 0;
    for (const item of items) {
      let topics = [];
      try { topics = JSON.parse(item.getAttribute('data-topics') || '[]'); } catch { topics = []; }
      const match = postMatches({
        topics,
        search: item.getAttribute('data-search') || '',
      }, { topic, q });
      item.hidden = !match;
      if (match) shown += 1;
    }
    for (const pill of pills) {
      pill.setAttribute('aria-pressed', String((pill.getAttribute('data-topic') || '') === topic));
    }
    for (const badge of list.querySelectorAll('.topic-badge')) {
      badge.setAttribute('aria-pressed', String((badge.getAttribute('data-topic') || '') === topic && topic !== ''));
    }
    if (countEl) countEl.textContent = String(shown);
    if (empty) empty.hidden = shown !== 0;
    list.classList.toggle('is-empty', shown === 0);
    if (fillInput && input && input.value !== q) input.value = q;
    writeFilter(topic, q);
  };

  let state = readFilter();
  pills.forEach((pill) => {
    pill.addEventListener('click', () => {
      state = { ...state, topic: pill.getAttribute('data-topic') || '' };
      apply(state);
    });
  });
  list.addEventListener('click', (event) => {
    const badge = event.target.closest('.topic-badge');
    if (!badge) return;
    state = { ...state, topic: badge.getAttribute('data-topic') || '' };
    apply(state);
  });
  input?.addEventListener('input', () => {
    state = { ...state, q: input.value };
    apply(state);
  });
  form?.addEventListener('submit', (event) => {
    event.preventDefault();
    state = { ...state, q: input ? input.value : state.q };
    apply(state);
  });
  tools.querySelector('[data-reset]')?.addEventListener('click', () => {
    state = { topic: '', q: '' };
    if (input) input.value = '';
    apply(state);
  });
  apply({ ...state, fillInput: true });
  tools.dataset.ready = '1';
}

if (typeof document !== 'undefined') initBlog();
