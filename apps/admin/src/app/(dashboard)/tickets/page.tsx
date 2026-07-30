import Link from 'next/link';

import { requirePermission } from '@/lib/dal';
import { apiFetch } from '@/lib/api-client';
import { formatMinor } from '@/lib/money';
import styles from '../dashboard.module.css';
import content from '../content/content.module.css';
import { AddCapacityControl, CloseSalesButton, CreateTicketTypeForm } from './ticket-controls';

interface AdminTicketType {
  id: string;
  key: string;
  name: string;
  priceMinor: number;
  currency: string;
  capacity: number;
  held: number;
  sold: number;
  available: number;
  salesCloseAt: string;
  maxPerUser: number;
  onSale: boolean;
  revenueMinor: number;
}

interface Fixture {
  id: string;
  kickoffAt: string;
  homeTeam: { shortName: string };
  awayTeam: { shortName: string };
}

/**
 * Tickets.
 *
 * Until this page existed the only way to open sales for a fixture was to run a seed script
 * on the server. That is the same gap the polls page closed, with money attached: it meant
 * the club could not sell a ticket without a developer present.
 *
 * The page shows one fixture at a time — whichever is next, or whichever was asked for —
 * because held and sold counts are only meaningful next to the match they belong to.
 */
export default async function TicketsPage({
  searchParams,
}: {
  searchParams: Promise<{ match?: string }>;
}) {
  await requirePermission('ticket.read');

  const { match: requested } = await searchParams;
  const fixtures = await apiFetch<Fixture[]>('/football/fixtures?locale=en&limit=15');
  const list = fixtures.ok ? fixtures.data : [];
  const matchId = requested ?? list[0]?.id;

  const types = matchId
    ? await apiFetch<AdminTicketType[]>(`/admin/tickets/types?matchId=${matchId}`)
    : null;
  const selected = list.find((f) => f.id === matchId);

  return (
    <>
      <h1 className={styles.heading}>Tickets</h1>
      <p className={styles.muted}>
        Capacity is enforced by the database, not by this screen: <code>held + sold</code> can
        never exceed it, whatever two supporters do at the same moment.{' '}
        <Link href="/tickets/scanners">Scanners →</Link>
      </p>

      {list.length > 1 ? (
        <nav className={content.filters} aria-label="Fixture">
          {list.slice(0, 8).map((f) => (
            <Link
              key={f.id}
              href={`/tickets?match=${f.id}`}
              className={f.id === matchId ? content.filterActive : content.filter}
            >
              {f.homeTeam.shortName} v {f.awayTeam.shortName}
            </Link>
          ))}
        </nav>
      ) : null}

      {!selected ? (
        <p className={styles.muted}>No upcoming fixtures.</p>
      ) : (
        <>
          <h2 className={styles.cardTitle} style={{ marginTop: '1.5rem' }}>
            {selected.homeTeam.shortName} v {selected.awayTeam.shortName} —{' '}
            {new Date(selected.kickoffAt).toLocaleString('en-GB')}
          </h2>

          {!types?.ok ? (
            <p className={styles.muted}>
              Could not load ticket types{types ? `: ${types.error.message}` : ''}.
            </p>
          ) : types.data.length === 0 ? (
            <p className={styles.muted}>Nothing on sale for this fixture yet.</p>
          ) : (
            <table className={content.table}>
              <thead>
                <tr>
                  <th>Ticket</th>
                  <th>Price</th>
                  <th>Sold</th>
                  <th>Held</th>
                  <th>Left</th>
                  <th>Takings</th>
                  <th>Sales close</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {types.data.map((t) => (
                  <tr key={t.id}>
                    <td>
                      {t.name}
                      <br />
                      <span className={styles.muted}>
                        {t.key} · max {t.maxPerUser} each
                      </span>
                    </td>
                    <td>{formatMinor(t.priceMinor, t.currency)}</td>
                    <td>{t.sold}</td>
                    <td>
                      {/* Held is not sold. Showing them in one column would make a busy
                          five minutes look like a sell-out that has not happened. */}
                      {t.held}
                    </td>
                    <td>
                      {t.available} of {t.capacity}
                    </td>
                    <td>
                      {formatMinor(t.revenueMinor, t.currency)}
                      <br />
                      <span className={styles.muted}>estimate</span>
                    </td>
                    <td>
                      {new Date(t.salesCloseAt).toLocaleString('en-GB')}
                      {!t.onSale ? (
                        <>
                          <br />
                          <span className={styles.muted}>off sale</span>
                        </>
                      ) : null}
                    </td>
                    <td className={content.actions}>
                      <AddCapacityControl id={t.id} capacity={t.capacity} />
                      {t.onSale ? <CloseSalesButton id={t.id} name={t.name} /> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          <h2 className={styles.cardTitle} style={{ marginTop: '2rem' }}>
            Put a ticket on sale
          </h2>
          <CreateTicketTypeForm fixtures={selected ? [selected] : []} />
        </>
      )}
    </>
  );
}
