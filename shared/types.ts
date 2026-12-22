export type ID = string;

export type AccountKind = "bank" | "savings" | "cash" | "wallet" | "card";

export interface Account {
  id: ID;
  name: string;
  kind: AccountKind;
  /** Balance before any transaction recorded in the app. Cards use negative values for money owed. */
  openingBalance: number;
  /** Credit cards only. */
  creditLimit?: number;
  color: string;
  last4?: string;
  archived?: boolean;
  createdAt: string;
}

export type CategoryType = "income" | "expense";

export interface Category {
  id: ID;
  name: string;
  type: CategoryType;
  color: string;
  icon: string;
}

export type TxType = "income" | "expense" | "transfer";

export interface Transaction {
  id: ID;
  type: TxType;
  amount: number;
  accountId: ID;
  /** Transfers only. */
  toAccountId?: ID;
  categoryId?: ID;
  note: string;
  /** Local date, YYYY-MM-DD. */
  date: string;
  createdAt: string;
  billId?: ID;
}

export interface Budget {
  id: ID;
  /** null = overall monthly budget across all expense categories. */
  categoryId: ID | null;
  amount: number;
}

export type Frequency = "once" | "weekly" | "monthly" | "quarterly" | "yearly";

export interface BillPayment {
  id: ID;
  date: string;
  dueDate: string;
  amount: number;
  txId?: ID;
}

export interface Bill {
  id: ID;
  name: string;
  amount: number;
  categoryId?: ID;
  accountId?: ID;
  /** Next due date, YYYY-MM-DD. */
  dueDate: string;
  frequency: Frequency;
  /** false once a one-time bill is paid. */
  active: boolean;
  history: BillPayment[];
  createdAt: string;
}

export interface GoalEntry {
  id: ID;
  date: string;
  /** Positive = deposit, negative = withdrawal. */
  amount: number;
  note?: string;
}

export interface Goal {
  id: ID;
  name: string;
  target: number;
  color: string;
  targetDate?: string;
  entries: GoalEntry[];
  createdAt: string;
}

/** A friend you split expenses with. "me" is the implicit current user. */
export interface Person {
  id: ID;
  name: string;
  contact?: string;
  createdAt: string;
}

export interface Group {
  id: ID;
  name: string;
  emoji: string;
  memberIds: ID[];
  createdAt: string;
}

export type SplitMethod = "equal" | "exact" | "percent" | "shares";

export interface SplitExpense {
  id: ID;
  groupId: ID | null;
  description: string;
  amount: number;
  paidBy: ID;
  method: SplitMethod;
  /** Participants and their raw input: ignored for equal, amount for exact, % for percent, weight for shares. */
  shares: Record<ID, number>;
  date: string;
  note?: string;
  createdAt: string;
}

export interface Settlement {
  id: ID;
  groupId: ID | null;
  from: ID;
  to: ID;
  amount: number;
  date: string;
  note?: string;
  createdAt: string;
}

export interface Settings {
  userName: string;
  currency: string;
  notifications: boolean;
  /** Days before a bill's due date to start reminding. */
  reminderDays: number;
  dismissedNotifications: string[];
  isDemo: boolean;
}

export interface Data {
  version: 3;
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  bills: Bill[];
  goals: Goal[];
  people: Person[];
  groups: Group[];
  splitExpenses: SplitExpense[];
  settlements: Settlement[];
  settings: Settings;
}

export interface Profile {
  id: ID;
  name: string;
}
