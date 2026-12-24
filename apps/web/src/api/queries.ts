import type {
  AnalysisDto,
  AnalysisListItem,
  CancellationRequest,
  ComparisonDto,
  ContractNoticeReceipt,
  MeDto,
  ModelDemandPruneResponse,
  ModelDemandResponse,
  OperatorStatsResponse,
  OrderCreated,
  OrderDto,
  OrderRequest,
  OwnedCarDto,
  OwnedCarInput,
  CarLogEntryDto,
  CarLogEntryInput,
  CarLogResponse,
  CarRemindersResponse,
  ReminderInput,
  ReminderKind,
  OwnedCarsResponse,
  PublicConfig,
  PrivateSaleAsked,
  BuyerHandoverInput,
  SellerHandoverInput,
  PrivateSaleCreate,
  PrivateSaleCreated,
  PrivateSaleDetail,
  PrivateSalePart,
  PrivateSaleInvite,
  PrivateSaleInvitePreview,
  PrivateSaleJoined,
  PrivateSalesResponse,
  SaleChecklistToggle,
  SaleReplies,
  RedirectResponse,
  SavedListingDto,
  SavedListingsResponse,
  SavedSearchDto,
  SavedSearchesResponse,
  SaveSearchRequest,
  WithdrawalRequest,
} from '@kaufcheck/shared';
import {
  QueryClient,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { deleteAllChats } from '../features/chat/chat-store';
import { clearSaleContractDraft } from '../features/sale-contract/draft';
import { clearListingTextDraft } from '../features/selling/draft';
import {
  MONTHLY_COSTS_STORAGE_PREFIX,
  monthlyCostsStorageKey,
} from '../features/compare/monthly-costs-storage';
import { removeByPrefix } from '../lib/storage';
import { clearPrivateOfflineData } from '../lib/offline';
import { useHydrated } from '../lib/use-hydrated';
import { api, ApiRequestError } from './client';

export const queryKeys = {
  config: ['config'] as const,
  me: ['me'] as const,
  analysis: (id: string) => ['analysis', id] as const,
  savedListings: ['saved-listings'] as const,
  savedSearches: ['saved-searches'] as const,
  ownedCars: ['owned-cars'] as const,
  carLog: (carId: string) => ['car-log', carId] as const,
  reminders: (carId: string) => ['reminders', carId] as const,
  history: ['history'] as const,
  comparison: (ids: readonly string[]) => ['comparison', ...ids] as const,
  order: (number: string) => ['order', number] as const,
  modelDemand: ['model-demand'] as const,
  operatorStats: ['operator-stats'] as const,
  privateSales: ['private-sales'] as const,
  privateSale: (id: string) => ['private-sale', id] as const,
};

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        refetchOnWindowFocus: false,
        // Offline, requests still go out: the service worker answers from its cache.
        networkMode: 'offlineFirst',
        // Retry only transient server problems, never 4xx answers.
        retry: (count, error) =>
          count < 2 &&
          error instanceof ApiRequestError &&
          (error.status === 0 || error.status >= 500),
      },
    },
  });
}

export function useConfig() {
  return useQuery({
    queryKey: queryKeys.config,
    queryFn: ({ signal }) => api.get<PublicConfig>('/api/config', signal),
    staleTime: 5 * 60_000,
  });
}

/**
 * The configuration as prerendered pages may show it: undefined until the page has hydrated,
 * so that the first render matches the prerendered HTML (which shows the defaults). A
 * configuration that loads during hydration would otherwise change texts mid-way.
 */
export function useHydratedConfig(): PublicConfig | undefined {
  const hydrated = useHydrated();
  const config = useConfig();
  return hydrated ? config.data : undefined;
}

type MePolling = (data: MeDto | undefined, updates: number) => number | false;

export function useMe(options: { poll?: MePolling } = {}) {
  const { poll } = options;
  return useQuery({
    queryKey: queryKeys.me,
    queryFn: ({ signal }) => api.get<MeDto>('/api/me', signal),
    staleTime: 30_000,
    refetchInterval: poll
      ? (query) => poll(query.state.data, query.state.dataUpdateCount)
      : undefined,
  });
}

