import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getApplicationBranches } from '../lib/identity';
import { currentApp } from '../config/apps';
import { currentAuthKind, currentStaffSessionVersion } from '../lib/auth';
import { branchStorageKey } from '../lib/use-branch';

export function BranchSwitcher() {
  const storageKey = branchStorageKey(currentApp.code);
  const [selected, setSelected] = useState(() => sessionStorage.getItem(storageKey) ?? '');
  const isStaffSession = currentAuthKind() === 'staff';
  const query = useQuery({
    queryKey: ['identity', 'branches', currentApp.code, currentStaffSessionVersion()],
    queryFn: () => getApplicationBranches(currentApp.code),
    // The customer staff flow uses a RestaurantERP-issued token, not an MSAL account.
    // This component is rendered only inside the protected staff workspace.
    enabled: isStaffSession,
    staleTime: 60000,
  });

  useEffect(() => {
    if (query.data?.length && !query.data.some((item) => item.id === selected)) {
      setSelected(query.data[0].id);
      sessionStorage.setItem(storageKey, query.data[0].id);
      window.dispatchEvent(new CustomEvent('restaurant:branch-changed', { detail: query.data[0].id }));
    }
  }, [query.data, selected, storageKey]);

  if (currentApp.code === 'online-ordering' || !isStaffSession || query.isLoading || !query.data?.length) return null;

  return (
    <label className="branch-switcher">
      <span>BRANCH</span>
      <select
        aria-label="Current branch"
        value={selected}
        onChange={(event) => {
          setSelected(event.target.value);
          sessionStorage.setItem(storageKey, event.target.value);
          window.dispatchEvent(new CustomEvent('restaurant:branch-changed', { detail: event.target.value }));
        }}
      >
        <option value="" disabled>Select branch</option>
        {query.data.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
      </select>
    </label>
  );
}
