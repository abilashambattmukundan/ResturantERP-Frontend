import type { ReactNode } from 'react';

type StatePanelProps = { title?: string; message?: string; action?: ReactNode };

export function LoadingPanel({ message = 'Loading…' }: Pick<StatePanelProps, 'message'>) {
  return <div className="empty-state" role="status" aria-live="polite">{message}</div>;
}

export function EmptyPanel({ title = 'Nothing to show yet', message }: StatePanelProps) {
  return <div className="empty-state"><strong>{title}</strong>{message && <p>{message}</p>}</div>;
}

export function ErrorPanel({ title = 'Unable to load this information', message, action }: StatePanelProps) {
  return <section className="error-state" role="alert"><strong>{title}</strong>{message && <p>{message}</p>}{action}</section>;
}
