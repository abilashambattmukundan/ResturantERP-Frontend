import { useCurrentBranchId } from '../../lib/use-branch';
import { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { orderEntryService as orderService } from '../services/order-entry-api';
import type { OperationalMenu } from '../contracts/operational-menu';
import { useOperationalMenu } from '../hooks/use-operational-menu';
import { diningService } from '../services/dining-service';
import { apiErrorMessage } from '../../lib/api';
type CartLine={productId:string;productName:string;variantId:string|null;variantName:string|null;quantity:number;modifierOptionIds:string[];unitAmount:number;modifierTotal:number};
type OrderResult={id:string;orderNumber:string;status:string;grandTotal:number;currencyCode:string};
type TableLookup={tableId:string;tableCode:string;diningAreaName:string;seatingCapacity:number};
export function OrderEntryWorkspace({mode, resolveTableQr = diningService.resolveQr}:{mode:'pos'|'waiter';resolveTableQr?:(branchId:string,qrIdentifier:string)=>Promise<unknown>}){
 const qc=useQueryClient();const branchId=useCurrentBranchId();
 const [channel,setChannel]=useState<'DineIn'|'Takeaway'|'Delivery'>(mode==='waiter'?'DineIn':'Takeaway');
 const [qr,setQr]=useState('');const [table,setTable]=useState<TableLookup|null>(null);const [tableError,setTableError]=useState('');
 const [customerName,setCustomerName]=useState('');const [customerPhone,setCustomerPhone]=useState('');
 const [variants,setVariants]=useState<Record<string,string>>({});const [modifiers,setModifiers]=useState<Record<string,string[]>>({});
 const [cart,setCart]=useState<CartLine[]>([]);const [order,setOrder]=useState<OrderResult|null>(null);const [message,setMessage]=useState('');const [orderIdempotencyKey,setOrderIdempotencyKey]=useState(()=>crypto.randomUUID());const [paymentIdempotencyKey,setPaymentIdempotencyKey]=useState(()=>crypto.randomUUID());
 const menu=useOperationalMenu(branchId,channel);
 const data=menu.data as OperationalMenu|undefined;
 const products=data?.products??[];
 const tableLookup=useMutation({mutationFn:()=>resolveTableQr(branchId,qr.trim()),onSuccess:(value)=>{setTable(value as TableLookup);setTableError('');},onError:e=>{setTable(null);setTableError(apiErrorMessage(e));}});
 const addToCart=(product:OperationalMenu['products'][number])=>{
   const variantId=variants[product.id]||product.variants[0]?.id||null;
   const variant=product.variants.find(v=>v.id===variantId);
   const selected=modifiers[product.id]??product.modifierGroups.flatMap(g=>g.options.filter(o=>o.isDefault).map(o=>o.id));
   for(const group of product.modifierGroups){const count=selected.filter(id=>group.options.some(o=>o.id===id)).length;if(count<group.minimumSelections||count>group.maximumSelections){setMessage('Choose between '+group.minimumSelections+' and '+group.maximumSelections+' options for '+group.name+'.');return;}}
   const baseAmount=variant?.price.amount??product.price?.amount;
   if(baseAmount===undefined){setMessage('This product has no effective price for the selected channel.');return;}
   const modifierTotal=product.modifierGroups.flatMap(g=>g.options).filter(o=>selected.includes(o.id)).reduce((sum,o)=>sum+o.priceDelta,0);
   const line:CartLine={productId:product.id,productName:product.name,variantId,variantName:variant?.name??null,quantity:1,modifierOptionIds:selected,unitAmount:baseAmount,modifierTotal};
   setCart(items=>[...items,line]);setMessage('');
 };
 const cartTotal=useMemo(()=>cart.reduce((sum,line)=>sum+(line.unitAmount+line.modifierTotal)*line.quantity,0),[cart]);
 const create=useMutation({mutationFn:()=>orderService.create(branchId,{
   idempotencyKey:orderIdempotencyKey,channel,customerName:customerName||null,customerPhone:customerPhone||null,
   tableLabel:table?.tableCode??null,diningTableId:table?.tableId??null,
   items:cart.map(line=>({productId:line.productId,variantId:line.variantId,quantity:line.quantity,modifierOptionIds:line.modifierOptionIds})),
 }),onSuccess:(value)=>{setOrder(value as OrderResult);setCart([]);setOrderIdempotencyKey(crypto.randomUUID());setMessage('Order created. Confirm it to enqueue kitchen tickets.');},onError:e=>setMessage(apiErrorMessage(e))});
 const confirm=useMutation({mutationFn:()=>orderService.confirm(order!.id),onSuccess:async(value)=>{setOrder(value as OrderResult);setMessage('Order confirmed and sent to kitchen.');await qc.invalidateQueries({queryKey:['kitchen','tickets',branchId]});},onError:e=>setMessage(apiErrorMessage(e))});
 const cash=useMutation({mutationFn:()=>orderService.startPayment(order!.id,{method:'Cash',idempotencyKey:paymentIdempotencyKey}),onSuccess:()=>{setPaymentIdempotencyKey(crypto.randomUUID());setMessage('Cash payment recorded by the backend.')},onError:e=>setMessage(apiErrorMessage(e))});
 if(!branchId)return <div className="feature-page"><h1>{mode==='waiter'?'Waiter service':'Point of sale'}</h1><div className="notice">Select an application-authorized branch to start service.</div></div>;
 return <div className="feature-page order-entry-page">
 <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line"/>{mode==='waiter'?'TABLE SERVICE':'POINT OF SALE'}</div><h1>{mode==='waiter'?'Take a table order':'Register & checkout'}</h1><p>{mode==='waiter'?'Resolve the table QR and add items to its dine-in order.':'Create dine-in, takeaway or delivery orders using the licensed branch menu.'}</p></div><span className="status-pill">{channel}</span></div>
 {mode==='pos'&&<section className="feature-panel"><div className="form-grid"><label>Sales channel<select value={channel} onChange={e=>{setChannel(e.target.value as typeof channel);setTable(null);}}><option value="Takeaway">Takeaway</option><option value="DineIn">Dine in</option><option value="Delivery">Delivery</option></select></label><label>Customer name (optional)<input value={customerName} onChange={e=>setCustomerName(e.target.value)}/></label><label>Customer phone (optional)<input value={customerPhone} onChange={e=>setCustomerPhone(e.target.value)}/></label></div></section>}
 {(channel==='DineIn'||mode==='waiter')&&<section className="feature-panel"><div className="feature-panel-heading"><div><h2>Resolve dining table</h2><p>Enter the QR identifier printed for the table. The server validates branch and active table state.</p></div></div><div className="action-row"><input className="table-search" value={qr} onChange={e=>setQr(e.target.value)} placeholder="Table QR identifier"/><button className="primary-action" disabled={tableLookup.isPending||!qr.trim()} onClick={()=>tableLookup.mutate()}>Resolve table</button></div>{tableError&&<p className="error-text">{tableError}</p>}{table&&<p className="success-text">Table {table.tableCode} · {table.diningAreaName} · Seats {table.seatingCapacity}</p>}</section>}
 <div className="order-layout"><section className="feature-panel"><div className="feature-panel-heading"><div><h2>Branch menu</h2><p>{products.length} items available for {channel.toLowerCase()}.</p></div><button className="subtle-action" onClick={()=>menu.refetch()}>Refresh</button></div>
 {menu.isLoading?<div className="empty-state">Loading licensed operational menu…</div>:menu.isError?<div className="error-state">{apiErrorMessage(menu.error)}</div>:products.length===0?<div className="empty-state">No products are enabled for this branch and channel.</div>:<div className="order-product-grid">{products.map(product=>{const variantId=variants[product.id]||product.variants[0]?.id||'';const variant=product.variants.find(v=>v.id===variantId);const amount=variant?.price.amount??product.price?.amount;return <article className="order-product" key={product.id}><div className="product-category">{product.category.name}</div><h3>{product.name}</h3><p>{product.description||product.fulfilmentType}</p>{product.variants.length>0&&<label>Variant<select value={variantId} onChange={e=>setVariants(v=>({...v,[product.id]:e.target.value}))}>{product.variants.map(v=><option key={v.id} value={v.id}>{v.name} · {v.price.currencyCode} {v.price.amount.toFixed(2)}</option>)}</select></label>}{product.modifierGroups.map(group=><div className="modifier-options" key={group.id}><small>{group.name} {group.isRequired?'· Required':''}</small>{group.options.map(option=><label key={option.id}><input type="checkbox" checked={(modifiers[product.id]??[]).includes(option.id)} onChange={e=>setModifiers(current=>({...current,[product.id]:e.target.checked?[...(current[product.id]??[]),option.id]:(current[product.id]??[]).filter(x=>x!==option.id)}))}/>{option.name} {option.priceDelta?'+ '+option.priceDelta.toFixed(2):''}</label>)}</div>)}<div className="product-card-footer"><b>{amount===undefined?'Price unavailable':(variant?.price.currencyCode??product.price?.currencyCode??'')+' '+amount.toFixed(2)}</b><button className="table-action" disabled={amount===undefined} onClick={()=>addToCart(product)}>Add</button></div></article>;})}</div>}
 </section><aside className="feature-panel cart-panel"><div className="feature-panel-heading"><div><h2>Current order</h2><p>{cart.length} line items</p></div></div>{cart.length===0?<div className="empty-state">Add products from the menu to begin.</div>:<div className="cart-lines">{cart.map((line,i)=><div className="cart-line" key={i}><div><b>{line.productName}</b><small>{line.variantName??'Standard'} · {line.modifierOptionIds.length} modifier(s)</small></div><div className="cart-line-actions"><button onClick={()=>setCart(v=>v.map((x,j)=>j===i?{...x,quantity:Math.max(1,x.quantity-1)}:x))}>−</button><span>{line.quantity}</span><button onClick={()=>setCart(v=>v.map((x,j)=>j===i?{...x,quantity:x.quantity+1}:x))}>+</button><button onClick={()=>setCart(v=>v.filter((_,j)=>j!==i))}>×</button></div></div>)}</div>}
 <div className="cart-total"><span>Estimated subtotal</span><b>{data?.branch.defaultCurrencyCode??'INR'} {cartTotal.toFixed(2)}</b><small>Final tax and totals are calculated by the backend.</small></div>
 <button className="primary-action cart-submit" disabled={create.isPending||cart.length===0||((channel==='DineIn'||mode==='waiter')&&!table)} onClick={()=>create.mutate()}>{create.isPending?'Creating order…':'Create order'}</button>
 {order&&<div className="created-order"><b>Order {order.orderNumber}</b><span>{order.status} · {order.currencyCode} {Number(order.grandTotal).toFixed(2)}</span>{order.status.toLowerCase()==='placed'&&<button className="primary-action" disabled={confirm.isPending} onClick={()=>confirm.mutate()}>Confirm & send to kitchen</button>}{order.status.toLowerCase()!=='placed'&&<button className="subtle-action" disabled={cash.isPending} onClick={()=>cash.mutate()}>Record cash payment</button>}</div>}
 {message&&<p className="form-message">{message}</p>}</aside></div></div>;
}
