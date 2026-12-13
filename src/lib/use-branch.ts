import { useEffect, useState } from 'react';
export function useCurrentBranchId(): string {
  const [branchId, setBranchId] = useState(() => sessionStorage.getItem('restaurant_branch_id') ?? '');
  useEffect(() => {
    const update = (event: Event) => {
      const next = (event as CustomEvent<string>).detail;
      setBranchId(next || '');
    };
    window.addEventListener('restaurant:branch-changed', update);
    return () => window.removeEventListener('restaurant:branch-changed', update);
  }, []);
  return branchId;
}
