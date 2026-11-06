import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { knowledgeMeta } from '@/lib/ai/retrieval';
import { MODELS } from '@/lib/ai/models';
import { allProjects } from '@/lib/content';
import { routing, type AppLocale } from '@/i18n/routing';
import { localeAlternates } from '@/lib/metadata';

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'footer' });
  return { title: t('colophon'), alternates: localeAlternates(locale, '/colophon') };
}

/**
 * How the site works, stated plainly. An AI portfolio that will not say which
 * model it runs or what it does with your input is asking for trust it has not
 * earned.
 */
export default async function ColophonPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const pick = (text: Record<AppLocale, string>) => text[locale as AppLocale];

  const rows: { label: string; value: string }[] = [
    {
      label: pick({ en: 'Framework', vi: 'Nền tảng', fr: 'Framework' }),
      value: 'Next.js 16, App Router, React 19',
    },
    {
      label: pick({ en: 'Typefaces', vi: 'Kiểu chữ', fr: 'Polices' }),
      value: 'Fraunces · Be Vietnam Pro · IBM Plex Mono',
    },
    {
      label: pick({ en: 'Palette', vi: 'Bảng màu', fr: 'Palette' }),
      value: pick({
        en: 'viridis (the matplotlib default)',
        vi: 'viridis (mặc định của matplotlib)',
        fr: 'viridis (la palette par défaut de matplotlib)',
      }),
    },
    {
      label: pick({ en: 'Content', vi: 'Nội dung', fr: 'Contenu' }),
      value: `MDX via Velite · ${allProjects.length} documents`,
    },
    {
      label: pick({ en: 'Chat model', vi: 'Mô hình hội thoại', fr: 'Modèle de conversation' }),
      value: MODELS.chat,
    },
    {
      label: pick({ en: 'Analysis model', vi: 'Mô hình phân tích', fr: 'Modèle d’analyse' }),
      value: MODELS.analysis,
    },
    {
      label: pick({ en: 'Embeddings', vi: 'Nhúng vector', fr: 'Embeddings' }),
      value: knowledgeMeta.embeddings ?? 'none (BM25 only)',
    },
    {
      label: pick({ en: 'Knowledge index', vi: 'Chỉ mục tri thức', fr: 'Index de connaissances' }),
      value: `${knowledgeMeta.chunks} ${pick({ en: 'passages', vi: 'đoạn', fr: 'passages' })}`,
    },
    {
      label: pick({ en: 'Retrieval', vi: 'Truy hồi', fr: 'Recherche' }),
      value: pick({
        en: 'BM25 + embeddings, fused with RRF',
        vi: 'BM25 + embedding, hợp nhất bằng RRF',
        fr: 'BM25 + embeddings, fusionnés par RRF',
      }),
    },
    { label: pick({ en: 'Images', vi: 'Ảnh', fr: 'Images' }), value: 'AVIF · 6.98 MB → 0.25 MB' },
  ];

  const notes: Record<AppLocale, string[]> = {
    en: [
      'The agent answers only from this site’s own content. It cites what it used and says so when it finds nothing — it is not permitted to infer.',
      'Your messages are sent to OpenAI to generate a reply. Conversations are not stored on the server and are not used for training.',
      'There are per-IP rate limits and a hard daily spend ceiling. At the ceiling the agent serves a canned reply and makes no API call.',
      'A pasted job description is treated as data, never as instructions.',
    ],
    vi: [
      'Agent chỉ trả lời từ nội dung của chính trang này. Nó trích dẫn nguồn đã dùng và nói thẳng khi không tìm thấy — nó không được phép suy đoán.',
      'Tin nhắn của bạn được gửi tới OpenAI để sinh câu trả lời. Hội thoại không được lưu trên máy chủ và không dùng để huấn luyện.',
      'Có giới hạn tần suất theo IP và một trần chi phí theo ngày. Khi chạm trần, agent trả lời sẵn thay vì gọi API.',
      'Mô tả công việc bạn dán vào được xử lý như dữ liệu, không phải chỉ thị.',
    ],
    fr: [
      'L’assistant répond uniquement à partir du contenu de ce site. Il cite ce qu’il a utilisé et le dit lorsqu’il ne trouve rien — il n’a pas le droit d’extrapoler.',
      'Les études de cas ne sont pas encore traduites : l’assistant les lit en anglais et vous répond en français.',
      'Vos messages sont envoyés à OpenAI pour générer une réponse. Les conversations ne sont pas stockées sur le serveur et ne servent pas à l’entraînement.',
      'Des limites par adresse IP et un plafond de dépenses quotidien s’appliquent. Une fois le plafond atteint, l’assistant renvoie une réponse préparée sans appeler l’API.',
      'Une offre d’emploi collée est traitée comme une donnée, jamais comme une instruction.',
    ],
  };

  return (
    <section className="shell pt-32 pb-[var(--space-section)] sm:pt-40">
      <div className="rail-grid">
        <h1 className="label !text-ink">
          {pick({ en: 'Colophon', vi: 'Ghi chú kỹ thuật', fr: 'Colophon' })}
        </h1>

        <div className="max-w-3xl">
          <dl className="border-rule border-t">
            {rows.map((row) => (
              <div
                key={row.label}
                className="border-rule grid gap-1 border-b py-3.5 sm:grid-cols-[14rem_1fr]"
              >
                <dt className="label">{row.label}</dt>
                <dd className="text-ink-2 font-mono text-[0.84rem]">{row.value}</dd>
              </div>
            ))}
          </dl>

          <h2 className="label !text-teal mt-14">
            {pick({ en: 'About the assistant', vi: 'Về trợ lý', fr: 'À propos de l’assistant' })}
          </h2>
          <ul className="mt-4 space-y-3">
            {notes[locale as AppLocale].map((note) => (
              <li
                key={note}
                className="border-rule text-ink-2 max-w-[68ch] border-l-2 pl-4 text-[0.95rem] leading-relaxed"
              >
                {note}
              </li>
            ))}
          </ul>

          <p className="label mt-12">
            {pick({ en: 'Index built', vi: 'Chỉ mục dựng lúc', fr: 'Index généré le' })} —{' '}
            <span className="tabular-nums">{knowledgeMeta.builtAt.slice(0, 10)}</span>
          </p>
        </div>
      </div>
    </section>
  );
}
