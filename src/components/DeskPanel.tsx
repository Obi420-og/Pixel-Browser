import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  LayoutGrid,
  Link2,
  NotebookPen,
  Plus,
  TextQuote,
  Trash2,
  X,
} from 'lucide-react';
import type { Note, Tab, Workspace } from '../types';
import { formatRelativeTime, makeId } from '../lib/format';
import { hostOf } from '../lib/navigation';

export interface WorkspaceResult {
  ok: boolean;
  error?: string;
  name?: string;
  updated?: boolean;
  previousName?: string | null;
}

export interface SelectionCapture {
  title: string;
  url: string;
  text: string;
}

interface DeskPanelProps {
  notes: Note[];
  onNotesChange: (notes: Note[]) => void;
  workspaces: Workspace[];
  activeWorkspaceId: string | null;
  activeTab: Tab | null;
  currentTabCount: number;
  onClose: () => void;
  onCaptureSelection: () => Promise<SelectionCapture | null>;
  onSaveWorkspace: (name: string) => WorkspaceResult;
  onOpenWorkspace: (id: string) => WorkspaceResult;
  onUpdateWorkspace: (id: string) => WorkspaceResult;
  onDeleteWorkspace: (id: string) => void;
  onCopy: (text: string, message: string) => void;
}

function markdownLabel(value: string): string {
  return value.replace(/([\[\]])/g, '\\$1');
}

function quoteBlock(text: string): string {
  return text
    .split(/\r?\n/)
    .map((line) => `> ${line}`)
    .join('\n');
}

function NotesTab({
  notes,
  onNotesChange,
  activeTab,
  onCaptureSelection,
  onCopy,
}: Pick<
  DeskPanelProps,
  'notes' | 'onNotesChange' | 'activeTab' | 'onCaptureSelection' | 'onCopy'
>) {
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(notes[0]?.id ?? null);
  const [message, setMessage] = useState<string | null>(null);
  const messageTimer = useRef<number | null>(null);

  const say = (text: string) => {
    setMessage(text);
    if (messageTimer.current) window.clearTimeout(messageTimer.current);
    messageTimer.current = window.setTimeout(() => setMessage(null), 3200);
  };

  useEffect(() => {
    return () => {
      if (messageTimer.current) window.clearTimeout(messageTimer.current);
    };
  }, []);

  useEffect(() => {
    if (notes.length === 0) {
      if (selectedNoteId !== null) setSelectedNoteId(null);
      return;
    }
    if (!selectedNoteId || !notes.some((note) => note.id === selectedNoteId)) {
      setSelectedNoteId(notes[0].id);
    }
  }, [notes, selectedNoteId]);

  const selectedNote = notes.find((note) => note.id === selectedNoteId) || null;

  const updateSelected = (patch: Partial<Note>) => {
    if (!selectedNote) return;
    onNotesChange(
      notes.map((note) =>
        note.id === selectedNote.id ? { ...note, ...patch, updatedAt: Date.now() } : note,
      ),
    );
  };

  const newNote = () => {
    if (notes.length >= 100) {
      say('You have 100 notes. Delete one before adding another.');
      return;
    }
    const now = Date.now();
    const note: Note = { id: makeId(), title: '', body: '', createdAt: now, updatedAt: now };
    onNotesChange([note, ...notes]);
    setSelectedNoteId(note.id);
    say('New note ready.');
  };

  const deleteNote = () => {
    if (!selectedNote) return;
    if (!window.confirm('Delete this note? This cannot be undone.')) return;
    const remaining = notes.filter((note) => note.id !== selectedNote.id);
    onNotesChange(remaining);
    setSelectedNoteId(remaining[0]?.id ?? null);
  };

  const appendToBody = (addition: string) => {
    if (!selectedNote) return;
    const base = selectedNote.body.trimEnd();
    updateSelected({ body: (base ? `${base}\n\n${addition}` : addition).slice(0, 50000) });
  };

  const insertCurrentPage = () => {
    if (!selectedNote) return;
    if (!activeTab || activeTab.kind !== 'web') {
      say('Open a web page to link it here.');
      return;
    }
    appendToBody(`[${markdownLabel(activeTab.title || hostOf(activeTab.url))}](${activeTab.url})`);
    say('Page link inserted.');
  };

  const captureSelection = async () => {
    if (!selectedNote) return;
    const capture = await onCaptureSelection();
    if (!capture || !capture.text) {
      say('Select some text on the page first.');
      return;
    }
    const url = capture.url || activeTab?.url || '';
    const title = markdownLabel(capture.title || hostOf(url) || 'Page');
    appendToBody(`${quoteBlock(capture.text)}\n\n— [${title}](${url})`);
    say('Selection added to this note.');
  };

  const copySelected = () => {
    if (!selectedNote) return;
    const content = [selectedNote.title.trim(), selectedNote.body.trim()]
      .filter(Boolean)
      .join('\n\n');
    if (!content) {
      say('This note is empty.');
      return;
    }
    onCopy(content, 'Note copied to clipboard.');
    say('Note copied.');
  };

  return (
    <div className="notes-panel">
      <div className="notes-toolbar">
        <select
          className="input notes-select"
          value={selectedNoteId ?? ''}
          onChange={(event) => setSelectedNoteId(event.target.value || null)}
          aria-label="Note"
          disabled={!notes.length}
        >
          {notes.length === 0 && (
            <option value="" disabled>
              No notes yet
            </option>
          )}
          {notes.map((note) => (
            <option key={note.id} value={note.id}>
              {note.title.trim() || 'Untitled note'}
            </option>
          ))}
        </select>
        <button type="button" className="icon-button small" onClick={newNote} title="New note" aria-label="New note">
          <Plus size={16} />
        </button>
        <button
          type="button"
          className="icon-button small"
          onClick={deleteNote}
          disabled={!selectedNote}
          title="Delete note"
          aria-label="Delete note"
        >
          <Trash2 size={15} />
        </button>
      </div>

      {selectedNote ? (
        <>
          <input
            className="input notes-title"
            value={selectedNote.title}
            maxLength={160}
            onChange={(event) => updateSelected({ title: event.target.value })}
            placeholder="Note title"
            aria-label="Note title"
          />
          <textarea
            className="input notes-body"
            value={selectedNote.body}
            maxLength={50000}
            onChange={(event) => updateSelected({ body: event.target.value })}
            placeholder="Write stream ideas, cues, links or reminders…"
            aria-label="Note body"
          />
          <div className="notes-actions">
            <button type="button" className="button ghost small" onClick={insertCurrentPage}>
              <Link2 size={14} />
              Page link
            </button>
            <button type="button" className="button ghost small" onClick={() => void captureSelection()}>
              <TextQuote size={14} />
              Capture selection
            </button>
            <button type="button" className="button ghost small" onClick={copySelected}>
              <Copy size={14} />
              Copy
            </button>
          </div>
          {message && <p className="desk-message">{message}</p>}
          <p className="studio-hint">Auto-saved locally. Use Page link or Capture selection with the active tab.</p>
        </>
      ) : (
        <div className="desk-empty">
          <span className="desk-empty-icon">
            <NotebookPen size={23} />
          </span>
          <strong>No notes yet</strong>
          <p>Keep stream cues, links, checklists and ideas beside your pages.</p>
          <button type="button" className="button primary small" onClick={newNote}>
            <Plus size={14} />
            New note
          </button>
        </div>
      )}
    </div>
  );
}