export function useAnalysis(id: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.analysis(id),
    queryFn: ({ signal }) =>
      api.get<AnalysisDto>(`/api/analyses/${encodeURIComponent(id)}`, signal),
    staleTime: Infinity,
    enabled,
  });
}

export function useSavedListings(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.savedListings,
    queryFn: ({ signal }) => api.get<SavedListingsResponse>('/api/saved-listings', signal),
    enabled,
  });
}

export function useSavedSearches(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.savedSearches,
    queryFn: ({ signal }) => api.get<SavedSearchesResponse>('/api/saved-searches', signal),
    enabled,
  });
}

export function useSaveSearch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveSearchRequest) =>
      api.post<SavedSearchDto>('/api/saved-searches', input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.savedSearches }),
  });
}

export function useOwnedCars(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.ownedCars,
    queryFn: ({ signal }) => api.get<OwnedCarsResponse>('/api/owned-cars', signal),
    enabled,
  });
}

export function useAddOwnedCar() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: OwnedCarInput) => api.post<OwnedCarDto>('/api/owned-cars', input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.ownedCars }),
  });
}

export function useUpdateOwnedCar() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: OwnedCarInput }) =>
      api.put<OwnedCarDto>(`/api/owned-cars/${encodeURIComponent(id)}`, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.ownedCars }),
  });
}

export function useDeleteOwnedCar() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/api/owned-cars/${encodeURIComponent(id)}`),
    onSuccess: (_result, id) => {
      queryClient.removeQueries({ queryKey: queryKeys.carLog(id) });
      return queryClient.invalidateQueries({ queryKey: queryKeys.ownedCars });
    },
  });
}

export function useCarLog(carId: string, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.carLog(carId),
    queryFn: ({ signal }) =>
      api.get<CarLogResponse>(`/api/owned-cars/${encodeURIComponent(carId)}/log`, signal),
    enabled,
  });
}

/** Adds an entry, or changes it when `id` is given. */
export function useSaveCarLogEntry(carId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string | null; input: CarLogEntryInput }) => {
      const base = `/api/owned-cars/${encodeURIComponent(carId)}/log`;
      return id
        ? api.put<CarLogEntryDto>(`${base}/${encodeURIComponent(id)}`, input)
        : api.post<CarLogEntryDto>(base, input);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.carLog(carId) }),
  });
}

export function useDeleteCarLogEntry(carId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api.delete(`/api/owned-cars/${encodeURIComponent(carId)}/log/${encodeURIComponent(id)}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.carLog(carId) }),
  });
}

export function useCarReminders(carId: string, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.reminders(carId),
    queryFn: ({ signal }) =>
      api.get<CarRemindersResponse>(
        `/api/owned-cars/${encodeURIComponent(carId)}/reminders`,
        signal,
      ),
    enabled,
  });
}

export function useSaveReminder(carId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ kind, input }: { kind: ReminderKind; input: ReminderInput }) =>
      api.put<CarRemindersResponse>(
        `/api/owned-cars/${encodeURIComponent(carId)}/reminders/${kind}`,
        input,
      ),
    onSuccess: (data) => queryClient.setQueryData(queryKeys.reminders(carId), data),
    // E.g. the confirmation e-mail could not be sent: show what the server holds.
    onError: () => queryClient.invalidateQueries({ queryKey: queryKeys.reminders(carId) }),
  });
}

export function useRequestReminderConfirmation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post('/api/reminders/confirmation'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['reminders'] }),
  });
}

export function useConfirmReminders() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (token: string) => api.post('/api/reminders/confirm', { token }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['reminders'] }),
  });
}

export function useUnsubscribeInfo(reminder: string, token: string) {
  return useQuery({
    queryKey: ['reminder-unsubscribe', reminder, token],
    queryFn: ({ signal }) =>
      api.get<{ kind: ReminderKind; carName: string; email: boolean }>(
        `/api/reminders/unsubscribe?r=${encodeURIComponent(reminder)}&t=${encodeURIComponent(token)}`,
        signal,
      ),
    enabled: Boolean(reminder && token),
    retry: false,
  });
}

