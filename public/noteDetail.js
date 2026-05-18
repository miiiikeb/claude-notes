'use strict';

(function () {
  let currentNote = null;
  let prevNoteId  = null;
  let nextNoteId  = null;
  let currentFilterQs = '';

  // ── Tasks (wired in #5) ───────────────────────────────────────────────────

  const ALL_STATUSES = ['backlog','todo','in_progress','blocked','done','cancelled'];

  async function loadTasks(noteId) {
    const list = document.getElementById('detail-tasks-list');
    try {
      const tasks = await api('GET', `/notes/${noteId}/tasks`);
      if (!tasks.length) {
        list.innerHTML = '<p class="detail-section-empty">No tasks linked.</p>';
        return;
      }
      list.innerHTML = tasks.map(t => `
        <div class="detail-task-row" data-task-id="${t.id}">
          <select class="task-status-select task-status-select--sm" data-id="${t.id}" data-status="${t.status}">
            ${ALL_STATUSES.map(s => `<option value="${s}"${s === t.status ? ' selected' : ''}>${s.replace('_',' ')}</option>`).join('')}
          </select>
          <span class="detail-task-title">${escHtml(t.title)}</span>
          ${t.due_date ? `<span class="detail-task-due">${t.due_date}</span>` : ''}
          <button class="btn btn-ghost btn-sm detail-task-unlink" data-id="${t.id}" title="Unlink">×</button>
        </div>
      `).join('');

      list.querySelectorAll('.task-status-select').forEach(sel => {
        sel.addEventListener('change', async () => {
          sel.dataset.status = sel.value;
          try {
            await api('PATCH', `/tasks/${sel.dataset.id}`, { status: sel.value });
          } catch {
            showToast('Failed to update status', true);
            await loadTasks(noteId);
          }
        });
      });

      list.querySelectorAll('.detail-task-unlink').forEach(btn => {
        btn.addEventListener('click', () => unlinkTask(noteId, btn.dataset.id));
      });
    } catch {
      list.innerHTML = '<p class="detail-section-empty">Tasks not yet available.</p>';
    }
  }

  async function unlinkTask(noteId, taskId) {
    await api('DELETE', `/notes/${noteId}/tasks/${taskId}`);
    await loadTasks(noteId);
  }

  // ── Tags (wired in #8) ───────────────────────────────────────────────────

  async function loadTags(noteId) {
    const chipsEl = document.getElementById('detail-tags-list');
    try {
      const tags = await api('GET', `/notes/${noteId}/tags`);
      renderTagChips(noteId, tags);
    } catch {
      chipsEl.innerHTML = '<span class="detail-section-empty">Tags not yet available.</span>';
    }
  }

  function renderTagChips(noteId, tags) {
    const chipsEl = document.getElementById('detail-tags-list');
    chipsEl.innerHTML = tags.map(t => `
      <span class="tag-chip">
        ${escHtml(t.name)}
        <button class="tag-chip-remove" data-id="${t.id}" title="Remove">×</button>
      </span>
    `).join('');
    chipsEl.querySelectorAll('.tag-chip-remove').forEach(btn => {
      btn.addEventListener('click', async () => {
        await api('DELETE', `/notes/${noteId}/tags/${btn.dataset.id}`);
        await loadTags(noteId);
      });
    });
  }

  async function setupTagInput(noteId) {
    const input = document.getElementById('detail-tag-input');
    const suggestions = document.getElementById('detail-tags-suggestions');

    try {
      const allTags = await api('GET', '/tags');
      suggestions.innerHTML = allTags.map(t => `<option value="${escHtml(t.name)}">`).join('');
    } catch { /* tags route not yet available */ }

    input.onkeydown = async (e) => {
      if (e.key !== 'Enter') return;
      const name = input.value.trim();
      if (!name) return;
      try {
        await api('POST', `/notes/${noteId}/tags`, { name });
        input.value = '';
        await loadTags(noteId);
      } catch (err) {
        showToast(err.message || 'Failed to add tag', true);
      }
    };
  }

  // ── Prev / next ───────────────────────────────────────────────────────────

  function parseHash() {
    const raw = location.hash.slice(1); // e.g. 'noteDetail/42?type=meeting&tag=work'
    const [pathPart, qsPart] = raw.split('?');
    const id = pathPart.split('/')[1];
    const params = new URLSearchParams(qsPart || '');
    return { id, type: params.get('type') || '', tag: params.get('tag') || '' };
  }

  function buildFilterQs(type, tag) {
    const qs = [];
    if (type) qs.push('type=' + type);
    if (tag)  qs.push('tag=' + encodeURIComponent(tag));
    return qs.join('&');
  }

  function noteDetailHash(id) {
    return 'noteDetail/' + id + (currentFilterQs ? '?' + currentFilterQs : '');
  }

  async function loadAdjacentNotes(id, type, tag) {
    prevNoteId = null;
    nextNoteId = null;
    try {
      let qs = buildFilterQs(type, tag);
      const notes = await api('GET', '/notes' + (qs ? '?' + qs : ''));
      const idx = notes.findIndex(n => String(n.id) === String(id));
      if (idx > 0)                  prevNoteId = notes[idx - 1].id;
      if (idx >= 0 && idx < notes.length - 1) nextNoteId = notes[idx + 1].id;
    } catch { /* ignore — buttons stay disabled */ }

    const btnPrev = document.getElementById('btn-detail-prev');
    const btnNext = document.getElementById('btn-detail-next');
    btnPrev.disabled = !prevNoteId;
    btnNext.disabled = !nextNoteId;
  }

  // ── Main ─────────────────────────────────────────────────────────────────

  async function loadNoteDetail() {
    const { id, type, tag } = parseHash();
    if (!id) { navigate('home'); return; }

    currentFilterQs = buildFilterQs(type, tag);

    try {
      currentNote = await api('GET', `/notes/${id}`);
    } catch {
      showToast('Note not found', true);
      navigate('home');
      return;
    }

    const n = currentNote;

    const badge = document.getElementById('detail-type-badge');
    badge.textContent = n.type;
    badge.className = `type-badge type-badge--${n.type}`;

    document.getElementById('detail-date').textContent  = n.note_date;
    document.getElementById('detail-title').textContent = n.title;
    const rawBody = n.body || '';
    document.getElementById('detail-body').innerHTML = n.format === 'html'
      ? DOMPurify.sanitize(rawBody)
      : DOMPurify.sanitize(marked.parse(rawBody));

    await Promise.all([
      loadTasks(id),
      loadTags(id),
      setupTagInput(id),
      loadAdjacentNotes(id, type, tag),
    ]);
  }

  // ── Static event wiring ───────────────────────────────────────────────────

  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('btn-detail-back').addEventListener('click', () => navigate('home'));
    document.getElementById('btn-detail-edit').addEventListener('click', () => {
      if (currentNote) location.hash = 'noteEditor/' + currentNote.id;
    });

    document.getElementById('btn-detail-prev').addEventListener('click', () => {
      if (prevNoteId) location.hash = noteDetailHash(prevNoteId);
    });
    document.getElementById('btn-detail-next').addEventListener('click', () => {
      if (nextNoteId) location.hash = noteDetailHash(nextNoteId);
    });

    document.addEventListener('keydown', e => {
      const tag = document.activeElement?.tagName;
      const editable = document.activeElement?.isContentEditable;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || editable) return;
      const page = document.getElementById('page-noteDetail');
      if (!page || page.style.display === 'none') return;
      if (e.key === '[' && prevNoteId) { e.preventDefault(); location.hash = noteDetailHash(prevNoteId); }
      if (e.key === ']' && nextNoteId) { e.preventDefault(); location.hash = noteDetailHash(nextNoteId); }
    });
    const addTaskForm   = document.getElementById('detail-task-add-form');
    const addTaskTitle  = document.getElementById('detail-new-task-title');
    const addTaskStatus = document.getElementById('detail-new-task-status');
    const addTaskDue    = document.getElementById('detail-new-task-due');
    const addTaskSave   = document.getElementById('detail-task-add-save');
    const addTaskCancel = document.getElementById('detail-task-add-cancel');

    document.getElementById('btn-add-task').addEventListener('click', () => {
      addTaskForm.style.display = '';
      addTaskTitle.focus();
    });

    function resetAddTaskForm() {
      addTaskTitle.value  = '';
      addTaskStatus.value = 'backlog';
      addTaskDue.value    = '';
      addTaskForm.style.display = 'none';
    }

    addTaskCancel.addEventListener('click', resetAddTaskForm);

    async function saveTask() {
      const title    = addTaskTitle.value.trim();
      const status   = addTaskStatus.value;
      const due_date = addTaskDue.value || null;
      if (!title) { showToast('Title required', true); return; }
      try {
        await api('POST', `/notes/${currentNote.id}/tasks`, { title, status, due_date });
        resetAddTaskForm();
        await loadTasks(currentNote.id);
      } catch {
        showToast('Failed to add task', true);
      }
    }

    addTaskSave.addEventListener('click', saveTask);

    addTaskTitle.addEventListener('keydown', e => {
      if (e.key === 'Enter') saveTask();
      if (e.key === 'Escape') resetAddTaskForm();
    });
    addTaskStatus.addEventListener('keydown', e => {
      if (e.key === 'Escape') resetAddTaskForm();
    });
    addTaskDue.addEventListener('keydown', e => {
      if (e.key === 'Enter') saveTask();
      if (e.key === 'Escape') resetAddTaskForm();
    });
  });

  window.loadNoteDetail = loadNoteDetail;
})();