function WorkspacesTab({
  workspaces,
  activeWorkspaceId,
  currentTabCount,
  onSaveWorkspace,
  onOpenWorkspace,
  onUpdateWorkspace,
  onDeleteWorkspace,
}: Pick<
  DeskPanelProps,
  | 'workspaces'
  | 'activeWorkspaceId'
  | 'currentTabCount'
  | 'onSaveWorkspace'
  | 'onOpenWorkspace'
  | 'onUpdateWorkspace'
  | 'onDeleteWorkspace'
>) {
  const [name, setName] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const messageTimer = useRef<number | null>(null);

  const say = (text: string) => {
    setMessage(text);
    if (messageTimer.current) window.clearTimeout(messageTimer.current);
    messageTimer.current = window.setTimeout(() => setMessage(null), 3500);
  };

  useEffect(() => {
    return () => {
      if (messageTimer.current) window.clearTimeout(messageTimer.current);
    };
  }, []);

  const save = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      say('Name this workspace first.');
      return;
    }
    if (currentTabCount === 0) {
      say('Open at least one web page to save a workspace.');
      return;
    }
    const result = onSaveWorkspace(trimmed);
    if (!result.ok) {
      say(result.error || 'Could not save this workspace.');
      return;
    }
    setName('');
    say(result.updated ? `Updated “${result.name}”.` : `Saved “${result.name}”.`);
  };

  const open = (workspace: Workspace) => {
    const result = onOpenWorkspace(workspace.id);
    if (!result.ok) say(result.error || 'Could not open this workspace.');
  };

  const update = (workspace: Workspace) => {
    const result = onUpdateWorkspace(workspace.id);
    if (!result.ok) say(result.error || 'Could not update this workspace.');
  };

  const remove = (workspace: Workspace) => {
    if (!window.confirm(`Delete the “${workspace.name}” workspace?`)) return;
    onDeleteWorkspace(workspace.id);
  };

  return (
    <div className="workspaces-panel">
      <p className="studio-hint">
        Save your current tabs as a setup and jump between them. Opening a workspace replaces the
        current tabs.
      </p>
      <div className="desk-form-row">
        <input
          className="input"
          value={name}
          maxLength={60}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              save();
            }
          }}
          placeholder="New workspace name"
          aria-label="Workspace name"
        />
        <button
          type="button"
          className="button primary small"
          onClick={save}
          disabled={currentTabCount === 0}
        >
          <Plus size={14} />
          Save tabs
        </button>
      </div>
      {message && <p className="desk-message">{message}</p>}
      {workspaces.length === 0 ? (
        <div className="desk-empty">
          <span className="desk-empty-icon">
            <LayoutGrid size={23} />
          </span>
          <strong>No workspaces yet</strong>
          <p>Try saving a “Stream” set with your dashboard, chat and OBS tabs.</p>
        </div>
      ) : (
        <div className="workspace-list">
          {workspaces.map((workspace) => {
            const active = workspace.id === activeWorkspaceId;
            return (
              <div key={workspace.id} className={`workspace-card ${active ? 'is-active' : ''}`}>
                <div className="workspace-card-head">
                  <strong>{workspace.name}</strong>
                  {active && (
                    <span className="workspace-current">
                      <Check size={12} />
                      Current
                    </span>
                  )}
                </div>
                <div className="workspace-card-meta">
                  <span>
                    {workspace.tabs.length} {workspace.tabs.length === 1 ? 'page' : 'pages'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{formatRelativeTime(workspace.savedAt)}</span>
                </div>
                <div className="workspace-card-actions">
                  {active ? (
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => update(workspace)}
                      disabled={currentTabCount === 0}
                      title="Save the current tabs into this workspace"
                    >
                      Update tabs
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => open(workspace)}
                      title={`Open “${workspace.name}”`}
                    >
                      Open
                    </button>
                  )}
                  <button
                    type="button"
                    className="icon-button small workspace-delete"
                    onClick={() => remove(workspace)}
                    aria-label={`Delete workspace ${workspace.name}`}
                    title="Delete workspace"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <p className="studio-hint">
        Switching saves the current tabs back to the active workspace. With no active workspace,
        Pixel keeps a “Previous session” snapshot first.
      </p>
    </div>
  );
}

export function DeskPanel({
  notes,
  onNotesChange,
  workspaces,
  activeWorkspaceId,
  activeTab,
  currentTabCount,
  onClose,
  onCaptureSelection,
  onSaveWorkspace,
  onOpenWorkspace,
  onUpdateWorkspace,
  onDeleteWorkspace,
  onCopy,
}: DeskPanelProps) {
  const [tab, setTab] = useState<'notes' | 'workspaces'>('notes');

  return (
    <aside className="studio desk" aria-label="Creator desk">
      <header className="studio-head">
        <div>
          <p className="eyebrow">CREATOR TOOLS</p>
          <h2>Desk</h2>
        </div>
        <button
          type="button"
          className="icon-button"
          onClick={onClose}
          aria-label="Close creator desk"
          title="Close creator desk"
        >
          <X size={18} />
        </button>
      </header>

      <div className="desk-tabs" role="tablist" aria-label="Creator desk sections">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'notes'}
          className={`desk-tab ${tab === 'notes' ? 'is-active' : ''}`}
          onClick={() => setTab('notes')}
        >
          <NotebookPen size={15} />
          Notes
          <span className="desk-tab-count">{notes.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'workspaces'}
          className={`desk-tab ${tab === 'workspaces' ? 'is-active' : ''}`}
          onClick={() => setTab('workspaces')}
        >
          <LayoutGrid size={15} />
          Workspaces
          <span className="desk-tab-count">{workspaces.length}</span>
        </button>
      </div>

      <div className="desk-body">
        {tab === 'notes' ? (
          <NotesTab
            notes={notes}
            onNotesChange={onNotesChange}
            activeTab={activeTab}
            onCaptureSelection={onCaptureSelection}
            onCopy={onCopy}
          />
        ) : (
          <WorkspacesTab
            workspaces={workspaces}
            activeWorkspaceId={activeWorkspaceId}
            currentTabCount={currentTabCount}
            onSaveWorkspace={onSaveWorkspace}
            onOpenWorkspace={onOpenWorkspace}
            onUpdateWorkspace={onUpdateWorkspace}
            onDeleteWorkspace={onDeleteWorkspace}
          />
        )}
      </div>
    </aside>
  );
}
