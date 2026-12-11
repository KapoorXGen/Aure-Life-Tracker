import type {
  FinanceAccount,
  FinanceData,
  FinanceTransaction,
  GoalContribution,
  PaymentType,
  UpcomingPayment,
} from "./types";

export const FINANCE_STORAGE_KEY_PREFIX = "aure-finance";

export const DEFAULT_CATEGORIES = [
  "Salary",
  "Other income",
  "Freelance",
  "Housing",
  "Groceries",
  "Transport",
  "Utilities",
  "Health",
  "Dining",
  "Lifestyle",
  "Bills",
  "Savings",
  "Investment contribution",
  "Other",
];

export const localDate = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export const localMonth = (date = new Date()) => localDate(date).slice(0, 7);

export const createId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export const emptyFinanceData = (): FinanceData => ({
  accounts: [
    { id: createId(), name: "Everyday", type: "bank", openingBalance: 0 },
  ],
  transactions: [],
  budgets: [],
  goals: [
    { id: createId(), name: "Plot Fund", targetAmount: 0, targetDate: "", monthlyTarget: 0, completed: false },
    { id: createId(), name: "Emergency Fund", targetAmount: 0, targetDate: "", monthlyTarget: 0, completed: false },
  ],
  contributions: [],
  payments: [],
  categories: [...DEFAULT_CATEGORIES],
});

export const addPersonalFinanceDefaults = (data: FinanceData): FinanceData => {
  if (data.starterDefaultsApplied) {
    return {
      ...data,
      payments: data.payments.map((payment) => ({
        ...payment,
        dueDate: payment.dueDate ?? "",
        paymentType: payment.paymentType ?? "bill",
      })),
    };
  }

  const accounts = [...data.accounts];
  if (accounts.length === 0) {
    accounts.push({ id: createId(), name: "Everyday", type: "bank", openingBalance: 0 });
  }
  const everyday = accounts.find((account) => account.name.toLowerCase() === "everyday") ?? accounts[0];
  const month = localMonth();
  const transactions = [...data.transactions];
  if (
    !transactions.some(
      (transaction) =>
        transaction.type === "income" &&
        transaction.category.toLowerCase() === "salary" &&
        transaction.date.startsWith(month),
    )
  ) {
    transactions.push({
      id: createId(),
      title: "Monthly salary",
      amount: 30000,
      type: "income",
      category: "Salary",
      accountId: everyday.id,
      date: localDate(),
      recurring: true,
    });
  }

  const goals = [...data.goals];
  const goalDefaults = [
    { name: "Plot Fund", targetAmount: 0, targetDate: "" },
    { name: "Emergency Fund", targetAmount: 0, targetDate: "" },
  ];
  for (const goal of goalDefaults) {
    if (!goals.some((item) => item.name.toLowerCase() === goal.name.toLowerCase())) {
      goals.push({
        id: createId(),
        ...goal,
        monthlyTarget: 0,
        completed: false,
      });
    }
  }

  const paymentDefaults: Array<{
    title: string;
    amount: number;
    category: string;
    paymentType: PaymentType;
  }> = [
    { title: "Bike EMI", amount: 3000, category: "EMI", paymentType: "emi" },
    { title: "Education EMI", amount: 1060, category: "EMI", paymentType: "emi" },
    { title: "Activa EMI", amount: 3000, category: "EMI", paymentType: "emi" },
    { title: "Rent", amount: 5800, category: "Housing", paymentType: "rent" },
    { title: "Electricity bill", amount: 0, category: "Utilities", paymentType: "variable" },
  ];
  const payments = data.payments.map((payment) => ({
    ...payment,
    dueDate: payment.dueDate ?? "",
    paymentType: payment.paymentType ?? "bill",
  }));
  for (const payment of paymentDefaults) {
    if (!payments.some((item) => item.title.toLowerCase() === payment.title.toLowerCase())) {
      const item: UpcomingPayment = {
        id: createId(),
        ...payment,
        dueDate: "",
        frequency: "monthly",
        accountId: everyday.id,
        reminder: true,
        paid: false,
        annualReview: payment.paymentType === "rent",
      };
      payments.push(item);
    }
  }

  return {
    ...data,
    accounts,
    transactions,
    goals,
    payments,
    starterDefaultsApplied: true,
    categories: Array.from(
      new Set([...data.categories, "EMI", "Housing", "Utilities"]),
    ),
  };
};