export function useUnsubscribeReminder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { reminder: string; token: string }) =>
      api.post('/api/reminders/unsubscribe', input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['reminders'] }),
  });
}

export function useDeleteSavedSearch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/api/saved-searches/${encodeURIComponent(id)}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.savedSearches }),
  });
}

/** The operator's list of models asked for without researched knowledge. */
export function useModelDemand(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.modelDemand,
    queryFn: ({ signal }) => api.get<ModelDemandResponse>('/api/operator/model-demand', signal),
    enabled,
  });
}

export function useDeleteModelDemand() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (key: string) =>
      api.delete(`/api/operator/model-demand/${encodeURIComponent(key)}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.modelDemand }),
  });
}

/** Deletes the models outside the catalog named only once. */
export function usePruneModelDemand() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<ModelDemandPruneResponse>('/api/operator/model-demand/prune', {}),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.modelDemand }),
  });
}

/** The operator's weekly numbers. */
export function useOperatorStats(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.operatorStats,
    queryFn: ({ signal }) => api.get<OperatorStatsResponse>('/api/operator/stats', signal),
    enabled,
  });
}

export function useHistory(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.history,
    queryFn: ({ signal }) => api.get<{ items: AnalysisListItem[] }>('/api/analyses', signal),
    enabled,
  });
}

export function useComparison(ids: readonly string[]) {
  return useQuery({
    queryKey: queryKeys.comparison(ids),
    queryFn: ({ signal }) =>
      api.post<ComparisonDto>('/api/comparisons', { savedListingIds: ids }, signal),
    enabled: ids.length >= 2,
    staleTime: Infinity,
    retry: false,
  });
}

/** Everything that depends on who is signed in. */
function useInvalidateSession() {
  const queryClient = useQueryClient();
  return async () => {
    // Signing in after saving a check without an account keeps the copy: the check
    // moves to the new account. Logging out or switching accounts deletes it.
    const before = queryClient.getQueryData<MeDto>(queryKeys.me);
    if (before?.user !== null) {
      await clearPrivateOfflineData();
      // Another person may use the device next; signing in after typing keeps the draft.
      clearSaleContractDraft();
      clearListingTextDraft();
      // Own assumptions for saved offers of this account.
      removeByPrefix(MONTHLY_COSTS_STORAGE_PREFIX);
      // The conversations with the assistant on this device.
      deleteAllChats();
    }
    queryClient.removeQueries({ queryKey: queryKeys.savedListings });
    queryClient.removeQueries({ queryKey: queryKeys.savedSearches });
    queryClient.removeQueries({ queryKey: queryKeys.ownedCars });
    queryClient.removeQueries({ queryKey: ['car-log'] });
    queryClient.removeQueries({ queryKey: ['reminders'] });
    queryClient.removeQueries({ queryKey: queryKeys.history });
    queryClient.removeQueries({ queryKey: ['comparison'] });
    queryClient.removeQueries({ queryKey: ['analysis'] });
    await queryClient.invalidateQueries({ queryKey: queryKeys.me });
    // A session may have ended without logging out here: only the account now signed in keeps its figures.
    // Only after a successful check: a failed one still holds the old answer.
    if (queryClient.getQueryState(queryKeys.me)?.status !== 'success') return;
    const after = queryClient.getQueryData<MeDto>(queryKeys.me);
    removeByPrefix(
      MONTHLY_COSTS_STORAGE_PREFIX,
      after?.user ? monthlyCostsStorageKey(after.user.id) : undefined,
    );
  };
}

export function useLogin() {
  const invalidate = useInvalidateSession();
  return useMutation({
    mutationFn: (input: { email: string; password: string }) => api.post('/api/auth/login', input),
    onSuccess: invalidate,
  });
}

export function useRegister() {
  const invalidate = useInvalidateSession();
  return useMutation({
    mutationFn: (input: { email: string; password: string }) =>
      api.post('/api/auth/register', input),
    onSuccess: invalidate,
  });
}

export function useLogout() {
  const invalidate = useInvalidateSession();
  return useMutation({ mutationFn: () => api.post('/api/auth/logout'), onSuccess: invalidate });
}

export function useDeleteAccount() {
  const invalidate = useInvalidateSession();
  return useMutation({
    mutationFn: (password: string) => api.delete('/api/account', { password }),
    onSuccess: invalidate,
  });
}

export function useRequestPasswordReset() {
  return useMutation({
    mutationFn: (email: string) => api.post('/api/auth/password-reset/request', { email }),
  });
}

export function useConfirmPasswordReset() {
  return useMutation({
    mutationFn: (input: { token: string; password: string }) =>
      api.post('/api/auth/password-reset/confirm', input),
  });
}

export function useSaveListing() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (analysisId: string) =>
      api.post<SavedListingDto>('/api/saved-listings', { analysisId }),
    onSuccess: (saved) => {
      queryClient.setQueryData<AnalysisDto>(queryKeys.analysis(saved.analysisId), (current) =>
        current ? { ...current, savedListingId: saved.id } : current,
      );
      return queryClient.invalidateQueries({ queryKey: queryKeys.savedListings });
    },
  });
}

export function useRenameSavedListing() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string; title: string | null }) =>
      api.patch<SavedListingDto>(`/api/saved-listings/${encodeURIComponent(input.id)}`, {
        title: input.title,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.savedListings }),
  });
}

export function useDeleteSavedListing() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/api/saved-listings/${encodeURIComponent(id)}`),
    onSuccess: async (_result, id) => {
      queryClient.setQueriesData<AnalysisDto>({ queryKey: ['analysis'] }, (current) =>
        current?.savedListingId === id ? { ...current, savedListingId: null } : current,
      );
      queryClient.removeQueries({ queryKey: ['comparison'] });
      await queryClient.invalidateQueries({ queryKey: queryKeys.savedListings });
    },
  });
}

