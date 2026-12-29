/** Shapes returned by the backend's /cms/* routes (onepe_be/src/controllers/cms). */

export type CmsRole = "super_admin" | "admin" | "editor" | "viewer";
export type CmsStatus = "active" | "inactive" | "suspended";

export interface CmsUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: CmsRole;
  status: CmsStatus;
  totpEnabled: boolean;
  lastLogin: string | null;
  lockedUntil: string | null;
  createdAt: string;
}

export interface LoginChallenge {
  step: "enrol" | "verify";
  challengeToken: string;
}

/** /cms/banners (DatabaseService.getPaginatedData). */
export interface Paginated<T> {
  items: T[];
  totalItems: number;
  totalPages: number;
  morePages: boolean;
}

/** /cms/audit-log. */
export interface AuditPage {
  items: AuditEntry[];
  total: number;
  page: number;
  limit: number;
}

export type BannerPosition = "top" | "popup";
export type BannerComponent = "promo_banner" | "info_banner";

export interface Banner {
  id: string;
  component: BannerComponent;
  version: number;
  position: BannerPosition;
  isActive: boolean;
  priority: number;
  stats: { impressions: number; clicks: number; ctr: number };
  data: {
    props: Record<string, unknown>;
    styles?: Record<string, string>;
    events?: { type: string; action: string }[];
  };
}

export interface BannerInput {
  name: string;
  component: BannerComponent;
  position: BannerPosition;
  priority: number;
  isActive: boolean;
  data: { props: Record<string, unknown> };
}

export interface BannerStats {
  position: BannerPosition;
  banners: number;
  impressions: number;
  clicks: number;
  ctr: number;
}

export type AppServiceType = "recharge" | "bill" | "finance" | "other";

/** A built-in screen of the app, see SERVICE_SCREENS in `lib/services.ts`. */
export type ServiceScreen = "mobile_recharge" | "bill_payment";

export interface AppService {
  id: string;
  name: string;
  slug: string;
  type: AppServiceType;
  category: string;
  icon: string | null;
  isPopular: boolean;
  priority: number;
  screen: ServiceScreen;
  /** Which companies the bill payment screen lists. */
  billerCategory: string | null;
  discountPercentage: number | null;
  discountLabel: string | null;
  keywords: string[] | null;
  displayOrder: number;
  isActive: boolean;
}

export type AppServiceInput = Omit<AppService, "id">;

export interface SearchItem {
  id: string;
  title: string;
  type: "service" | "bill" | "offer";
  keywords: string[];
  category: string;
  priority: number;
  route: string;
}

/** Rolling window kept in Redis by the recharge provider layer; successRate is 0–100. */
export interface ProviderStats {
  providerId: string;
  attempts: number;
  successes: number;
  successRate: number;
}

export interface AuditEntry {
  id: string;
  cmsUserId: string | null;
  cmsUserEmail: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
}

/** Phase C: payment gateways as /cms/payment-gateways returns them. Secrets are never included. */
export type PaymentGatewayName = "cashfree" | "razorpay" | "demo";

export interface PaymentGatewayView {
  name: PaymentGatewayName;
  displayName: string;
  isActive: boolean;
  isDefault: boolean;
  sortOrder: number;
  /** Switched on and able to run: new top-ups can use it. */
  running: boolean;
  /** Why it can't run whatever the switch says (credentials, demo rules). */
  unavailableReason: string | null;
  config: Record<string, unknown>;
  configInvalid: boolean;
  supportsPaymentMethods: boolean;
  updatedAt: string;
}

export interface GatewayConfigSchemaInfo {
  defaultConfig: Record<string, unknown>;
  limits: { minAmountPaise: number; maxAmountPaise: number };
  paymentMethods: string[];
  gatewaysWithPaymentMethods: PaymentGatewayName[];
  /** BO4: upper bound for settlement.delayDays. */
  settlementDelayMaxDays: number;
}

export interface ConfigIssue {
  path: string;
  message: string;
}