export const parseFinanceData = (raw: string): FinanceData => {
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== "object") {
    throw new Error("Saved Finance data has an invalid format.");
  }
  const value = parsed as Partial<FinanceData>;
  const arrays = [
    value.accounts,
    value.transactions,
    value.budgets,
    value.goals,
    value.contributions,
    value.payments,
    value.categories,
  ];
  if (!arrays.every(Array.isArray)) {
    throw new Error("Saved Finance data is incomplete. Export or clear it before continuing.");
  }

  return {
    accounts: value.accounts as FinanceAccount[],
    transactions: value.transactions as FinanceTransaction[],
    budgets: value.budgets as FinanceData["budgets"],
    goals: value.goals as FinanceData["goals"],
    contributions: value.contributions as GoalContribution[],
    payments: value.payments as FinanceData["payments"],
    categories: Array.from(
      new Set([...DEFAULT_CATEGORIES, ...(value.categories as string[])]),
    ),
    starterDefaultsApplied: value.starterDefaultsApplied === true,
  };
};

export const formatCurrency = (amount: number, compact = false) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
    notation: compact ? "compact" : "standard",
  }).format(Number.isFinite(amount) ? amount : 0);

export const accountBalance = (
  account: FinanceAccount,
  transactions: FinanceTransaction[],
  contributions: GoalContribution[],
) => {
  const transactionChange = transactions.reduce((total, transaction) => {
    if (transaction.accountId === account.id) {
      if (transaction.type === "income") return total + transaction.amount;
      if (transaction.type === "expense" || transaction.type === "transfer") {
        return total - transaction.amount;
      }
    }
    if (transaction.type === "transfer" && transaction.toAccountId === account.id) {
      return total + transaction.amount;
    }
    return total;
  }, 0);

  const contributionChange = contributions.reduce((total, contribution) => {
    if (contribution.accountId !== account.id) return total;
    return total + (contribution.direction === "add" ? -contribution.amount : contribution.amount);
  }, 0);

  return account.openingBalance + transactionChange + contributionChange;
};

export const goalSavedAmount = (goalId: string, contributions: GoalContribution[]) =>
  contributions.reduce((total, contribution) => {
    if (contribution.goalId !== goalId) return total;
    return total + (contribution.direction === "add" ? contribution.amount : -contribution.amount);
  }, 0);

export const transactionForMonth = (
  transactions: FinanceTransaction[],
  month: string,
) => transactions.filter((transaction) => transaction.date.slice(0, 7) === month);

export const monthTotals = (transactions: FinanceTransaction[]) => {
  const monthIncome = transactions
    .filter((transaction) => transaction.type === "income")
    .reduce((sum, transaction) => sum + transaction.amount, 0);
  const monthExpenses = transactions
    .filter(
      (transaction) =>
        transaction.type === "expense" &&
        transaction.category.toLowerCase() !== "investment contribution",
    )
    .reduce((sum, transaction) => sum + transaction.amount, 0);
  return {
    income: monthIncome,
    expenses: monthExpenses,
    net: monthIncome - monthExpenses,
    savingsRate: monthIncome > 0 ? ((monthIncome - monthExpenses) / monthIncome) * 100 : 0,
  };
};

export const comparePercent = (current: number, previous: number) => {
  if (previous === 0) return null;
  return ((current - previous) / Math.abs(previous)) * 100;
};

export const monthLabel = (month: string, short = true) => {
  const date = new Date(`${month}-01T12:00:00`);
  return date.toLocaleDateString("en-IN", {
    month: short ? "short" : "long",
    year: "numeric",
  });
};

export const shiftMonth = (month: string, offset: number) => {
  const [year, value] = month.split("-").map(Number);
  const date = new Date(year, value - 1 + offset, 1, 12);
  return localMonth(date);
};

export const netGoalReserve = (contributions: GoalContribution[]) =>
  contributions.reduce(
    (total, contribution) =>
      total + (contribution.direction === "add" ? contribution.amount : -contribution.amount),
    0,
  );
