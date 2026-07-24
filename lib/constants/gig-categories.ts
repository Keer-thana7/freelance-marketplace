export const GIG_CATEGORIES = [
  { value: "design", label: "Design" },
  { value: "development", label: "Development" },
  { value: "writing", label: "Writing" },
  { value: "marketing", label: "Marketing" },
  { value: "video", label: "Video & Animation" },
  { value: "music", label: "Music & Audio" },
  { value: "business", label: "Business" },
  { value: "other", label: "Other" },
] as const;

export type GigCategory = (typeof GIG_CATEGORIES)[number]["value"];

export function getCategoryLabel(value: string): string {
  return GIG_CATEGORIES.find((c) => c.value === value)?.label ?? value;
}
