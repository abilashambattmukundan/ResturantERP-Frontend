import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import type { AppDefinition } from '../config/apps';
import {
  Activity, Banknote, BarChart3, Bell, BookOpen, Boxes, Building2, CalendarDays, Calculator, Clock3, Command,
  ChefHat, CheckCircle2, ClipboardCheck, ClipboardList, CookingPot, CreditCard,
  FileText, GitBranch, LayoutDashboard, LayoutGrid, Landmark, LogOut, Package,
  PackageCheck, Receipt, Search, Settings2, ShieldCheck, ShoppingCart, Store,
  Table2, Truck, UserRound, Users, Utensils, Wallet, Warehouse,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { BranchSwitcher } from './BranchSwitcher';
import { ServiceReadinessIndicator } from './ServiceReadinessIndicator';
import { CommandPalette } from '../shared/components/CommandPalette';
import { signOut } from '../lib/auth';

const moduleIcons: Record<string, LucideIcon> = {
  overview: LayoutDashboard,
  organizations: Building2,
  branches: GitBranch,
  users: Users,
  applications: ShieldCheck,
  subscriptions: CreditCard,
  catalogue: Utensils,
  dining: Table2,
  inventory: Boxes,
  orders: ClipboardList,
  payments: Wallet,
  reports: BarChart3,
  register: CreditCard,
  receipts: Receipt,
  'cash-sessions': Banknote,
  floor: LayoutGrid,
  'take-order': ShoppingCart,
  tables: Table2,
  requests: Bell,
  queue: ChefHat,
  completed: CheckCircle2,
  stations: CookingPot,
  preparing: Activity,
  ready: PackageCheck,
  settings: Settings2,
  menu: BookOpen,
  cart: ShoppingCart,
  checkout: CreditCard,
  status: PackageCheck,
  pulse: Activity,
  shifts: CalendarDays,
  procurement: Truck,
  stock: Warehouse,
  'accounts-payable': Wallet,
  accounting: Calculator,
  'bank-reconciliation': Landmark,
  'payment-settlements': Banknote,
  employees: Users,
  attendance: ClipboardCheck,
  leave: CalendarDays,
  manpower: Building2,
  recruitment: UserRound,
  shifts: Clock3,
  payroll: Wallet,
  payouts: CreditCard,
  documents: FileText,
  approvals: ClipboardCheck,
  'service-requests': Bell,
  kitchen: ChefHat,
  'stock-counts': ClipboardCheck,
  'waste-records': Package,
};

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
          <LayoutDashboard size={18} strokeWidth={1.8} aria-hidden="true" />
          <span>Overview</span>
        </NavLink>

        {groups.map((group) => (
          <section className="nav-group" key={group} aria-label={group}>
            <div className="nav-heading">{group}</div>
            {app.modules.filter((module) => module.group === group).map((module) => {
              const ModuleIcon = moduleIcons[module.id] ?? Package;
              return (
                <NavLink key={module.id} to={'/modules/' + module.id} className="nav-link">
                  <ModuleIcon size={18} strokeWidth={1.8} aria-hidden="true" />
                  <span>{module.label}</span>
                </NavLink>
              );
            })}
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
