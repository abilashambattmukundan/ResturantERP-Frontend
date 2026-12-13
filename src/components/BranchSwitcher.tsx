import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getBranches } from '../lib/identity';
import { hrmsService } from '../lib/services/restaurant';
import { currentApp } from '../config/apps';
import { activeAccount } from '../lib/auth';
export function BranchSwitcher() {
  const [selected, setSelected] = useState(() => sessionStorage.getItem('restaurant_branch_id') ?? '');
  const query = useQuery({ queryKey: ['identity', 'branches'], queryFn: async () => currentApp.code === 'hrms' ? await hrmsService.branches() : await getBranches(), enabled: Boolean(activeAccount()), staleTime: 60000 });
  useEffect(() => {
    if (!selected && query.data?.length) {
      setSelected(query.data[0].id);
      sessionStorage.setItem('restaurant_branch_id', query.data[0].id);
    }
  }, [query.data, selected]);
  if (query.isLoading || !query.data?.length) return null;
  return <label className="branch-switcher"><span>BRANCH</span><select aria-label="Current branch" value={selected} onChange={(event) => { setSelected(event.target.value); sessionStorage.setItem('restaurant_branch_id', event.target.value); window.dispatchEvent(new CustomEvent('restaurant:branch-changed', { detail: event.target.value })); }}><option value="" disabled>Select branch</option>{query.data.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label>;
}