/** Places the order (the button "Zahlungspflichtig bestellen") and returns the payment page. */
export function usePlaceOrder() {
  return useMutation({
    mutationFn: (input: OrderRequest) => api.post<OrderCreated>('/api/billing/orders', input),
  });
}

/** An order after the payment page; polls until the payment provider has confirmed it. */
export function useOrder(number: string) {
  return useQuery({
    queryKey: queryKeys.order(number),
    queryFn: ({ signal }) =>
      api.get<OrderDto>(`/api/billing/orders/${encodeURIComponent(number)}`, signal),
    enabled: number.length > 0,
    refetchInterval: (query) =>
      query.state.data?.status === 'pending' && query.state.dataUpdateCount < 40 ? 2000 : false,
  });
}

/** "jetzt kündigen" (§ 312k BGB). */
export function useSendCancellation() {
  return useMutation({
    mutationFn: (input: CancellationRequest) =>
      api.post<ContractNoticeReceipt>('/api/contracts/cancellations', input),
  });
}

/** "Widerruf bestätigen" (§ 356a BGB). */
export function useSendWithdrawal() {
  return useMutation({
    mutationFn: (input: WithdrawalRequest) =>
      api.post<ContractNoticeReceipt>('/api/contracts/withdrawals', input),
  });
}

export function usePortal() {
  return useMutation({ mutationFn: () => api.post<RedirectResponse>('/api/billing/portal') });
}

const salePath = (id: string) => `/api/sales/${encodeURIComponent(id)}`;

/** Privatkauf-Begleiter: the sales the account started. */
export function usePrivateSales(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.privateSales,
    queryFn: ({ signal }) => api.get<PrivateSalesResponse>('/api/sales', signal),
    enabled,
  });
}

/** One sale, for its owner or for the guest whose browser holds the access cookie. */
const privateSaleQuery = (id: string) =>
  queryOptions({
    queryKey: queryKeys.privateSale(id),
    queryFn: ({ signal }) => api.get<PrivateSaleDetail>(salePath(id), signal),
  });

