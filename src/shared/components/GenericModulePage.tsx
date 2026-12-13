import { Link } from 'react-router-dom';
import { Construction, ShieldCheck, ArrowLeft } from 'lucide-react';
import type { AppDefinition, ModuleDefinition } from '../../config/apps';

export function GenericModulePage({ app, module }: { app: AppDefinition; module: ModuleDefinition }) {
  return <div><div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line"/>{module.group.toUpperCase()}</div><h1>{module.label}</h1><p>{module.description}</p></div><span className="status-pill">Implementation in progress</span></div>
    <div className="notice">This module is enabled only when its real backend routes, DTOs, authorization and application entitlement have been verified.</div>
    <section className="work-panel"><div className="panel-icon"><Construction size={20}/></div><h2>{module.label} workspace</h2><p>This page intentionally avoids fabricated data and simulated successful transactions.</p><div className="panel-meta"><span><ShieldCheck size={14}/> Security model: <b>server-authoritative</b></span><span>App: <b>{app.code}</b></span></div><p><Link to="/"><ArrowLeft size={13}/> Back to overview</Link></p></section>
  </div>;
}
