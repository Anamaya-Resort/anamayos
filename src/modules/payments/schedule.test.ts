import { describe, it, expect } from 'vitest';
import { allocate, depositAndBalance, totalsOf } from './schedule';
import { codesIn, rgPlanCode } from './code';
import type { PlanView } from './types';

describe('payment plans', () => {
  it('splits a stay into deposit now and balance 30 days before', () => {
    const parts = depositAndBalance(2000, 50, '2026-10-01', '2027-01-10', 30);
    expect(parts).toEqual([
      { seq: 1, label: 'deposit', amount: 1000, due_date: '2026-10-01' },
      { seq: 2, label: 'balance', amount: 1000, due_date: '2026-12-11' },
    ]);
  });

  it('asks for everything at once when booked inside the balance window', () => {
    expect(depositAndBalance(2000, 50, '2026-12-20', '2027-01-10', 30)).toHaveLength(1);
  });

  it('lays money over the oldest part first and flags overdue', () => {
    const parts = depositAndBalance(2000, 50, '2026-10-01', '2027-01-10', 30);
    const s = allocate(parts, 1200, '2026-12-15');
    expect(s[0].state).toBe('paid');
    expect(s[1]).toMatchObject({ paid: 200, remaining: 800, state: 'overdue' });
  });

  it('sums retreat totals from open plans only', () => {
    const plan = (status: PlanView['status'], total: number, paid: number) => ({ status, total, paid, parts: allocate([{ seq: 1, label: 'full', amount: total, due_date: '2027-01-01' }], paid, '2026-12-17') }) as PlanView;
    const t = totalsOf([plan('open', 1000, 400), plan('paid', 500, 500), plan('pending', 900, 0)]);
    expect(t).toMatchObject({ expected: 1500, received: 900, outstanding: 600, overdue: 0, nextDue: { date: '2027-01-01', amount: 600 } });
  });

  it('finds our codes inside a WeTravel title', () => {
    expect(codesIn('Yoga Week · Bali · AN-261212-YOG-BALI-2-F-K7QD')).toEqual(['AN-261212-YOG-BALI-2-F-K7QD']);
    expect(codesIn(`Deposit ${rgPlanCode('2027-01-02', 4521)}`)).toEqual(['AN-270102-RG-4521']);
    expect(codesIn('Deposit for Independent Retreat - July 3-10')).toEqual([]);
  });
});
