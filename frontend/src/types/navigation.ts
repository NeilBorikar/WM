import { NavigatorScreenParams } from '@react-navigation/native';
import { Category, Expense } from './domain';

export type AuthStackParamList = {
  Login: undefined;
  Register: { prefillPhone?: string } | undefined;
};

export type MainTabParamList = {
  DashboardTab: undefined;
  LedgerTab: undefined;
  CategoriesTab: undefined;
  AnalyticsTab: undefined;
  ProfileTab: undefined;
};

export type AppStackParamList = {
  MainTabs: NavigatorScreenParams<MainTabParamList>;
  AddEditExpense: {
    expense?: Expense;
    initialCategoryId?: string;
    initialCategoryName?: string;
    seasonYear?: number;
  };
  CategoryDetail: {
    category: Category;
    seasonYear?: number;
  };
};
