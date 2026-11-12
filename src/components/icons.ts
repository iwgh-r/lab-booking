// content.ts 의 kinds[].icon 이름 → lucide 아이콘. 이모지 대신 쓴다.
import { Briefcase, Car, FileText, GraduationCap, Laptop, Receipt, ShoppingCart, TrainFront, TreePalm, type LucideIcon } from "lucide-react";

export const kindIcons: Record<string, LucideIcon> = {
  palm: TreePalm, cart: ShoppingCart, train: TrainFront, receipt: Receipt, car: Car, laptop: Laptop, study: GraduationCap, work: Briefcase,
};
export const kindIcon = (name?: string): LucideIcon => (name && kindIcons[name]) || FileText;
