import { verifySession } from '@/lib/admin/session';
import { getSeen } from '@/lib/admin/seen';
import { unseenCounts } from '@/lib/admin/queries';
import { logout } from '../actions';
import { AdminNav } from './admin-nav';

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  await verifySession();
  // A missing table or a database hiccup must not take the whole admin down.
  const unseen = await getSeen()
    .then(unseenCounts)
    .catch(() => ({ chats: 0, matches: 0, inbox: 0, system: 0 }));

  return (
    <div className="lg:grid lg:min-h-screen lg:grid-cols-[15rem_1fr]">
      <aside className="border-rule bg-sunk flex flex-col border-b lg:sticky lg:top-0 lg:h-screen lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between px-5 py-4 lg:block lg:py-6">
          <div>
            <p className="font-display text-lg font-medium">Quản trị</p>
            <p className="text-ink-3 font-mono text-[length:var(--text-micro)] tracking-[0.12em] uppercase">
              ngwkhai portfolio
            </p>
          </div>
          <form action={logout} className="lg:hidden">
            <button
              type="submit"
              className="text-ink-2 hover:text-ink text-sm underline-offset-4 hover:underline"
            >
              Đăng xuất
            </button>
          </form>
        </div>

        <AdminNav unseen={unseen} />

        <form action={logout} className="mt-auto hidden px-5 py-6 lg:block">
          <button
            type="submit"
            className="text-ink-2 hover:text-ink text-sm underline-offset-4 hover:underline"
          >
            Đăng xuất
          </button>
        </form>
      </aside>

      <main className="min-w-0 px-5 py-8 sm:px-8 lg:px-12 lg:py-10">{children}</main>
    </div>
  );
}
