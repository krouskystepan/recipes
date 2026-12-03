/** Shared recipe shape for detail UI and offline cache. */
export type RecipeDetailData = {
  id: string;
  title: string;
  photoPath: string | null;
  basePortions: number;
  portionLabel: string;
  notes: string;
  ingredients: Array<{
    id: string;
    amount: number | null;
    unit: string | null;
    name: string;
    scalable: boolean;
    sortOrder: number;
  }>;
  steps: Array<{ id: string; text: string; sortOrder: number }>;
  tags: Array<{ name: string; slug: string; id?: string }>;
  createdBy: { name: string };
  updatedBy: { name: string };
  createdAt: string;
  updatedAt: string;
};
