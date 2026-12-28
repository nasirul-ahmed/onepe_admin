import { api } from "./client";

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
  /** Chance compared with the other prizes. */
  weight: number;
  maxCards: number | null;
  issuedCount: number;
  validUntil: string | null;
  isActive: boolean;
}

export interface RewardCampaign {
  trigger: RewardTrigger;
  name: string;
  isActive: boolean;
  /** Invites: what the inviter gets for each new user. */
  amountPaise: number;
  /** Scratch cards: the smallest payment that earns one. */
  minAmountPaise: number;
  /** Invites: paid friends per inviter and month. */
  monthlyLimitPerUser: number;
  budgetPaise: number;
  /** Paid, or promised in cards that aren't scratched yet. */
  spentPaise: number;
  given: number;
  opened: number;
  paidPaise: number;
  prizes: RewardPrize[];
}

export type CampaignPatch = Partial<
  Pick<RewardCampaign, "isActive" | "amountPaise" | "minAmountPaise" | "monthlyLimitPerUser" | "budgetPaise">
>;
export type PrizeInput = Partial<Omit<RewardPrize, "id" | "freeCodes" | "issuedCount">>;

export const rewardsApi = {
  overview: () => data(api.get<RewardCampaign[]>("/cms/rewards")),
  updateCampaign: (trigger: RewardTrigger, patch: CampaignPatch) =>
    data(api.patch<RewardCampaign>(`/cms/rewards/campaigns/${trigger}`, patch)),
  addPrize: (trigger: RewardTrigger, input: PrizeInput) =>
    data(api.post<RewardPrize>(`/cms/rewards/campaigns/${trigger}/prizes`, input)),
  updatePrize: (id: string, input: PrizeInput) => data(api.patch<RewardPrize>(`/cms/rewards/prizes/${id}`, input)),
  addCodes: (id: string, codes: string[]) =>
    data(api.post<{ added: number; skipped: number }>(`/cms/rewards/prizes/${id}/codes`, { codes })),
};
