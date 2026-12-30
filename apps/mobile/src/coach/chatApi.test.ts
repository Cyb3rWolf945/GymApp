import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sendCoachMessage } from './chatApi';

const invoke = vi.hoisted(() => vi.fn());
vi.mock('../supabase', () => ({ supabase: { functions: { invoke } } }));
vi.mock('../plan/api', () => ({ deleteSwap: vi.fn(), recordSwap: vi.fn(), saveWeekPlan: vi.fn() }));

describe('sendCoachMessage', () => {
  beforeEach(() => invoke.mockReset());

  it('reports offline when the request never reaches the function', async () => {
    const error = Object.assign(new Error('Failed to send a request to the Edge Function'), { name: 'FunctionsFetchError' });
    invoke.mockResolvedValue({ data: null, error });
    expect(await sendCoachMessage('Hi')).toEqual({ ok: false, kind: 'offline' });
  });

  it('keeps the status-based error when the function answered', async () => {
    const error = Object.assign(new Error('Edge Function returned a non-2xx status code'), { name: 'FunctionsHttpError', context: { status: 429 } });
    invoke.mockResolvedValue({ data: null, error });
    expect(await sendCoachMessage('Hi')).toEqual({ ok: false, kind: 'rate_limited' });
  });
});
