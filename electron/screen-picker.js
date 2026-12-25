(() => {
  const grid = document.getElementById('grid');
  const empty = document.getElementById('empty');
  const emptyTitle = document.getElementById('empty-title');
  const emptyCopy = document.getElementById('empty-copy');
  const error = document.getElementById('error');
  const shareButton = document.getElementById('share');
  const cancelButton = document.getElementById('cancel');
  const refreshButton = document.getElementById('refresh');
  const tabs = Array.from(document.querySelectorAll('.tab'));
  const hint = document.getElementById('selection-hint');

  let sources = [];
  let selectedId = null;
  let filter = 'all';
  let loading = false;

  function setHint(text) {
    hint.textContent = text;
  }

  function updateShareButton() {
    shareButton.disabled = !selectedId;
  }

  function render() {
    const visible = sources.filter((source) => filter === 'all' || source.type === filter);
    grid.replaceChildren();
    error.hidden = true;
    empty.hidden = visible.length > 0;

    if (!visible.length) {
      emptyTitle.textContent = sources.length ? 'Nothing matches this view' : 'No sources found';
      emptyCopy.textContent = sources.length
        ? 'Try another tab or refresh the list.'
        : 'Pixel needs permission to see your screens and windows. Check your system privacy settings, then refresh.';
      return;
    }

    for (const source of visible) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'card';
      card.dataset.id = source.id;
      card.setAttribute('role', 'option');
      card.setAttribute('aria-selected', source.id === selectedId ? 'true' : 'false');

      const thumbWrap = document.createElement('div');
      thumbWrap.className = 'thumb-wrap';

      const thumb = document.createElement('img');
      thumb.className = 'thumb';
      thumb.alt = '';
      thumb.src = source.thumbnail;

      const check = document.createElement('span');
      check.className = 'card-check';
      check.setAttribute('aria-hidden', 'true');
      check.textContent = '✓';

      thumbWrap.append(thumb, check);

      const body = document.createElement('div');
      body.className = 'card-body';

      let icon;
      if (source.icon) {
        icon = document.createElement('img');
        icon.className = 'source-icon';
        icon.alt = '';
        icon.src = source.icon;
      } else {
        icon = document.createElement('span');
        icon.className = 'source-icon placeholder';
        icon.setAttribute('aria-hidden', 'true');
        icon.textContent = source.type === 'screen' ? '▣' : '▤';
      }

      const copy = document.createElement('div');
      copy.className = 'source-copy';

      const name = document.createElement('div');
      name.className = 'source-name';
      name.textContent = source.name;

      const kind = document.createElement('div');
      kind.className = 'source-kind';
      kind.textContent = source.type === 'screen' ? 'Entire screen' : 'Window';

      copy.append(name, kind);
      body.append(icon, copy);
      card.append(thumbWrap, body);

      card.addEventListener('click', () => selectSource(source.id));
      card.addEventListener('dblclick', () => {
        selectSource(source.id);
        share();
      });

      grid.appendChild(card);
    }

    for (const card of grid.querySelectorAll('.card')) {
      card.classList.toggle('is-selected', card.dataset.id === selectedId);
      card.setAttribute('aria-selected', card.dataset.id === selectedId ? 'true' : 'false');
    }
  }

  function selectSource(id) {
    selectedId = id;
    for (const card of grid.querySelectorAll('.card')) {
      const selected = card.dataset.id === id;
      card.classList.toggle('is-selected', selected);
      card.setAttribute('aria-selected', selected ? 'true' : 'false');
    }
    updateShareButton();
    const selected = sources.find((source) => source.id === id);
    setHint(selected ? `Selected: ${selected.name}` : 'Select a screen or window to continue.');
  }

  function share() {
    if (!selectedId) return;
    window.pixelPicker.select(selectedId);
    shareButton.disabled = true;
  }

  async function loadSources() {
    if (loading) return;
    loading = true;
    refreshButton.disabled = true;
    grid.replaceChildren();
    empty.hidden = true;
    error.hidden = true;
    attemptLabel();
    try {
      const result = await window.pixelPicker.getSources();
      if (result?.error) {
        error.hidden = false;
        error.textContent = `Pixel could not list your screens and windows: ${result.error}`;
        sources = [];
        empty.hidden = true;
        return;
      }
      sources = Array.isArray(result?.sources) ? result.sources : [];
      if (selectedId && !sources.some((source) => source.id === selectedId)) selectedId = null;
      render();
    } catch (loadError) {
      error.hidden = false;
      error.textContent = 'Pixel could not list your screens and windows. Try refreshing.';
      empty.hidden = true;
    } finally {
      loading = false;
      refreshButton.disabled = false;
      updateShareButton();
      if (!selectedId) setHint('Select a screen or window to continue.');
    }
  }

  function attemptLabel() {
    setHint('Looking for screens and windows…');
  }

  for (const tab of tabs) {
    tab.addEventListener('click', () => {
      filter = tab.dataset.filter || 'all';
      for (const other of tabs) {
        const active = other === tab;
        other.classList.toggle('is-active', active);
        other.setAttribute('aria-selected', active ? 'true' : 'false');
      }
      render();
    });
  }

  refreshButton.addEventListener('click', loadSources);
  cancelButton.addEventListener('click', () => window.pixelPicker.cancel());
  shareButton.addEventListener('click', share);

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') window.pixelPicker.cancel();
  });

  loadSources();
})();
