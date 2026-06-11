export interface User {
  id: number;
  username: string;
}

export interface UserProfile {
  id: number;
  userId: number;
  profileName: string;
  avoid: string | null;
  cookTime: number | null;
  budget: number | null;
  updatedAt: string;
}

export interface RakutenRecipe {
  recipeId: string;
  recipeTitle: string;
  recipeUrl: string;
  foodImageUrl: string;
  recipeIndication: string;
  recipeCost: string;
  material: string[];
  categoryId?: string;
}

export interface RecommendRecipe {
  categoryId: string;
  recipeId: string;
  title: string;
  recipeUrl: string;
  imageUrl: string | null;
  indicationMin: number | null;
  recipeCost: number | null;
  materials: string[];
}

export interface PantryItem {
  id: number;
  name: string;
}

export interface SessionData {
  userId?: number;
  username?: string;
  isLoggedIn?: boolean;
}
