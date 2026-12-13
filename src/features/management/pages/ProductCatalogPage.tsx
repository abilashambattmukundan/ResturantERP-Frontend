import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { catalogService } from '../../../lib/services/restaurant';
import { apiErrorMessage } from '../../../lib/api';

const productSchema = z.object({
  categoryId: z.string().uuid(), baseUnitId: z.string().uuid(), taxProfileId: z.string().uuid().nullable(),
  sku: z.string().trim().min(1).max(64), name: z.string().trim().min(1).max(160), description: z.string().max(2000).nullable(),
  fulfilmentType: z.enum(['Packaged','ReadyToServe','Prepared','KitchenPrepared']),
  kind: z.enum(['Standard','Combo']), trackBatch: z.boolean(), trackExpiry: z.boolean(),
  preparationInstructions: z.string().max(2000).nullable(), estimatedPreparationMinutes: z.number().int().min(1).max(1440).nullable(),
});
type CatalogOption = { id: string; code?: string; name: string; dimension?: string; ratePercent?: number };
type ProductRow = { id: string; sku: string; name: string; categoryName: string; baseUnitCode: string; fulfilmentType: string; kind: string; status: string; trackBatch: boolean; trackExpiry: boolean };
export function ProductCatalogPage() {
  const qc = useQueryClient();
  const [form, setForm] = useState({ categoryId:'', baseUnitId:'', taxProfileId:'', sku:'', name:'', description:'', fulfilmentType:'KitchenPrepared', kind:'Standard', trackBatch:false, trackExpiry:false, preparationInstructions:'', estimatedPreparationMinutes:'12' });
  const [error, setError] = useState('');
  const products = useQuery({ queryKey:['catalog','products'], queryFn:()=>catalogService.products() });
  const categories = useQuery({ queryKey:['catalog','categories'], queryFn:catalogService.categories });
  const units = useQuery({ queryKey:['catalog','units'], queryFn:catalogService.units });
  const taxes = useQuery({ queryKey:['catalog','tax-profiles'], queryFn:catalogService.taxProfiles });
  const create = useMutation({ mutationFn:()=>{
    const payload = productSchema.parse({ ...form, taxProfileId:form.taxProfileId||null, description:form.description||null, preparationInstructions:form.preparationInstructions||null, estimatedPreparationMinutes:form.estimatedPreparationMinutes?Number(form.estimatedPreparationMinutes):null });
    return catalogService.createProduct(payload);
  }, onSuccess:async()=>{setError('');setForm(v=>({...v,sku:'',name:'',description:''}));await qc.invalidateQueries({queryKey:['catalog','products']});}, onError:(reason)=>setError(apiErrorMessage(reason)) });
  const activate = useMutation({ mutationFn:(product:ProductRow)=>catalogService.setProductStatus(product.id,'Active'), onSuccess:()=>qc.invalidateQueries({queryKey:['catalog','products']}), onError:(reason)=>setError(apiErrorMessage(reason)) });
  const set = (key:string,value:string|boolean) => setForm(current=>({...current,[key]:value}));
  const rows = (products.data ?? []) as ProductRow[];
  return <div className="feature-page">
    <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line"/>MENU MANAGEMENT</div><h1>Product catalogue</h1><p>Manage organization products, fulfilment types, stock tracking and lifecycle.</p></div><span className="status-pill">Management licence</span></div>
    <section className="feature-panel"><div className="feature-panel-heading"><div><h2>Create product</h2><p>New products are created as drafts. Configure a price and branch assortment before activation.</p></div></div>
      <div className="form-grid">
        <label>Product name<input value={form.name} onChange={e=>set('name',e.target.value)} placeholder="e.g. Kerala chicken biryani"/></label>
        <label>SKU<input value={form.sku} onChange={e=>set('sku',e.target.value)} placeholder="KCB-001"/></label>
        <label>Category<select value={form.categoryId} onChange={e=>set('categoryId',e.target.value)}><option value="">Select category</option>{((categories.data??[]) as CatalogOption[]).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
        <label>Base stock unit<select value={form.baseUnitId} onChange={e=>set('baseUnitId',e.target.value)}><option value="">Select unit</option>{((units.data??[]) as CatalogOption[]).map(x=><option key={x.id} value={x.id}>{x.code} — {x.name}</option>)}</select></label>
        <label>Tax profile<select value={form.taxProfileId} onChange={e=>set('taxProfileId',e.target.value)}><option value="">No tax profile</option>{((taxes.data??[]) as CatalogOption[]).map(x=><option key={x.id} value={x.id}>{x.code} — {x.name}</option>)}</select></label>
        <label>Fulfilment type<select value={form.fulfilmentType} onChange={e=>set('fulfilmentType',e.target.value)}>{['Packaged','ReadyToServe','Prepared','KitchenPrepared'].map(x=><option key={x}>{x}</option>)}</select></label>
        <label>Product kind<select value={form.kind} onChange={e=>set('kind',e.target.value)}><option>Standard</option><option>Combo</option></select></label>
        <label>Prep time (minutes)<input type="number" min="1" max="1440" value={form.estimatedPreparationMinutes} onChange={e=>set('estimatedPreparationMinutes',e.target.value)}/></label>
        <label className="span-two">Description<textarea value={form.description} onChange={e=>set('description',e.target.value)} rows={2}/></label>
        <label className="span-two">Preparation instructions<textarea value={form.preparationInstructions} onChange={e=>set('preparationInstructions',e.target.value)} rows={2}/></label>
        <label className="check-option"><input type="checkbox" checked={form.trackBatch} onChange={e=>set('trackBatch',e.target.checked)}/> Track stock batches</label>
        <label className="check-option"><input type="checkbox" checked={form.trackExpiry} onChange={e=>set('trackExpiry',e.target.checked)}/> Track expiry dates</label>
      </div>
      {error&&<p className="error-text" role="alert">{error}</p>}
      <button className="primary-action" disabled={create.isPending||!form.name||!form.sku||!form.categoryId||!form.baseUnitId} onClick={()=>create.mutate()}>{create.isPending?'Saving…':'Create draft product'}</button>
    </section>
    <section className="feature-panel"><div className="feature-panel-heading"><div><h2>Product records</h2><p>{rows.length} products returned by the catalogue API.</p></div><button className="subtle-action" onClick={()=>products.refetch()}>Refresh</button></div>
      {products.isLoading?<div className="empty-state">Loading catalogue…</div>:products.isError?<div className="error-state">{apiErrorMessage(products.error)}</div>:rows.length===0?<div className="empty-state">No products found. Create a draft product to begin.</div>:
      <div className="table-wrap"><table className="data-table"><thead><tr><th>Product</th><th>SKU</th><th>Category</th><th>Fulfilment</th><th>Stock controls</th><th>Status</th><th>Action</th></tr></thead><tbody>{rows.map(p=><tr key={p.id}><td><b>{p.name}</b></td><td><code>{p.sku}</code></td><td>{p.categoryName}</td><td>{p.fulfilmentType}</td><td>{[p.trackBatch?'Batch':'',p.trackExpiry?'Expiry':''].filter(Boolean).join(' · ')||'—'}</td><td><span className="state-active">{p.status}</span></td><td>{p.status==='Draft'?<button className="table-action" disabled={activate.isPending} onClick={()=>activate.mutate(p)}>Activate</button>:<span className="muted">—</span>}</td></tr>)}</tbody></table></div>}
    </section>
  </div>;
}