export interface ConfigValidation {
  valid: boolean;
  issues: ConfigIssue[];
}

export interface RechargeProviderView {
  code: string;
  displayName: string;
  isActive: boolean;
  priority: number;
  installed: boolean;
  takesNewOrders: boolean;
  stats: ProviderStats;
  updatedAt: string;
}

// ---- Back office (BO1) ----

/** Every amount from the back office is integer paise (recharge rupees are converted on the server). */
export type MoneyKind = "topup" | "recharge";
export type MoneyOutcome = "pending" | "success" | "failed" | "refunded" | "expired";
export type CustomerStatus = "active" | "inactive" | "suspended" | "pending_verification";
export type LedgerEntryType = "reserve" | "confirm" | "release" | "credit" | "adjustment";

export interface CursorPage<T> {
  items: T[];
  nextCursor: string | null;
}

/** A page of a long list, by number. */
export interface PageRequest {
  page: number;
  limit: number;
  /** `asOf` of page 1: later pages leave out rows added since. */
  asOf?: string;
}

export interface NumberedPage<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  /** More rows match than can be opened by page; `total` is that maximum. */
  totalCapped: boolean;
  asOf: string;
}

export interface SearchHit {
  kind: "customer" | "topup" | "recharge" | "ledger";
  id: string;
  userId: string | null;
  phone: string | null;
  matched: string;
}

export interface CustomerListItem {
  id: string;
  phone: string | null;
  name: string | null;
  status: CustomerStatus;
  balancePaise: number;
  heldPaise: number;
  createdAt: string;
}

export interface TransactionRow {
  kind: MoneyKind;
  id: string;
  userId: string;
  phone: string | null;
  amountPaise: number;
  status: string;
  outcome: MoneyOutcome;
  channel: string | null;
  reference: string | null;
  externalReference: string | null;
  target: string | null;
  operator: string | null;
  reviewReason: string | null;
  failureReason: string | null;
  createdAt: string;
}

export interface LedgerRow {
  id: string;
  walletId: string;
  userId: string;
  phone: string | null;
  type: LedgerEntryType;
  amountPaise: number;
  balanceAfterPaise: number;
  referenceId: string;
  notes: string | null;
  createdAt: string;
}

export interface CustomerDetail {
  id: string;
  phone: string | null;
  email: string | null;
  name: string | null;
  status: CustomerStatus;
  authMethod: string;
  createdAt: string;
  lastLogin: string | null;
  wallet: { id: string; balancePaise: number; heldPaise: number; availablePaise: number; status: string } | null;
  ledger: LedgerRow[];
  transactions: TransactionRow[];
  sessions: {
    id: string;
    platform: string;
    deviceName: string | null;
    appVersion: string | null;
    createdAt: string;
    lastUsedAt: string;
    expiresAt: string;
  }[];
  cmsActions: { id: string; action: string; byEmail: string | null; reason: string | null; createdAt: string }[];
}

export interface TopupDetail {
  id: string;
  referenceId: string;
  userId: string;
  phone: string | null;
  amountPaise: number;
  currency: string;
  gateway: string;
  gatewayOrderId: string | null;
  gatewayPaymentId: string | null;
  status: string;
  reviewReason: string | null;
  createdAt: string;
  updatedAt: string;
  webhookEvents: {
    id: string;
    eventId: string;
    status: string | null;
    gatewayPaymentId: string | null;
    receivedAt: string;
    processedAt: string | null;
  }[];
  ledger: LedgerRow[];
}

export interface RechargeDetail {
  id: string;
  userId: string;
  phone: string | null;
  serviceType: string;
  status: string;
  target: string;
  operator: string | null;
  amountPaise: number;
  providerId: string | null;
  providerReferenceId: string | null;
  transactionReference: string;
  failureReason: string | null;
  retryCount: number;
  providerRaw: unknown;
  metadata: unknown;
  createdAt: string;
  completedAt: string | null;
  nextRetryAt: string | null;
  ledger: LedgerRow[];
}

