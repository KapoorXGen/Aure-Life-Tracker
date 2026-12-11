export type AccountType =
  | "bank"
  | "cash"
  | "wallet"
  | "savings"
  | "credit-card";

export type TransactionType = "income" | "expense" | "transfer";

export interface FinanceAccount {
  id: string;
  name: string;
  type: AccountType;
  openingBalance: number;
}

export interface FinanceTransaction {
  id: string;
  title: string;
  amount: number;
  type: TransactionType;
  category: string;
  accountId: string;
  toAccountId?: string;
  date: string;
  notes?: string;
  recurring: boolean;
}

export interface SpendingBudget {
  id: string;
  category: string;
  amount: number;
  month: string;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  targetDate: string;
  monthlyTarget: number;
  completed: boolean;
}

export interface GoalContribution {
  id: string;
  goalId: string;
  accountId: string;
  amount: number;
  date: string;
  direction: "add" | "withdraw";
}

export type PaymentFrequency =
  | "once"
  | "weekly"
  | "monthly"
  | "quarterly"
  | "yearly";

export type PaymentType =
  | "emi"
  | "rent"
  | "variable"
  | "subscription"
  | "bill"
  | "other";

export interface UpcomingPayment {
  id: string;
  title: string;
  amount: number;
  dueDate: string;
  frequency: PaymentFrequency;
  accountId: string;
  category: string;
  paymentType: PaymentType;
  reminder: boolean;
  paid: boolean;
  transactionId?: string;
  remainingBalance?: number;
  remainingInstallments?: number;
  annualReview?: boolean;
}

export interface FinanceData {
  accounts: FinanceAccount[];
  transactions: FinanceTransaction[];
  budgets: SpendingBudget[];
  goals: SavingsGoal[];
  contributions: GoalContribution[];
  payments: UpcomingPayment[];
  categories: string[];
  starterDefaultsApplied?: boolean;
}
