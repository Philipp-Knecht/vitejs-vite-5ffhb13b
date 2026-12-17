import type { OperatorStatsResponse } from '@kaufcheck/shared';
import { Copy } from 'lucide-react';
import { Navigate } from 'react-router';
import { useMe, useOperatorStats } from '../../api/queries';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { PageLoading } from '../../components/ui/Spinner';
import { useToast } from '../../components/ui/toast-context';
import { copyText } from '../../lib/clipboard';
import { formatIsoDay, formatNumber } from '../../lib/format';
import { NotFoundPage } from '../../pages/NotFoundPage';
import { appPageMeta } from '../../seo/pages';
import { usePageMeta } from '../../seo/use-page-meta';
import { CORE_STATS, OPERATOR_STATS_PATH, STAT_LABELS, statsText, weekLabel } from './stats-text';

const META = appPageMeta('Nutzungszahlen');

type Row = OperatorStatsResponse['rows'][number];

function StatsTable({ label, weeks, rows }: { label: string; weeks: string[]; rows: Row[] }) {
  return (
    <div className="table-scroll" tabIndex={0} role="region" aria-label={label}>
      <table className="stats-table">
        <thead>
          <tr>
            <th scope="col">Ereignis</th>
            <th scope="col">Summe</th>
            {weeks.map((monday, index) => (
              <th key={monday} scope="col">
                {weekLabel(monday, index, weeks.length)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <th scope="row">{STAT_LABELS[row.key]}</th>
              <td className="stats-table__total">{formatNumber(row.total)}</td>
              {row.perWeek.map((count, index) => (
                <td key={weeks[index]}>{count === 0 ? '·' : formatNumber(count)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The operator's weekly numbers of the last 13 weeks. */
export function OperatorStatsPage() {
  usePageMeta(META);
  const me = useMe();
  const operator = me.data?.operator === true;
  const stats = useOperatorStats(operator);
  const toast = useToast();

  if (me.isPending) return <PageLoading />;
  if (!me.data?.user)
    return <Navigate to="/anmelden" state={{ returnTo: OPERATOR_STATS_PATH }} replace />;
  if (!operator) return <NotFoundPage />;

  const data = stats.data;
  const core = data ? CORE_STATS.flatMap((key) => data.rows.filter((row) => row.key === key)) : [];
  const others = data
    ? data.rows
        .filter((row) => !CORE_STATS.includes(row.key) && row.total > 0)
        .sort((a, b) => b.total - a.total)
    : [];
  const never = data
    ? data.rows.filter((row) => !CORE_STATS.includes(row.key) && row.total === 0)
    : [];
  const copy = async () => {
    if (!data) return;
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
    toast.show(
      (await copyText(statsText(data, today)))
        ? 'Zahlen kopiert'
        : 'Kopieren ging nicht – markier die Tabelle und kopier sie selbst',
    );
  };

  return (
    <div className="container page">
      <div className="page__header">
        <div>
          <h1>Nutzungszahlen</h1>
          <p className="page__lead">
            Wie oft KaufCheck in den letzten 13 Wochen genutzt wurde, je Woche ab Montag. Gezählt
            wird ohne Kennung: Ein Besucher, der zehnmal kommt, zählt zehnmal.
          </p>
        </div>
        {data && (
          <Button
            variant="secondary"
            icon={<Copy aria-hidden size={18} />}
            onClick={() => void copy()}
          >
            Zahlen kopieren
          </Button>
        )}
      </div>

      {stats.isPending ? (
        <PageLoading />
      ) : stats.isError ? (
        <Alert
          tone="error"
          title="Die Zahlen konnten nicht geladen werden"
          actions={<Button onClick={() => void stats.refetch()}>Erneut versuchen</Button>}
        />
      ) : (
        <>
          {!stats.data.analytics && (
            <Alert tone="warning" title="Die Nutzungsstatistik ist ausgeschaltet">
              <p>
                Ohne <code>ANALYTICS_ENABLED</code> zählt KaufCheck keine Ereignisse; hier stehen
                dann nur die angelegten Konten.
              </p>
            </Alert>
          )}
          <h2>Der Weg hinein</h2>
          <StatsTable label="Der Weg hinein" weeks={stats.data.weeks} rows={core} />
          <ul className="muted">
            <li>
              Besuche zählen bisher nur auf der Startseite, und nur von Browsern ohne „Do Not Track“
              oder „Global Privacy Control“.
            </li>
            <li>
              Nachrichten an den Assistenten zählen erst seit dem {formatIsoDay('2026-12-17')}.
            </li>
            <li>„Konto angelegt“ zählt nur Konten, die es noch gibt.</li>
          </ul>

          {others.length > 0 && (
            <>
              <h2>Weitere Ereignisse</h2>
              <StatsTable label="Weitere Ereignisse" weeks={stats.data.weeks} rows={others} />
            </>
          )}
          {never.length > 0 && (
            <p className="muted">
              In diesen 13 Wochen nie gezählt: {never.map((row) => STAT_LABELS[row.key]).join(', ')}
              .
            </p>
          )}
          <p className="muted">
            Kopier die Zahlen in eine Sitzung mit Claude, um sie auszuwerten. Ältere Ereignisse
            bleiben bis zu 400 Tage gespeichert.
          </p>
        </>
      )}
    </div>
  );
}
