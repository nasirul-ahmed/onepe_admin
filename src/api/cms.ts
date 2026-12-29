import { api } from "./client";
import type {
  BankCheck,
  BankCheckDay,
  BankCheckHistory,
  AppService,
  AppServiceInput,
  AuditPage,
  Banner,
  BannerInput,
  BannerStats,
  CmsRole,
  CmsStatus,
  CmsUser,
  CursorPage,
  NumberedPage,
  PageRequest,
  CustomerDetail,
  CustomerListItem,
  CheckStatusResult,
  CustomerStatus,
  FlaggedTopup,
  MoneyAction,
  MoneyActionKind,
  MoneyActionStatus,
  OwnerAlert,
  PendingRecharge,
  PlanPriceAlert,
  DailyReport,
  Dashboard,
  LedgerFilters,
  LedgerRow,
  RechargeDetail,
  SearchHit,
  TopupDetail,
  TransactionFilters,
  TransactionRow,
  ConfigValidation,
  GatewayConfigSchemaInfo,
  LoginChallenge,
  Paginated,
  PaymentGatewayName,
  PaymentGatewayView,
  RechargeProviderView,
  SearchItem,
} from "./types";

const data = <T>(p: Promise<{ data: T }>) => p.then((r) => r.data);

export const authApi = {
  login: (email: string, password: string) => data(api.post<LoginChallenge>("/cms/auth/login", { email, password })),
  enrol: (challengeToken: string) =>
    data(api.post<{ otpauthUri: string; secret: string }>("/cms/auth/totp/enrol", { challengeToken })),
  verify: (challengeToken: string, code: string) =>
    data(api.post<{ accessToken: string; user: CmsUser }>("/cms/auth/totp/verify", { challengeToken, code })),
  me: () => data(api.get<CmsUser>("/cms/auth/me")),
  logout: () => data(api.post("/cms/auth/logout")),
};

export const bannersApi = {
  list: () => data(api.get<Paginated<Banner>>("/cms/banners", { params: { limit: 100 } })),
  stats: () => data(api.get<BannerStats[]>("/cms/banners/stats")),
  create: (input: BannerInput) => data(api.post<Banner>("/cms/banners", input)),
  update: (id: string, input: Partial<BannerInput>) => data(api.patch<Banner>(`/cms/banners/${id}`, input)),
  remove: (id: string) => data(api.delete(`/cms/banners/${id}`)),
};

export const appServicesApi = {
  list: () => data(api.get<AppService[]>("/cms/app-services")),
  create: (input: Partial<AppServiceInput>) => data(api.post<AppService>("/cms/app-services", input)),
  bulk: (items: Partial<AppServiceInput>[]) => data(api.post<{ count: number }>("/cms/app-services/bulk", items)),
  update: (id: string, input: Partial<AppServiceInput>) =>
    data(api.patch<AppService>(`/cms/app-services/${id}`, input)),
};

export const searchItemsApi = {
  list: () => data(api.get<SearchItem[]>("/cms/search-items")),
  create: (input: SearchItem) => data(api.post<SearchItem>("/cms/search-items", input)),
  update: (id: string, input: Partial<Omit<SearchItem, "id">>) =>
    data(api.patch<SearchItem>(`/cms/search-items/${encodeURIComponent(id)}`, input)),
  remove: (id: string) => data(api.delete(`/cms/search-items/${encodeURIComponent(id)}`)),
};

export interface NewCmsUser {
  email: string;
  firstName: string;
  lastName: string;
  password: string;
  role: CmsRole;
}

export const usersApi = {
  list: () => data(api.get<CmsUser[]>("/cms/users")),
  create: (input: NewCmsUser) => data(api.post<CmsUser>("/cms/users", input)),
  update: (
    id: string,
    input: Partial<{ firstName: string; lastName: string; role: CmsRole; status: CmsStatus; password: string }>,
  ) => data(api.patch<CmsUser>(`/cms/users/${id}`, input)),
  resetTotp: (id: string) => data(api.post<CmsUser>(`/cms/users/${id}/reset-totp`)),
};

export const auditApi = {
  list: (params: { page: number; limit: number; entityType?: string; action?: string }) =>
    data(api.get<AuditPage>("/cms/audit-log", { params })),
};

