import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiErrorMessage } from '../../../lib/api';
import { getApplicationBranches } from '../../../lib/identity';
import { useCurrentBranchId } from '../../../lib/use-branch';
import {
  tokenDisplayService,
  type TokenDisplayScreenSettingsRequest,
} from '../services/token-display-api';

const DEFAULT_SETTINGS: TokenDisplayScreenSettingsRequest = {
  headerText: 'Now serving',
  subheaderText: 'Please collect your order when your number appears.',
  footerText: 'Thank you for visiting',
  accentColor: '#16A34A',
  backgroundColor: '#0F172A',
  textColor: '#F8FAFC',
  layoutStyle: 'grid',
  showEstimatedWait: false,
  estimatedWaitMinutes: 15,
  refreshIntervalSeconds: 10,
};

export function TokenDisplaySettingsPage() {
  const branchId = useCurrentBranchId();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<TokenDisplayScreenSettingsRequest>(DEFAULT_SETTINGS);
  const [message, setMessage] = useState<string | null>(null);

  const branches = useQuery({
    queryKey: ['application-branches', 'token-display'],
    queryFn: () => getApplicationBranches('token-display'),
  });
  const canManage = branches.data?.some(branch =>
    branch.id === branchId && branch.role === 'BranchManager') ?? false;

  const settings = useQuery({
    queryKey: ['token-display', 'screen-settings', branchId],
    queryFn: () => tokenDisplayService.getScreenSettings(branchId!),
    enabled: Boolean(branchId && canManage),
  });

  useEffect(() => {
    if (!settings.data) return;
    setForm({
      headerText: settings.data.headerText,
      subheaderText: settings.data.subheaderText,
      footerText: settings.data.footerText,
      accentColor: settings.data.accentColor,
      backgroundColor: settings.data.backgroundColor,
      textColor: settings.data.textColor,
      layoutStyle: settings.data.layoutStyle,
      showEstimatedWait: settings.data.showEstimatedWait,
      estimatedWaitMinutes: settings.data.estimatedWaitMinutes,
      refreshIntervalSeconds: settings.data.refreshIntervalSeconds,
    });
  }, [settings.data]);

  const save = useMutation({
    mutationFn: () => tokenDisplayService.updateScreenSettings(branchId!, form),
    onSuccess: async result => {
      setForm({
        headerText: result.headerText,
        subheaderText: result.subheaderText,
        footerText: result.footerText,
        accentColor: result.accentColor,
        backgroundColor: result.backgroundColor,
        textColor: result.textColor,
        layoutStyle: result.layoutStyle,
        showEstimatedWait: result.showEstimatedWait,
        estimatedWaitMinutes: result.estimatedWaitMinutes,
        refreshIntervalSeconds: result.refreshIntervalSeconds,
      });
      setMessage('Screen settings saved. Connected displays will apply them on their next refresh.');
      await queryClient.invalidateQueries({ queryKey: ['token-display', 'screen-settings', branchId] });
      await queryClient.invalidateQueries({ queryKey: ['token-display', 'active-orders', branchId] });
    },
    onError: error => setMessage(apiErrorMessage(error)),
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    save.mutate();
  }

  if (!branchId) {
    return <main className="token-settings-page"><section className="token-settings-panel"><h1>Display settings</h1><p>Select a Token Display branch to configure its screen.</p></section></main>;
  }

  if (branches.isLoading || settings.isLoading) {
    return <main className="token-settings-page"><section className="token-settings-panel"><p>Loading branch screen settings…</p></section></main>;
  }

  if (!canManage) {
    return <main className="token-settings-page"><section className="token-settings-panel"><h1>Display settings</h1><p className="token-settings-warning">Only a Branch Manager can change Token Display screen settings.</p></section></main>;
  }

  function update<K extends keyof TokenDisplayScreenSettingsRequest>(
    key: K,
    value: TokenDisplayScreenSettingsRequest[K],
  ) {
    setForm(current => ({ ...current, [key]: value }));
  }

  return (
    <main className="token-settings-page">
      <header className="token-settings-heading">
        <div>
          <span>BRANCH CONFIGURATION</span>
          <h1>Customer screen settings</h1>
          <p>Set the public order display style for this branch. Device credentials remain managed separately.</p>
        </div>
      </header>

      <form className="token-settings-panel" onSubmit={submit}>
        <section className="token-settings-section">
          <h2>Screen copy</h2>
          <label>Headline
            <input value={form.headerText} maxLength={120} required
              onChange={event => update('headerText', event.target.value)} />
          </label>
          <label>Instruction
            <input value={form.subheaderText} maxLength={160}
              onChange={event => update('subheaderText', event.target.value)} />
          </label>
          <label>Footer message
            <input value={form.footerText} maxLength={160}
              onChange={event => update('footerText', event.target.value)} />
          </label>
        </section>

        <section className="token-settings-section">
          <h2>Colors and layout</h2>
          <div className="token-settings-colors">
            <label>Accent color
              <input type="color" value={form.accentColor} onChange={event => update('accentColor', event.target.value.toUpperCase())} />
            </label>
            <label>Background
              <input type="color" value={form.backgroundColor} onChange={event => update('backgroundColor', event.target.value.toUpperCase())} />
            </label>
            <label>Text
              <input type="color" value={form.textColor} onChange={event => update('textColor', event.target.value.toUpperCase())} />
            </label>
          </div>
          <label>Order layout
            <select value={form.layoutStyle} onChange={event => update('layoutStyle', event.target.value as 'grid' | 'list')}>
              <option value="grid">Cards grid</option>
              <option value="list">Compact list</option>
            </select>
          </label>
        </section>

        <section className="token-settings-section">
          <h2>Refresh and preparation estimate</h2>
          <label className="token-settings-checkbox">
            <input type="checkbox" checked={form.showEstimatedWait}
              onChange={event => update('showEstimatedWait', event.target.checked)} />
            Show branch estimate on the customer screen
          </label>
          <label>Estimated wait (minutes)
            <input type="number" min={1} max={240} step={1}
              value={form.estimatedWaitMinutes}
              disabled={!form.showEstimatedWait}
              onChange={event => update('estimatedWaitMinutes', Number(event.target.value))} />
          </label>
          <label>Automatic refresh
            <select value={form.refreshIntervalSeconds}
              onChange={event => update('refreshIntervalSeconds', Number(event.target.value))}>
              {[5, 10, 15, 20, 30, 45, 60].map(seconds =>
                <option key={seconds} value={seconds}>{seconds} seconds</option>)}
            </select>
          </label>
        </section>

        {message && <p className="token-settings-message" role="status">{message}</p>}
        {settings.isError && <p className="token-settings-error" role="alert">{apiErrorMessage(settings.error)}</p>}
        <div className="token-settings-actions">
          <button type="submit" disabled={save.isPending || settings.isFetching}>
            {save.isPending ? 'Saving…' : 'Save screen settings'}
          </button>
          <span>Changes are applied by connected kiosks on the next refresh.</span>
        </div>
      </form>
    </main>
  );
}
