import { Copy, Eraser, Trash2 } from 'lucide-react';
import { Navigate } from 'react-router';
import {
  useDeleteModelDemand,
  useMe,
  useModelDemand,
  usePruneModelDemand,
} from '../../api/queries';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { PageLoading } from '../../components/ui/Spinner';
import { useToast } from '../../components/ui/toast-context';
import { copyText } from '../../lib/clipboard';
import { formatIsoDay } from '../../lib/format';
import { NotFoundPage } from '../../pages/NotFoundPage';
import { appPageMeta } from '../../seo/pages';
import { usePageMeta } from '../../seo/use-page-meta';
import { demandSources, demandText, MODEL_DEMAND_PATH } from './model-demand-text';

const META = appPageMeta('Modell-Wunschliste');

/** The operator's list of models asked for without researched knowledge. */
export function ModelDemandPage() {
  usePageMeta(META);
  const me = useMe();
  const operator = me.data?.operator === true;
  const demand = useModelDemand(operator);
  const remove = useDeleteModelDemand();
  const prune = usePruneModelDemand();
  const toast = useToast();

  if (me.isPending) return <PageLoading />;
  if (!me.data?.user)
    return <Navigate to="/anmelden" state={{ returnTo: MODEL_DEMAND_PATH }} replace />;
  if (!operator) return <NotFoundPage />;

  const items = demand.data?.items ?? [];
  const freeText = items.filter((item) => item.freeText);
  const removable = items.filter(
    (item) => item.knowledge || (item.freeText && item.total === 1),
  ).length;
  const copy = async () => {
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
    toast.show(
      (await copyText(demandText(items, today)))
        ? 'Liste kopiert'
        : 'Kopieren ging nicht – markier die Liste und kopier sie selbst',
    );
  };

  return (
    <div className="container page page--narrow">
      <div className="page__header">
        <div>
          <h1>Modell-Wunschliste</h1>
          <p className="page__lead">
            Modelle, nach denen jemand gefragt hat und zu denen KaufCheck noch kein recherchiertes
            Modellwissen hat. Gezählt werden nur Marke und Modell, nichts über die Fragenden.
          </p>
        </div>
        {items.length > 0 && (
          <Button
            variant="secondary"
            icon={<Copy aria-hidden size={18} />}
            onClick={() => void copy()}
          >
            Liste kopieren
          </Button>
        )}
      </div>
      <p className="muted">
        Kopier die Liste in eine Sitzung mit Claude: Die meistgefragten Modelle werden dort mit
        Quellen recherchiert und per Pull Request ergänzt.
      </p>

      {demand.isPending ? (
        <PageLoading />
      ) : demand.isError ? (
        <Alert
          tone="error"
          title="Die Liste konnte nicht geladen werden"
          actions={<Button onClick={() => void demand.refetch()}>Erneut versuchen</Button>}
        />
      ) : items.length === 0 ? (
        <div className="empty-state">
          <h2>Noch keine Wünsche</h2>
          <p>Bisher hat niemand nach einem Modell ohne Modellwissen gefragt.</p>
        </div>
      ) : (
        <>
          {freeText.length >= demand.data.maxFreeText && (
            <Alert tone="info" title="Kein Platz für weitere frei genannte Modelle">
              <p>
                Auf der Liste stehen schon {demand.data.maxFreeText} Modelle, die nicht im Katalog
                sind. Neue kommen erst dazu, wenn du welche löschst; die aufgeführten zählen weiter,
                Modelle aus dem Katalog kommen immer dazu.
              </p>
            </Alert>
          )}
          {removable > 0 && (
            <div className="button-row">
              <Button
                variant="secondary"
                size="sm"
                icon={<Eraser aria-hidden size={16} />}
                loading={prune.isPending}
                onClick={() =>
                  prune.mutate(undefined, {
                    onSuccess: ({ removed }) =>
                      toast.show(
                        removed === 1 ? '1 Eintrag gelöscht' : `${removed} Einträge gelöscht`,
                      ),
                    onError: () => toast.show('Löschen ging nicht – versuch es noch einmal.'),
                  })
                }
              >
                Aufräumen ({removable})
              </Button>
              <p className="muted">
                Löscht die Modelle mit Modellwissen und die nicht im Katalog, die nur einmal genannt
                wurden.
              </p>
            </div>
          )}
          <ul className="saved-searches">
            {items.map((item) => {
              const name = `${item.make} ${item.model}`;
              return (
                <li key={item.key} className="saved-search">
                  <div>
                    <p className="saved-search__name">{name}</p>
                    <p className="muted">
                      {item.total} {item.total === 1 ? 'Anfrage' : 'Anfragen'}:{' '}
                      {demandSources(item)}
                    </p>
                    <p className="muted">
                      Zuerst {formatIsoDay(item.firstDay)}, zuletzt {formatIsoDay(item.lastDay)}
                    </p>
                    {item.freeText && (
                      <p className="muted">Nicht im Katalog – so im Chat genannt</p>
                    )}
                    {item.knowledge && (
                      <p>
                        <strong>Modellwissen vorhanden</strong> – „Aufräumen“ löscht es von der
                        Liste.
                      </p>
                    )}
                  </div>
                  <div className="button-row">
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<Trash2 aria-hidden size={16} />}
                      aria-label={`„${name}“ von der Liste löschen`}
                      loading={remove.isPending && remove.variables === item.key}
                      onClick={() =>
                        remove.mutate(item.key, {
                          onSuccess: () => toast.show(`„${name}“ gelöscht`),
                          onError: () => toast.show('Löschen ging nicht – versuch es noch einmal.'),
                        })
                      }
                    >
                      Löschen
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
