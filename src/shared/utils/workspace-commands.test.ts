import { describe, expect, it } from 'vitest';
import type { AppDefinition } from '../../config/apps';
import { buildWorkspaceCommands, filterWorkspaceCommands } from './workspace-commands';

const app: AppDefinition = {
  code: 'pos',
  name: 'Point of Sale',
  shortName: 'POS',
  description: 'A cashier workspace for restaurant checkout.',
  modules: [
    { id: 'overview', label: 'Overview', group: 'Workspace', description: 'POS activity.' },
    { id: 'register', label: 'Register', group: 'Service', description: 'Create and collect orders.' },
    { id: 'orders', label: 'Active Orders', group: 'Service', description: 'Resume open orders.' },
    { id: 'receipts', label: 'Receipts', group: 'Checkout', description: 'Print or reprint receipts.' },
  ],
};

describe('workspace commands', () => {
  it('includes one overview command and the configured modules', () => {
    const commands = buildWorkspaceCommands(app);

    expect(commands.map((item) => item.id)).toEqual(['overview', 'register', 'orders', 'receipts']);
    expect(commands.filter((item) => item.href === '/')).toHaveLength(1);
  });

  it('searches labels, groups and descriptions without case sensitivity', () => {
    const commands = buildWorkspaceCommands(app);

    expect(filterWorkspaceCommands(commands, 'CHECKOUT print').map((item) => item.id)).toEqual(['receipts']);
    expect(filterWorkspaceCommands(commands, 'service orders').map((item) => item.id)).toEqual(['orders']);
  });

  it('returns every command for an empty search and no results for an unknown query', () => {
    const commands = buildWorkspaceCommands(app);

    expect(filterWorkspaceCommands(commands, '   ')).toHaveLength(4);
    expect(filterWorkspaceCommands(commands, 'inventory transfer')).toEqual([]);
  });
});
