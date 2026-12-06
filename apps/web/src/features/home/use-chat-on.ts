import { useConfig } from '../../api/queries';
import { useHydrated } from '../../lib/use-hydrated';

/**
 * As on the start page: the assistant counts as there until the configuration says
 * otherwise, or cannot be loaded (then the start page shows the tools instead).
 */
export function useChatOn(): boolean {
  const hydrated = useHydrated();
  const config = useConfig();
  return (
    !hydrated ||
    (config.data
      ? config.data.features.chat !== null
      : config.isPending && config.fetchStatus !== 'paused')
  );
}
