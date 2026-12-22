import type { ComponentProps } from "react";
import type Ionicons from "@expo/vector-icons/Ionicons";

export type IconName = ComponentProps<typeof Ionicons>["name"];

/** Category / account icon ids (shared with the web app) → Ionicons. */
const MAP: Record<string, IconName> = {
  briefcase: "briefcase", laptop: "laptop", gift: "gift", "plus-circle": "add-circle", utensils: "restaurant",
  "shopping-cart": "cart", car: "car", "shopping-bag": "bag-handle", home: "home", zap: "flash",
  "heart-pulse": "pulse", film: "film", repeat: "repeat", "graduation-cap": "school", plane: "airplane",
  circle: "ellipse", wallet: "wallet", coffee: "cafe", tv: "tv", heart: "heart", dumbbell: "barbell", paw: "paw",
  baby: "happy", fuel: "speedometer", phone: "phone-portrait", wifi: "wifi", shirt: "shirt", landmark: "business",
  "piggy-bank": "cash", "credit-card": "card", banknote: "cash", "trending-up": "trending-up", receipt: "receipt",
  music: "musical-notes", book: "book", wrench: "construct", sparkles: "sparkles",
};

export const iconFor = (id?: string): IconName => (id && MAP[id]) || "ellipse";
export const ICON_CHOICES = Object.keys(MAP);

export const ACCOUNT_ICON: Record<string, IconName> = { bank: "business", savings: "cash", cash: "wallet", wallet: "phone-portrait", card: "card" };
