import type { ServiceScreen } from "../api/types";

/** The app's built-in screens. A new one needs an app release, so it can't be typed in here. */
export const SERVICE_SCREENS: { value: ServiceScreen; label: string }[] = [
  { value: "bill_payment", label: "Bill payment (company, bill, pay)" },
  { value: "mobile_recharge", label: "Mobile recharge (number, plan, pay)" },
];

/** Headings on the app's Services page. */
export const SERVICE_CATEGORIES = [
  { value: "recharge", label: "Recharges" },
  { value: "bill", label: "Bills" },
  { value: "finance", label: "Finance" },
  { value: "insurance", label: "Insurance" },
  { value: "education", label: "Education" },
];

/** Icons the app has. Keep in step with ICONS in `onepe_fe_v2/src/components/ServiceIcon.tsx`. */
export const SERVICE_ICONS = [
  "smartphone",
  "tv",
  "lightbulb",
  "droplets",
  "flame",
  "car",
  "credit-card",
  "shield",
  "graduation-cap",
  "house",
  "hand-coins",
  "router",
  "phone",
  "receipt",
  "banknote",
  "landmark",
  "building",
  "heart-pulse",
  "bus",
  "train",
  "plane",
  "ticket",
  "shopping-bag",
  "gift",
];
