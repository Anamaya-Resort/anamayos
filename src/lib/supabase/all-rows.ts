/**
 * Reads every row, 1000 at a time.
 *
 * PostgREST caps a response at 1000 rows and says nothing about it. Any
 * whole-table read (lookup maps in the syncs, history charts) must go
 * through this, or it silently loses everything past row 1000. That cap is
 * what left Retreat Guru payments unattached to their bookings (2026-Dec-07):
 * the payments sync's booking lookup only ever saw 1000 of 1359 bookings.
 *
 * Pass a query builder that has an .order() so pages don't overlap.
 */
export async function allRows<T>(
  run: (from: number, to: number) => PromiseLike<{ data: T[] | null; error?: { message: string } | null }>,
): Promise<T[]> {
  const page = 1000;
  const out: T[] = [];
  for (let from = 0; ; from += page) {
    const { data, error } = await run(from, from + page - 1);
    if (error) throw new Error(`allRows: ${error.message}`);
    const rows = data ?? [];
    out.push(...rows);
    if (rows.length < page) return out;
  }
}
