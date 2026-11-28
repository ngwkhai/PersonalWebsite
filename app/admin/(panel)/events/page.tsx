import type { Metadata } from 'next';
import { eventBreakdown, eventCounts, recentEvents } from '@/lib/admin/queries';
import { countryName, DEVICE, fmtInt, fmtRelative, rangeFrom } from '@/lib/admin/format';
import { BarList, Card, Empty, PageHeader, Section, Tabs } from '../_ui/ui';

export const metadata: Metadata = { title: 'Hành vi' };

const NAMES: Record<string, string> = {
  chat_open: 'Mở chatbot',
  cv_download: 'Tải CV',
  project_open: 'Xem dự án',
  locale_switch: 'Đổi ngôn ngữ',
  outbound: 'Bấm link ra ngoài',
};

function describe(name: string, props: Record<string, unknown> | null) {
  if (!props) return '';
  if (name === 'cv_download') return String(props.file ?? '');
  if (name === 'outbound') return String(props.host ?? '');
  if (name === 'project_open') return String(props.slug ?? '');
  if (name === 'locale_switch') return `${props.from} → ${props.to}`;
  if (name === 'chat_open') return props.seeded ? 'kèm câu hỏi gợi ý' : '';
  return '';
}

export default async function EventsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  const range = rangeFrom((await searchParams).range);
  const [counts, cv, outbound, projects, recent] = await Promise.all([
    eventCounts(range.since, range.until),
    eventBreakdown('cv_download', 'file', range.since, range.until),
    eventBreakdown('outbound', 'host', range.since, range.until),
    eventBreakdown('project_open', 'slug', range.since, range.until),
    recentEvents(30),
  ]);

  return (
    <div className="max-w-6xl">
      <PageHeader
        title="Hành vi"
        description="Những hành động khách làm trên site. Không ghi nếu trình duyệt bật Do Not Track hoặc GPC."
        actions={
          <Tabs
            items={[7, 30].map((d) => ({
              href: d === 7 ? '/admin/events' : '/admin/events?range=30',
              label: `${d} ngày`,
              active: range.days === d,
            }))}
          />
        }
      />

      {counts.length === 0 && recent.length === 0 ? (
        <div className="mt-8">
          <Empty>Chưa có hành động nào được ghi.</Empty>
        </div>
      ) : (
        <>
          <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-5">
            {Object.entries(NAMES).map(([name, label]) => {
              const row = counts.find((c) => c.name === name);
              return (
                <Card key={name} className="p-4">
                  <p className="text-ink-2 text-sm">{label}</p>
                  <p className="mt-1 text-2xl font-semibold">{fmtInt(row?.total ?? 0)}</p>
                  <p className="text-ink-3 mt-1 text-xs">{fmtInt(row?.visitors ?? 0)} khách</p>
                </Card>
              );
            })}
          </div>

          <div className="grid gap-x-6 md:grid-cols-3">
            <Section title="Dự án được xem">
              <Card>
                <BarList
                  rows={projects.map((r) => ({
                    label: r.value ?? '—',
                    value: r.total,
                  }))}
                />
              </Card>
            </Section>
            <Section title="File CV được tải">
              <Card>
                <BarList rows={cv.map((r) => ({ label: r.value ?? '—', value: r.total }))} />
              </Card>
            </Section>
            <Section title="Link ra ngoài">
              <Card>
                <BarList rows={outbound.map((r) => ({ label: r.value ?? '—', value: r.total }))} />
              </Card>
            </Section>
          </div>

          <Section title="Gần đây">
            <Card className="overflow-x-auto">
              <table className="w-full min-w-[40rem] text-left text-sm">
                <tbody className="divide-rule divide-y">
                  {recent.map((event) => (
                    <tr key={event.id}>
                      <td className="px-4 py-2.5 font-medium whitespace-nowrap">
                        {NAMES[event.name] ?? event.name}
                      </td>
                      <td className="text-ink-2 px-2 py-2.5">
                        {describe(event.name, event.props)}
                      </td>
                      <td className="text-ink-3 px-2 py-2.5 font-mono text-xs">{event.path}</td>
                      <td className="text-ink-3 px-2 py-2.5 text-xs whitespace-nowrap">
                        {countryName(event.country)} ·{' '}
                        {event.device ? (DEVICE[event.device] ?? event.device) : '—'}
                        {event.referrer ? ` · từ ${event.referrer}` : ''}
                      </td>
                      <td className="text-ink-3 px-4 py-2.5 text-right text-xs whitespace-nowrap">
                        {fmtRelative(event.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </Section>
        </>
      )}
    </div>
  );
}
