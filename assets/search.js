(() => {
  'use strict';
  const input = document.querySelector('#wiki-search');
  const results = document.querySelector('#search-results');
  if (!input || !results) return;
  let indexPromise;
  let sequence = 0;
  const getIndex = () => {
    if (!indexPromise) {
      indexPromise = fetch(input.dataset.index).then(response => {
        if (!response.ok) throw new Error('Could not load search index');
        return response.json();
      }).catch(error => { indexPromise = undefined; throw error; });
    }
    return indexPromise;
  };
  const message = text => {
    const p = document.createElement('p');
    p.textContent = text;
    results.append(p);
  };
  input.addEventListener('input', async () => {
    const current = ++sequence;
    const query = input.value.trim().toLowerCase();
    results.replaceChildren();
    results.hidden = !query;
    if (!query) return;
    message('Searching…');
    try {
      const index = await getIndex();
      if (current !== sequence) return;
      results.replaceChildren();
      const words = query.split(/\s+/);
      const matches = index.filter(topic => {
        const text = [topic.title, topic.description, topic.text].join(' ').toLowerCase();
        return words.every(word => text.includes(word));
      }).sort((a,b) => Number(b.title.toLowerCase().includes(query)) - Number(a.title.toLowerCase().includes(query)));
      if (!matches.length) { message('No matching topics.'); return; }
      for (const match of matches) {
        const anchor = document.createElement('a');
        anchor.href = match.url;
        anchor.textContent = match.title;
        results.append(anchor);
      }
    } catch (error) {
      if (current !== sequence) return;
      results.replaceChildren();
      message('Search is unavailable. Browse the topics below.');
    }
  });
  input.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      input.value = '';
      input.dispatchEvent(new Event('input'));
    }
  });
})();