/**
 * One sale with both parts. `live` keeps it current on its own page: the other side may save
 * meanwhile, so it is loaded again when the tab comes back and every 30 s while it is in view.
 */
export function usePrivateSale(id: string, enabled = true, { live = false } = {}) {
  return useQuery({
    ...privateSaleQuery(id),
    enabled,
    refetchOnWindowFocus: live,
    // A sale that is gone stays gone: no more asking.
    refetchInterval: (query) =>
      live && !(query.state.error instanceof ApiRequestError && query.state.error.status === 404)
        ? 30_000
        : false,
  });
}

/** Loads the sale afresh, e.g. right before its contract is printed. */
export function useFetchPrivateSale(id: string) {
  const queryClient = useQueryClient();
  return () => queryClient.fetchQuery({ ...privateSaleQuery(id), staleTime: 0 });
}

export function useCreatePrivateSale() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: PrivateSaleCreate) => api.post<PrivateSaleCreated>('/api/sales', input),
    onSuccess: (created) => {
      queryClient.setQueryData(queryKeys.privateSale(created.sale.id), created.sale);
      return queryClient.invalidateQueries({ queryKey: queryKeys.privateSales });
    },
  });
}

/** A new invitation link; the previous one stops working. */
export function useRenewPrivateSaleInvite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.post<PrivateSaleInvite>(`${salePath(id)}/invite`),
    onSuccess: (invite, id) => {
      // At once, so that the page shows the new link before the sale is loaded again.
      queryClient.setQueryData<PrivateSaleDetail>(queryKeys.privateSale(id), (sale) =>
        sale ? { ...sale, counterpart: 'invited', inviteExpiresAt: invite.expiresAt } : sale,
      );
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.privateSale(id) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.privateSales }),
      ]);
    },
  });
}

/** The owner removes the other side, or the guest leaves. */
export function useRemovePrivateSaleGuest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`${salePath(id)}/guest`),
    onSuccess: (_result, id) => {
      // A guest who left no longer sees the sale: loading it again would only answer 404
      // while the page navigates away.
      const left =
        queryClient.getQueryData<PrivateSaleDetail>(queryKeys.privateSale(id))?.access === 'guest';
      return Promise.all([
        left ? undefined : queryClient.invalidateQueries({ queryKey: queryKeys.privateSale(id) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.privateSales }),
      ]);
    },
  });
}

/** The buyer saves which questions to ask, the seller the answers. */
export function useSavePrivateSaleQuestions(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: PrivateSaleAsked | { replies: SaleReplies }) =>
      api.put<PrivateSaleDetail>(`${salePath(id)}/questions`, input),
    onSuccess: async (sale) => {
      // A reload on its way may have been read before the save: its answer would be older.
      await queryClient.cancelQueries({ queryKey: queryKeys.privateSale(id) });
      queryClient.setQueryData(queryKeys.privateSale(id), sale);
      return queryClient.invalidateQueries({ queryKey: queryKeys.privateSales });
    },
  });
}

/**
 * The handover: the seller sends the entries, the buyer the confirmation of the entries they
 * saw, which completes the sale. A refused confirmation reloads the sale: the entries changed.
 */
export function useSavePrivateSaleHandover(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    // Unticked boxes go to the server too: it says what is missing.
    mutationFn: (
      input:
        | (Omit<SellerHandoverInput, 'paid'> & { paid: boolean })
        | (Omit<BuyerHandoverInput, 'received'> & { received: boolean }),
    ) => api.put<PrivateSaleDetail>(`${salePath(id)}/handover`, input),
    onSuccess: async (sale) => {
      // A reload on its way may have been read before the save: its answer would be older.
      await queryClient.cancelQueries({ queryKey: queryKeys.privateSale(id) });
      queryClient.setQueryData(queryKeys.privateSale(id), sale);
      return queryClient.invalidateQueries({ queryKey: queryKeys.privateSales });
    },
    onError: () => queryClient.invalidateQueries({ queryKey: queryKeys.privateSale(id) }),
  });
}

