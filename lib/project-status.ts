import type { ProjectStatus } from "@/data/projects";
import type { TranslationKey } from "@/lib/i18n";
export function statusLabel(status: ProjectStatus, t: (key: TranslationKey) => string) {
  const labels: Record<ProjectStatus, TranslationKey> = { active: "communities.statusActive", pre_sale: "communities.statusPreSale", coming_soon: "communities.statusComing", completed: "communities.statusCompleted" };
  return t(labels[status]);
}
