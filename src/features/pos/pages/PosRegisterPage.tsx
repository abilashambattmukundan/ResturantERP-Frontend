import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiErrorMessage } from '../../../lib/api';
import { getApplicationBranches } from '../../../lib/identity';
import { useCurrentBranchId } from '../../../lib/use-branch';
import { OrderEntryWorkspace } from '../../../shared/components/OrderEntryWorkspace';
import { CashierSessionPanel } from '../components/CashierSessionPanel';
import { PosRefundPanel } from '../components/PosRefundPanel';
import { PosDiscountPolicyPanel } from '../components/PosDiscountPolicyPanel';
import { PosOrderDiscountPanel } from '../components/PosOrderDiscountPanel';
import { posOrderService } from '../services/pos-api';
import type { PaymentRequest } from '../../../shared/components/OrderEntryWorkspace';
export function PosRegisterPage() {
 const branchId=useCurrentBranchId(); const client=useQueryClient();
 const [requestedRegisterId,setRequestedRegisterId]=useState(''); const [registerCode,setRegisterCode]=useState('COUNTER-2'); const [registerName,setRegisterName]=useState('Second counter'); const [registerError,setRegisterError]=useState('');
 const branchAccess=useQuery({queryKey:['identity','application-branches','pos'],queryFn:()=>getApplicationBranches('pos')});
 const registers=useQuery({queryKey:['pos','registers',branchId],queryFn:()=>posOrderService.listRegisters(branchId!),enabled:Boolean(branchId)});
 const activeRegisters=useMemo(()=>(registers.data??[]).filter(item=>item.isActive),[registers.data]);
 const selectedRegister=activeRegisters.find(item=>item.id===requestedRegisterId)??activeRegisters.find(item=>item.code==='MAIN')??activeRegisters[0];
 const canManageRegisters=branchAccess.data?.some(item=>item.id===branchId&&item.role?.toLowerCase()==='branchmanager')??false;
 const refreshRegisters=()=>client.invalidateQueries({queryKey:['pos','registers',branchId]});
 const createRegister=useMutation({mutationFn:()=>posOrderService.createRegister(branchId!,{code:registerCode.trim(),name:registerName.trim()}),onSuccess:async register=>{setRequestedRegisterId(register.id);setRegisterCode('');setRegisterName('');setRegisterError('');await refreshRegisters();},onError:error=>setRegisterError(apiErrorMessage(error))});
 const deactivateRegister=useMutation({mutationFn:(id:string)=>posOrderService.deactivateRegister(branchId!,id),onSuccess:async register=>{if(requestedRegisterId===register.id)setRequestedRegisterId('');setRegisterError('');await refreshRegisters();},onError:error=>setRegisterError(apiErrorMessage(error))});
 const startPayment=(orderId:string,request:PaymentRequest)=>{
  if(!branchId)throw new Error('Select an authorized branch before accepting payment.');
  const registerId=request.registerId??selectedRegister?.id;
  const register=activeRegisters.find(item=>item.id===registerId);
  if(!register||!register.isActive||!register.hasOpenSession)throw new Error('The original POS register is no longer active with an open cashier session. The payment was not posted.');
  return posOrderService.startPosPayment(branchId,orderId,{...request,registerId:register.id});
 };
 return <>
  <section className="feature-panel pos-register-selector">
   <div className="feature-panel-heading"><div><h2>Physical registers</h2><p>Each counter has its own cashier session, cash drawer and payment reconciliation.</p></div></div>
   {registers.isLoading?<p>Loading registers…</p>:registers.isError?<p className="error-text">{apiErrorMessage(registers.error)}</p>:<div className="form-grid">
    <label>Active register<select value={selectedRegister?.id??''} onChange={event=>setRequestedRegisterId(event.target.value)}>
     {activeRegisters.map(register=><option key={register.id} value={register.id}>{register.code} · {register.name}{register.hasOpenSession?' · Open':' · Closed'}</option>)}
    </select></label>
    {selectedRegister&&<div className="notice">Selected: <b>{selectedRegister.name}</b> ({selectedRegister.code}) · {selectedRegister.hasOpenSession?'Cashier session open':'No open cashier session'}</div>}
    {canManageRegisters&&<div className="form-grid">
     <label>New register code<input value={registerCode} maxLength={16} onChange={event=>setRegisterCode(event.target.value)} placeholder="COUNTER-2"/></label>
     <label>Register name<input value={registerName} maxLength={100} onChange={event=>setRegisterName(event.target.value)} placeholder="Second counter"/></label>
     <button className="subtle-action" disabled={createRegister.isPending||!registerCode.trim()||!registerName.trim()} onClick={()=>createRegister.mutate()}>{createRegister.isPending?'Creating…':'Add register'}</button>
    </div>}
    {canManageRegisters&&selectedRegister&&selectedRegister.code!=='MAIN'&&!selectedRegister.hasOpenSession&&<button className="subtle-action danger" disabled={deactivateRegister.isPending} onClick={()=>deactivateRegister.mutate(selectedRegister.id)}>Deactivate selected register</button>}
   </div>}
   {registerError&&<p className="error-text" role="alert">{registerError}</p>}
  </section>
  <CashierSessionPanel registerId={selectedRegister?.id??''}/>
  <OrderEntryWorkspace mode="pos" startPayment={startPayment} offlineRegisterId={selectedRegister?.id} offlineRegisterHasOpenSession={Boolean(selectedRegister?.hasOpenSession)} paymentActions={order=><PosRefundPanel branchId={branchId} registerId={selectedRegister?.id??null} payments={order.payments??[]}/>}/>
  <PosDiscountPolicyPanel />
  <PosOrderDiscountPanel />
 </>;
}