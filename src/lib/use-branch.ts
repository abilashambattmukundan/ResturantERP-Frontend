import { useEffect, useState } from 'react';
import { currentApp } from '../config/apps';

export const branchStorageKey = (applicationCode: string): string =>
  `restaurant_branch_id:${applicationCode}`;

export function useCurrentBranchId(): string {
  const storageKey = branchStorageKey(currentApp.code);
  const [branchId, setBranchId] = useState(() => sessionStorage.getItem(storageKey) ?? '');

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
