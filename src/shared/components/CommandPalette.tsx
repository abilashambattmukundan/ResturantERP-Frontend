import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Command, Search } from 'lucide-react';
import type { AppDefinition } from '../../config/apps';
import { buildWorkspaceCommands, filterWorkspaceCommands } from '../utils/workspace-commands';

type CommandPaletteProps = {
  app: AppDefinition;
  open: boolean;
  onClose: () => void;
};

export function CommandPalette({ app, open, onClose }: CommandPaletteProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const navigate = useNavigate();

  const commands = useMemo(
    () => filterWorkspaceCommands(buildWorkspaceCommands(app), searchTerm),
    [app, searchTerm],
  );

  useEffect(() => {
    if (!open) {
      setSearchTerm('');
      setActiveIndex(0);
      return;
    }
    inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [searchTerm]);

  if (!open) return null;

  function openCommand(href: string): void {
    onClose();
    navigate(href);
  }

  function handleDialogKeyDown(event: KeyboardEvent<HTMLElement>): void {
    if (event.key !== 'Tab') return;
    const focusable = dialogRef.current?.querySelectorAll<HTMLElement>('[data-command-focus]');
    if (!focusable?.length) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function handleSearchKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((index) => Math.min(index + 1, Math.max(commands.length - 1, 0)));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === 'Enter' && commands[activeIndex]) {
      event.preventDefault();
      openCommand(commands[activeIndex].href);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
    }
  }

  return (
    <div
      className="command-palette-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="command-palette"
        role="dialog"
        aria-modal="true"
        aria-labelledby="command-palette-title"
        ref={dialogRef}
        onKeyDown={handleDialogKeyDown}
      >
        <h2 className="visually-hidden" id="command-palette-title">Quick search</h2>
        <div className="command-palette-search">
          <Search size={19} aria-hidden="true" />
          <input
            ref={inputRef}
            data-command-focus
            type="search"
            role="combobox"
            aria-label="Search workspace modules"
            aria-autocomplete="list"
            aria-expanded="true"
            aria-controls="workspace-command-results"
            aria-activedescendant={commands[activeIndex] ? 'workspace-command-' + commands[activeIndex].id : undefined}
            placeholder="Search pages, tasks and modules…"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            onKeyDown={handleSearchKeyDown}
          />
          <kbd>ESC</kbd>
        </div>

        <div className="command-palette-section-label">
          {searchTerm.trim() ? 'SEARCH RESULTS' : 'QUICK NAVIGATION'}
          <span>{commands.length}</span>
        </div>

        <div className="command-palette-results" id="workspace-command-results" role="listbox" aria-label="Workspace destinations">
          {commands.length === 0 ? (
            <div className="command-palette-empty" role="status">
              <Search size={18} aria-hidden="true" />
              <strong>No matching workspace</strong>
              <span>Try a module name, task or category.</span>
            </div>
          ) : commands.map((command, index) => (
            <button
              className={index === activeIndex ? 'command-palette-result active' : 'command-palette-result'}
              id={'workspace-command-' + command.id}
              key={command.id}
              type="button"
              data-command-focus
              role="option"
              aria-selected={index === activeIndex}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => openCommand(command.href)}
            >
              <span className="command-palette-result-copy">
                <strong>{command.label}</strong>
                <small>{command.group} · {command.description}</small>
              </span>
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          ))}
        </div>

        <footer className="command-palette-footer">
          <span><kbd>↑</kbd><kbd>↓</kbd> Navigate</span>
          <span><kbd>↵</kbd> Open</span>
          <span><Command size={12} aria-hidden="true" /> Search this workspace only</span>
        </footer>
      </section>
    </div>
  );
}
