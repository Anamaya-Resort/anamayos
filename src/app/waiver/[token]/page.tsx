import { createServiceClient } from '@/lib/supabase/server';
import { WaiverForm } from '@/modules/waiver';
import { WAIVER } from '@/config/waiver';
import { decodeHtml } from '@/lib/decode-html';
import { formatDateRange } from '@/lib/format-date';

export const metadata = { title: 'Guest Waiver — Anamaya', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

/** Guest waiver from a private link (Geoff, 2026-Dec-07): English / Spanish, sign by typing your name. */
export default async function WaiverPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = createServiceClient();
  const { data: row } = token.length >= 10 && token.length <= 100
    ? await supabase.from('waiver_signatures')
      .select('token, signed_at, signed_name, persons(full_name), retreats(name, start_date, end_date)')
      .eq('token', token).maybeSingle()
    : { data: null };
  type Row = { token: string; signed_at: string | null; signed_name: string | null; persons: { full_name: string | null } | null; retreats: { name: string; start_date: string | null; end_date: string | null } | null };
  const w = row as unknown as Row | null;

  return (
    <div className="min-h-screen bg-brand-subtle px-4 py-10">
      <div className="mx-auto w-full max-w-2xl space-y-6">
        {/* Guests see Anamaya, not the internal AnamayOS logo */}
        <div className="text-center text-3xl font-semibold tracking-widest text-primary">ANAMAYA</div>
        {w ? (
          <WaiverForm
            token={w.token}
            guestName={w.persons?.full_name ?? ''}
            retreat={w.retreats ? `${decodeHtml(w.retreats.name)} · ${formatDateRange(w.retreats.start_date, w.retreats.end_date, 'en')}` : ''}
            signedAt={w.signed_at}
            signedName={w.signed_name}
          />
        ) : (
          <div className="rounded-lg border border-border bg-card p-6 text-center">
            <p>{WAIVER.en.notFound}</p>
            <p className="mt-2 text-muted-foreground">{WAIVER.es.notFound}</p>
          </div>
        )}
      </div>
    </div>
  );
}
