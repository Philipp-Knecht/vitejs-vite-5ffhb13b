import { Copy, Trash2 } from 'lucide-react';
import { Navigate } from 'react-router';
import { useDeleteModelDemand, useMe, useModelDemand } from '../../api/queries';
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
  const toast = useToast();

  if (me.isPending) return <PageLoading />;
  if (!me.data?.user)
    return <Navigate to="/anmelden" state={{ returnTo: MODEL_DEMAND_PATH }} replace />;
  if (!operator) return <NotFoundPage />;

  const items = demand.data?.items ?? [];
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
          {items.length >= demand.data.maxRows && (
            <Alert tone="info" title="Die Liste ist voll">
              <p>
                Sie hat {demand.data.maxRows} Modelle. Neue kommen erst dazu, wenn du welche
                löschst; die aufgeführten zählen weiter.
              </p>
            </Alert>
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
                    {item.knowledge && (
                      <p>
                        <strong>Modellwissen vorhanden</strong> – du kannst es von der Liste
                        löschen.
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
