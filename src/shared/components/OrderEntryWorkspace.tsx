import type { ReactNode } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useCurrentBranchId } from '../../lib/use-branch';
import { getIdentityMe } from '../../lib/identity';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { orderEntryService as orderService } from '../services/order-entry-api';
import type { OperationalMenu } from '../contracts/operational-menu';
import { useOperationalMenu } from '../hooks/use-operational-menu';
import { diningService } from '../services/dining-service';
import { apiErrorMessage } from '../../lib/api';
import { openRazorpayCheckout } from '../../lib/razorpay';
import { VoiceOrderAssistant } from './VoiceOrderAssistant';
import type { VoiceOrderSelection } from '../lib/voice-order-parser';
import { EncryptedOfflinePosOutbox, offlinePosScopeKey, type OfflinePosPayload, type OfflinePosRecord, type OfflinePosScope } from '../services/offline-pos-outbox';
import { synchronizeOfflinePosQueue } from '../services/offline-pos-sync';
type CartLine={productId:string;productName:string;variantId:string|null;variantName:string|null;quantity:number;modifierOptionIds:string[];unitAmount:number;modifierTotal:number};
export type OrderEntryResult={id:string;orderNumber:string;status:string;grandTotal:number;subtotal?:number;taxTotal?:number;currencyCode:string;createdAtUtc?:string;customerName?:string|null;customerPhone?:string|null;items?:{id:string;productName:string;quantity:number;unitPrice:number;lineTotal:number}[];payments?:PaymentResponse[]};
type OrderResult = OrderEntryResult;
type ReceiptPrintEvent = { actorObjectId: string; occurredAtUtc: string; printNumber: number };
export type PaymentResponse={id:string;method:string;amount:number;currencyCode:string;status:string;gatewayOrderId?:string|null;gatewayKeyId?:string|null};
export type PaymentRequest={method:'Cash'|'Card'|'Upi';idempotencyKey:string;amount?:number;registerId?:string};
type TableLookup={tableId:string;tableCode:string;diningAreaName:string;seatingCapacity:number};
export function OrderEntryWorkspace({mode, resolveTableQr = diningService.resolveQr, onOrderCreated, startPayment, paymentActions, offlineRegisterId, offlineRegisterHasOpenSession = false}:{mode:'pos'|'waiter';resolveTableQr?:(branchId:string,qrIdentifier:string)=>Promise<unknown>;onOrderCreated?:(order:OrderEntryResult)=>void;startPayment?:(orderId:string,request:PaymentRequest)=>Promise<PaymentResponse>;paymentActions?:(order:OrderEntryResult)=>ReactNode;offlineRegisterId?:string;offlineRegisterHasOpenSession?:boolean}){
 const qc=useQueryClient();const branchId=useCurrentBranchId();
 const [isOnline,setIsOnline]=useState(()=>typeof navigator==='undefined'?true:navigator.onLine);
 const [offlineCashReceived,setOfflineCashReceived]=useState('');
 const [offlineRecords,setOfflineRecords]=useState<OfflinePosRecord[]>([]);
 const [offlineStorageError,setOfflineStorageError]=useState('');
 const [offlineSyncing,setOfflineSyncing]=useState(false);
 const syncLock=useRef(false);
 const [authEpoch,setAuthEpoch]=useState(0);
 const outbox=useMemo(()=>new EncryptedOfflinePosOutbox(),[]);
 useEffect(()=>{
   const handleAuthChange=()=>{setOfflineRecords([]);setAuthEpoch(value=>value+1);};
   window.addEventListener('restaurant:auth-changed',handleAuthChange);
   return()=>window.removeEventListener('restaurant:auth-changed',handleAuthChange);
 },[]);
 const identity=useQuery({queryKey:['identity','me',authEpoch],queryFn:getIdentityMe,enabled:mode==='pos'&&Boolean(branchId),staleTime:60_000,retry:false});
 const offlineScope=useMemo<OfflinePosScope|undefined>(()=>{
   const current=identity.data;
   if(mode!=='pos'||!current||current.authProvider!=='restaurant-erp'||!branchId||!current.branchIds.includes(branchId))return undefined;
   return {organizationId:current.organizationId,userId:current.userId,branchId,applicationCode:'pos'};
 },[mode,identity.data,branchId]);
 const offlineScopeKey=offlineScope?offlinePosScopeKey(offlineScope):'';
 const refreshOfflineRecords=useCallback(async()=>{
   if(!offlineScope){setOfflineRecords([]);return;}
   try{setOfflineRecords(await outbox.list(offlineScope));setOfflineStorageError('');}
   catch(error){setOfflineStorageError(error instanceof Error?error.message:'Offline POS storage is unavailable.');}
 },[offlineScope,outbox]);
 const [channel,setChannel]=useState<'DineIn'|'Takeaway'|'Delivery'>(mode==='waiter'?'DineIn':'Takeaway');
 const [qr,setQr]=useState('');const [table,setTable]=useState<TableLookup|null>(null);const [tableError,setTableError]=useState('');
 const [customerName,setCustomerName]=useState('');const [customerPhone,setCustomerPhone]=useState('');
 const [variants,setVariants]=useState<Record<string,string>>({});const [modifiers,setModifiers]=useState<Record<string,string[]>>({});
 const [cart,setCart]=useState<CartLine[]>([]);const [order,setOrder]=useState<OrderResult|null>(null);const [message,setMessage]=useState('');const [orderIdempotencyKey,setOrderIdempotencyKey]=useState(()=>crypto.randomUUID());const [paymentIdempotencyKey,setPaymentIdempotencyKey]=useState(()=>crypto.randomUUID());const [paymentMethod,setPaymentMethod]=useState<'Cash'|'Card'|'Upi'>('Cash');const [paymentAmount,setPaymentAmount]=useState('');
 const menu=useOperationalMenu(branchId,channel);
 const data=menu.data as OperationalMenu|undefined;
 const products=data?.products??[];
 const tableLookup=useMutation({mutationFn:()=>resolveTableQr(branchId,qr.trim()),onSuccess:(value)=>{setTable(value as TableLookup);setTableError('');},onError:e=>{setTable(null);setTableError(apiErrorMessage(e));}});
 const buildCartLine=(product:OperationalMenu['products'][number],quantity:number):CartLine|null=>{
   const variantId=variants[product.id]||product.variants[0]?.id||null;
   const variant=product.variants.find(v=>v.id===variantId);
   const selected=modifiers[product.id]??product.modifierGroups.flatMap(g=>g.options.filter(o=>o.isDefault).map(o=>o.id));
   for(const group of product.modifierGroups){const count=selected.filter(id=>group.options.some(o=>o.id===id)).length;if(count<group.minimumSelections||count>group.maximumSelections){setMessage('Choose between '+group.minimumSelections+' and '+group.maximumSelections+' options for '+group.name+' on '+product.name+'.');return null;}}
   const baseAmount=variant?.price.amount??product.price?.amount;
   if(baseAmount===undefined){setMessage('This product has no effective price for the selected channel.');return null;}
   const modifierTotal=product.modifierGroups.flatMap(g=>g.options).filter(o=>selected.includes(o.id)).reduce((sum,o)=>sum+o.priceDelta,0);
   return {productId:product.id,productName:product.name,variantId,variantName:variant?.name??null,quantity,modifierOptionIds:selected,unitAmount:baseAmount,modifierTotal};
 };
 const addToCart=(product:OperationalMenu['products'][number])=>{
   const line=buildCartLine(product,1);
   if(!line)return;
   setCart(items=>[...items,line]);setMessage('');
 };
 const addVoiceSelections=(selections:VoiceOrderSelection[])=>{
   const lines=selections.map(item=>buildCartLine(item.product,item.quantity));
   if(lines.some(line=>line===null))return false;
   setCart(items=>[...items,...lines.filter((line):line is CartLine=>line!==null)]);
   setMessage('Voice-selected items added to the order. Review the cart before creating it.');
   return true;
 };
 const cartTotal=useMemo(()=>cart.reduce((sum,line)=>sum+(line.unitAmount+line.modifierTotal)*line.quantity,0),[cart]);
 const buildOrderRequest=()=>({
   idempotencyKey:orderIdempotencyKey,channel,customerName:customerName||null,customerPhone:customerPhone||null,
   tableLabel:table?.tableCode??null,diningTableId:table?.tableId??null,
   items:cart.map(line=>({productId:line.productId,variantId:line.variantId,quantity:line.quantity,modifierOptionIds:line.modifierOptionIds})),
 });
 const create=useMutation({mutationFn:()=>orderService.create(branchId,buildOrderRequest()),onSuccess:(value)=>{setOrder(value as OrderResult);onOrderCreated?.(value as OrderEntryResult);setCart([]);setOrderIdempotencyKey(crypto.randomUUID());setMessage('Order created. Confirm it to enqueue kitchen tickets.');},onError:e=>setMessage(apiErrorMessage(e))});
 const confirm=useMutation({mutationFn:()=>orderService.confirm(order!.id),onSuccess:async(value)=>{setOrder(value as OrderResult);setMessage('Order confirmed and sent to kitchen.');await qc.invalidateQueries({queryKey:['kitchen','tickets',branchId]});},onError:e=>setMessage(apiErrorMessage(e))});
 const refreshOrder=useMutation({mutationFn:()=>orderService.get(order!.id),onSuccess:value=>setOrder(value as unknown as OrderResult),onError:e=>setMessage(apiErrorMessage(e))});
 const receiptPrint=useMutation({mutationFn:()=>orderService.printReceipt(order!.id),onSuccess:async()=>{setMessage('Receipt print recorded. Reprints are audit logged.');await qc.invalidateQueries({queryKey:['orders',order?.id,'receipt-print-history']});window.print();},onError:e=>setMessage(apiErrorMessage(e))});
 const receiptHistory=useQuery({queryKey:['orders',order?.id,'receipt-print-history'],queryFn:()=>orderService.receiptPrintHistory(order!.id) as Promise<ReceiptPrintEvent[]>,enabled:mode==='pos'&&Boolean(order?.id)});
 const syncOfflineQueue=useCallback(async()=>{
   if(!offlineScope||!isOnline||syncLock.current)return;
   syncLock.current=true;setOfflineSyncing(true);
   try{
     const results=await synchronizeOfflinePosQueue(offlineScope,outbox,{
       createOrder:async(selectedBranch,request)=>await orderService.create(selectedBranch,request) as unknown as import('../services/offline-pos-sync').OfflinePosOrder,
       getOrder:async(id)=>await orderService.get(id) as unknown as import('../services/offline-pos-sync').OfflinePosOrder,
       confirmOrder:async(id)=>await orderService.confirm(id) as unknown as import('../services/offline-pos-sync').OfflinePosOrder,
       recordCash:async(id,request)=>{
         if(!startPayment)throw Object.assign(new Error('POS payment service is unavailable. Reopen POS and select the original register.'),{status:409});
         return await startPayment(id,request) as unknown as import('../services/offline-pos-sync').OfflinePosPaymentResult;
       },
     });
     if(results.some(result=>result.status==='completed'))await qc.invalidateQueries({queryKey:['kitchen','tickets',branchId]});
     if(results.some(result=>result.status==='needs-attention'))setMessage('Some offline orders need operator review. Check the secure offline queue.');
     else if(results.some(result=>result.status==='completed'))setMessage('Offline orders synchronized with the server.');
     await refreshOfflineRecords();
   }catch(error){setOfflineStorageError(error instanceof Error?error.message:'Offline POS synchronization failed.');}
   finally{syncLock.current=false;setOfflineSyncing(false);}
 },[offlineScope,isOnline,outbox,startPayment,qc,branchId,refreshOfflineRecords]);
 const queueOfflineOrder=async()=>{
   try{
     if(!offlineScope)throw new Error('Offline ordering requires an already authenticated POS user with access to this branch. Reconnect and sign in first.');
     if(isOnline)throw new Error('The POS is online. Use Create order for normal server-backed checkout.');
     if(cart.length===0)throw new Error('Add menu items before saving an offline order.');
     if((channel==='DineIn'||mode==='waiter')&&!table)throw new Error('Resolve the dining table before saving the order offline.');
     const cashAmount=offlineCashReceived.trim()===''?0:Number(offlineCashReceived);
     if(!Number.isFinite(cashAmount)||cashAmount<0)throw new Error('Cash received must be zero or a positive amount.');
     if(cashAmount>0&&(!offlineRegisterId||!offlineRegisterHasOpenSession))
       throw new Error('Select a POS register with an open cashier session before recording cash received offline.');
     const payload:OfflinePosPayload={
       orderRequest:buildOrderRequest(),
       cashAmountReceived:cashAmount,
       registerId:cashAmount>0?offlineRegisterId??null:null,
       paymentIdempotencyKey:crypto.randomUUID(),
       estimatedSubtotal:cartTotal,
       estimatedCurrencyCode:data?.branch.defaultCurrencyCode??null,
       stage:'queued',orderId:null,orderNumber:null,lastError:null,
     };
     await outbox.enqueue(offlineScope,payload);
     setCart([]);setOrderIdempotencyKey(crypto.randomUUID());setPaymentIdempotencyKey(crypto.randomUUID());setOfflineCashReceived('');
     setMessage('Order saved securely on this device. It has not yet been created on the server or sent to Kitchen.');
     await refreshOfflineRecords();
   }catch(error){setOfflineStorageError(error instanceof Error?error.message:'Could not save the offline order.');}
 };
 const handleRetryOffline=async(recordId:string)=>{
   if(!offlineScope)return;
   try{await outbox.requeue(offlineScope,recordId);await refreshOfflineRecords();if(isOnline)await syncOfflineQueue();}
   catch(error){setOfflineStorageError(error instanceof Error?error.message:'Could not retry the offline order.');}
 };
 const handleAcceptServerSubtotal=async(recordId:string)=>{
   if(!offlineScope)return;
   const record=offlineRecords.find(item=>item.id===recordId);
   if(!record||record.payload.serverSubtotal===null||record.payload.serverSubtotal===undefined){
     setOfflineStorageError('The latest server subtotal is unavailable. Refresh the queue before accepting a price.');
     return;
   }
   try{
     const reviewed={...record,payload:{
       ...record.payload,
       acceptedServerSubtotal:record.payload.serverSubtotal,
       acceptedServerCurrencyCode:record.payload.serverCurrencyCode??null,
     }};
     await outbox.save(offlineScope,reviewed,'queued');
     setMessage('Server subtotal accepted. Synchronization will continue only if that same subtotal is still current.');
     await refreshOfflineRecords();
     if(isOnline)await syncOfflineQueue();
   }catch(error){setOfflineStorageError(error instanceof Error?error.message:'Could not accept the server subtotal.');}
 };
 const handleRemoveOffline=async(recordId:string)=>{
   if(!offlineScope)return;
   try{await outbox.remove(offlineScope,recordId);await refreshOfflineRecords();}
   catch(error){setOfflineStorageError(error instanceof Error?error.message:'Could not remove the offline order.');}
 };
 useEffect(()=>{
   const markOnline=()=>setIsOnline(true);
   const markOffline=()=>setIsOnline(false);
   window.addEventListener('online',markOnline);window.addEventListener('offline',markOffline);
   return()=>{window.removeEventListener('online',markOnline);window.removeEventListener('offline',markOffline);};
 },[]);
 useEffect(()=>{void refreshOfflineRecords();},[offlineScopeKey,refreshOfflineRecords]);
 const syncQueueRef=useRef<()=>Promise<void>>(async()=>{});
 useEffect(()=>{syncQueueRef.current=syncOfflineQueue;},[syncOfflineQueue]);
 useEffect(()=>{if(isOnline&&offlineScopeKey)void syncQueueRef.current();},[isOnline,offlineScopeKey]);
 const paidAmount=(order?.payments??[]).filter(p=>p.status.toLowerCase()==='captured').reduce((sum,p)=>sum+p.amount,0);const amountDue=Math.max(0,Number(order?.grandTotal??0)-paidAmount);const hasPendingPayment=(order?.payments??[]).some(p=>p.status.toLowerCase()==='pending');
 const payment=useMutation({mutationFn:async()=>{const request:PaymentRequest={method:paymentMethod,idempotencyKey:paymentIdempotencyKey,...(paymentAmount.trim()?{amount:Number(paymentAmount)}:{})};const result=await (startPayment?startPayment(order!.id,request):orderService.startPayment(order!.id,request)) as PaymentResponse;if(paymentMethod!=='Cash'){if(!result.gatewayOrderId||!result.gatewayKeyId)throw new Error('The payment gateway did not return a checkout order and public key.');await openRazorpayCheckout({key:result.gatewayKeyId,orderId:result.gatewayOrderId,amount:result.amount,currency:result.currencyCode,name:data?.branch.name??'Restaurant',description:'Order '+order!.orderNumber,customerName,customerPhone,onSuccess:()=>{setMessage('Payment submitted. Final settlement is confirmed by the verified payment webhook.');setPaymentIdempotencyKey(crypto.randomUUID());setPaymentAmount('');refreshOrder.mutate();}});}return result;},onSuccess:async()=>{if(paymentMethod==='Cash'){setMessage('Cash payment captured by the backend.');setPaymentIdempotencyKey(crypto.randomUUID());setPaymentAmount('');refreshOrder.mutate();}else{setMessage('Secure checkout opened. Final payment status will update after webhook verification.');setPaymentIdempotencyKey(crypto.randomUUID());refreshOrder.mutate();}},onError:e=>setMessage(apiErrorMessage(e))});
 if(!branchId)return <div className="feature-page"><h1>{mode==='waiter'?'Waiter service':'Point of sale'}</h1><div className="notice">Select an application-authorized branch to start service.</div></div>;
 return <div className="feature-page order-entry-page">
 <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line"/>{mode==='waiter'?'TABLE SERVICE':'POINT OF SALE'}</div><h1>{mode==='waiter'?'Take a table order':'Register & checkout'}</h1><p>{mode==='waiter'?'Resolve the table QR and add items to its dine-in order.':'Create orders online or securely queue cash-only transactions while the POS is disconnected.'}</p></div><span className={'status-pill '+(!isOnline?'status-warning':'')}>{!isOnline?'Offline · local queue':channel}</span></div>
 {mode==='pos'&&<section className="feature-panel"><div className="form-grid"><label>Sales channel<select value={channel} onChange={e=>{setChannel(e.target.value as typeof channel);setTable(null);}}><option value="Takeaway">Takeaway</option><option value="DineIn">Dine in</option><option value="Delivery">Delivery</option></select></label><label>Customer name (optional)<input value={customerName} onChange={e=>setCustomerName(e.target.value)}/></label><label>Customer phone (optional)<input value={customerPhone} onChange={e=>setCustomerPhone(e.target.value)}/></label></div></section>}
 {(channel==='DineIn'||mode==='waiter')&&<section className="feature-panel"><div className="feature-panel-heading"><div><h2>Resolve dining table</h2><p>Enter the QR identifier printed for the table. The server validates branch and active table state.</p></div></div><div className="action-row"><input className="table-search" value={qr} onChange={e=>setQr(e.target.value)} placeholder="Table QR identifier"/><button className="primary-action" disabled={tableLookup.isPending||!qr.trim()} onClick={()=>tableLookup.mutate()}>Resolve table</button></div>{tableError&&<p className="error-text">{tableError}</p>}{table&&<p className="success-text">Table {table.tableCode} · {table.diningAreaName} · Seats {table.seatingCapacity}</p>}</section>}
 {mode==='waiter'&&<VoiceOrderAssistant products={products} onAddToCart={addVoiceSelections} disabled={create.isPending||Boolean(order)}/>}
 <div className="order-layout"><section className="feature-panel"><div className="feature-panel-heading"><div><h2>Branch menu</h2><p>{products.length} items available for {channel.toLowerCase()}.</p></div><button className="subtle-action" onClick={()=>menu.refetch()}>Refresh</button></div>
 {menu.isLoading?<div className="empty-state">Loading licensed operational menu…</div>:menu.isError?<div className="error-state">{apiErrorMessage(menu.error)}</div>:products.length===0?<div className="empty-state">No products are enabled for this branch and channel.</div>:<div className="order-product-grid">{products.map(product=>{const variantId=variants[product.id]||product.variants[0]?.id||'';const variant=product.variants.find(v=>v.id===variantId);const amount=variant?.price.amount??product.price?.amount;return <article className="order-product" key={product.id}><div className="product-category">{product.category.name}</div><h3>{product.name}</h3><p>{product.description||product.fulfilmentType}</p>{product.variants.length>0&&<label>Variant<select value={variantId} onChange={e=>setVariants(v=>({...v,[product.id]:e.target.value}))}>{product.variants.map(v=><option key={v.id} value={v.id}>{v.name} · {v.price.currencyCode} {v.price.amount.toFixed(2)}</option>)}</select></label>}{product.modifierGroups.map(group=><div className="modifier-options" key={group.id}><small>{group.name} {group.isRequired?'· Required':''}</small>{group.options.map(option=><label key={option.id}><input type="checkbox" checked={(modifiers[product.id]??[]).includes(option.id)} onChange={e=>setModifiers(current=>({...current,[product.id]:e.target.checked?[...(current[product.id]??[]),option.id]:(current[product.id]??[]).filter(x=>x!==option.id)}))}/>{option.name} {option.priceDelta?'+ '+option.priceDelta.toFixed(2):''}</label>)}</div>)}<div className="product-card-footer"><b>{amount===undefined?'Price unavailable':(variant?.price.currencyCode??product.price?.currencyCode??'')+' '+amount.toFixed(2)}</b><button className="table-action" disabled={amount===undefined} onClick={()=>addToCart(product)}>Add</button></div></article>;})}</div>}
 </section><aside className="feature-panel cart-panel"><div className="feature-panel-heading"><div><h2>Current order</h2><p>{cart.length} line items</p></div></div>{cart.length===0?<div className="empty-state">Add products from the menu to begin.</div>:<div className="cart-lines">{cart.map((line,i)=><div className="cart-line" key={i}><div><b>{line.productName}</b><small>{line.variantName??'Standard'} · {line.modifierOptionIds.length} modifier(s)</small></div><div className="cart-line-actions"><button onClick={()=>setCart(v=>v.map((x,j)=>j===i?{...x,quantity:Math.max(1,x.quantity-1)}:x))}>−</button><span>{line.quantity}</span><button onClick={()=>setCart(v=>v.map((x,j)=>j===i?{...x,quantity:x.quantity+1}:x))}>+</button><button onClick={()=>setCart(v=>v.filter((_,j)=>j!==i))}>×</button></div></div>)}</div>}
 <div className="cart-total"><span>Estimated subtotal</span><b>{data?.branch.defaultCurrencyCode??'INR'} {cartTotal.toFixed(2)}</b><small>Final tax and totals are calculated by the backend.</small></div>
 <button className="primary-action cart-submit" disabled={!isOnline||create.isPending||cart.length===0||((channel==='DineIn'||mode==='waiter')&&!table)} onClick={()=>create.mutate()}>{!isOnline?'Reconnect to create on server':create.isPending?'Creating order…':'Create order'}</button>
 {mode==='pos'&&!isOnline&&<section className="feature-panel offline-pos-capture"><h3>Save order securely offline</h3><p>This stores an encrypted order on this device. Kitchen will not receive it until it is synchronized.</p><label>Cash received now (optional)<input type="number" min="0" step="0.01" value={offlineCashReceived} onChange={event=>setOfflineCashReceived(event.target.value)} placeholder="0.00"/></label><small>Card and UPI payments are unavailable offline. Cash synchronization requires the original register to remain active with an open cashier session.</small><button className="primary-action" type="button" disabled={!offlineScope||cart.length===0} onClick={()=>void queueOfflineOrder()}>Save encrypted offline order</button>{!offlineScope&&<small>Offline access is available only after POS identity and branch access were loaded during this sign-in session.</small>}</section>}
 {mode==='pos'&&offlineRecords.length>0&&<section className="feature-panel offline-pos-queue"><div className="feature-panel-heading"><div><h3>Secure offline queue</h3><p>{offlineRecords.length} saved order(s) for this user and branch.</p></div><button className="subtle-action" type="button" disabled={!isOnline||offlineSyncing} onClick={()=>void syncOfflineQueue()}>{offlineSyncing?'Synchronizing…':'Sync now'}</button></div><div className="table-wrap"><table className="data-table"><thead><tr><th>Order</th><th>Cash noted</th><th>Status</th><th>Action</th></tr></thead><tbody>{offlineRecords.map(record=>{
    const priceNeedsAcceptance=record.status==='needs-attention'&&record.payload.serverSubtotal!==null&&record.payload.serverSubtotal!==undefined&&(
      record.payload.acceptedServerSubtotal===null||record.payload.acceptedServerSubtotal===undefined||
      Math.abs(record.payload.serverSubtotal-record.payload.acceptedServerSubtotal)>=0.01||
      (record.payload.serverCurrencyCode??'')!==(record.payload.acceptedServerCurrencyCode??'')
    );
    return <tr key={record.id}><td>{record.payload.orderNumber??'Local draft'}<small>{record.payload.orderRequest.items.length} line(s) · {new Date(record.createdAtUtc).toLocaleString()}</small>
      {record.payload.estimatedSubtotal!==null&&record.payload.estimatedSubtotal!==undefined&&<small>Captured estimate: {record.payload.estimatedCurrencyCode??'—'} {record.payload.estimatedSubtotal.toFixed(2)}</small>}
      {record.payload.serverSubtotal!==null&&record.payload.serverSubtotal!==undefined&&<small>Current server subtotal: {record.payload.serverCurrencyCode??'—'} {record.payload.serverSubtotal.toFixed(2)}</small>}
    </td><td>{record.payload.cashAmountReceived.toFixed(2)}</td><td>{record.status==='needs-attention'?'Needs review':record.status==='completed'?'Synced':record.status==='syncing'?'Syncing':'Waiting for connection'}{record.payload.lastError&&<small>{record.payload.lastError}</small>}</td><td>{priceNeedsAcceptance?<button className="table-action" type="button" onClick={()=>void handleAcceptServerSubtotal(record.id)}>Accept server subtotal</button>:record.status==='needs-attention'?<button className="table-action" type="button" onClick={()=>void handleRetryOffline(record.id)}>Review & retry</button>:record.status==='completed'?<button className="table-action" type="button" onClick={()=>void handleRemoveOffline(record.id)}>Remove</button>:<span>—</span>}</td></tr>;
  })}</tbody></table></div></section>}
 {offlineStorageError&&mode==='pos'&&<p className="error-text" role="alert">{offlineStorageError}</p>}
 {order&&<div className="created-order"><b>Order {order.orderNumber}</b><small>Order ID: {order.id}</small>
 {mode==='pos'&&<button type="button" className="subtle-action" disabled={receiptPrint.isPending||paidAmount<=0} onClick={()=>receiptPrint.mutate()}>{receiptPrint.isPending?'Preparing receipt…':'Print / reprint receipt'}</button>}
 {mode==='pos'&&paidAmount>0&&<section className="receipt-history" aria-label="Receipt print history">
  <div className="feature-panel-heading"><div><h3>Receipt archive</h3><p>Audited print and reprint activity for this order.</p></div></div>
  {receiptHistory.isLoading?<small>Loading receipt history…</small>:receiptHistory.isError?<p className="error-text">{apiErrorMessage(receiptHistory.error)}</p>:
   receiptHistory.data?.length?<ol>{receiptHistory.data.map(event=><li key={event.printNumber+'-'+event.occurredAtUtc}>Receipt #{event.printNumber} · {new Date(event.occurredAtUtc).toLocaleString()}</li>)}</ol>:<small>No receipt prints recorded yet.</small>}
 </section>}
 {mode==='pos'&&<section className="receipt-print-only" aria-label="Order payment receipt">
   <header><h1>{data?.branch.name??'Restaurant'}</h1><p>PAYMENT RECEIPT</p></header>
   <p><b>Order:</b> {order.orderNumber}</p><p><b>Date:</b> {order.createdAtUtc?new Date(order.createdAtUtc).toLocaleString():new Date().toLocaleString()}</p>
   <p><b>Channel:</b> {channel}{table?.tableCode?' · Table '+table.tableCode:''}</p>
   {order.customerName&&<p><b>Customer:</b> {order.customerName}</p>}
   <table><thead><tr><th>Item</th><th>Qty</th><th>Unit</th><th>Total</th></tr></thead><tbody>{(order.items??[]).map(item=><tr key={item.id}><td>{item.productName}</td><td>{item.quantity}</td><td>{order.currencyCode} {item.unitPrice.toFixed(2)}</td><td>{order.currencyCode} {item.lineTotal.toFixed(2)}</td></tr>)}</tbody></table>
   <p>Subtotal: {order.currencyCode} {Number(order.subtotal??0).toFixed(2)}</p>
   <p>Tax: {order.currencyCode} {Number(order.taxTotal??0).toFixed(2)}</p>
   <h2>Total: {order.currencyCode} {Number(order.grandTotal).toFixed(2)}</h2>
   <h3>Payments</h3>{(order.payments??[]).map(item=><p key={item.id}>{item.method} · {item.status} · {order.currencyCode} {item.amount.toFixed(2)}</p>)}
   <p>Thank you. Please retain this receipt for your records.</p>
 </section>}<span>{order.status} · {order.currencyCode} {Number(order.grandTotal).toFixed(2)}</span>{order.payments?.map(item=><small key={item.id}>Payment: {item.method} · {item.status} · {item.currencyCode} {item.amount.toFixed(2)}</small>)}{paymentActions?.(order)}<button className="table-action" disabled={!isOnline||refreshOrder.isPending} onClick={()=>refreshOrder.mutate()}>Refresh order & payment status</button>{order.status.toLowerCase()==='placed'&&<button className="primary-action" disabled={!isOnline||confirm.isPending} onClick={()=>confirm.mutate()}>Confirm & send to kitchen</button>}{order.status.toLowerCase()!=='placed'&&amountDue>0&&<div className="action-row"><label>Payment method<select value={paymentMethod} onChange={e=>setPaymentMethod(e.target.value as typeof paymentMethod)}><option value="Cash">Cash</option><option value="Card">Card</option><option value="Upi">UPI</option></select></label><label>Split payment amount (optional)<input type="number" min="0.01" max={amountDue} step="0.01" placeholder={'Full balance '+amountDue.toFixed(2)} value={paymentAmount} onChange={e=>setPaymentAmount(e.target.value)}/></label><button className="subtle-action" disabled={!isOnline||payment.isPending||hasPendingPayment||(paymentAmount.trim() !== '' && (!Number.isFinite(Number(paymentAmount))||Number(paymentAmount)<=0||Number(paymentAmount)>amountDue))} onClick={()=>payment.mutate()}>{payment.isPending?'Processing…':paymentMethod==='Cash'?'Record payment':'Open secure checkout'}</button><small>Outstanding: {order.currencyCode} {amountDue.toFixed(2)} · You can collect multiple payments until the balance reaches zero. {hasPendingPayment?' A gateway payment is pending confirmation.':''}</small></div>}</div>}
 {message&&<p className="form-message">{message}</p>}</aside></div></div>;
}
