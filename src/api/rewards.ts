import { api } from "./client";
import { downloadCsv } from "./cms";
import type { NumberedPage, PageRequest } from "./types";

const data = <T>(p: Promise<{ data: T }>) => p.then((r) => r.data);

export interface Biller {
  id: string;
  providerCode: string;
  name: string;
  category: string;
  region: string | null;
  fields: { label: string }[];
  /** exact: bills are paid in full. range: the customer chooses the amount. */
  amountMode: "exact" | "range";
  /** The staff switch. */
  isActive: boolean;
  /** False once the provider no longer lists the company. */
  isOffered: boolean;
}

export const billersApi = {
  list: () => data(api.get<Biller[]>("/cms/billers")),
  setActive: (id: string, isActive: boolean) => data(api.patch<Biller>(`/cms/billers/${id}`, { isActive })),
};

export type RewardTrigger = "INVITE" | "FIRST_RECHARGE" | "FIRST_TOPUP";

/** All amounts are paise. */
export interface RewardPrize {
  id: string;
  kind: "cash" | "brand";
  amountPaise: number;
  title: string;
  brandName: string | null;
  brandLogoUrl: string | null;
  terms: string | null;
  redeemUrl: string | null;
  /** One code for everyone. */
  sharedCode: string | null;
  /** One code per winner, from the imported list. */
  usesUniqueCodes: boolean;
  /** Codes left, when every winner gets their own. */
  freeCodes: number | null;
  maxCards: number | null;
  issuedCount: number;
  validUntil: string | null;
  isActive: boolean;
}

export interface RewardCampaign {
  trigger: RewardTrigger;
  name: string;
  isActive: boolean;
  /** Invites: what the inviter gets for each friend. */
  amountPaise: number;
  /** The smallest payment that counts. */
  minAmountPaise: number;
  /** Invites: paid friends per inviter and month. */
  monthlyLimitPerUser: number;
  budgetPaise: number;
  /** Paid, or promised in cards that aren't scratched yet. */
  spentPaise: number;
  given: number;
  opened: number;
  /** Cards still to scratch, or invites not paid yet. */
  waiting: number;
  paidPaise: number;
  prizes: RewardPrize[];
}

export type CampaignPatch = Partial<
  Pick<RewardCampaign, "isActive" | "amountPaise" | "minAmountPaise" | "monthlyLimitPerUser" | "budgetPaise">
>;
export type PrizeInput = Partial<Omit<RewardPrize, "id" | "freeCodes" | "issuedCount">>;

/** The company money that pays for rewards. */
export interface RewardAccount {
  balancePaise: number;
  /** Cash on scratch cards that aren't opened yet. */
  reservedPaise: number;
  freePaise: number;
  lowBalancePaise: number;
  /** The most one customer can get per financial year. */
  yearlyLimitPaise: number;
  isLow: boolean;
  addedPaise: number;
  paidPaise: number;
  takenOutPaise: number;
}

export interface RewardAccountEntry {
  id: string;
  kind: "opening" | "funding" | "withdrawal" | "scratch_card" | "invite";
  /** Positive into the account, negative out of it. */
  amountPaise: number;
  balanceAfterPaise: number;
  sourceId: string;
  userId: string | null;
  phone: string | null;
  bankReference: string | null;
  note: string | null;
  createdAt: string;
}

/** One scratch card or invite of a customer. */
export interface CustomerReward {
  id: string;
  type: "card" | "invite";
  trigger: RewardTrigger;
  title: string;
  amountPaise: number;
  status: "ready" | "opened" | "waiting" | "earned" | "paid" | "not_paid" | "expired" | "refused";
  /** Why an invite wasn't paid. */
  reason: "monthly_limit" | "yearly_limit" | "phone_used" | "account_blocked" | "rewards_off" | "earlier_rules" | null;
  /** Why staff refused it. */
  note: string | null;
  createdAt: string;
  /** The last moment to scratch the card, or for the friend to pay. */
  expiresAt: string;
  settledAt: string | null;
}

export interface CustomerRewards {
  everPaise: number;
  thisYearPaise: number;
  unopenedPaise: number;
  yearlyLimitPaise: number;
  items: CustomerReward[];
}

export interface RewardReportFilters {
  /** India days, both included. */
  from: string;
  to: string;
  trigger?: RewardTrigger;
}

interface Amount {
  count: number;
  paise: number;
}

export interface RewardReport {
  paid: Amount & { users: number };
  byTrigger: (Amount & { trigger: RewardTrigger; users: number })[];
  waitingNow: { cards: Amount; invites: Amount };
  expired: Amount;
  refused: Amount;
  newCustomers: number;
  costPerNewCustomerPaise: number | null;
  paymentsPaise: number;
  /** Percent, two decimals. */
  shareOfPayments: number | null;
  topUsers: (Amount & { userId: string; phone: string | null })[];
}

export const rewardAccountApi = {
  overview: () => data(api.get<RewardAccount>("/cms/reward-account")),
  entries: (page: PageRequest) =>
    data(api.get<NumberedPage<RewardAccountEntry>>("/cms/reward-account/entries", { params: page })),
  update: (settings: Pick<RewardAccount, "lowBalancePaise" | "yearlyLimitPaise">) =>
    data(api.patch<RewardAccount>("/cms/reward-account", settings)),
};

export const rewardsApi = {
  report: (filters: RewardReportFilters) => data(api.get<RewardReport>("/cms/reports/rewards", { params: filters })),
  exportPaid: (filters: RewardReportFilters) => downloadCsv("/cms/reports/rewards/export", filters),
  ofCustomer: (customerId: string) => data(api.get<CustomerRewards>(`/cms/customers/${customerId}/rewards`)),
  /** Stops a reward that isn't paid yet. */
  refuse: (type: CustomerReward["type"], id: string, reason: string) =>
    data(api.post(`/cms/rewards/${type}s/${id}/refuse`, { reason })),
  overview: () => data(api.get<RewardCampaign[]>("/cms/rewards")),
  updateCampaign: (trigger: RewardTrigger, patch: CampaignPatch) =>
    data(api.patch<RewardCampaign>(`/cms/rewards/campaigns/${trigger}`, patch)),
  addPrize: (trigger: RewardTrigger, input: PrizeInput) =>
    data(api.post<RewardPrize>(`/cms/rewards/campaigns/${trigger}/prizes`, input)),
  updatePrize: (id: string, input: PrizeInput) => data(api.patch<RewardPrize>(`/cms/rewards/prizes/${id}`, input)),
  addCodes: (id: string, codes: string[]) =>
    data(api.post<{ added: number; skipped: number }>(`/cms/rewards/prizes/${id}/codes`, { codes })),
};
