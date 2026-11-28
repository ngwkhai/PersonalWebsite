'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { verifySession } from '@/lib/admin/session';
import { setContactStatus } from '@/lib/admin/queries';

const schema = z.object({
  id: z.uuid(),
  status: z.enum(['new', 'read', 'replied']),
});

export async function updateContactStatus(formData: FormData) {
  await verifySession();
  const parsed = schema.safeParse({ id: formData.get('id'), status: formData.get('status') });
  if (!parsed.success) return;
  await setContactStatus(parsed.data.id, parsed.data.status);
  revalidatePath('/admin/inbox');
}
