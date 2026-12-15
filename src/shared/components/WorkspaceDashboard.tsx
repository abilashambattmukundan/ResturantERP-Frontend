import type { AppDefinition } from '../../config/apps';
import { Activity, ArrowUpRight, Layers3, Users, Clock3 } from 'lucide-react';

export function WorkspaceDashboard({ app }: { app: AppDefinition }) {
  const metrics = [['Live activity', Activity], ['Today’s operations', Layers3], ['Team presence', Users], ['Last synchronization', Clock3]] as const;
  return <div className="dashboard-page">
    <div className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-line" />{app.shortName.toUpperCase()} WORKSPACE</div><h1>{app.name}</h1><p className="welcome-copy">{app.description}</p></div><div className="workspace-chip"><span className="pulse-dot" />SECURE WORKSPACE</div></div>
    <section className="plasma-hero"><div className="hero-copy"><div className="hero-kicker">CONNECTED HOSPITALITY OPERATIONS</div><h2>Every workflow.<br/><em>One trusted system.</em></h2><p>Live operational information appears only after the authorized backend API responds. No demo figures are presented as live business data.</p></div><div className="hero-visual" aria-hidden="true"><div className="plasma-core"><div className="core-inner"><span>R</span><small>RESTAURANT<br/>OPERATING SYSTEM</small></div></div><div className="orbit-ring ring-one"/><div className="orbit-ring ring-two"/></div></section>
    <div className="section-heading"><div><div className="section-overline">WORKSPACE STATUS</div><h2>Operational connection</h2><p>Awaiting verified live service data.</p></div></div>
    <div className="metric-grid">{metrics.map(([label, Icon])=><article className="metric-card" key={label}><div className="metric-top"><span>{label}</span><span className="metric-icon"><Icon size={17}/></span></div><strong>—</strong><small>Not available until API integration</small></article>)}</div>
    <div className="section-heading modules-heading"><div><div className="section-overline">YOUR TOOLKIT</div><h2>Modules</h2><p>Choose a workspace to continue.</p></div><span className="module-count">{app.modules.length} MODULES</span></div>
    <div className="module-grid">{app.modules.map((module,index)=><a className="module-card" href={'/modules/'+module.id} key={module.id}><div className={'module-symbol symbol-'+(['violet','cyan','pink','amber'][index%4])}><Activity size={17}/></div><div className="module-card-copy"><span className="module-group">{module.group}</span><h3>{module.label}</h3><p>{module.description}</p></div><span className="module-arrow"><ArrowUpRight size={16}/></span></a>)}</div>
  </div>;
}
