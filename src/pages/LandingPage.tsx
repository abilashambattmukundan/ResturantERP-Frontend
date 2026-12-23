import { Link } from 'react-router-dom';
import type { AppDefinition } from '../config/apps';
import {
  Activity, ArrowRight, ArrowUpRight, BarChart3, Boxes, Building2,
  Banknote, CalendarDays, Calculator, ChefHat, Clock3, ClipboardCheck, CreditCard, Layers3, LayoutGrid, LockKeyhole, Receipt, ShieldCheck, Store, Table2, UserRound,
  ShoppingCart, Truck, Users, Utensils, Wallet, Warehouse,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

const moduleIcons: Record<string, LucideIcon> = {
  overview: Activity,
  organizations: Building2,
  branches: Warehouse,
  users: Users,
  applications: Layers3,
  subscriptions: CreditCard,
  catalogue: Utensils,
  dining: Store,
  inventory: Boxes,
  orders: ShoppingCart,
  payments: Wallet,
  reports: BarChart3,
  register: CreditCard,
  receipts: Receipt,
  'cash-sessions': LockKeyhole,
  floor: LayoutGrid,
  'take-order': ShoppingCart,
  tables: Table2,
  requests: Activity,
  queue: ChefHat,
  completed: ShieldCheck,
  stations: Utensils,
  preparing: Activity,
  ready: ShieldCheck,
  settings: LockKeyhole,
  menu: Utensils,
  cart: ShoppingCart,
  checkout: CreditCard,
  status: Activity,
  pulse: Activity,
  procurement: Truck,
  stock: Warehouse,
  'accounts-payable': Wallet,
  accounting: Calculator,
  'bank-reconciliation': CreditCard,
  'payment-settlements': Banknote,
  employees: Users,
  attendance: ClipboardCheck,
  leave: CalendarDays,
  manpower: Building2,
  recruitment: UserRound,
  shifts: Clock3,
  payroll: Wallet,
  payouts: CreditCard,
};

const capabilities = [
  {
    icon: Building2,
    title: 'One view across branches',
    copy: 'Bring organization settings, branch access and operational visibility into one connected workspace.',
  },
  {
    icon: Users,
    title: 'Purpose-built team workspaces',
    copy: 'Give management, service, kitchen, operations and people teams interfaces shaped around their work.',
  },
  {
    icon: ShieldCheck,
    title: 'Access that respects your structure',
    copy: 'Keep application access, branch grants and organization permissions explicit and auditable.',
  },
];

export function LandingPage({ app }: { app: AppDefinition }) {
  return (
    <main className="public-home">
      <header className="public-header">
        <Link className="public-brand" to="/home" aria-label="RestaurantOS home">
          <span className="public-brand-mark">R<span /></span>
          <span><b>RESTAURANT<span>OS</span></b><small>Connected hospitality platform</small></span>
        </Link>
        <nav className="public-nav" aria-label="Main navigation">
          <a href="#platform">Platform</a>
          <a href="#workspaces">Workspaces</a>
        </nav>
        <Link className="public-signin" to="/signin">Sign in <ArrowUpRight size={16} /></Link>
      </header>

      <section className="public-hero">
        <div className="public-hero-copy">
          <div className="public-eyebrow"><span /> RESTAURANT OS <i /> CONNECTED HOSPITALITY</div>
          <h1>Make every service feel <em>in control.</em></h1>
          <p>
            A connected operating platform for restaurants — from the first guest interaction
            to the kitchen, the branch floor and the business behind it.
          </p>
          <div className="public-hero-actions">
            <Link className="public-primary-cta" to="/signin">Enter your workspace <ArrowUpRight size={18} /></Link>
            <a className="public-text-cta" href="#platform">Explore the platform <ArrowRight size={17} /></a>
          </div>
          <div className="public-assurance">
            <span><ShieldCheck size={16} /> Role-aware access</span>
            <span><Building2 size={16} /> Multi-branch ready</span>
            <span><LockKeyhole size={16} /> Secure sign-in</span>
          </div>
        </div>

        <div className="public-stage" aria-label="Illustrative RestaurantOS product preview">
          <div className="public-stage-aura" />
          <div className="public-stage-orbit public-stage-orbit-one" />
          <div className="public-stage-orbit public-stage-orbit-two" />
          <div className="public-stage-shadow" />
          <section className="public-stage-window">
            <div className="public-stage-top">
              <div className="public-window-brand"><span>R</span><b>RESTAURANT OS</b></div>
              <span className="public-preview-pill"><i /> PRODUCT PREVIEW</span>
            </div>
            <div className="public-stage-heading">
              <small>CONNECTED OPERATIONS</small>
              <h2>Your restaurant.<br /><em>One clear picture.</em></h2>
              <p>Live organization data appears after authorized sign-in.</p>
            </div>
            <div className="public-stage-tiles">
              <div><span className="preview-icon preview-cyan"><Store size={18} /></span><b>Branches</b><small>Organization</small></div>
              <div><span className="preview-icon preview-violet"><ShoppingCart size={18} /></span><b>Orders</b><small>Service</small></div>
              <div><span className="preview-icon preview-amber"><Boxes size={18} /></span><b>Inventory</b><small>Supply chain</small></div>
              <div><span className="preview-icon preview-green"><Users size={18} /></span><b>People</b><small>HRMS</small></div>
            </div>
            <div className="public-stage-footer"><span><Activity size={15} /> Connected application suite</span><span>RESTAURANTERP</span></div>
          </section>
          <div className="public-floating-card public-floating-top"><span className="floating-card-icon"><Layers3 size={17} /></span><span><b>One connected suite</b><small>Purpose-built workspaces</small></span></div>
          <div className="public-floating-card public-floating-bottom"><span className="floating-card-icon floating-card-green"><ShieldCheck size={17} /></span><span><b>Permission-aware</b><small>Organization and branch access</small></span></div>
          <div className="public-preview-note">Illustrative interface · not live business data</div>
        </div>
      </section>

      <section className="public-platform" id="platform">
        <div className="public-section-heading">
          <div className="public-eyebrow"><span /> BUILT AROUND HOW RESTAURANTS WORK</div>
          <h2>One platform. <em>Every part connected.</em></h2>
          <p>Bring service, people and business operations together without forcing every team into the same screen.</p>
        </div>
        <div className="public-capability-grid">
          {capabilities.map(({ icon: Icon, title, copy }, index) => (
            <article className="public-capability-card" key={title}>
              <span className={'public-capability-icon capability-' + index}><Icon size={21} /></span>
              <span className="public-card-index">0{index + 1}</span>
              <h3>{title}</h3>
              <p>{copy}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="public-workspaces" id="workspaces">
        <div className="public-section-heading public-workspaces-heading">
          <div>
            <div className="public-eyebrow"><span /> {app.shortName.toUpperCase()} WORKSPACE</div>
            <h2>{app.name}, <em>ready for your team.</em></h2>
            <p>{app.description} Explore the areas available after you sign in.</p>
          </div>
          <Link className="public-outline-cta" to="/signin">Access workspace <ArrowUpRight size={16} /></Link>
        </div>
        <div className="public-module-grid">
          {app.modules.map((module, index) => {
            const Icon = moduleIcons[module.id] ?? Layers3;
            return (
              <Link className="public-module-card" to="/signin" key={module.id}>
                <span className={'public-module-icon public-module-tone-' + (index % 4)}><Icon size={19} /></span>
                <span className="public-module-copy"><small>{module.group}</small><b>{module.label}</b><span>{module.description}</span></span>
                <ArrowUpRight className="public-module-arrow" size={16} />
              </Link>
            );
          })}
        </div>
      </section>

      <footer className="public-footer">
        <Link className="public-brand public-footer-brand" to="/home">
          <span className="public-brand-mark">R<span /></span>
          <span><b>RESTAURANT<span>OS</span></b><small>Connected hospitality platform</small></span>
        </Link>
        <span>Designed for coordinated restaurant operations.</span>
        <Link to="/signin">Sign in to RestaurantERP <ArrowRight size={15} /></Link>
      </footer>
    </main>
  );
}
