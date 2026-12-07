'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { validateCostEntry } from '@/lib/pnl';
import { audit, requireAdmin } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';

// Same rules as the user actions: requireAdmin() first, the audit row BEFORE the change, then the change.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const back = (key: 'done' | 'error', value: string): never => redirect(`/pnl?${key}=${encodeURIComponent(value)}#costs`);

export async function addCostEntry(formData: FormData) {
  const admin = await requireAdmin();
  const text = (k: string) => String(formData.get(k) ?? '');
  const v = validateCostEntry({ category: text('category'), amount: text('amount'), recurrence: text('recurrence'), incurredOn: text('incurredOn'), note: text('note') });
  if (!v.ok) return back('error', v.error);
  await audit({ adminId: admin.id, action: 'add_cost_entry', target: 'cost_entries', details: { category: v.value.category, amount_usd: v.value.amountUsd, recurrence: v.value.recurrence } });
  const { error } = await createAdminClient().from('cost_entries').insert({
    category: v.value.category, amount_usd: v.value.amountUsd, recurrence: v.value.recurrence, incurred_on: v.value.incurredOn, note: v.value.note,
  } as never);
  if (error) return back('error', "Couldn't save the cost. Try again.");
  revalidatePath('/pnl');
  revalidatePath('/');
  return back('done', 'Cost added.');
}

export async function deleteCostEntry(formData: FormData) {
  const admin = await requireAdmin();
  const id = String(formData.get('id') ?? '');
  if (!UUID.test(id)) return back('error', 'Unknown cost.');
  await audit({ adminId: admin.id, action: 'delete_cost_entry', target: `cost_entries:${id}` });
  const { error } = await createAdminClient().from('cost_entries').delete().eq('id', id);
  if (error) return back('error', "Couldn't remove the cost. Try again.");
  revalidatePath('/pnl');
  revalidatePath('/');
  return back('done', 'Cost removed.');
}
