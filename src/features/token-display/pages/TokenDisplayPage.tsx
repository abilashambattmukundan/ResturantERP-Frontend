import { useCurrentBranchId } from '../../../lib/use-branch';
import { useTokenDisplayOrders } from '../hooks/use-token-display-orders';
import { apiErrorMessage } from '../../../lib/api';
import { useState, type CSSProperties } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getApplicationBranches } from '../../../lib/identity';
import { TokenDisplayDevicePanel } from '../components/TokenDisplayDevicePanel';
export function TokenDisplayPage(){
 const branchId=useCurrentBranchId();
 const query=useTokenDisplayOrders(branchId);
 const branches=useQuery({queryKey:['application-branches','token-display'],queryFn:()=>getApplicationBranches('token-display')});
 const canManageDevices=branches.data?.some(branch=>branch.id===branchId&&branch.role==='BranchManager')??false;
 const [manageDevices,setManageDevices]=useState(false);
 const orders=query.data?.orders??[];
 const preparing=orders.filter(x=>['placed','confirmed','inpreparation'].includes(x.status.toLowerCase()));
 const ready=orders.filter(x=>x.status.toLowerCase()==='ready');
 const settings=query.data?.settings;
 const screenStyle={
  '--token-accent':settings?.accentColor??'#16A34A',
  '--token-background':settings?.backgroundColor??'#0F172A',
  '--token-foreground':settings?.textColor??'#F8FAFC',
 } as CSSProperties;
 if(!branchId)return <main className="token-screen"><div className="token-empty"><h1>Token Display</h1><p>Select an application-authorized branch to start the display.</p></div></main>;
 if(query.isError)return <main className="token-screen"><div className="token-empty"><h1>Display unavailable</h1><p>{apiErrorMessage(query.error)}</p></div></main>;
 return <main className="token-screen" style={screenStyle}><header className="token-header"><div><span>{settings?.subheaderText||'RESTAURANT ERP · CUSTOMER DISPLAY'}</span><h1>{settings?.headerText||'Order status'}</h1></div><div className="token-live"><i/>LIVE UPDATES</div></header>{settings?.showEstimatedWait&&<p className="token-estimated-wait">Estimated wait: about {settings.estimatedWaitMinutes} minutes</p>}<div className={settings?.layoutStyle==='list'?'token-columns token-layout-list':'token-columns'}><section className="token-column token-preparing"><div className="token-column-title"><span>01</span><div><h2>Preparing</h2><small>We’re making your order</small></div><b>{preparing.length}</b></div><div className="token-list">{preparing.map(x=><article key={x.id} className="token-card"><strong>{x.orderNumber}</strong><span>{x.tableCodeSnapshot||x.channel}</span></article>)}</div></section><section className="token-column token-ready"><div className="token-column-title"><span>02</span><div><h2>Ready for collection</h2><small>Please collect your order</small></div><b>{ready.length}</b></div><div className="token-list">{ready.map(x=><article key={x.id} className="token-card"><strong>{x.orderNumber}</strong><span>{x.tableCodeSnapshot||x.channel}</span></article>)}</div></section></div><footer className="token-footer">{settings?.footerText||'Thank you for choosing us · Please keep your token ready'}</footer>{canManageDevices&&<><div className="token-device-entry"><button type="button" onClick={()=>setManageDevices(value=>!value)}>{manageDevices?"Close device management":"Manage display devices"}</button></div>{manageDevices&&<TokenDisplayDevicePanel branchId={branchId}/>}</>}</main>;
}