/** Ticks off or unticks one step of the caller's list after the handover. */
export function useSavePrivateSaleChecklist(id: string) {
  const queryClient = useQueryClient();
  const mutationKey = ['privateSaleChecklist', id];
  /** Sets one step of the caller's own list in the sale as shown. */
  const show = (step: string, at: string | undefined) =>
    queryClient.setQueryData<PrivateSaleDetail>(queryKeys.privateSale(id), (sale) => {
      if (!sale) return sale;
      const own = sale.checklist[sale.you];
      const { [step]: _ticked, ...others } = own?.values ?? {};
      return {
        ...sale,
        checklist: {
          ...sale.checklist,
          [sale.you]: {
            values: at ? { ...others, [step]: at } : others,
            updatedAt: own?.updatedAt ?? new Date().toISOString(),
          },
        },
      };
    });
  return useMutation({
    mutationKey,
    // One after the other, in the order ticked: the last tick of a step wins.
    scope: { id: `privateSaleChecklist:${id}` },
    mutationFn: (input: SaleChecklistToggle) =>
      api.put<PrivateSaleDetail>(`${salePath(id)}/checklist`, input),
    // The box changes at once; the server's answer follows.
    onMutate: async ({ step, done }) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.privateSale(id) });
      const sale = queryClient.getQueryData<PrivateSaleDetail>(queryKeys.privateSale(id));
      const previous = sale?.checklist[sale.you]?.values[step];
      show(step, done ? (previous ?? new Date().toISOString()) : undefined);
      return { previous };
    },
    onSuccess: async (sale) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.privateSale(id) });
      // Ticks still on their way would disappear for a moment: the last answer has them all.
      // Checked right before writing, so that no click comes in between.
      if (queryClient.isMutating({ mutationKey }) > 1) return;
      queryClient.setQueryData(queryKeys.privateSale(id), sale);
    },
    // Not saved: the step as it was, until the sale is read again. With ticks still waiting,
    // the last of them brings the sale as it is.
    onError: (_error, { step }, context) => {
      if (queryClient.isMutating({ mutationKey }) > 1) return;
      if (context) show(step, context.previous);
      return queryClient.invalidateQueries({ queryKey: queryKeys.privateSale(id) });
    },
  });
}

/** The seller takes the handover entries back, e.g. when the money is not there after all. */
export function useWithdrawPrivateSaleHandover(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.delete<PrivateSaleDetail>(`${salePath(id)}/handover`),
    onSuccess: async (sale) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.privateSale(id) });
      queryClient.setQueryData(queryKeys.privateSale(id), sale);
      return queryClient.invalidateQueries({ queryKey: queryKeys.privateSales });
    },
    onError: () => queryClient.invalidateQueries({ queryKey: queryKeys.privateSale(id) }),
  });
}

/** Saves the caller's own part of the contract; the answer is the sale with both parts. */
export function useSavePrivateSalePart(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (part: PrivateSalePart) => api.put<PrivateSaleDetail>(`${salePath(id)}/part`, part),
    onSuccess: async (sale) => {
      // A reload on its way may have been read before the save: its answer would be older.
      await queryClient.cancelQueries({ queryKey: queryKeys.privateSale(id) });
      queryClient.setQueryData(queryKeys.privateSale(id), sale);
      return queryClient.invalidateQueries({ queryKey: queryKeys.privateSales });
    },
  });
}

export function useDeletePrivateSale() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(salePath(id)),
    // The sale's own query is left to expire: removing it while its page is still open
    // would load it once more (404) before the page navigates away.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.privateSales }),
  });
}

export function usePreviewPrivateSaleInvite() {
  return useMutation({
    mutationFn: (token: string) =>
      api.post<PrivateSaleInvitePreview>('/api/sales/invitations/preview', { token }),
  });
}

export function useAcceptPrivateSaleInvite() {
  return useMutation({
    mutationFn: (token: string) =>
      api.post<PrivateSaleJoined>('/api/sales/invitations/accept', { token }),
  });
}
