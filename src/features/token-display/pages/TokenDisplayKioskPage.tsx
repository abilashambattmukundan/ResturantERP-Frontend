import { useState, type FormEvent, type CSSProperties } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { tokenDisplayService } from '../services/token-display-api';

export function TokenDisplayKioskPage() {
  const queryClient = useQueryClient();
  const [branchInput, setBranchInput] = useState('');
  const [credentialInput, setCredentialInput] = useState('');
  const [connection, setConnection] = useState<{ branchId: string; credential: string } | null>(null);
  const [connectionGeneration, setConnectionGeneration] = useState(0);
  const query = useQuery({
    queryKey: ['token-display', 'public-kiosk', connection?.branchId, connectionGeneration],
    queryFn: () => tokenDisplayService.publicOrders(connection!.branchId, connection!.credential),
    enabled: Boolean(connection),
    refetchInterval: query => (query.state.data?.settings?.refreshIntervalSeconds ?? 10) * 1000,
    retry: false,
    staleTime: 0,
  });

  function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const branchId = branchInput.trim();
    const credential = credentialInput.trim();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(branchId) || credential.length < 32) return;
    setConnection({ branchId, credential });
    setConnectionGeneration(value => value + 1);
    setCredentialInput('');
  }

  if (!connection) {
    return <main className="token-kiosk-setup">
      <form onSubmit={connect} className="token-kiosk-form">
        <span className="token-kiosk-eyebrow">RESTAURANT ERP · PUBLIC DISPLAY</span>
        <h1>Connect this display</h1>
        <p>Enter the branch ID and the one-time device credential supplied by your branch manager. The credential stays in this page's memory and is not saved to browser storage.</p>
        <label htmlFor="kiosk-branch">Branch ID</label>
        <input id="kiosk-branch" autoComplete="off" value={branchInput} onChange={event => setBranchInput(event.target.value)} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" required />
        <label htmlFor="kiosk-key">Display credential</label>
        <input id="kiosk-key" type="password" autoComplete="new-password" value={credentialInput} onChange={event => setCredentialInput(event.target.value)} required />
        <button type="submit" disabled={!branchInput.trim() || credentialInput.trim().length < 32}>Connect display</button>
      </form>
    </main>;
  }

  const orders = query.data?.orders ?? [];
  const preparing = orders.filter(order => ['placed', 'confirmed', 'inpreparation'].includes(order.status.toLowerCase()));
  const settings = query.data?.settings;
  const screenStyle = {
    '--token-accent': settings?.accentColor ?? '#16A34A',
    '--token-background': settings?.backgroundColor ?? '#0F172A',
    '--token-foreground': settings?.textColor ?? '#F8FAFC',
  } as CSSProperties;

  const ready = orders.filter(order => order.status.toLowerCase() === 'ready');

  return <main className="token-screen token-kiosk-screen" style={screenStyle}>
    <header className="token-header">
      <div><span>{settings?.subheaderText || 'RESTAURANT ERP · CUSTOMER DISPLAY'}</span><h1>{settings?.headerText || 'Order status'}</h1></div>
      <div className="token-live"><i />{query.isError ? 'RECONNECTING' : 'LIVE UPDATES'}</div>
    </header>
    {query.isError && <p className="token-kiosk-alert" role="status">Display connection unavailable. Check the device credential or network. Retrying automatically.</p>}
    {settings?.showEstimatedWait && <p className="token-estimated-wait">Estimated wait: about {settings.estimatedWaitMinutes} minutes</p>}
    <div className={settings?.layoutStyle === 'list' ? 'token-columns token-layout-list' : 'token-columns'}>
      <section className="token-column token-preparing">
        <div className="token-column-title"><span>01</span><div><h2>Preparing</h2><small>We’re making your order</small></div><b>{preparing.length}</b></div>
        <div className="token-list">{preparing.map(order => <article key={order.orderNumber} className="token-card"><strong>{order.orderNumber}</strong><span>IN PROGRESS</span></article>)}</div>
      </section>
      <section className="token-column token-ready">
        <div className="token-column-title"><span>02</span><div><h2>Ready for collection</h2><small>Please collect your order</small></div><b>{ready.length}</b></div>
        <div className="token-list">{ready.map(order => <article key={order.orderNumber} className="token-card"><strong>{order.orderNumber}</strong><span>READY</span></article>)}</div>
      </section>
    </div>
    <footer className="token-footer">{settings?.footerText || 'Thank you for choosing us · Please keep your token ready'}</footer>
    <button className="token-kiosk-disconnect" type="button" onClick={() => { setConnection(null); queryClient.removeQueries({ queryKey: ['token-display', 'public-kiosk'] }); }}>Disconnect display</button>
  </main>;
}