export interface TransactionFilters {
  kind?: MoneyKind;
  outcome?: MoneyOutcome;
  from?: string;
  to?: string;
  userId?: string;
  gateway?: PaymentGatewayName;
  provider?: string;
  minAmount?: number;
  maxAmount?: number;
  flaggedOnly?: boolean;
}

export interface LedgerFilters {
  from?: string;
  to?: string;
  userId?: string;
  type?: LedgerEntryType;
  reference?: string;
}

// ── Back office BO2: dashboard and daily report (all money in paise, days are IST dates) ──

export interface TopupFigures {
  count: number;
  success: number;
  /** Failed or expired. */
  failed: number;
  refunded: number;
  pending: number;
  successPaise: number;
  /** Percent, or null when nothing has finished. */
  successRate: number | null;
}

export interface RechargeFigures {
  count: number;
  success: number;
  failed: number;
  pending: number;
  successPaise: number;
  successRate: number | null;
}

export interface DayFigures {
  date: string;
  topups: TopupFigures;
  recharges: RechargeFigures;
  flaggedTopups: number;
  newUsers: number;
  activeUsers: number;
}

export interface Split {
  key: string;
  count: number;
  successCount: number;
  successPaise: number;
}

export interface SeriesPoint {
  date: string;
  topupSuccessPaise: number;
  rechargeSuccessPaise: number;
  topupSuccessRate: number | null;
  rechargeSuccessRate: number | null;
  owedPaise: number | null;
}

export interface DashboardWarning {
  code: string;
  severity: "error" | "warning" | "info";
  message: string;
}

export interface Dashboard {
  asOf: string;
  today: string;
  owed: { balancePaise: number; heldPaise: number; availablePaise: number };
  figures: {
    today: DayFigures;
    yesterday: DayFigures;
    sevenDayAverage: {
      topupCount: number;
      topupSuccessPaise: number;
      topupSuccessRate: number | null;
      rechargeCount: number;
      rechargeSuccessPaise: number;
      rechargeSuccessRate: number | null;
      newUsers: number;
      activeUsers: number;
    };
  };
  series: SeriesPoint[];
  splits: { days: number; gateways: Split[]; operators: Split[] };
  pending: {
    recharges: { under15m: number; under1h: number; under24h: number; older: number };
    rechargesOverHour: number;
    topups: number;
    topupsOverHour: number;
    flaggedWaiting: number;
  };
  /** Reward money given to customers. */
  rewards: { todayPaise: number; yesterdayPaise: number; sevenDaysPaise: number };
  /** BO4: no amounts here (every role sees the dashboard). */
  bankCheck: {
    daysNotChecked: number;
    last: { date: string; status: BankCheckStatus } | null;
    shortDays: string[];
  };
  warnings: DashboardWarning[];
}

export interface DailyReport {
  date: string;
  /** live: today so far; snapshot: frozen; computed: a past day with no snapshot, read from current records. */
  source: "live" | "snapshot" | "computed";
  figures: DayFigures;
  gateways: Split[];
  operators: Split[];
  owed: { balancePaise: number; heldPaise: number; capturedAt: string } | null;
  capturedAt: string | null;
  rebuiltAt: string | null;
  /** Reward money given to customers that day. */
  rewardsPaidPaise: number;
  /** BO4: a bank-checked day is locked: no rebuild. */
  bankChecked: boolean;
}

// ── Back office BO3: money actions with two-person approval, work queues, owner alerts ──

export type RechargeActionKind = "recharge_force_success" | "recharge_force_failed";
export type RewardAccountActionKind = "reward_account_fund" | "reward_account_withdraw";
export type MoneyActionKind = RechargeActionKind | RewardAccountActionKind;
export type MoneyActionStatus = "pending_approval" | "executed" | "rejected" | "cancelled" | "expired" | "failed";

