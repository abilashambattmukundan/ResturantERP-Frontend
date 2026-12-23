import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import type { AppDefinition } from '../config/apps';
import { Command, LayoutDashboard, LogOut, Search, Settings2, Store } from 'lucide-react';
import { BranchSwitcher } from './BranchSwitcher';
import { ServiceReadinessIndicator } from './ServiceReadinessIndicator';
import { CommandPalette } from '../shared/components/CommandPalette';
import { signOut } from '../lib/auth';

export function AppShell({ app }: { app: AppDefinition }) {
  const [commandOpen, setCommandOpen] = useState(false);
  const searchTriggerRef = useRef<HTMLButtonElement>(null);
  const settingsModule = app.modules.find((module) => module.id === 'settings');
  const groups = [...new Set(app.modules.map((module) => module.group))];

  function closeCommandPalette(): void {
    setCommandOpen(false);
    searchTriggerRef.current?.focus();
  }

  useEffect(() => {
    function handleGlobalShortcut(event: KeyboardEvent): void {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setCommandOpen(true);
      }
    }

    window.addEventListener('keydown', handleGlobalShortcut);
    return () => window.removeEventListener('keydown', handleGlobalShortcut);
  }, []);

  return (
    <div className={app.code === 'hrms' ? 'shell hrms-shell' : 'shell'}>
      <div className="ambient ambient-one" aria-hidden="true" />
      <div className="ambient ambient-two" aria-hidden="true" />

      <aside className="sidebar glass-panel" aria-label={app.name + ' navigation'}>
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">R<i /></div>
          <div>
            <b>RESTAURANT<span>OS</span></b>
            <small>Connected hospitality suite</small>
          </div>
        </div>

        <div className="app-label">YOUR WORKSPACE</div>
        <div className="current-app">
          <span className="app-glyph"><Store size={16} aria-hidden="true" /></span>
          <span>{app.name}</span>
        </div>

        <NavLink to="/" end className="nav-link">
          <LayoutDashboard size={17} aria-hidden="true" />
          Overview
        </NavLink>

        {groups.map((group) => (
          <section className="nav-group" key={group} aria-label={group}>
            <div className="nav-heading">{group}</div>
            {app.modules.filter((module) => module.group === group).map((module) => (
              <NavLink key={module.id} to={'/modules/' + module.id} className="nav-link">
                {module.label}
              </NavLink>
            ))}
          </section>
        ))}

        <div className="sidebar-bottom">
          {settingsModule && (
            <NavLink to={'/modules/' + settingsModule.id} className="nav-link">
              <Settings2 size={16} aria-hidden="true" />
              Workspace settings
            </NavLink>
          )}
          <button className="nav-link button-link" type="button" onClick={() => { void signOut(); }}>
            <LogOut size={16} aria-hidden="true" />
            Sign out
          </button>
          <div className="sidebar-foot">
            <ServiceReadinessIndicator />
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar glass-bar">
          <div className="crumb">
            <span className="crumb-mark"><Command size={13} aria-hidden="true" /></span>
            {app.shortName}
            <span className="crumb-sep">/</span>
            <b>Workspace</b>
          </div>
          <div className="top-actions">
            <BranchSwitcher />
            <button
              className="search-trigger"
              ref={searchTriggerRef}
              type="button"
              aria-haspopup="dialog"
              aria-expanded={commandOpen}
              aria-label="Open quick search"
              onClick={() => setCommandOpen(true)}
            >
              <Search size={15} aria-hidden="true" />
              <span>Quick search</span>
              <kbd>Ctrl K / ⌘ K</kbd>
            </button>
            <div className="avatar" aria-label="RestaurantOS workspace">OS</div>
          </div>
        </header>
        <div className="page"><Outlet /></div>
      </main>

      <CommandPalette app={app} open={commandOpen} onClose={closeCommandPalette} />
    </div>
  );
}
