"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  CalendarDays,
  Check,
  ChevronDown,
  CircleAlert,
  CreditCard,
  Download,
  Landmark,
  Pencil,
  Plus,
  Search,
  Shield,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import gsap from "gsap";
import { Flip } from "gsap/Flip";

import { useCurrentUser } from "@/components/dashboard/CurrentUserContext";
import styles from "./page.module.css";
import type {
  AccountType,
  FinanceAccount,
  FinanceData,
  FinanceTransaction,
  GoalContribution,
  PaymentFrequency,
  PaymentType,
  SavingsGoal,
  SpendingBudget,
  TransactionType,
  UpcomingPayment,
} from "./types";
import {
  accountBalance,
  addPersonalFinanceDefaults,
  comparePercent,
  createId,
  emptyFinanceData,
  FINANCE_STORAGE_KEY_PREFIX,
  formatCurrency,
  goalSavedAmount,
  localDate,
  localMonth,
  monthLabel,
  monthTotals,
  netGoalReserve,
  parseFinanceData,
  shiftMonth,
  transactionForMonth,
} from "./utils";

gsap.registerPlugin(Flip);

type Section =
  | "Overview"
  | "Transactions"
  | "Budgets & Savings"
  | "Accounts"
  | "Payments"
  | "Analytics";
type EditorKind =
  | "transaction"
  | "account"
  | "budget"
  | "goal"
  | "contribution"
  | "payment"
  | null;
type Draft = Record<string, string>;
type FieldOption = { value: string; label: string };
type FieldSpec = {
  name: string;
  label: string;
  type?: "text" | "number" | "date" | "month" | "select" | "textarea" | "checkbox";
  options?: FieldOption[];
  placeholder?: string;
  min?: string;
  step?: string;
  required?: boolean;
};

const SECTIONS: Section[] = [
  "Overview",
  "Transactions",
  "Budgets & Savings",
  "Accounts",
  "Payments",
  "Analytics",
];
const ACCOUNT_TYPES: { value: AccountType; label: string }[] = [
  { value: "bank", label: "Bank account" },
  { value: "cash", label: "Cash" },
  { value: "wallet", label: "Digital wallet" },
  { value: "savings", label: "Savings account" },
  { value: "credit-card", label: "Credit card" },
];
const TRANSACTION_TYPES: { value: TransactionType; label: string }[] = [
  { value: "income", label: "Income" },
  { value: "expense", label: "Expense" },
  { value: "transfer", label: "Transfer" },
];
const PAYMENT_FREQUENCIES: { value: PaymentFrequency; label: string }[] = [
  { value: "once", label: "One time" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "quarterly", label: "Quarterly" },
  { value: "yearly", label: "Yearly" },
];
const uid = createId;

const percentLabel = (value: number | null) => {
  if (value === null || !Number.isFinite(value)) return "—";
  return `${value > 0 ? "+" : ""}${value.toFixed(1)}%`;
};

