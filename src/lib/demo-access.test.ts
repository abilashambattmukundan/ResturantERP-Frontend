import { describe, expect, it } from 'vitest';
import { parseDemoAccounts } from './demo-access';

describe('public demo sign-in configuration', () => {
  const configured = JSON.stringify([
    {
      label: 'Cashier workspace',
      role: 'Cashier',
      email: 'demo-cashier@example.test',
      password: 'sandbox-only-password',
      description: 'Explore the point-of-sale workflow.',
    },
  ]);

  it('stays disabled unless the deployment opts in explicitly', () => {
    expect(parseDemoAccounts('false', configured)).toEqual([]);
    expect(parseDemoAccounts(undefined, configured)).toEqual([]);
  });

  it('parses valid sandbox accounts and normalizes the email', () => {
    const accounts = parseDemoAccounts('true', configured);
    expect(accounts).toHaveLength(1);
    expect(accounts[0]).toMatchObject({
      label: 'Cashier workspace',
      role: 'Cashier',
      email: 'demo-cashier@example.test',
      password: 'sandbox-only-password',
    });
  });

  it('fails closed for malformed JSON, invalid records and duplicate emails', () => {
    expect(parseDemoAccounts('true', '{invalid')).toEqual([]);
    expect(parseDemoAccounts('true', JSON.stringify([
      { label: 'Invalid', role: 'Cashier', email: 'not-an-email', password: 'pass' },
      { label: 'First', role: 'Cashier', email: 'demo@example.test', password: 'pass' },
      { label: 'Duplicate', role: 'Cashier', email: 'DEMO@example.test', password: 'other' },
    ]))).toEqual([
      { label: 'First', role: 'Cashier', email: 'demo@example.test', password: 'pass' },
    ]);
  });

  it('caps the list to twelve accounts and rejects oversized or incomplete fields', () => {
    const many = Array.from({ length: 15 }, (_, index) => ({
      label: `Role ${index}`,
      role: 'Demo',
      email: `demo-${index}@example.test`,
      password: 'sandbox-password',
    }));
    expect(parseDemoAccounts('true', JSON.stringify(many))).toHaveLength(12);
    expect(parseDemoAccounts('true', JSON.stringify([
      { label: '', role: 'Cashier', email: 'demo@example.test', password: 'pass' },
      { label: 'Bad description', role: 'Cashier', email: 'demo2@example.test', password: 'pass', description: 'x'.repeat(141) },
    ]))).toEqual([]);
  });
});
