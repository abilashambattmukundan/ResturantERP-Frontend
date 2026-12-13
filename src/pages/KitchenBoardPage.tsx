import { useCurrentBranchId } from '../lib/use-branch';
import { useCurrentBranchId } from '../lib/use-branch';
import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { kitchenService, type KitchenTicket } from '../lib/services/restaurant';
import { connectOrderHub } from '../lib/realtime/order-hub';
import { apiErrorMessage } from '../lib/api';
export function KitchenBoardPage(){
 const qc=useQueryClient();const branchId=useCurrentBranchId();const [live,setLive]=useState('Connecting to live updates…');const [error,setError]=useState('');
 const tickets=useQuery({queryKey:['kitchen','tickets',branchId],queryFn:()=>kitchenService.tickets(branchId),enabled:Boolean(branchId),refetchInterval:15000});
 useEffect(()=>{if(!branchId)return;let dispose:(()=>Promise<void>)|undefined;let alive=true;connectOrderHub(branchId,()=>{void qc.invalidateQueries({queryKey:['kitchen','tickets',branchId]});}).then(stop=>{dispose=stop;if(alive)setLive('Live updates connected');}).catch(reason=>{if(alive)setLive('Live updates unavailable — polling every 15 seconds');setError(apiErrorMessage(reason));});return()=>{alive=false;if(dispose)void dispose();};},[branchId,qc]);
 const update=useMutation({mutationFn:(v:{ticket:KitchenTicket;status:string})=>kitchenService.setStatus(branchId,v.ticket.id,v.status),onSuccess:()=>qc.invalidateQueries({queryKey:['kitchen','tickets',branchId]}),onError:e=>setError(apiErrorMessage(e))});
 const rows=(tickets.data??[]) as KitchenTicket[];
 const active=rows.filter(x=>!['handedOver','cancelled'].includes(x.status.toLowerCase()));
 const next=(ticket:KitchenTicket)=>({queued:'Preparing',preparing:'Ready',ready:'HandedOver'} as Record<string,string>)[ticket.status.toLowerCase()];
 if(!branchId)return <div className="feature-page"><h1>Kitchen display</h1><div className="notice">Select a branch before opening the kitchen queue.</div></div>;
 return <div className="feature-page kitchen-page"><div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line"/>KITCHEN PRODUCTION</div><h1>Live kitchen board</h1><p>Every order line progresses independently from queued to handed over.</p></div><span className="workspace-chip"><span className="pulse-dot"/>{live.toUpperCase()}</span></div>
 {error&&<p className="error-text">{error}</p>}
 <div className="kitchen-stats"><div><span>ACTIVE TICKETS</span><b>{active.length}</b></div><div><span>QUEUED</span><b>{active.filter(x=>x.status.toLowerCase()==='queued').length}</b></div><div><span>PREPARING</span><b>{active.filter(x=>x.status.toLowerCase()==='preparing').length}</b></div><div><span>READY</span><b>{active.filter(x=>x.status.toLowerCase()==='ready').length}</b></div></div>
 {tickets.isLoading?<div className="empty-state">Loading kitchen tickets…</div>:tickets.isError?<div className="error-state">{apiErrorMessage(tickets.error)}</div>:active.length===0?<div className="empty-state">No active kitchen tickets. New confirmed orders will appear here.</div>:<div className="kitchen-grid">{active.map(ticket=><article className={'kitchen-ticket ticket-'+ticket.status.toLowerCase()} key={ticket.id}><div className="ticket-top"><span>ORDER {ticket.orderNumber}</span><span className="ticket-status">{ticket.status}</span></div><h2>{ticket.productName}</h2><div className="ticket-quantity">× {ticket.quantity??1}</div><small>Queued {ticket.queuedAtUtc?new Date(ticket.createdAtUtc).toLocaleTimeString():'—'}</small>{next(ticket)&&<button className="primary-action" disabled={update.isPending} onClick={()=>update.mutate({ticket,status:next(ticket)!})}>{next(ticket)==='HandedOver'?'Mark handed over':'Move to '+next(ticket)}</button>}</article>)}</div>}
 <div className="feature-panel"><div className="feature-panel-heading"><div><h2>Recently completed / cancelled</h2><p>Ticket history returned by the current queue API.</p></div><button className="subtle-action" onClick={()=>tickets.refetch()}>Refresh</button></div><div className="table-wrap"><table className="data-table"><thead><tr><th>Order</th><th>Item</th><th>Quantity</th><th>Status</th></tr></thead><tbody>{rows.filter(x=>['handedOver','cancelled'].includes(x.status.toLowerCase())).map(x=><tr key={x.id}><td>{x.orderNumber}</td><td>{x.productName}</td><td>{x.quantity}</td><td>{x.status}</td></tr>)}</tbody></table></div></div>
 </div>;
}