const dateLabel = (date: string) =>
  new Date(`${date}T12:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

const emptyDraft: Draft = {};

const FinancePage = () => {
  const user = useCurrentUser();
  const storageKey = `${FINANCE_STORAGE_KEY_PREFIX}:${user?.id ?? "unavailable"}`;
  const [data, setData] = useState<FinanceData>(emptyFinanceData);
  const [loadedStorageKey, setLoadedStorageKey] = useState<string | null>(null);
  const [canPersist, setCanPersist] = useState(false);
  const [storageError, setStorageError] = useState("");
  const [section, setSection] = useState<Section>("Overview");
  const [selectedMonth, setSelectedMonth] = useState(localMonth);
  const [analyticsPeriod, setAnalyticsPeriod] = useState<"weekly" | "monthly" | "yearly">("monthly");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("");
  const [sortBy, setSortBy] = useState<"date" | "amount">("date");
  const [editor, setEditor] = useState<{ kind: EditorKind; id?: string }>({ kind: null });
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [notice, setNotice] = useState("");
  const paymentGridRef = useRef<HTMLDivElement | null>(null);
  const paymentFlipStateRef = useRef<ReturnType<typeof Flip.getState> | null>(null);

  useLayoutEffect(() => {
    if (!paymentFlipStateRef.current) return;
    const animation = Flip.from(paymentFlipStateRef.current, {
        duration: 0.32,
        ease: "power2.out",
        fade: true,
      });
    paymentFlipStateRef.current = null;
    return () => {
      animation.kill();
    };
  }, [data.payments]);

  useEffect(() => {
    if (!user?.id) return;
    const timer = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(storageKey);
        setData(
          addPersonalFinanceDefaults(
            saved === null ? emptyFinanceData() : parseFinanceData(saved),
          ),
        );
        setCanPersist(true);
        setStorageError("");
      } catch (error) {
        setCanPersist(false);
        setStorageError(
          error instanceof Error
            ? `Unable to load Finance data: ${error.message}`
            : "Unable to load saved Finance data.",
        );
      } finally {
        setLoadedStorageKey(storageKey);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [storageKey, user?.id]);

  useEffect(() => {
    if (!canPersist || loadedStorageKey !== storageKey) return;
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(data));
        setStorageError("");
      } catch (error) {
        setStorageError(
          error instanceof Error
            ? `Unable to save Finance data: ${error.message}`
            : "Unable to save Finance data.",
        );
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [canPersist, data, loadedStorageKey, storageKey]);

  const selectedTransactions = useMemo(
    () => transactionForMonth(data.transactions, selectedMonth),
    [data.transactions, selectedMonth],
  );
  const totals = useMemo(() => monthTotals(selectedTransactions), [selectedTransactions]);
  const previousTotals = useMemo(
    () => monthTotals(transactionForMonth(data.transactions, shiftMonth(selectedMonth, -1))),
    [data.transactions, selectedMonth],
  );
  const accountTotal = data.accounts.reduce(
    (sum, account) => sum + accountBalance(account, data.transactions, data.contributions),
    0,
  );
  const reserved = netGoalReserve(data.contributions);
  const availableBalance = accountTotal + reserved;

  const getAccountName = (id: string) =>
    data.accounts.find((account) => account.id === id)?.name ?? "Removed account";

  const spendingByCategory = (month: string) =>
    transactionForMonth(data.transactions, month)
      .filter(
        (transaction) =>
          transaction.type === "expense" &&
          transaction.category.toLowerCase() !== "investment contribution",
      )
      .reduce<Record<string, number>>((summary, transaction) => {
        summary[transaction.category] = (summary[transaction.category] ?? 0) + transaction.amount;
        return summary;
      }, {});

  const activeBudgets = data.budgets.filter((budget) => budget.month === selectedMonth);
  const activeBudgetTotal = activeBudgets.reduce((sum, budget) => sum + budget.amount, 0);
  const activeBudgetSpent = activeBudgets.reduce(
    (sum, budget) => sum + (spendingByCategory(selectedMonth)[budget.category] ?? 0),
    0,
  );
  const budgetPercent = activeBudgetTotal > 0 ? (activeBudgetSpent / activeBudgetTotal) * 100 : 0;
  const sortedTransactions = [...data.transactions]
    .filter((transaction) => {
      const query = search.trim().toLowerCase();
      const matchesSearch =
        !query ||
        [transaction.title, transaction.category, transaction.notes ?? "", getAccountName(transaction.accountId)]
          .some((value) => value.toLowerCase().includes(query));
      const matchesType = typeFilter === "all" || transaction.type === typeFilter;
      const matchesCategory =
        categoryFilter === "all" || transaction.category === categoryFilter;
      const matchesDate = !dateFilter || transaction.date.startsWith(dateFilter);
      return matchesSearch && matchesType && matchesCategory && matchesDate;
    })
    .sort((a, b) =>
      sortBy === "amount"
        ? b.amount - a.amount
        : b.date.localeCompare(a.date),
    );

  const openEditor = (kind: Exclude<EditorKind, null>, item?: object) => {
    const selected = item as Record<string, unknown> | undefined;
    const initial: Draft = {};
    if (selected) {
      Object.entries(selected).forEach(([key, value]) => {
        if (value !== undefined && value !== null) initial[key] = String(value);
      });
      if (kind === "payment") initial.reminder = String(Boolean(selected.reminder));
      if (kind === "transaction") initial.recurring = String(Boolean(selected.recurring));
      if (kind === "goal") initial.completed = String(Boolean(selected.completed));
      if (
        kind === "transaction" &&
        selected.type === "transfer" &&
        !selected.toAccountId &&
        selected.category === "Investment contribution"
      ) {
        initial.toAccountId = "investments";
      }
    } else {
      const today = localDate();
      if (kind === "transaction") {
        Object.assign(initial, {
          type: "expense",
          accountId: data.accounts[0]?.id ?? "",
          category: "Other",
          date: today,
          recurring: "false",
        });
      } else if (kind === "account") {
        Object.assign(initial, { type: "bank", openingBalance: "0" });
      } else if (kind === "budget") {
        Object.assign(initial, { month: selectedMonth, category: "Groceries" });
      } else if (kind === "goal") {
        Object.assign(initial, { targetDate: "", monthlyTarget: "0" });
      } else if (kind === "contribution") {
        Object.assign(initial, {
          goalId: data.goals.find((goal) => !goal.completed)?.id ?? "",
          accountId: data.accounts[0]?.id ?? "",
          direction: "add",
          date: today,
        });
      } else if (kind === "payment") {
        Object.assign(initial, {
          dueDate: today,
          frequency: "monthly",
          accountId: data.accounts[0]?.id ?? "",
          category: "Bills",
          paymentType: "bill",
          reminder: "true",
          annualReview: "false",
        });
      }
    }
    if (kind === "payment" && !initial.paymentType) initial.paymentType = "bill";
    if (kind === "payment" && initial.annualReview === undefined) {
      initial.annualReview = String(selected?.annualReview === true);
    }
    setDraft(initial);
    setFormError("");
    setEditor({
      kind,
      id: selected?.id === undefined ? undefined : String(selected.id),
    });
  };

  const closeEditor = () => {
    setEditor({ kind: null });
    setDraft(emptyDraft);
    setFormError("");
  };

  const setField = (name: string, value: string) =>
    setDraft((current) => ({ ...current, [name]: value }));

  const selectSection = (nextSection: Section) => {
    if (nextSection === section) return;
    setSection(nextSection);
  };

  const numberValue = (name: string) => Number(draft[name]);
  const requireText = (name: string, label: string) => {
    if (!draft[name]?.trim()) throw new Error(`${label} is required.`);
  };
  const requireAmount = (name = "amount") => {
    const amount = numberValue(name);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error("Enter an amount greater than zero.");
    }
    return amount;
  };

  const saveEditor = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (savingRef.current || !editor.kind) return;
    savingRef.current = true;
    setSaving(true);
    setFormError("");
    try {
      if (editor.kind === "transaction") {
        requireText("title", "Transaction title");
        requireText("accountId", "Account");
        requireText("date", "Date");
        const amount = requireAmount();
        const type = draft.type as TransactionType;
        if (!TRANSACTION_TYPES.some((option) => option.value === type)) {
          throw new Error("Choose a valid transaction type.");
        }
        const toAccountId = draft.toAccountId === "investments" ? undefined : draft.toAccountId;
        if (type === "transfer" && (!draft.toAccountId || draft.toAccountId === draft.accountId)) {
          throw new Error("Choose a different destination account or Investments.");
        }
        const transaction: FinanceTransaction = {
          id: editor.id ?? uid(),
          title: draft.title.trim(),
          amount,
          type,
          category: type === "transfer" && draft.toAccountId === "investments"
            ? "Investment contribution"
            : draft.category.trim() || "Other",
          accountId: draft.accountId,
          toAccountId: type === "transfer" ? toAccountId : undefined,
          date: draft.date,
          notes: draft.notes?.trim() || undefined,
          recurring: type !== "transfer" && draft.recurring === "true",
        };
        const linkedPayment = data.payments.some(
          (payment) => payment.transactionId === editor.id,
        );
        if (editor.id && linkedPayment) {
          throw new Error("This transaction is linked to a paid payment. Edit that payment instead.");
        }
        setData((current) => ({
          ...current,
          transactions: editor.id
            ? current.transactions.map((item) => item.id === editor.id ? transaction : item)
            : [transaction, ...current.transactions],
          categories: current.categories.includes(transaction.category)
            ? current.categories
            : [...current.categories, transaction.category],
        }));
      } else if (editor.kind === "account") {
        requireText("name", "Account name");
        const openingBalance = Number(draft.openingBalance);
        if (!Number.isFinite(openingBalance)) throw new Error("Enter a valid opening balance.");
        const account: FinanceAccount = {
          id: editor.id ?? uid(),
          name: draft.name.trim(),
          type: draft.type as AccountType,
          openingBalance,
        };
        setData((current) => ({
          ...current,
          accounts: editor.id
            ? current.accounts.map((item) => item.id === editor.id ? account : item)
            : [...current.accounts, account],
        }));
      } else if (editor.kind === "budget") {
        requireText("category", "Category");
        requireText("month", "Budget month");
        const amount = requireAmount();
        const budget: SpendingBudget = {
          id: editor.id ?? uid(),
          category: draft.category.trim(),
          amount,
          month: draft.month,
        };
        if (data.budgets.some(
          (item) =>
            item.id !== budget.id &&
            item.month === budget.month &&
            item.category.toLowerCase() === budget.category.toLowerCase(),
        )) {
          throw new Error("A budget already exists for this category and month.");
        }
        setData((current) => ({
          ...current,
          budgets: editor.id
            ? current.budgets.map((item) => item.id === editor.id ? budget : item)
            : [...current.budgets, budget],
          categories: current.categories.includes(budget.category)
            ? current.categories
            : [...current.categories, budget.category],
        }));
      } else if (editor.kind === "goal") {
        requireText("name", "Goal name");
        const targetAmount = draft.targetAmount ? Number(draft.targetAmount) : 0;
        if (!Number.isFinite(targetAmount) || targetAmount < 0 || (!editor.id && targetAmount === 0)) {
          throw new Error("Enter a target amount greater than zero.");
        }
        if (targetAmount > 0) requireText("targetDate", "Target date");
        const monthlyTarget = draft.monthlyTarget ? Number(draft.monthlyTarget) : 0;
        if (!Number.isFinite(monthlyTarget) || monthlyTarget < 0) {
          throw new Error("Monthly contribution target cannot be negative.");
        }
        const goal: SavingsGoal = {
          id: editor.id ?? uid(),
          name: draft.name.trim(),
          targetAmount,
          targetDate: draft.targetDate,
          monthlyTarget,
          completed:
            draft.completed === "true" ||
            (targetAmount > 0 &&
              goalSavedAmount(editor.id ?? "", data.contributions) >= targetAmount),
        };
        setData((current) => ({
          ...current,
          goals: editor.id
            ? current.goals.map((item) => item.id === editor.id ? goal : item)
            : [...current.goals, goal],
        }));
      } else if (editor.kind === "contribution") {
        requireText("goalId", "Savings goal");
        requireText("accountId", "Account");
        requireText("date", "Date");
        const amount = requireAmount();
        const goal = data.goals.find((item) => item.id === draft.goalId);
        if (!goal) throw new Error("Choose a savings goal.");
        const saved = goalSavedAmount(goal.id, data.contributions);
        if (draft.direction === "withdraw" && amount > saved) {
          throw new Error("You cannot withdraw more than the goal's saved amount.");
        }
        const selectedAccount = data.accounts.find((account) => account.id === draft.accountId);
        if (!selectedAccount) throw new Error("Choose an available account.");
        const available = accountBalance(selectedAccount, data.transactions, data.contributions);
        if (draft.direction === "add" && amount > available) {
          throw new Error("This contribution is greater than the selected account balance.");
        }
        const contribution: GoalContribution = {
          id: uid(),
          goalId: goal.id,
          accountId: draft.accountId,
          amount,
          date: draft.date,
          direction: draft.direction === "withdraw" ? "withdraw" : "add",
        };
        setData((current) => ({
          ...current,
          contributions: [contribution, ...current.contributions],
          goals: current.goals.map((item) =>
            item.id === goal.id
              ? {
                  ...item,
                          completed:
                            item.targetAmount > 0 &&
                            (draft.direction === "add" ? saved + amount : saved - amount) >=
                              item.targetAmount,
                }
              : item,
          ),
        }));
      } else if (editor.kind === "payment") {
        requireText("title", "Payment name");
        requireText("accountId", "Account");
        if (!data.accounts.some((account) => account.id === draft.accountId)) {
          throw new Error("Choose an available account.");
        }
        const paymentType = draft.paymentType as PaymentType;
        if (!["emi", "rent", "variable", "subscription", "bill", "other"].includes(paymentType)) {
          throw new Error("Choose a valid payment type.");
        }
        const amount = paymentType === "variable" ? Number(draft.amount || 0) : requireAmount();
        if (!Number.isFinite(amount) || amount < 0 || (paymentType !== "variable" && amount === 0)) {
          throw new Error("Enter a valid payment amount.");
        }
        const remainingBalance = draft.remainingBalance === "" || draft.remainingBalance === undefined
          ? undefined
          : Number(draft.remainingBalance);
        const remainingInstallments = draft.remainingInstallments === "" || draft.remainingInstallments === undefined
          ? undefined
          : Number(draft.remainingInstallments);
        if (remainingBalance !== undefined && (!Number.isFinite(remainingBalance) || remainingBalance < 0)) {
          throw new Error("Remaining loan balance cannot be negative.");
        }
        if (
          remainingInstallments !== undefined &&
          (!Number.isInteger(remainingInstallments) || remainingInstallments < 1)
        ) {
          throw new Error("Remaining duration must be a positive number of installments.");
        }
        if (data.payments.find((item) => item.id === editor.id)?.paid && amount === 0) {
          throw new Error("A paid payment must have an amount greater than zero.");
        }
        const payment: UpcomingPayment = {
          id: editor.id ?? uid(),
          title: draft.title.trim(),
          amount,
          dueDate: draft.dueDate || "",
          frequency: draft.frequency as PaymentFrequency,
          accountId: draft.accountId,
          category: draft.category.trim() || "Bills",
          paymentType,
          reminder: draft.reminder === "true",
          paid: data.payments.find((item) => item.id === editor.id)?.paid ?? false,
          transactionId: data.payments.find((item) => item.id === editor.id)?.transactionId,
          remainingBalance: paymentType === "emi" ? remainingBalance : undefined,
          remainingInstallments: paymentType === "emi" ? remainingInstallments : undefined,
          annualReview: paymentType === "rent" && draft.annualReview === "true",
        };
        setData((current) => ({
          ...current,
          payments: editor.id
            ? current.payments.map((item) => item.id === editor.id ? payment : item)
            : [...current.payments, payment],
          transactions: payment.transactionId
            ? current.transactions.map((transaction) =>
                transaction.id === payment.transactionId
                  ? {
                      ...transaction,
                      title: payment.title,
                      amount: payment.amount,
                      category: payment.category,
                      accountId: payment.accountId,
                      recurring: payment.frequency !== "once",
                    }
                  : transaction,
              )
            : current.transactions,
          categories: current.categories.includes(payment.category)
            ? current.categories
            : [...current.categories, payment.category],
        }));
      }
      setNotice("Finance record saved.");
      closeEditor();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Unable to save this record.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const removeTransaction = (transaction: FinanceTransaction) => {
    if (data.payments.some((payment) => payment.transactionId === transaction.id)) {
      setNotice("Edit the linked payment to manage this transaction.");
      return;
    }
    if (!window.confirm(`Delete "${transaction.title}"?`)) return;
    setData((current) => ({
      ...current,
      transactions: current.transactions.filter((item) => item.id !== transaction.id),
    }));
  };

  const removeAccount = (account: FinanceAccount) => {
    const inUse =
      data.transactions.some(
        (transaction) =>
          transaction.accountId === account.id || transaction.toAccountId === account.id,
      ) ||
      data.contributions.some((contribution) => contribution.accountId === account.id) ||
      data.payments.some((payment) => payment.accountId === account.id);
    if (inUse) {
      setNotice("This account is linked to Finance history. Remove or update those records first.");
      return;
    }
    if (!window.confirm(`Delete the ${account.name} account?`)) return;
    setData((current) => ({
      ...current,
      accounts: current.accounts.filter((item) => item.id !== account.id),
    }));
  };

  const removeGoal = (goal: SavingsGoal) => {
    if (!window.confirm(`Delete "${goal.name}" and release its reserved balance?`)) return;
    setData((current) => ({
      ...current,
      goals: current.goals.filter((item) => item.id !== goal.id),
      contributions: current.contributions.filter((item) => item.goalId !== goal.id),
    }));
  };

  const removePayment = (payment: UpcomingPayment) => {
    if (!window.confirm(`Delete "${payment.title}"?`)) return;
    setData((current) => ({
      ...current,
      payments: current.payments.filter((item) => item.id !== payment.id),
    }));
  };

  const markPaymentPaid = (payment: UpcomingPayment) => {
    if (payment.paid || payment.transactionId) return;
    if (payment.amount <= 0) {
      setNotice("Enter the variable bill amount before marking it paid.");
      openEditor("payment", payment);
      return;
    }
    if (paymentGridRef.current) {
      paymentFlipStateRef.current = Flip.getState(
        paymentGridRef.current.querySelectorAll("[data-flip-id]"),
      );
    }
    const transaction: FinanceTransaction = {
      id: uid(),
      title: payment.title,
      amount: payment.amount,
      type: "expense",
      category: payment.category,
      accountId: payment.accountId,
      date: localDate(),
      recurring: payment.frequency !== "once",
    };
    setData((current) => {
      const latest = current.payments.find((item) => item.id === payment.id);
      if (!latest || latest.paid || latest.transactionId) return current;
      const nextDue = latest.dueDate
        ? new Date(`${latest.dueDate}T12:00:00`)
        : new Date(`${localDate()}T12:00:00`);
      if (latest.frequency !== "once") {
        const today = new Date(`${localDate()}T12:00:00`);
        if (nextDue < today) nextDue.setTime(today.getTime());
        if (latest.frequency === "weekly") nextDue.setDate(nextDue.getDate() + 7);
        if (latest.frequency === "monthly") nextDue.setMonth(nextDue.getMonth() + 1);
        if (latest.frequency === "quarterly") nextDue.setMonth(nextDue.getMonth() + 3);
        if (latest.frequency === "yearly") nextDue.setFullYear(nextDue.getFullYear() + 1);
      }
      const lastKnownEmi = latest.paymentType === "emi" && latest.remainingInstallments === 1;
      const nextPayment: UpcomingPayment | null = latest.frequency === "once" || lastKnownEmi
        ? null
        : {
            ...latest,
            id: uid(),
            dueDate: localDate(nextDue),
            amount: latest.paymentType === "variable" ? 0 : latest.amount,
            remainingInstallments:
              latest.paymentType === "emi" && latest.remainingInstallments !== undefined
                ? latest.remainingInstallments - 1
                : latest.remainingInstallments,
            paid: false,
            transactionId: undefined,
          };
      return {
        ...current,
        transactions: [transaction, ...current.transactions],
        payments: current.payments.map((item) =>
          item.id === payment.id
            ? { ...item, paid: true, transactionId: transaction.id }
            : item,
        ).concat(nextPayment ? [nextPayment] : []),
      };
    });
  };

  const toggleGoalComplete = (goal: SavingsGoal) => {
    setData((current) => ({
      ...current,
      goals: current.goals.map((item) =>
        item.id === goal.id ? { ...item, completed: !item.completed } : item,
      ),
    }));
  };

  const deleteBudget = (budget: SpendingBudget) => {
    if (!window.confirm(`Delete the ${budget.category} budget for ${monthLabel(budget.month)}?`)) return;
    setData((current) => ({
      ...current,
      budgets: current.budgets.filter((item) => item.id !== budget.id),
    }));
  };

  const exportCsv = () => {
    const quote = (value: string | number) => `"${String(value).replaceAll('"', '""')}"`;
    const rows = [
      ["Date", "Title", "Type", "Category", "Account", "Destination", "Amount", "Notes"],
      ...sortedTransactions.map((transaction) => [
        transaction.date,
        transaction.title,
        transaction.type,
        transaction.category,
        getAccountName(transaction.accountId),
        transaction.toAccountId ? getAccountName(transaction.toAccountId) : "",
        transaction.amount.toFixed(2),
        transaction.notes ?? "",
      ]),
    ];
    const csv = rows.map((row) => row.map(quote).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `aure-transactions-${localDate()}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const cashFlowMonths = Array.from({ length: 6 }, (_, index) =>
    shiftMonth(selectedMonth, index - 5),
  ).map((month) => ({ month, ...monthTotals(transactionForMonth(data.transactions, month)) }));
  const chartMax = Math.max(1, ...cashFlowMonths.flatMap((item) => [item.income, item.expenses]));
  const chartPoints = cashFlowMonths
    .map((item, index) => {
      const x = cashFlowMonths.length === 1 ? 300 : (index / (cashFlowMonths.length - 1)) * 560 + 20;
      const y = 160 - ((item.net + chartMax) / (chartMax * 2)) * 128;
      return `${x},${Math.max(14, Math.min(174, y))}`;
    })
    .join(" ");

  const currentGoalTotal = data.goals.reduce(
    (sum, goal) => sum + goalSavedAmount(goal.id, data.contributions),
    0,
  );
  const balanceTrend = (() => {
    const today = new Date(`${localDate()}T12:00:00`);
    const changes = new Map<string, number>();
    for (const transaction of data.transactions) {
      if (transaction.date > localDate()) continue;
      const change = transaction.type === "income"
        ? transaction.amount
        : transaction.type === "expense" || (transaction.type === "transfer" && !transaction.toAccountId)
          ? -transaction.amount
          : 0;
      changes.set(transaction.date, (changes.get(transaction.date) ?? 0) + change);
    }
    let balance = availableBalance;
    const points = Array.from({ length: 30 }, () => 0);
    for (let index = 29; index >= 0; index -= 1) {
      const day = new Date(today);
      day.setDate(today.getDate() - (29 - index));
      const date = localDate(day);
      points[index] = balance;
      balance -= changes.get(date) ?? 0;
    }
    const low = Math.min(...points);
    const high = Math.max(...points);
    const span = high - low || 1;
    return points.map((point, index) => {
      const x = (index / (points.length - 1)) * 200;
      const y = 27 - ((point - low) / span) * 24;
      return `${x},${y}`;
    }).join(" ");
  })();
  const upcomingPayments = [...data.payments]
    .filter((payment) => !payment.paid)
    .sort((a, b) => (a.dueDate || "9999-12-31").localeCompare(b.dueDate || "9999-12-31"));
  const dueTotal = upcomingPayments.reduce((sum, payment) => sum + payment.amount, 0);
  const activeLoans = upcomingPayments.filter((payment) => payment.paymentType === "emi");
  const knownLoanBalance = activeLoans.reduce(
    (sum, payment) => sum + (payment.remainingBalance ?? 0),
    0,
  );
  const loansWithoutBalance = activeLoans.filter((payment) => payment.remainingBalance === undefined).length;

  const analyticsMonths = (() => {
    if (analyticsPeriod === "weekly") {
      const today = new Date();
      return Array.from({ length: 7 }, (_, index) => {
        const date = new Date(today);
        date.setDate(today.getDate() - 6 + index);
        return localDate(date);
      });
    }
    if (analyticsPeriod === "yearly") {
      const year = Number(selectedMonth.slice(0, 4));
      return Array.from({ length: 12 }, (_, index) => localMonth(new Date(year, index, 1, 12)));
    }
    return Array.from({ length: 6 }, (_, index) => shiftMonth(selectedMonth, index - 5));
  })();

  const analyticsTotals = analyticsMonths.map((period) => {
    const records = analyticsPeriod === "weekly"
      ? data.transactions.filter((transaction) => transaction.date === period)
      : transactionForMonth(data.transactions, period);
    const result = monthTotals(records);
    return { period, ...result };
  });
  const analyticsExpenses = analyticsPeriod === "weekly"
    ? data.transactions.filter((transaction) => transaction.type === "expense")
    : data.transactions.filter((transaction) => transaction.type === "expense");
  const filteredAnalyticsExpenses = analyticsPeriod === "weekly"
    ? analyticsExpenses.filter((transaction) => analyticsMonths.includes(transaction.date))
    : analyticsPeriod === "monthly"
      ? analyticsExpenses.filter((transaction) => transaction.date.startsWith(selectedMonth))
      : analyticsExpenses.filter((transaction) => transaction.date.startsWith(selectedMonth.slice(0, 4)));
  const categorySpending = filteredAnalyticsExpenses.reduce<Record<string, number>>(
    (summary, transaction) => {
      if (transaction.category.toLowerCase() !== "investment contribution") {
        summary[transaction.category] = (summary[transaction.category] ?? 0) + transaction.amount;
      }
      return summary;
    },
    {},
  );
  const highestCategory = Object.entries(categorySpending).sort((a, b) => b[1] - a[1])[0];
  const analyticsExpenseTotal = Object.values(categorySpending).reduce((sum, value) => sum + value, 0);
  const analysisDays = analyticsPeriod === "weekly"
    ? 7
    : analyticsPeriod === "yearly"
      ? (Number(selectedMonth.slice(0, 4)) % 4 === 0 ? 366 : 365)
      : new Date(Number(selectedMonth.slice(0, 4)), Number(selectedMonth.slice(5, 7)), 0).getDate();
  const yearlyRecords = data.transactions.filter((transaction) =>
    transaction.date.startsWith(selectedMonth.slice(0, 4)),
  );
  const yearlyTotals = monthTotals(yearlyRecords);

  const renderTransaction = (transaction: FinanceTransaction) => {
    const linkedPayment = data.payments.some((payment) => payment.transactionId === transaction.id);
    return (
      <tr key={transaction.id}>
        <td>
          <strong>{transaction.title}</strong>
          <span className={styles.mobileMeta}>{dateLabel(transaction.date)} · {transaction.category}</span>
        </td>
        <td>{getAccountName(transaction.accountId)}</td>
        <td>{dateLabel(transaction.date)}</td>
        <td><span className={`${styles.typeTag} ${styles[transaction.type]}`}>{transaction.type}</span></td>
        <td>{transaction.category}</td>
        <td><span className={styles.statusTag}>{linkedPayment ? "Paid" : transaction.type === "transfer" ? "Transferred" : "Recorded"}</span></td>
        <td className={`${styles.amount} ${transaction.type === "income" ? styles.positive : transaction.type === "expense" ? styles.negative : ""}`}>
          {transaction.type === "expense" ? "−" : transaction.type === "income" ? "+" : "↔ "}
          {formatCurrency(transaction.amount)}
        </td>
        <td className={styles.rowActions}>
          <button type="button" className={styles.iconButton} aria-label={`Edit ${transaction.title}`} onClick={() => openEditor("transaction", transaction)} disabled={linkedPayment}><Pencil size={15} /></button>
          <button type="button" className={styles.iconButton} aria-label={`Delete ${transaction.title}`} onClick={() => removeTransaction(transaction)} disabled={linkedPayment}><Trash2 size={15} /></button>
        </td>
      </tr>
    );
  };

  const renderTransactionTable = (transactions: FinanceTransaction[], compact = false) => (
    transactions.length ? (
      <div className={styles.tableWrap}>
        <table className={styles.transactionTable}>
          <thead><tr><th>Transaction</th><th>Account</th><th>Date</th><th>Type</th><th>Category</th><th>Status</th><th>Amount</th><th aria-label="Actions" /></tr></thead>
          <tbody>{transactions.slice(0, compact ? 5 : undefined).map(renderTransaction)}</tbody>
        </table>
      </div>
    ) : <div className={styles.emptyState}><Wallet size={23} /><strong>No transactions yet</strong><span>Add income, expenses or transfers to see your activity.</span></div>
  );

  const renderBudgetList = (budgets: SpendingBudget[]) => budgets.length ? (
    <div className={styles.budgetList}>
      {budgets.map((budget) => {
        const spent = spendingByCategory(budget.month)[budget.category] ?? 0;
        const used = budget.amount > 0 ? (spent / budget.amount) * 100 : 0;
        const warning = used >= 100 ? "over" : used >= 80 ? "warning" : "";
        return (
          <div className={styles.budgetItem} key={budget.id}>
            <div className={styles.budgetIcon}><Wallet size={16} /></div>
            <div className={styles.budgetContent}>
              <div className={styles.budgetTop}><strong>{budget.category}</strong><span>{formatCurrency(spent)} / {formatCurrency(budget.amount)}</span></div>
              <div className={styles.progressTrack}><span className={warning ? styles[warning] : ""} style={{ width: `${Math.min(100, used)}%` }} /></div>
              <div className={styles.budgetFoot}>
                <span className={warning ? styles.alertText : ""}>{used >= 100 ? "Budget exceeded" : used >= 80 ? "Approaching budget" : `${formatCurrency(Math.max(0, budget.amount - spent))} remaining`}</span>
                <span>{used.toFixed(0)}%</span>
              </div>
            </div>
            <div className={styles.rowActions}>
              <button type="button" className={styles.iconButton} aria-label={`Edit ${budget.category} budget`} onClick={() => openEditor("budget", budget)}><Pencil size={14} /></button>
              <button type="button" className={styles.iconButton} aria-label={`Delete ${budget.category} budget`} onClick={() => deleteBudget(budget)}><Trash2 size={14} /></button>
            </div>
          </div>
        );
      })}
    </div>
  ) : <div className={styles.emptyState}><BarChart3 size={22} /><strong>No spending plan for {monthLabel(selectedMonth)}</strong><span>Create budgets to track category spending.</span></div>;

  const renderGoals = (goals: SavingsGoal[]) => goals.length ? (
    <div className={styles.goalList}>
      {goals.map((goal) => {
        const saved = goalSavedAmount(goal.id, data.contributions);
        const percent = goal.targetAmount > 0 ? (saved / goal.targetAmount) * 100 : 0;
        const remaining = Math.max(0, goal.targetAmount - saved);
        const estimated = goal.monthlyTarget > 0 && remaining > 0
          ? new Date(new Date().getFullYear(), new Date().getMonth() + Math.ceil(remaining / goal.monthlyTarget), 1)
              .toLocaleDateString("en-IN", { month: "short", year: "numeric" })
          : null;
        return (
          <article className={styles.goalItem} key={goal.id}>
            <div className={styles.goalIcon}><Shield size={17} /></div>
            <div className={styles.goalMain}>
              <div className={styles.goalHead}><strong>{goal.name}</strong><span>{percent.toFixed(0)}%</span></div>
              <div className={styles.goalAmounts}>{formatCurrency(saved)} <span>/ {goal.targetAmount > 0 ? formatCurrency(goal.targetAmount) : "Target not set"}</span></div>
              <div className={styles.goalTrack}><span style={{ width: `${Math.min(100, percent)}%` }} /></div>
              <small>{goal.completed ? "Completed" : `${goal.targetDate ? `Target ${dateLabel(goal.targetDate)}` : "Set a target date when known"}${estimated ? ` · At this pace ${estimated}` : ""}`}</small>
            </div>
            <div className={styles.goalActions}>
              <button type="button" className={styles.smallButton} onClick={() => openEditor("contribution", { goalId: goal.id })}>Manage funds</button>
              <button type="button" className={styles.iconButton} aria-label={`Edit ${goal.name}`} onClick={() => openEditor("goal", goal)}><Pencil size={14} /></button>
              <button type="button" className={styles.iconButton} aria-label={`${goal.completed ? "Reopen" : "Complete"} ${goal.name}`} onClick={() => toggleGoalComplete(goal)}><Check size={15} /></button>
              <button type="button" className={styles.iconButton} aria-label={`Delete ${goal.name}`} onClick={() => removeGoal(goal)}><Trash2 size={14} /></button>
            </div>
          </article>
        );
      })}
    </div>
  ) : <div className={styles.emptyState}><Shield size={22} /><strong>No savings goals yet</strong><span>Create a goal and track each contribution.</span></div>;

  const renderPayments = (payments: UpcomingPayment[], compact = false, animate = false) => payments.length ? (
    <div className={styles.paymentGrid} ref={animate ? paymentGridRef : undefined}>
      {payments.slice(0, compact ? 3 : undefined).map((payment) => {
        const daysUntil = payment.dueDate
          ? Math.ceil((new Date(`${payment.dueDate}T12:00:00`).getTime() - new Date(`${localDate()}T12:00:00`).getTime()) / 86400000)
          : null;
        return (
          <article className={styles.paymentCard} key={payment.id} data-flip-id={payment.id}>
            <div className={styles.paymentHead}>            <span className={daysUntil !== null && daysUntil < 0 ? styles.overdueIcon : styles.paymentIcon}>{payment.frequency === "once" ? <CreditCard size={16} /> : <CalendarDays size={16} />}</span>
              <div className={styles.paymentActions}>
                {payment.reminder && <Bell size={14} aria-label="Reminder enabled" />}
                <button type="button" className={styles.iconButton} aria-label={`Edit ${payment.title}`} onClick={() => openEditor("payment", payment)}><Pencil size={14} /></button>
                <button type="button" className={styles.iconButton} aria-label={`Delete ${payment.title}`} onClick={() => removePayment(payment)}><Trash2 size={14} /></button>
              </div>
            </div>
            <strong>{payment.title}</strong>
            <b>{payment.paymentType === "variable" && payment.amount === 0 ? "Amount varies" : formatCurrency(payment.amount)}</b>
            <small className={styles.paymentDetail}>{payment.paymentType.toUpperCase()} · {PAYMENT_FREQUENCIES.find((item) => item.value === payment.frequency)?.label}</small>
            <span className={daysUntil !== null && daysUntil < 0 ? styles.alertText : styles.dueText}>
              {daysUntil === null ? "Due date not set" : daysUntil < 0 ? `Overdue by ${Math.abs(daysUntil)} days` : daysUntil === 0 ? "Due today" : `Due in ${daysUntil} days`}
            </span>
            {payment.paymentType === "emi" && <small className={styles.paymentDetail}>
              {payment.remainingBalance === undefined ? "Loan balance not set" : `${formatCurrency(payment.remainingBalance)} loan balance remaining`}
              {" · "}
              {payment.remainingInstallments === undefined ? "Duration unknown" : `${payment.remainingInstallments} installments left`}
            </small>}
            {payment.paymentType === "rent" && payment.annualReview && <small className={styles.paymentDetail}>Current rent · review yearly</small>}
            {!compact && <button type="button" className={styles.textButton} onClick={() => markPaymentPaid(payment)}>Mark as paid <Check size={14} /></button>}
          </article>
        );
      })}
    </div>
  ) : <div className={styles.emptyState}><CalendarDays size={22} /><strong>No upcoming payments</strong><span>Your unpaid bills and subscriptions will appear here.</span></div>;

  const fieldsForEditor = (): FieldSpec[] => {
    const accountOptions = data.accounts.map((account) => ({ value: account.id, label: account.name }));
    if (editor.kind === "transaction") {
      const type = draft.type as TransactionType;
      return [
        { name: "title", label: "Title", placeholder: "e.g. Monthly salary" },
        { name: "amount", label: "Amount (₹)", type: "number", min: "0.01", step: "0.01" },
        { name: "type", label: "Transaction type", type: "select", options: TRANSACTION_TYPES },
        ...(type === "transfer" ? [] : [{ name: "category", label: "Category", placeholder: "Choose or enter a category" }]),
        { name: "accountId", label: type === "income" ? "Deposit into" : "Account", type: "select", options: accountOptions },
        ...(type === "transfer" ? [{
          name: "toAccountId",
          label: "Transfer to",
          type: "select" as const,
          options: [
            ...accountOptions.filter((option) => option.value !== draft.accountId),
            { value: "investments", label: "Investments (outside Finance)" },
          ],
        }] : []),
        { name: "date", label: "Date", type: "date" },
        { name: "notes", label: "Notes", type: "textarea", required: false },
        ...(type === "transfer" ? [] : [{ name: "recurring", label: "Recurring transaction", type: "checkbox" as const, required: false }]),
      ];
    }
    if (editor.kind === "account") return [
      { name: "name", label: "Account name", placeholder: "e.g. Everyday" },
      { name: "type", label: "Account type", type: "select", options: ACCOUNT_TYPES },
      { name: "openingBalance", label: "Opening balance (₹)", type: "number", step: "0.01" },
    ];
    if (editor.kind === "budget") return [
      { name: "category", label: "Category", placeholder: "e.g. Groceries" },
      { name: "amount", label: "Monthly budget (₹)", type: "number", min: "0.01", step: "0.01" },
      { name: "month", label: "Budget month", type: "month" },
    ];
    if (editor.kind === "goal") return [
      { name: "name", label: "Goal name", placeholder: "e.g. Emergency fund" },
      { name: "targetAmount", label: "Target amount (₹)", type: "number", min: "0", step: "0.01", required: false, placeholder: "Add when known" },
      { name: "targetDate", label: "Target date", type: "date", required: false },
      { name: "monthlyTarget", label: "Monthly contribution target (₹)", type: "number", min: "0", step: "0.01", required: false },
    ];
    if (editor.kind === "contribution") return [
      { name: "goalId", label: "Savings goal", type: "select", options: data.goals.map((goal) => ({ value: goal.id, label: goal.name })) },
      { name: "direction", label: "Action", type: "select", options: [{ value: "add", label: "Add contribution" }, { value: "withdraw", label: "Withdraw" }] },
      { name: "amount", label: "Amount (₹)", type: "number", min: "0.01", step: "0.01" },
      { name: "accountId", label: "Account", type: "select", options: accountOptions },
      { name: "date", label: "Date", type: "date" },
    ];
    if (editor.kind === "payment") return [
      { name: "title", label: "Payment name", placeholder: "e.g. Electricity bill" },
      {
        name: "paymentType",
        label: "Payment type",
        type: "select",
        options: [
          { value: "emi", label: "Loan / EMI" },
          { value: "rent", label: "Rent" },
          { value: "variable", label: "Variable bill" },
          { value: "subscription", label: "Subscription" },
          { value: "bill", label: "Fixed bill" },
          { value: "other", label: "Other" },
        ],
      },
      {
        name: "amount",
        label: draft.paymentType === "variable" ? "Estimated amount (₹)" : "Amount (₹)",
        type: "number",
        min: draft.paymentType === "variable" ? "0" : "0.01",
        step: "0.01",
        required: draft.paymentType !== "variable",
        placeholder: draft.paymentType === "variable" ? "Leave 0 if not known" : undefined,
      },
      { name: "dueDate", label: "Next due date (optional)", type: "date", required: false },
      { name: "frequency", label: "Frequency", type: "select", options: PAYMENT_FREQUENCIES },
      { name: "accountId", label: "Pay from", type: "select", options: accountOptions },
      { name: "category", label: "Expense category", placeholder: "e.g. Utilities" },
      ...(draft.paymentType === "emi" ? [
        { name: "remainingBalance", label: "Remaining loan balance (₹) · optional", type: "number" as const, min: "0", step: "0.01", required: false, placeholder: "Leave blank if unknown" },
        { name: "remainingInstallments", label: "Remaining installments · optional", type: "number" as const, min: "1", step: "1", required: false, placeholder: "Leave blank if unknown" },
      ] : []),
      ...(draft.paymentType === "rent" ? [
        { name: "annualReview", label: "Review rent amount yearly", type: "checkbox" as const, required: false },
      ] : []),
      { name: "reminder", label: "Enable reminder", type: "checkbox", required: false },
    ];
    return [];
  };

  const editorTitle = editor.kind
    ? `${editor.id ? "Edit" : "Add"} ${
      editor.kind === "transaction" ? "transaction"
        : editor.kind === "account" ? "account"
          : editor.kind === "budget" ? "monthly budget"
            : editor.kind === "goal" ? "savings goal"
              : editor.kind === "contribution" ? "goal contribution"
                : "payment"
    }`
    : "";

  const monthlyAverage = (key: "income" | "expenses") => {
    if (!cashFlowMonths.length) return 0;
    return cashFlowMonths.reduce((sum, month) => sum + month[key], 0) / cashFlowMonths.length;
  };

  if (!user?.id || loadedStorageKey !== storageKey) {
    return (
      <main className={styles.page}>
        <div className={styles.loadingState}>Loading your Finance workspace…</div>
      </main>
    );
  }

  if (storageError && !canPersist) {
    return (
      <main className={styles.page}>
        <p className={styles.errorBanner} role="alert">{storageError}</p>
        <p className={styles.helperText}>Your saved records were not changed. Refresh the page after resolving the storage issue.</p>
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div>
          <span className={styles.eyebrow}>YOUR MONEY, AT A GLANCE</span>
          <h1>Finance</h1>
          <p>Track income, expenses, budgets and your financial goals.</p>
        </div>
        <div className={styles.headerControls}>
          <label className={styles.monthPicker}><CalendarDays size={16} /><input type="month" value={selectedMonth} onChange={(event) => setSelectedMonth(event.target.value)} aria-label="Select finance month" /><ChevronDown size={15} /></label>
          <button type="button" className={styles.primaryButton} onClick={() => openEditor("transaction")}><Plus size={16} /> Add transaction</button>
        </div>
      </header>

      {storageError && <p className={styles.errorBanner} role="alert">{storageError}</p>}
      {notice && <button type="button" className={styles.notice} onClick={() => setNotice("")}>{notice}<X size={14} /></button>}

      <nav className={styles.sectionNav} aria-label="Finance sections">
        {SECTIONS.map((item) => <button key={item} type="button" className={section === item ? styles.activeNav : ""} onClick={() => selectSection(item)}>{item}</button>)}
      </nav>

      <section className={styles.summaryGrid} aria-label={`${monthLabel(selectedMonth)} summary`}>
        <article className={`${styles.summaryCard} ${styles.balanceCard}`}>
          <div className={styles.summaryTitle}><span>Available balance</span><Wallet size={17} /></div>
          <strong>{formatCurrency(availableBalance)}</strong>
          <span className={styles.comparison}><span className={styles.trend}>↗</span> {percentLabel(comparePercent(totals.net, previousTotals.net))} <small>net flow vs last month</small></span>
          <svg className={styles.balanceSparkline} viewBox="0 0 200 30" preserveAspectRatio="none" role="img" aria-label="Available balance trend over the last 30 days"><polyline points={balanceTrend} /></svg>
          <div className={styles.balanceSplit}>
            <span><small>Everyday accounts</small><b>{formatCurrency(accountTotal)}</b></span>
            <span><small>Goal reserve</small><b>{formatCurrency(reserved)}</b></span>
          </div>
        </article>
        {([
          { title: "Income", value: totals.income, previous: previousTotals.income, icon: <ArrowDownLeft size={17} />, className: styles.incomeCard, foot: `${monthLabel(selectedMonth)} income` },
          { title: "Expenses", value: totals.expenses, previous: previousTotals.expenses, icon: <ArrowUpRight size={17} />, className: styles.expenseCard, foot: `${totals.income > 0 ? Math.round((totals.expenses / totals.income) * 100) : 0}% of income` },
          { title: "Savings", value: totals.net, previous: previousTotals.net, icon: <BarChart3 size={17} />, className: styles.savingsCard, foot: `${totals.savingsRate.toFixed(1)}% savings rate` },
        ]).map((card) => (
          <article key={card.title} className={`${styles.summaryCard} ${card.className}`}>
            <div className={styles.summaryTitle}><span>{card.title}</span><span className={styles.summaryIcon}>{card.icon}</span></div>
            <strong>{formatCurrency(card.value)}</strong>
            <span className={styles.comparison}>{percentLabel(comparePercent(card.value, card.previous))} <small>vs last month</small></span>
            <small className={styles.cardFoot}>{card.foot}</small>
          </article>
        ))}
      </section>

      {(section === "Overview" || section === "Analytics") && (
        <section className={styles.dashboardGrid}>
          <article className={`${styles.panel} ${styles.cashFlowPanel}`}>
            <div className={styles.panelHeading}>
              <div><h2>{section === "Analytics" ? "Income & expense trends" : "Cash flow"}</h2><p>Monthly income, expenses and net cash flow</p></div>
            </div>
            <div className={styles.chartLegend}><span><i className={styles.legendIncome} />Income</span><span><i className={styles.legendExpense} />Expenses</span><span><i className={styles.legendNet} />Net cash flow</span></div>
            <div className={styles.cashChart} role="img" aria-label="6 month income, expenses and net cash flow chart">
              <div className={styles.yLabels}><span>{formatCurrency(chartMax, true)}</span><span>{formatCurrency(chartMax / 2, true)}</span><span>₹0</span></div>
              <div className={styles.chartPlot}>
                <div className={styles.gridLines}><i /><i /><i /></div>
                <svg className={styles.netLine} viewBox="0 0 600 180" preserveAspectRatio="none" aria-hidden="true"><polyline points={chartPoints} /></svg>
                <div className={styles.barGroups}>
                  {cashFlowMonths.map((item) => <div className={styles.barGroup} key={item.month}>
                    <div className={styles.bars}>
                      <span className={styles.incomeBar} style={{ height: `${Math.max(2, (item.income / chartMax) * 100)}%` }} title={`Income ${formatCurrency(item.income)}`} />
                      <span className={styles.expenseBar} style={{ height: `${Math.max(2, (item.expenses / chartMax) * 100)}%` }} title={`Expenses ${formatCurrency(item.expenses)}`} />
                    </div>
                    <small>{monthLabel(item.month).split(" ")[0]}</small>
                  </div>)}
                </div>
              </div>
            </div>
            <div className={styles.cashStats}>
              <div><small>Average monthly income</small><strong>{formatCurrency(monthlyAverage("income"))}</strong></div>
              <div><small>Average monthly expenses</small><strong>{formatCurrency(monthlyAverage("expenses"))}</strong></div>
              <div><small>Savings rate ({monthLabel(selectedMonth).split(" ")[0]})</small><strong>{totals.savingsRate.toFixed(1)}%</strong></div>
            </div>
          </article>

          {section === "Overview" ? (
            <article className={styles.panel}>
              <div className={styles.panelHeading}><div><h2>Spending plan</h2><p>{monthLabel(selectedMonth)} budget</p></div><button type="button" className={styles.roundAdd} aria-label="Add budget" onClick={() => openEditor("budget")}><Plus size={17} /></button></div>
              <div className={styles.budgetSummary}><span>{activeBudgetTotal > 0 ? `${Math.min(100, budgetPercent).toFixed(0)}% used` : "No budgets set"}</span><small>{formatCurrency(activeBudgetSpent)} spent of {formatCurrency(activeBudgetTotal)}</small></div>
              {activeBudgets.length > 0 && <div className={styles.progressTrack}><span className={budgetPercent >= 100 ? styles.over : budgetPercent >= 80 ? styles.warning : ""} style={{ width: `${Math.min(100, budgetPercent)}%` }} /></div>}
              {activeBudgets.slice(0, 4).map((budget) => {
                const spent = spendingByCategory(selectedMonth)[budget.category] ?? 0;
                const percent = budget.amount ? spent / budget.amount * 100 : 0;
                return <div className={styles.miniBudget} key={budget.id}><div><strong>{budget.category}</strong><span>{formatCurrency(spent)} / {formatCurrency(budget.amount)}</span></div><div className={styles.progressTrack}><span className={percent >= 100 ? styles.over : percent >= 80 ? styles.warning : ""} style={{ width: `${Math.min(100, percent)}%` }} /></div></div>;
              })}
              {activeBudgets.length === 0 && <p className={styles.helperText}>Set category budgets and see how your spending compares.</p>}
              <button type="button" className={styles.linkButton} onClick={() => selectSection("Budgets & Savings")}>Manage spending plan <ArrowLeftRight size={14} /></button>
            </article>
          ) : (
            <article className={styles.panel}>
              <div className={styles.panelHeading}><div><h2>Analytics filters</h2><p>Explore your recorded financial activity</p></div></div>
              <label className={styles.rangePicker}><span>Period</span><select className={styles.rangeSelect} value={analyticsPeriod} onChange={(event) => setAnalyticsPeriod(event.target.value as "weekly" | "monthly" | "yearly")}><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option></select></label>
              <div className={styles.analyticsHighlight}><span>Average daily expenditure</span><strong>{formatCurrency(analyticsExpenseTotal / analysisDays)}</strong></div>
              <div className={styles.analyticsHighlight}><span>Highest spending category</span><strong>{highestCategory ? `${highestCategory[0]} · ${formatCurrency(highestCategory[1])}` : "No expenses recorded"}</strong></div>
              <div className={styles.analyticsHighlight}><span>Year-to-date net cash flow</span><strong>{formatCurrency(yearlyTotals.net)}</strong></div>
            </article>
          )}
        </section>
      )}

      {section === "Overview" && <section className={styles.lowerGrid}>
        <article className={styles.panel}>
          <div className={styles.panelHeading}><div><h2>Savings goals</h2><p>{formatCurrency(currentGoalTotal)} reserved across your goals</p></div><button type="button" className={styles.roundAdd} aria-label="Add savings goal" onClick={() => openEditor("goal")}><Plus size={17} /></button></div>
          {renderGoals(data.goals.slice(0, 3))}
          {data.goals.length > 3 && <button type="button" className={styles.linkButton} onClick={() => selectSection("Budgets & Savings")}>View all goals</button>}
        </article>
        <article className={styles.panel}>
          <div className={styles.panelHeading}><div><h2>Upcoming payments</h2><p>Bills and subscriptions coming up</p></div><button type="button" className={styles.textButton} onClick={() => selectSection("Payments")}>Manage bills</button></div>
          {renderPayments(upcomingPayments, true)}
          <div className={styles.dueTotal}><span>{upcomingPayments.length} payments due</span><strong>Total due: {formatCurrency(dueTotal)}</strong></div>
        </article>
        <article className={`${styles.panel} ${styles.recentPanel}`}>
          <div className={styles.panelHeading}><div><h2>Recent transactions</h2><p>Latest entries from your accounts</p></div><button type="button" className={styles.textButton} onClick={() => selectSection("Transactions")}>View all <ArrowLeftRight size={14} /></button></div>
          {renderTransactionTable([...data.transactions].sort((a, b) => b.date.localeCompare(a.date)), true)}
        </article>
      </section>}

      {section === "Transactions" && (
        <section className={styles.panel}>
          <div className={styles.panelHeading}><div><h2>Transactions</h2><p>Search, filter, edit and export your financial records.</p></div><div className={styles.panelButtons}><button type="button" className={styles.secondaryButton} onClick={exportCsv}><Download size={15} /> Export CSV</button><button type="button" className={styles.primaryButton} onClick={() => openEditor("transaction")}><Plus size={16} /> Add transaction</button></div></div>
          <div className={styles.filters}>
            <label className={styles.searchBox}><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search transactions" /></label>
            <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)} aria-label="Filter by transaction type"><option value="all">All types</option>{TRANSACTION_TYPES.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}</select>
            <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} aria-label="Filter by category"><option value="all">All categories</option>{data.categories.map((category) => <option key={category}>{category}</option>)}</select>
            <input type="month" value={dateFilter} onChange={(event) => setDateFilter(event.target.value)} aria-label="Filter by month" />
            <select value={sortBy} onChange={(event) => setSortBy(event.target.value as "date" | "amount")} aria-label="Sort transactions"><option value="date">Newest first</option><option value="amount">Largest amount</option></select>
          </div>
          {renderTransactionTable(sortedTransactions)}
        </section>
      )}

      {section === "Budgets & Savings" && <section className={styles.managementGrid}>
        <article className={styles.panel}>
          <div className={styles.panelHeading}><div><h2>Spending plan</h2><p>Category budgets for {monthLabel(selectedMonth)}</p></div><button type="button" className={styles.primaryButton} onClick={() => openEditor("budget")}><Plus size={16} /> Add budget</button></div>
          {renderBudgetList(activeBudgets)}
        </article>
        <article className={styles.panel}>
          <div className={styles.panelHeading}><div><h2>Savings goals</h2><p>Reserved savings are excluded from income and expenses.</p></div><button type="button" className={styles.primaryButton} onClick={() => openEditor("goal")}><Plus size={16} /> Add goal</button></div>
          {renderGoals(data.goals)}
        </article>
      </section>}

      {section === "Accounts" && <section className={styles.panel}>
        <div className={styles.panelHeading}><div><h2>Accounts</h2><p>Balances include opening amounts, transactions and goal allocations.</p></div><button type="button" className={styles.primaryButton} onClick={() => openEditor("account")}><Plus size={16} /> Add account</button></div>
        <div className={styles.accountGrid}>
          {data.accounts.map((account) => <article className={styles.accountCard} key={account.id}>
            <div className={styles.accountTop}><span className={styles.accountIcon}>{account.type === "credit-card" ? <CreditCard size={18} /> : account.type === "cash" ? <Wallet size={18} /> : <Landmark size={18} />}</span><span>{ACCOUNT_TYPES.find((type) => type.value === account.type)?.label}</span></div>
            <strong>{account.name}</strong>
            <b className={accountBalance(account, data.transactions, data.contributions) < 0 ? styles.negative : ""}>{account.type === "credit-card" ? formatCurrency(Math.abs(accountBalance(account, data.transactions, data.contributions))) : formatCurrency(accountBalance(account, data.transactions, data.contributions))}</b>
            <small>{account.type === "credit-card" ? "Outstanding balance · use a transfer to record a payment" : `Opening balance ${formatCurrency(account.openingBalance)}`}</small>
            <div className={styles.accountActions}><button type="button" className={styles.secondaryButton} onClick={() => openEditor("transaction", { type: "transfer", accountId: account.id, date: localDate(), category: "Transfer", recurring: false })}><ArrowLeftRight size={15} /> Transfer</button><button type="button" className={styles.iconButton} aria-label={`Edit ${account.name}`} onClick={() => openEditor("account", account)}><Pencil size={15} /></button><button type="button" className={styles.iconButton} aria-label={`Delete ${account.name}`} onClick={() => removeAccount(account)}><Trash2 size={15} /></button></div>
          </article>)}
          {data.accounts.length === 0 && <div className={styles.emptyState}><Landmark size={22} /><strong>No accounts yet</strong><span>Add an account and opening balance to start tracking.</span></div>}
        </div>
        <div className={styles.transferNote}><ArrowLeftRight size={16} /><span>Transfers between accounts are balance movements, not income or expenses. Goal contributions move money out of account balances into your reserved savings.</span></div>
      </section>}

      {section === "Payments" && <section className={styles.panel}>
        <div className={styles.panelHeading}><div><h2>Upcoming payments</h2><p>Track bills, subscriptions, EMIs and recurring payments.</p></div><button type="button" className={styles.primaryButton} onClick={() => openEditor("payment")}><Plus size={16} /> Add payment</button></div>
        <div className={styles.paymentSummary}><div><small>Outstanding payments</small><strong>{formatCurrency(dueTotal)}</strong></div><div><small>Unpaid items</small><strong>{upcomingPayments.length}</strong></div><div><small>Known loan balance</small><strong>{activeLoans.length > 0 && loansWithoutBalance === activeLoans.length ? "Unknown" : formatCurrency(knownLoanBalance)}</strong></div><div><small>Overdue items</small><strong>{upcomingPayments.filter((payment) => payment.dueDate && payment.dueDate < localDate()).length}</strong></div></div>
        {loansWithoutBalance > 0 && <p className={styles.helperText}>{loansWithoutBalance} loan {loansWithoutBalance === 1 ? "balance is" : "balances are"} not set yet. Add the remaining amount when you know it; unknown loan amounts are not estimated.</p>}
        {renderPayments(upcomingPayments, false, true)}
        <div className={styles.subheading}><h3>Paid payments</h3><span>Marking a payment paid creates one linked expense record.</span></div>
        {data.payments.filter((payment) => payment.paid).length === 0
          ? <p className={styles.helperText}>No paid payments yet.</p>
          : <div className={styles.paidList}>{data.payments.filter((payment) => payment.paid).map((payment) => <div key={payment.id}><Check size={16} /><span><strong>{payment.title}</strong><small>{dateLabel(payment.dueDate)} · {PAYMENT_FREQUENCIES.find((item) => item.value === payment.frequency)?.label}</small></span><b>{formatCurrency(payment.amount)}</b><button type="button" className={styles.iconButton} onClick={() => openEditor("payment", payment)} aria-label={`Edit ${payment.title}`}><Pencil size={14} /></button></div>)}</div>}
      </section>}

      {section === "Analytics" && <section className={styles.analyticsGrid}>
        <article className={styles.panel}>
          <div className={styles.panelHeading}><div><h2>Period trends</h2><p>Income, expenditure and savings rate from saved records.</p></div><label className={styles.rangePicker}><span>Period</span><select className={styles.rangeSelect} value={analyticsPeriod} onChange={(event) => setAnalyticsPeriod(event.target.value as "weekly" | "monthly" | "yearly")}><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option></select></label></div>
          <div className={styles.analyticsBars}>
            {analyticsTotals.map((item) => {
              const max = Math.max(1, ...analyticsTotals.flatMap((value) => [value.income, value.expenses]));
              return <div className={styles.analyticsBarColumn} key={item.period}>
                <div className={styles.analyticsBarPair}><span style={{ height: `${Math.max(2, item.income / max * 100)}%` }} title={`Income ${formatCurrency(item.income)}`} /><span style={{ height: `${Math.max(2, item.expenses / max * 100)}%` }} title={`Expenses ${formatCurrency(item.expenses)}`} /></div>
                <small>{analyticsPeriod === "weekly" ? new Date(`${item.period}T12:00:00`).toLocaleDateString("en-IN", { weekday: "short" }) : monthLabel(item.period).split(" ")[0]}</small>
              </div>;
            })}
          </div>
          <div className={styles.chartLegend}><span><i className={styles.legendIncome} />Income</span><span><i className={styles.legendExpense} />Expenses</span></div>
        </article>
        <article className={styles.panel}>
          <div className={styles.panelHeading}><div><h2>Category spending</h2><p>{analyticsPeriod === "yearly" ? selectedMonth.slice(0, 4) : analyticsPeriod === "weekly" ? "Last 7 days" : monthLabel(selectedMonth)}</p></div></div>
          {Object.entries(categorySpending).length ? <div className={styles.categoryBreakdown}>{Object.entries(categorySpending).sort((a, b) => b[1] - a[1]).map(([category, amount]) => <div key={category}><div><strong>{category}</strong><span>{formatCurrency(amount)}</span></div><div className={styles.progressTrack}><span style={{ width: `${analyticsExpenseTotal > 0 ? amount / analyticsExpenseTotal * 100 : 0}%` }} /></div></div>)}</div> : <div className={styles.emptyState}><BarChart3 size={22} /><strong>No expense history</strong><span>Category trends will appear after recording expenses.</span></div>}
        </article>
        <article className={`${styles.panel} ${styles.yearSummary}`}>
          <div className={styles.panelHeading}><div><h2>Yearly summary</h2><p>Calendar year {selectedMonth.slice(0, 4)}</p></div></div>
          <div><span>Total income</span><strong>{formatCurrency(yearlyTotals.income)}</strong></div><div><span>Total expenses</span><strong>{formatCurrency(yearlyTotals.expenses)}</strong></div><div><span>Net cash flow</span><strong>{formatCurrency(yearlyTotals.net)}</strong></div><div><span>Savings rate</span><strong>{yearlyTotals.savingsRate.toFixed(1)}%</strong></div>
        </article>
        <article className={styles.panel}>
          <div className={styles.panelHeading}><div><h2>Spending insights</h2><p>Calculated from transaction history</p></div></div>
          <div className={styles.insightList}><div><span>Average daily expenditure</span><strong>{formatCurrency(analyticsExpenseTotal / analysisDays)}</strong></div><div><span>Highest spending category</span><strong>{highestCategory?.[0] ?? "—"}</strong></div><div><span>Category total</span><strong>{formatCurrency(analyticsExpenseTotal)}</strong></div><div><span>Monthly average income</span><strong>{formatCurrency(analyticsTotals.length ? analyticsTotals.reduce((sum, value) => sum + value.income, 0) / analyticsTotals.length : 0)}</strong></div></div>
        </article>
      </section>}

      {editor.kind && <div className={styles.modalBackdrop} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeEditor(); }}>
        <section className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="finance-modal-title">
          <div className={styles.modalHeader}><div><h2 id="finance-modal-title">{editorTitle}</h2><p>Saved privately in your Finance workspace.</p></div><button type="button" className={styles.iconButton} onClick={closeEditor} aria-label="Close dialog"><X size={18} /></button></div>
          <form onSubmit={saveEditor}>
            <div className={styles.formGrid}>
              {fieldsForEditor().map((field) => <label className={`${styles.formField} ${field.type === "textarea" ? styles.fullField : ""}`} key={field.name}>
                <span>{field.label}</span>
                {field.type === "select" ? <select required={field.required !== false} value={draft[field.name] ?? ""} onChange={(event) => {
                  setField(field.name, event.target.value);
                  if (field.name === "paymentType") {
                    setField("annualReview", String(event.target.value === "rent"));
                  }
                }}><option value="" disabled>Select…</option>{field.options?.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}</select>
                  : field.type === "textarea" ? <textarea value={draft[field.name] ?? ""} onChange={(event) => setField(field.name, event.target.value)} placeholder={field.placeholder} rows={3} />
                    : field.type === "checkbox" ? <span className={styles.checkboxField}><input type="checkbox" checked={draft[field.name] === "true"} onChange={(event) => setField(field.name, String(event.target.checked))} /> Yes</span>
                      : <input required={field.required !== false} type={field.type ?? "text"} list={["category"].includes(field.name) ? "finance-categories" : undefined} value={draft[field.name] ?? ""} onChange={(event) => setField(field.name, event.target.value)} placeholder={field.placeholder} min={field.min} step={field.step} />}
                {["category"].includes(field.name) && <datalist id="finance-categories">{data.categories.map((category) => <option value={category} key={category} />)}</datalist>}
                {field.name === "openingBalance" && draft.type === "credit-card" && <small className={styles.formHint}>Enter an existing amount owed as a negative balance.</small>}
              </label>)}
            </div>
            {formError && <p className={styles.formError} role="alert"><CircleAlert size={15} />{formError}</p>}
            <div className={styles.modalActions}><button type="button" className={styles.secondaryButton} onClick={closeEditor}>Cancel</button><button type="submit" className={styles.primaryButton} disabled={saving}>{saving ? "Saving…" : "Save record"}</button></div>
          </form>
        </section>
      </div>}
    </main>
  );
};

export default FinancePage;
