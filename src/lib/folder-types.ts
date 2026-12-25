export type FolderSummary = {
  id: string;
  name: string;
  icon: string;
  count: number;
  updatedAt: string;
};

export type FolderRecipeItem = {
  id: string;
  title: string;
  photoPath: string | null;
  updatedAt: string;
  isFavorite: boolean;
  tags: Array<{ id: string; name: string; slug: string }>;
  ingredientNames: string[];
};