type GatewayList = { items: PaymentGatewayView[] };

export const paymentGatewaysApi = {
  list: () => data(api.get<GatewayList & { schema: GatewayConfigSchemaInfo }>("/cms/payment-gateways")),
  update: (
    name: PaymentGatewayName,
    input: Partial<{ isActive: boolean; displayName: string; sortOrder: number; newDefault: PaymentGatewayName }>,
  ) => data(api.patch<GatewayList>(`/cms/payment-gateways/${name}`, input)),
  makeDefault: (name: PaymentGatewayName) => data(api.post<GatewayList>(`/cms/payment-gateways/${name}/make-default`)),
  validateConfig: (name: PaymentGatewayName, config: unknown) =>
    data(api.post<ConfigValidation>(`/cms/payment-gateways/${name}/config/validate`, { config })),
  saveConfig: (name: PaymentGatewayName, config: unknown) =>
    data(api.put<GatewayList>(`/cms/payment-gateways/${name}/config`, { config })),
};

export const rechargeProvidersApi = {
  list: () => data(api.get<{ items: RechargeProviderView[] }>("/cms/recharge-providers")),
  update: (code: string, input: Partial<{ isActive: boolean; displayName: string; priority: number }>) =>
    data(api.patch<{ items: RechargeProviderView[] }>(`/cms/recharge-providers/${encodeURIComponent(code)}`, input)),
};

/** Drops empty filter values so the server's strict query validation sees only what was set. */
function clean<T extends object>(params: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== "" && v !== false),
  ) as Partial<T>;
}

export interface CsvFile {
  blob: Blob;
  name: string;
  /** The server's row limit was reached. */
  truncated: boolean;
}

/** CSV through the authenticated client (a plain link would not carry the access token). */
export async function downloadCsv(path: string, filters: object): Promise<CsvFile> {
  const res = await api.get<Blob>(path, { params: clean(filters), responseType: "blob", timeout: 120_000 });
  const name = /filename="([^"]+)"/.exec(String(res.headers["content-disposition"] ?? ""))?.[1] ?? "onepe-export.csv";
  return { blob: res.data, name, truncated: res.headers["x-export-truncated"] === "true" };
}

export type CustomerAction = "suspend" | "unsuspend" | "revoke-sessions";

export const backOfficeApi = {
  search: (q: string) => data(api.get<{ items: SearchHit[] }>("/cms/search", { params: { q } })),
  customers: (filters: { status?: CustomerStatus; phone?: string }, page: PageRequest) =>
    data(api.get<NumberedPage<CustomerListItem>>("/cms/customers", { params: clean({ ...filters, ...page }) })),
  customer: (id: string) => data(api.get<CustomerDetail>(`/cms/customers/${id}`)),
  customerAction: (id: string, action: CustomerAction, reason: string) =>
    data(
      api.post<{ id: string; status: CustomerStatus; sessionsEnded: number }>(`/cms/customers/${id}/${action}`, {
        reason,
      }),
    ),
  transactions: (filters: TransactionFilters, page: PageRequest) =>
    data(api.get<NumberedPage<TransactionRow>>("/cms/transactions", { params: clean({ ...filters, ...page }) })),
  topup: (id: string) => data(api.get<TopupDetail>(`/cms/transactions/topup/${id}`)),
  recharge: (id: string) => data(api.get<RechargeDetail>(`/cms/transactions/recharge/${encodeURIComponent(id)}`)),
  ledger: (filters: LedgerFilters, page: PageRequest) =>
    data(api.get<NumberedPage<LedgerRow>>("/cms/ledger", { params: clean({ ...filters, ...page }) })),
  exportCsv: (what: "transactions" | "ledger", filters: TransactionFilters | LedgerFilters) =>
    downloadCsv(`/cms/${what}/export`, filters),
};

/** Back office BO2. */
export const reportsApi = {
  dashboard: () => data(api.get<Dashboard>("/cms/dashboard")),
  daily: (date: string) => data(api.get<DailyReport>("/cms/reports/daily", { params: { date } })),
  /** Super admin: recompute a past day's frozen figures. */
  rebuild: (date: string) => data(api.post<DailyReport>(`/cms/reports/daily/${date}/rebuild`, {})),
};

