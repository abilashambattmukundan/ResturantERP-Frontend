import { Fragment, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { catalogService, type CatalogProductVoiceAlias } from '../services/management-api';
import { productSchema } from '../schemas/management-schemas';
import { apiErrorMessage } from '../../../lib/api';

type CatalogOption = { id: string; code?: string; name: string; dimension?: string; ratePercent?: number };
type ProductRow = {
  id: string;
  sku: string;
  name: string;
  categoryName: string;
  baseUnitCode: string;
  fulfilmentType: string;
  kind: string;
  status: string;
  trackBatch: boolean;
  trackExpiry: boolean;
  voiceAliases?: CatalogProductVoiceAlias[];
};

const VOICE_LOCALES = [
  { code: 'en-IN', label: 'English (India)' },
  { code: 'ml-IN', label: 'Malayalam (India)' },
  { code: 'ta-IN', label: 'Tamil (India)' },
  { code: 'te-IN', label: 'Telugu (India)' },
  { code: 'kn-IN', label: 'Kannada (India)' },
  { code: 'hi-IN', label: 'Hindi (India)' },
  { code: 'de-DE', label: 'German (Germany)' },
  { code: 'fr-FR', label: 'French (France)' },
  { code: 'es-ES', label: 'Spanish (Spain)' },
  { code: 'ar-SA', label: 'Arabic (Saudi Arabia)' },
] as const;

export function ProductCatalogPage() {
  const qc = useQueryClient();
  const [form, setForm] = useState({
    categoryId: '', baseUnitId: '', taxProfileId: '', sku: '', name: '',
    description: '', fulfilmentType: 'KitchenPrepared', kind: 'Standard',
    trackBatch: false, trackExpiry: false, preparationInstructions: '',
    estimatedPreparationMinutes: '12',
  });
  const [error, setError] = useState('');
  const [voiceAliasError, setVoiceAliasError] = useState('');
  const [editingVoiceAliasesFor, setEditingVoiceAliasesFor] = useState<string | null>(null);
  const [voiceAliasDraft, setVoiceAliasDraft] = useState<CatalogProductVoiceAlias[]>([]);

  const products = useQuery({ queryKey: ['catalog', 'products'], queryFn: () => catalogService.products() });
  const categories = useQuery({ queryKey: ['catalog', 'categories'], queryFn: catalogService.categories });
  const units = useQuery({ queryKey: ['catalog', 'units'], queryFn: catalogService.units });
  const taxes = useQuery({ queryKey: ['catalog', 'tax-profiles'], queryFn: catalogService.taxProfiles });

  const create = useMutation({
    mutationFn: () => {
      const payload = productSchema.parse({
        ...form,
        taxProfileId: form.taxProfileId || null,
        description: form.description || null,
        preparationInstructions: form.preparationInstructions || null,
        estimatedPreparationMinutes: form.estimatedPreparationMinutes
          ? Number(form.estimatedPreparationMinutes) : null,
      });
      return catalogService.createProduct(payload);
    },
    onSuccess: async () => {
      setError('');
      setForm(value => ({ ...value, sku: '', name: '', description: '' }));
      await qc.invalidateQueries({ queryKey: ['catalog', 'products'] });
    },
    onError: reason => setError(apiErrorMessage(reason)),
  });

  const activate = useMutation({
    mutationFn: (product: ProductRow) => catalogService.setProductStatus(product.id, 'Active'),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['catalog', 'products'] }),
    onError: reason => setError(apiErrorMessage(reason)),
  });

  const saveVoiceAliases = useMutation({
    mutationFn: (input: { productId: string; aliases: CatalogProductVoiceAlias[] }) =>
      catalogService.setProductVoiceAliases(input.productId, input.aliases),
    onSuccess: async () => {
      setVoiceAliasError('');
      setEditingVoiceAliasesFor(null);
      setVoiceAliasDraft([]);
      await qc.invalidateQueries({ queryKey: ['catalog', 'products'] });
    },
    onError: reason => setVoiceAliasError(apiErrorMessage(reason)),
  });

  const set = (key: string, value: string | boolean) =>
    setForm(current => ({ ...current, [key]: value }));

  const openVoiceAliases = (product: ProductRow) => {
    setVoiceAliasError('');
    if (editingVoiceAliasesFor === product.id) {
      setEditingVoiceAliasesFor(null);
      setVoiceAliasDraft([]);
      return;
    }
    setEditingVoiceAliasesFor(product.id);
    setVoiceAliasDraft((product.voiceAliases ?? []).map(alias => ({ ...alias })));
  };

  const updateVoiceAlias = (index: number, field: keyof CatalogProductVoiceAlias, value: string) => {
    setVoiceAliasDraft(current => current.map((alias, aliasIndex) =>
      aliasIndex === index ? { ...alias, [field]: value } : alias));
  };

  const submitVoiceAliases = (productId: string) => {
    if (voiceAliasDraft.length > 100) {
      setVoiceAliasError('A product can have at most 100 voice aliases.');
      return;
    }
    if (voiceAliasDraft.some(alias => !alias.languageCode.trim() || !alias.phrase.trim())) {
      setVoiceAliasError('Choose a language and enter a spoken phrase for every alias row, or remove the empty row.');
      return;
    }
    saveVoiceAliases.mutate({
      productId,
      aliases: voiceAliasDraft.map(alias => ({
        languageCode: alias.languageCode.trim(),
        phrase: alias.phrase.trim(),
      })),
    });
  };

  const rows = (products.data ?? []) as ProductRow[];

  return <div className="feature-page">
    <div className="page-heading">
      <div>
        <div className="eyebrow"><span className="eyebrow-line" />MENU MANAGEMENT</div>
        <h1>Product catalogue</h1>
        <p>Manage organization products, fulfilment types, stock tracking and menu voice vocabulary.</p>
      </div>
      <span className="status-pill">Management licence</span>
    </div>

    <section className="feature-panel">
      <div className="feature-panel-heading">
        <div>
          <h2>Create product</h2>
          <p>New products are created as drafts. Configure a price and branch assortment before activation.</p>
        </div>
      </div>
      <div className="form-grid">
        <label>Product name<input value={form.name} onChange={event => set('name', event.target.value)} placeholder="e.g. Kerala chicken biryani" /></label>
        <label>SKU<input value={form.sku} onChange={event => set('sku', event.target.value)} placeholder="KCB-001" /></label>
        <label>Category<select value={form.categoryId} onChange={event => set('categoryId', event.target.value)}><option value="">Select category</option>{((categories.data ?? []) as CatalogOption[]).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label>Base stock unit<select value={form.baseUnitId} onChange={event => set('baseUnitId', event.target.value)}><option value="">Select unit</option>{((units.data ?? []) as CatalogOption[]).map(item => <option key={item.id} value={item.id}>{item.code} — {item.name}</option>)}</select></label>
        <label>Tax profile<select value={form.taxProfileId} onChange={event => set('taxProfileId', event.target.value)}><option value="">No tax profile</option>{((taxes.data ?? []) as CatalogOption[]).map(item => <option key={item.id} value={item.id}>{item.code} — {item.name}</option>)}</select></label>
        <label>Fulfilment type<select value={form.fulfilmentType} onChange={event => set('fulfilmentType', event.target.value)}>{['Packaged', 'ReadyToServe', 'Prepared', 'KitchenPrepared'].map(value => <option key={value}>{value}</option>)}</select></label>
        <label>Product kind<select value={form.kind} onChange={event => set('kind', event.target.value)}><option>Standard</option><option>Combo</option></select></label>
        <label>Prep time (minutes)<input type="number" min="1" max="1440" value={form.estimatedPreparationMinutes} onChange={event => set('estimatedPreparationMinutes', event.target.value)} /></label>
        <label className="span-two">Description<textarea value={form.description} onChange={event => set('description', event.target.value)} rows={2} /></label>
        <label className="span-two">Preparation instructions<textarea value={form.preparationInstructions} onChange={event => set('preparationInstructions', event.target.value)} rows={2} /></label>
        <label className="check-option"><input type="checkbox" checked={form.trackBatch} onChange={event => set('trackBatch', event.target.checked)} /> Track stock batches</label>
        <label className="check-option"><input type="checkbox" checked={form.trackExpiry} onChange={event => set('trackExpiry', event.target.checked)} /> Track expiry dates</label>
      </div>
      {error && <p className="error-text" role="alert">{error}</p>}
      <button className="primary-action" disabled={create.isPending || !form.name || !form.sku || !form.categoryId || !form.baseUnitId} onClick={() => create.mutate()}>
        {create.isPending ? 'Saving…' : 'Create draft product'}
      </button>
    </section>

    <section className="feature-panel">
      <div className="feature-panel-heading">
        <div><h2>Product records</h2><p>{rows.length} products returned by the catalogue API.</p></div>
        <button className="subtle-action" onClick={() => products.refetch()}>Refresh</button>
      </div>
      {products.isLoading ? <div className="empty-state">Loading catalogue…</div>
        : products.isError ? <div className="error-state">{apiErrorMessage(products.error)}</div>
          : rows.length === 0 ? <div className="empty-state">No products found. Create a draft product to begin.</div>
            : <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Product</th><th>SKU</th><th>Category</th><th>Fulfilment</th><th>Stock controls</th><th>Voice vocabulary</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>
                  {rows.map(product => <Fragment key={product.id}>
                    <tr>
                      <td><b>{product.name}</b></td>
                      <td><code>{product.sku}</code></td>
                      <td>{product.categoryName}</td>
                      <td>{product.fulfilmentType}</td>
                      <td>{[product.trackBatch ? 'Batch' : '', product.trackExpiry ? 'Expiry' : ''].filter(Boolean).join(' · ') || '—'}</td>
                      <td>
                        <button className="table-action" type="button" onClick={() => openVoiceAliases(product)}>
                          {editingVoiceAliasesFor === product.id ? 'Close editor' : 'Manage aliases (' + (product.voiceAliases?.length ?? 0) + ')'}
                        </button>
                      </td>
                      <td><span className="state-active">{product.status}</span></td>
                      <td>{product.status === 'Draft' ? <button className="table-action" disabled={activate.isPending} onClick={() => activate.mutate(product)}>Activate</button> : <span className="muted">—</span>}</td>
                    </tr>
                    {editingVoiceAliasesFor === product.id && <tr>
                      <td colSpan={8}>
                        <section className="feature-panel" aria-label={'Voice aliases for ' + product.name}>
                          <div className="feature-panel-heading">
                            <div><h3>Spoken names — {product.name}</h3><p>Waiter and Kitchen match only phrases maintained here for the selected speech language.</p></div>
                            <span className="status-pill">{voiceAliasDraft.length}/100 aliases</span>
                          </div>
                          {voiceAliasDraft.length === 0 && <div className="empty-state">No translated names or pronunciation variants yet. Add the phrases staff use when ordering this item.</div>}
                          {voiceAliasDraft.map((alias, index) => <div className="form-grid" key={product.id + '-voice-' + index}>
                            <label>Language<select value={alias.languageCode} onChange={event => updateVoiceAlias(index, 'languageCode', event.target.value)}>
                              {VOICE_LOCALES.map(locale => <option key={locale.code} value={locale.code}>{locale.label}</option>)}
                            </select></label>
                            <label className="span-two">Spoken phrase<input maxLength={120} value={alias.phrase} onChange={event => updateVoiceAlias(index, 'phrase', event.target.value)} placeholder="Local menu name or pronunciation" /></label>
                            <button className="table-action" type="button" onClick={() => setVoiceAliasDraft(current => current.filter((_, aliasIndex) => aliasIndex !== index))}>Remove</button>
                          </div>)}
                          {voiceAliasError && <p className="error-text" role="alert">{voiceAliasError}</p>}
                          <div className="feature-panel-heading">
                            <button className="subtle-action" type="button" disabled={voiceAliasDraft.length >= 100} onClick={() => setVoiceAliasDraft(current => [...current, { languageCode: 'ml-IN', phrase: '' }])}>Add language phrase</button>
                            <button className="primary-action" type="button" disabled={saveVoiceAliases.isPending || voiceAliasDraft.some(alias => !alias.languageCode.trim() || !alias.phrase.trim())} onClick={() => submitVoiceAliases(product.id)}>
                              {saveVoiceAliases.isPending ? 'Saving aliases…' : 'Save voice aliases'}
                            </button>
                          </div>
                        </section>
                      </td>
                    </tr>}
                  </Fragment>)}
                </tbody>
              </table>
            </div>}
    </section>
  </div>;
}
