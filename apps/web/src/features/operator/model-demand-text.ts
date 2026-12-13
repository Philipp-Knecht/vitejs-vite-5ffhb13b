import type { ModelDemandDto } from '@kaufcheck/shared';
import { formatIsoDay } from '../../lib/format';

export const MODEL_DEMAND_PATH = '/betreiber/modelle';

/** Where it was asked for, e.g. „3 im Chat nachgeschlagen, 1 Inserat geprüft“. */
export function demandSources(item: ModelDemandDto): string {
  return [
    item.asked > 0 ? `${item.asked} im Chat nachgeschlagen` : null,
    item.searched > 0 ? `${item.searched} im Chat gesucht` : null,
    item.analysed > 0
      ? `${item.analysed} ${item.analysed === 1 ? 'Inserat' : 'Inserate'} geprüft`
      : null,
  ]
    .filter(Boolean)
    .join(', ');
}

/** The list as text, to hand on for research. */
export function demandText(items: readonly ModelDemandDto[], today: string): string {
  return [
    `Modell-Wunschliste von KaufCheck (Stand ${formatIsoDay(today)})`,
    ...items.map(
      (item, index) =>
        `${index + 1}. ${item.make} ${item.model}: ${item.total} ${item.total === 1 ? 'Anfrage' : 'Anfragen'} (${demandSources(item)}), zuletzt ${formatIsoDay(item.lastDay)}${item.freeText ? ' – nicht im Katalog, so im Chat genannt' : ''}${item.knowledge ? ' – Modellwissen vorhanden' : ''}`,
    ),
  ].join('\n');
}
