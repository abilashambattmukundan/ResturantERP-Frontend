import { useQuery } from '@tanstack/react-query';
import { checkServiceReadiness } from '../lib/service-readiness';

export function ServiceReadinessIndicator() {
  const query = useQuery({
    queryKey: ['system', 'service-readiness'],
    queryFn: checkServiceReadiness,
    staleTime: 10000,
    refetchInterval: 30000,
    retry: 1,
    refetchOnWindowFocus: true,
  });

  const state = query.isPending ? 'checking' : query.isSuccess ? 'ready' : 'unavailable';
  const label = state === 'checking'
    ? 'Checking service'
    : state === 'ready'
      ? 'API and database ready'
      : 'Service unavailable';

  return (
    <span
      className={'service-readiness service-readiness-' + state}
      role="status"
      aria-live="polite"
      title="Live result from the backend readiness endpoint."
    >
      <span className="service-readiness-dot" aria-hidden="true" />
      <span>{label}</span>
      {query.isFetching && state !== 'checking' && <span className="service-readiness-refresh" aria-hidden="true" />}
    </span>
  );
}