export interface MoneyAction {
  id: string;
  kind: MoneyActionKind;
  targetType: string;
  targetId: string;
  amountPaise: number;
  reason: string;
  ticketRef: string | null;
  payload: { providerReferenceId?: string; bankReference?: string | null };
  makerId: string;
  makerEmail: string;
  checkerId: string | null;
  checkerEmail: string | null;
  status: MoneyActionStatus;
  decisionNote: string | null;
  result: { orderStatusBefore?: string; holdApplied?: boolean; freeAfterPaise?: number; error?: string } | null;
  createdAt: string;
  expiresAt: string;
  decidedAt: string | null;
}

export interface PendingRecharge {
  id: string;
  userId: string;
  phone: string | null;
  target: string;
  operator: string | null;
  amountPaise: number;
  status: string;
  providerId: string | null;
  providerReferenceId: string | null;
  parked: boolean;
  lastReason: string | null;
  retryCount: number;
  nextRetryAt: string | null;
  createdAt: string;
  ageMinutes: number;
  openRequestId: string | null;
  /** The server allows asking to settle it now (parked, or old enough that no provider call can still be running). */
  settleable: boolean;
}

export interface CheckStatusResult {
  answer: "success" | "failed" | "pending" | "unknown";
  message: string;
  status: string | null;
}

export interface FlaggedTopup {
  id: string;
  referenceId: string;
  userId: string;
  phone: string | null;
  amountPaise: number;
  gateway: string;
  status: string;
  reviewReason: string;
  createdAt: string;
  reviewedAt: string | null;
  reviewedByEmail: string | null;
  reviewNote: string | null;
}

/** Recharges refused because the plan's price was not the one the customer saw (M11.9). */
export interface PlanPriceAlert {
  id: string;
  planId: string;
  planName: string | null;
  operatorId: string;
  circleId: string;
  /** What the last refused customer saw. */
  shownPaise: number;
  /** The plan's price when it was refused. */
  chargedPricePaise: number;
  /** The plan's price now; null when the plan no longer exists. */
  livePricePaise: number | null;
  refusedCount: number;
  firstSeenAt: string;
  lastSeenAt: string;
  planState: "on_sale" | "hidden" | "withdrawn";
  reviewedAt: string | null;
  reviewedByEmail: string | null;
  reviewNote: string | null;
}

export interface OwnerAlert {
  id: string;
  kind: string;
  severity: "info" | "warning" | "error";
  entityType: string;
  entityId: string;
  summary: string;
  actorEmail: string | null;
  createdAt: string;
  seenAt: string | null;
}

// ── Back office BO4: daily bank check ──

export type BankCheckStatus = "ok" | "mismatch";

export interface BankCheck {
  date: string;
  bankClosingPaise: number;
  owedToUsersPaise: number;
  /** Company money kept for rewards; it must be in the bank too. */
  rewardAccountPaise: number;
  unsettledEstimatePaise: number;
  /** bank + unsettled − owed − rewards account; negative means the bank is short. */
  gapPaise: number;
  tolerancePaise: number;
  status: BankCheckStatus;
  note: string | null;
  explanation: string | null;
  enteredByEmail: string;
  checkedAt: string;
  correctedAt: string | null;
  correctedByEmail: string | null;
}

export interface BankCheckDay {
  date: string;
  checkable: boolean;
  reason: string | null;
  owed: { balancePaise: number; heldPaise: number; capturedAt: string | null } | null;
  topupsByGateway: Split[];
  topupSuccessPaise: number | null;
  rechargeSuccessPaise: number | null;
  /** Null on days from before the rewards account. */
  rewardAccountPaise: number | null;
  rewardsPaidPaise: number;
  unsettled: { totalPaise: number; byGateway: { gateway: string; delayDays: number; paise: number; count: number }[] };
  tolerancePaise: number;
  check: BankCheck | null;
}

export type BankCheckDayState = "ok" | "mismatch" | "not_checked" | "no_figure" | "no_snapshot";

export interface BankCheckHistory {
  days: { date: string; state: BankCheckDayState; gapPaise: number | null }[];
  daysNotChecked: number;
}
