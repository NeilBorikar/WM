export type UserRole = 'owner' | 'manager' | 'admin';
export type ExpensePlan = 'FREE' | 'PRO';
export type PaymentMode = 'cash' | 'upi' | 'bank' | 'credit' | 'cheque' | 'other';
export type PnLStatus = 'PROFIT' | 'LOSS' | 'BREAKEVEN';

export interface UserLocation {
  area: string | null;
  city: string | null;
}

export interface User {
  id: string;
  name: string;
  workshopName: string;
  phone: string;
  role: UserRole;
  location: UserLocation;
  ownerId: string | null;
  isActive: boolean;
  createdAt: string | null;
}

export interface Workspace {
  ownerId: string;
  plan: ExpensePlan;
  planExpiresAt: string | null;
  currency: string;
  defaultSeasonYear: number;
  seededCategoriesAt: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface AuthSessionPayload {
  token: string;
  user: User;
  owner: User;
  workspace: Workspace;
}

export interface TeamPayload {
  owner: User | null;
  managers: User[];
  totalMembers: number;
}

export interface CategoryStats {
  expenseCount: number;
  totalSpent: number;
  totalSpentPaise: number;
  lastExpenseDate: string | null;
}

export interface Category {
  id: string;
  ownerId: string;
  name: string;
  isDefault: boolean;
  isArchived: boolean;
  usageCount: number;
  lastUsedAt: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  stats?: CategoryStats;
}

export interface ExpenseActor {
  id: string;
  name: string;
  role: UserRole;
}

export interface Expense {
  id: string;
  ownerId: string;
  categoryId: string;
  categoryName: string;
  itemName: string;
  quantity: number | null;
  unit: string | null;
  amount: number;
  amountPaise: number;
  expenseDate: string;
  dateKey: string;
  seasonYear: number;
  paymentMode: PaymentMode;
  vendorName: string | null;
  notes: string | null;
  receiptUrl: string | null;
  addedBy: ExpenseActor;
  isDeleted: boolean;
  deletedAt: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface ExpenseSummary {
  totalSpent: number;
  totalSpentPaise: number;
  expenseCount: number;
  averageExpense: number;
}

export interface ExpenseDateLogGroup {
  date: string;
  totalSpent: number;
  totalSpentPaise: number;
  count: number;
  entries: Expense[];
}

export interface ExpenseListPayload {
  items: Expense[];
  summary: ExpenseSummary;
  dateLogs?: ExpenseDateLogGroup[];
}

export interface CategoryExpensesPayload {
  category: Category;
  summary: ExpenseSummary;
  dateLogs: ExpenseDateLogGroup[];
}

export interface TopCategoryItem {
  categoryId: string;
  categoryName: string;
  totalSpent: number;
  expenseCount: number;
  sharePct: number;
  lastExpenseDate: string | null;
}

export interface PnLSummary {
  currency: string;
  filters: {
    seasonYear: number | null;
    from: string | null;
    to: string | null;
  };
  expenses: {
    totalSpent: number;
    expenseCount: number;
  };
  revenueFromMandals: {
    totalReceived: number;
    paymentCount: number;
    totalBookedValue: number;
    totalPending: number;
    bookingCount: number;
  };
  cashflowPnL: {
    netAmount: number;
    status: PnLStatus;
    marginPct: number | null;
  };
  projectedSeasonPnL: {
    netAmount: number;
    status: PnLStatus;
    marginPct: number | null;
  };
  topCategories: TopCategoryItem[];
}

export interface CategoryBreakdownPayload {
  totalSpent: number;
  categoryCount: number;
  items: TopCategoryItem[];
}

export interface DailyTrendItem {
  date: string;
  spent: number;
  received: number;
  netCashflow: number;
  expenseCount: number;
  paymentCount: number;
}

export interface DailyTrendPayload {
  currency: string;
  days: number;
  timeline: DailyTrendItem[];
}

export interface YearlyComparisonItem {
  year: number;
  expenseCount: number;
  bookingCount: number;
  totalSpent: number;
  totalReceived: number;
  totalBookedValue: number;
  totalPending: number;
  cashNetProfitLoss: number;
  projectedProfitLoss: number;
}

export interface YearlyComparisonPayload {
  currency: string;
  years: YearlyComparisonItem[];
}

export interface MandalRevenueItem {
  bookingId: string;
  mandalId: string;
  ganpatiTitle: string;
  mandalName: string | null;
  area: string | null;
  city: string | null;
  year: number;
  murtiSize: string | null;
  finalPrice: number;
  totalPaid: number;
  remainingAmount: number;
  status: string;
  grade: string | null;
}

export interface HealthReadyPayload {
  status: string;
  databases: {
    expenseDb: string;
    bizfolioDb: string;
  };
  timestamp: string;
}