/** Back office BO4: the daily bank check (super admin and admin). */
export const bankChecksApi = {
  history: () => data(api.get<BankCheckHistory>("/cms/bank-checks/history")),
  day: (date: string) => data(api.get<BankCheckDay>("/cms/bank-checks/day", { params: { date } })),
  record: (input: { date: string; bankClosingPaise: number; note?: string; explanation?: string }) =>
    data(api.post<BankCheck>("/cms/bank-checks", input)),
  /** Super admin. */
  correct: (date: string, input: { bankClosingPaise: number; note?: string; explanation?: string; reason: string }) =>
    data(api.patch<BankCheck>(`/cms/bank-checks/${date}`, input)),
};

export interface MoneyActionInput {
  kind: MoneyActionKind;
  /** Recharges: the service order. */
  targetId?: string;
  /** Rewards account: how much, and the bank transfer. */
  amountPaise?: number;
  bankReference?: string;
  reason: string;
  ticketRef?: string;
  providerReferenceId?: string;
  /** Made once when the form opens, so a double click or a retry creates one request. */
  requestKey: string;
}

/** Back office BO3: two-person money actions, work queues, owner alerts. */
export const moneyActionsApi = {
  list: (params: { status?: MoneyActionStatus; mine?: boolean; targetId?: string; cursor?: string; limit?: number }) =>
    data(api.get<CursorPage<MoneyAction>>("/cms/money-actions", { params: clean(params) })),
  request: (input: MoneyActionInput) => data(api.post<MoneyAction>("/cms/money-actions", input)),
  approve: (id: string, note?: string) =>
    data(api.post<MoneyAction>(`/cms/money-actions/${id}/approve`, clean({ note }))),
  reject: (id: string, note: string) => data(api.post<MoneyAction>(`/cms/money-actions/${id}/reject`, { note })),
  cancel: (id: string) => data(api.post<MoneyAction>(`/cms/money-actions/${id}/cancel`, {})),
};

export const queuesApi = {
  pendingRecharges: () => data(api.get<{ items: PendingRecharge[]; truncated: boolean }>("/cms/recharges/pending")),
  checkStatus: (id: string) =>
    data(api.post<CheckStatusResult>(`/cms/recharges/${encodeURIComponent(id)}/check-status`, {}, { timeout: 60_000 })),
  flaggedTopups: (state: "open" | "reviewed", cursor?: string) =>
    data(api.get<CursorPage<FlaggedTopup>>("/cms/topups/flagged", { params: clean({ state, cursor, limit: 50 }) })),
  reviewTopup: (id: string, note: string) => data(api.post(`/cms/topups/${id}/review`, { note })),
};

export const planPriceAlertsApi = {
  list: (state: "open" | "reviewed", cursor?: string) =>
    data(
      api.get<CursorPage<PlanPriceAlert>>("/cms/plan-price-alerts", { params: clean({ state, cursor, limit: 50 }) }),
    ),
  count: () => data(api.get<{ open: number }>("/cms/plan-price-alerts/count")),
  review: (id: string, note: string) => data(api.post(`/cms/plan-price-alerts/${id}/review`, { note })),
  setHidden: (id: string, hidden: boolean) =>
    data(api.post(`/cms/plan-price-alerts/${id}/plan-visibility`, { hidden })),
  /** Waits for the plans provider, which can be slow. */
  refreshPlans: (id: string) =>
    data(api.post<{ planCount: number }>(`/cms/plan-price-alerts/${id}/refresh-plans`, {}, { timeout: 60_000 })),
};

export const alertsApi = {
  list: (unseenOnly: boolean, cursor?: string) =>
    data(
      api.get<CursorPage<OwnerAlert>>("/cms/alerts", {
        params: clean({ unseenOnly: unseenOnly || undefined, cursor, limit: 50 }),
      }),
    ),
  count: () => data(api.get<{ unseen: number }>("/cms/alerts/count")),
  seen: (id: string) => data(api.post<{ changed: number }>(`/cms/alerts/${id}/seen`, {})),
  seenAll: () => data(api.post<{ changed: number }>("/cms/alerts/seen-all", {})),
};
