import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import type { Session } from "@supabase/supabase-js";
import type { ReactNode } from "react";

import { supabase } from "../lib/supabase";
import {
  budgetGoals,
  recurringExpenses,
  sampleTransactions,
  savingsGoals,
  transactionCategories,
  type RecurringExpense,
  type Transaction,
} from "../data/financeData";
import { BackgroundPreset, getTheme, ThemeMode } from "../theme/colors";
import { BankConnectionCard } from "./BankConnectionCard";
import { PieChart } from "./PieChart";

type AppShellProps = {
  session: Session;
};

type TabKey = "main" | "categories" | "calendar" | "budgets" | "home";

const formatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

const tabs: { key: TabKey; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: "main", label: "Main", icon: "wallet-outline" },
  { key: "categories", label: "Categories", icon: "pie-chart-outline" },
  { key: "calendar", label: "Calendar", icon: "calendar-outline" },
  { key: "budgets", label: "Budgets", icon: "flag-outline" },
  { key: "home", label: "Home", icon: "person-circle-outline" },
];

const backgroundPresetLabels: Record<BackgroundPreset, string> = {
  lavender: "Mint",
  midnight: "Evergreen",
  sunset: "Sage",
};

export function AppShell({ session }: AppShellProps) {
  const [activeTab, setActiveTab] = useState<TabKey>("main");
  const [themeMode, setThemeMode] = useState<ThemeMode>("light");
  const [backgroundPreset, setBackgroundPreset] = useState<BackgroundPreset>("lavender");
  const [transactions, setTransactions] = useState<Transaction[]>(sampleTransactions);
  const [recurringItems, setRecurringItems] = useState<RecurringExpense[]>(recurringExpenses);
  const [showAddTransaction, setShowAddTransaction] = useState(false);
  const [selectedCalendarDay, setSelectedCalendarDay] = useState<{
    day: number;
    entries: RecurringExpense[];
  } | null>(null);
  const [newTransaction, setNewTransaction] = useState({
    label: "",
    amount: "",
    type: "expense" as "income" | "expense",
    category: "Food",
  });

  const theme = getTheme(themeMode, backgroundPreset);

  const totals = useMemo(() => {
    return transactions.reduce(
      (accumulator, item) => {
        if (item.type === "income") {
          accumulator.income += item.amount;
        } else {
          accumulator.expenses += item.amount;
        }
        accumulator.saved = Math.max(accumulator.income - accumulator.expenses, 0);
        accumulator.balance = accumulator.income - accumulator.expenses;
        return accumulator;
      },
      { income: 0, expenses: 0, balance: 0, saved: 0 }
    );
  }, [transactions]);

  const recurringTotal = useMemo(
    () => recurringItems.reduce((sum, item) => sum + item.amount, 0),
    [recurringItems]
  );

  const topCategory = useMemo(() => {
    const totalsByCategory = transactions.reduce<Record<string, number>>((accumulator, item) => {
      if (item.type === "expense") {
        accumulator[item.category] = (accumulator[item.category] || 0) + item.amount;
      }
      return accumulator;
    }, {});

    return Object.entries(totalsByCategory).sort((left, right) => right[1] - left[1]);
  }, [transactions]);

  const savingsRate = totals.income === 0 ? 0 : (totals.saved / totals.income) * 100;
  const nextRecurringExpense = [...recurringItems].sort((left, right) => left.dueDay - right.dueDay)[0];
  const insufficientFundWarnings = useMemo(() => {
    const warnings: string[] = [];

    if (totals.balance <= 0) {
      warnings.push(
        "Your balance is already below zero, so any upcoming bill or new transaction may bounce."
      );
    }

    recurringItems.forEach((expense) => {
      if (expense.amount > totals.balance) {
        warnings.push(
          `${expense.label} needs ${formatter.format(expense.amount)} on day ${expense.dueDay}, but your current balance is only ${formatter.format(
            totals.balance
          )}. Reminder is set for ${getReminderLabel(expense.remindDaysBefore)} before.`
        );
      }
    });

    return warnings.slice(0, 4);
  }, [recurringItems, totals.balance]);

  const reminderCalendarDays = useMemo(() => {
    const days = Array.from({ length: 31 }, (_, index) => ({
      day: index + 1,
      entries: recurringItems.filter(
        (expense) =>
          Math.max(expense.dueDay - expense.remindDaysBefore, 1) === index + 1 || expense.dueDay === index + 1
      ),
    }));

    return days.filter((day) => day.entries.length > 0);
  }, [recurringItems]);

  const calendarMonth = useMemo(() => {
    const today = new Date();
    const year = today.getFullYear();
    const monthIndex = today.getMonth();
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    const firstWeekday = new Date(year, monthIndex, 1).getDay();
    const leading = Array.from({ length: firstWeekday }, (_, index) => ({
      key: `empty-${index}`,
      day: null as number | null,
      entries: [] as RecurringExpense[],
    }));
    const actualDays = Array.from({ length: daysInMonth }, (_, index) => {
      const day = index + 1;
      return {
        key: `day-${day}`,
        day,
        entries: reminderCalendarDays.find((entry) => entry.day === day)?.entries ?? [],
      };
    });

    return [...leading, ...actualDays];
  }, [reminderCalendarDays]);

  function updateReminderSetting(expenseId: number, remindDaysBefore: number) {
    setRecurringItems((current) =>
      current.map((expense) =>
        expense.id === expenseId ? { ...expense, remindDaysBefore } : expense
      )
    );
  }

  function addTransaction() {
    const amount = Number(newTransaction.amount);
    if (!newTransaction.label.trim() || !amount || amount <= 0) {
      return;
    }

    const transaction: Transaction = {
      id: Date.now(),
      label: newTransaction.label.trim(),
      amount,
      type: newTransaction.type,
      category: newTransaction.category,
    };

    if (transaction.type === "expense" && amount > totals.balance) {
      Alert.alert(
        "Insufficient funds warning",
        `${transaction.label} is ${formatter.format(amount)}, but your current balance is ${formatter.format(
          totals.balance
        )}. This may leave you short for a payment, subscription, or bill.`
      );
    }

    setTransactions((current) => [transaction, ...current]);
    setNewTransaction({
      label: "",
      amount: "",
      type: "expense",
      category: "Food",
    });
    setShowAddTransaction(false);
  }

  const screen = (() => {
    if (activeTab === "categories") {
      return (
        <ScrollView contentContainerStyle={styles.screenContent}>
          <ScreenHeader
            title="Categories"
            subtitle="See exactly where your money is going this month."
            theme={theme}
          />
          <Card theme={theme}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>Spending breakdown</Text>
            <View style={styles.categorySection}>
              <PieChart
                data={topCategory.map(([label, value], index) => ({
                  label,
                  value,
                  color: theme.chart[index % theme.chart.length],
                }))}
                centerLabel="Expenses"
                centerValue={formatter.format(totals.expenses)}
                textColor={theme.text}
                mutedTextColor={theme.textMuted}
              />
              <View style={styles.legendList}>
                {topCategory.map(([label, value], index) => {
                  const share = totals.expenses === 0 ? 0 : (value / totals.expenses) * 100;
                  return (
                    <View key={label} style={styles.legendRow}>
                      <View
                        style={[
                          styles.legendDot,
                          { backgroundColor: theme.chart[index % theme.chart.length] },
                        ]}
                      />
                      <View style={styles.legendCopy}>
                        <Text style={[styles.transactionLabel, { color: theme.text }]}>{label}</Text>
                        <Text style={[styles.transactionMeta, { color: theme.textMuted }]}>
                          {formatter.format(value)} | {share.toFixed(0)}%
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            </View>
          </Card>
        </ScrollView>
      );
    }

    if (activeTab === "budgets") {
      return (
        <ScrollView contentContainerStyle={styles.screenContent}>
          <ScreenHeader
            title="Budgets & Goals"
            subtitle="Track budget targets and long-term savings goals."
            theme={theme}
          />
          <Card theme={theme}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>Monthly budgets</Text>
            {budgetGoals.map((budget) => {
              const progress = Math.min((budget.spent / budget.target) * 100, 100);
              return (
                <View key={budget.id} style={styles.progressBlock}>
                  <View style={styles.progressHeader}>
                    <Text style={[styles.transactionLabel, { color: theme.text }]}>{budget.name}</Text>
                    <Text style={[styles.transactionMeta, { color: theme.textMuted }]}>
                      {formatter.format(budget.spent)} of {formatter.format(budget.target)}
                    </Text>
                  </View>
                  <View style={[styles.progressTrack, { backgroundColor: theme.primarySoft }]}>
                    <View
                      style={[
                        styles.progressFill,
                        { width: `${progress}%`, backgroundColor: theme.primaryStrong },
                      ]}
                    />
                  </View>
                </View>
              );
            })}
          </Card>

          <Card theme={theme}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>Savings goals</Text>
            {savingsGoals.map((goal) => {
              const progress = Math.min((goal.saved / goal.target) * 100, 100);
              return (
                <View key={goal.id} style={styles.goalCard}>
                  <Text style={[styles.transactionLabel, { color: theme.text }]}>{goal.name}</Text>
                  <Text style={[styles.goalAmount, { color: theme.primaryStrong }]}>
                    {formatter.format(goal.saved)}
                  </Text>
                  <Text style={[styles.transactionMeta, { color: theme.textMuted }]}>
                    Goal: {formatter.format(goal.target)}
                  </Text>
                  <View style={[styles.progressTrack, { backgroundColor: theme.primarySoft }]}>
                    <View
                      style={[
                        styles.progressFill,
                        { width: `${progress}%`, backgroundColor: theme.primaryStrong },
                      ]}
                    />
                  </View>
                </View>
              );
            })}
          </Card>
        </ScrollView>
      );
    }

    if (activeTab === "calendar") {
      return (
        <ScrollView contentContainerStyle={styles.screenContent}>
          <ScreenHeader
            title="Calendar"
            subtitle="Tap a date to see reminders and payments due, like a calendar app."
            theme={theme}
          />
          <Card theme={theme}>
            <View style={styles.calendarHeaderRow}>
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((weekday) => (
                <Text key={weekday} style={[styles.calendarWeekday, { color: theme.textMuted }]}>
                  {weekday}
                </Text>
              ))}
            </View>
            <View style={styles.monthGrid}>
              {calendarMonth.map((cell) =>
                cell.day === null ? (
                  <View key={cell.key} style={styles.emptyCalendarCell} />
                ) : (
                  <Pressable
                    key={cell.key}
                    style={[
                      styles.monthCell,
                      {
                        backgroundColor: cell.entries.length ? theme.primarySoft : theme.surfaceMuted,
                        borderColor: cell.entries.length ? theme.primaryStrong : theme.border,
                      },
                    ]}
                    onPress={() => setSelectedCalendarDay({ day: cell.day!, entries: cell.entries })}
                  >
                    <Text
                      style={[
                        styles.calendarDay,
                        { color: cell.entries.length ? theme.primaryStrong : theme.text },
                      ]}
                    >
                      {cell.day}
                    </Text>
                    {cell.entries.slice(0, 2).map((entry) => (
                      <Text
                        key={`${cell.day}-${entry.id}`}
                        numberOfLines={1}
                        style={[styles.calendarPreview, { color: theme.textMuted }]}
                      >
                        {entry.label}
                      </Text>
                    ))}
                  </Pressable>
                )
              )}
            </View>
          </Card>
        </ScrollView>
      );
    }

    if (activeTab === "home") {
      return (
        <ScrollView contentContainerStyle={styles.screenContent}>
          <ScreenHeader
            title="Home & Settings"
            subtitle="Profile details, appearance controls, and quick account settings."
            theme={theme}
          />
          <Card theme={theme}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>Profile</Text>
            <Text style={[styles.profileEmail, { color: theme.text }]}>{session.user.email}</Text>
            <Text style={[styles.panelBody, { color: theme.textMuted }]}>
              Signed in to MyPocket. Your preferences live here.
            </Text>
          </Card>

          <Card theme={theme}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>Appearance</Text>
            <Text style={[styles.transactionMeta, { color: theme.textMuted }]}>Mode</Text>
            <View style={styles.optionRow}>
              {(["light", "dark"] as ThemeMode[]).map((mode) => (
                <ChipButton
                  key={mode}
                  label={mode === "light" ? "Light" : "Dark"}
                  active={themeMode === mode}
                  onPress={() => setThemeMode(mode)}
                  theme={theme}
                />
              ))}
            </View>
            <Text style={[styles.transactionMeta, { color: theme.textMuted, marginTop: 16 }]}>
              Background color
            </Text>
            <View style={styles.optionRow}>
              {(["lavender", "midnight", "sunset"] as BackgroundPreset[]).map((preset) => (
                <ChipButton
                  key={preset}
                  label={backgroundPresetLabels[preset]}
                  active={backgroundPreset === preset}
                  onPress={() => setBackgroundPreset(preset)}
                  theme={theme}
                />
              ))}
            </View>
          </Card>

          <Pressable
            style={[styles.signOutButton, { backgroundColor: theme.primaryStrong }]}
            onPress={() => supabase.auth.signOut()}
          >
            <Text style={styles.signOutLabel}>Sign out</Text>
          </Pressable>
        </ScrollView>
      );
    }

    return (
      <ScrollView contentContainerStyle={styles.screenContent}>
        <ScreenHeader
          title="Main"
          subtitle="Your main pocket summary with savings, recurring bills, and recent activity."
          theme={theme}
        />
        <View style={styles.heroGrid}>
          <View style={[styles.heroCard, { backgroundColor: theme.primaryStrong }]}>
            <Text style={styles.heroKicker}>Available balance</Text>
            <Text style={styles.heroValue}>{formatter.format(totals.balance)}</Text>
            <Text style={styles.heroSubtext}>Income minus spending this month</Text>
          </View>
          <View style={[styles.sideCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={[styles.metricLabel, { color: theme.textMuted }]}>Saved this month</Text>
            <Text style={[styles.metricValue, { color: theme.success }]}>{formatter.format(totals.saved)}</Text>
            <Text style={[styles.transactionMeta, { color: theme.textMuted }]}>
              {savingsRate.toFixed(0)}% savings rate
            </Text>
          </View>
        </View>

        <View style={styles.metricRow}>
          <MiniMetric label="Income" value={formatter.format(totals.income)} theme={theme} />
          <MiniMetric label="Expenses" value={formatter.format(totals.expenses)} theme={theme} />
        </View>

        <Card theme={theme}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>Smart insight</Text>
          <Text style={[styles.panelBody, { color: theme.textMuted }]}>
            You saved {formatter.format(totals.saved)} this month after spending, and your top category is{" "}
            {topCategory[0]?.[0] ?? "N/A"} at {formatter.format(topCategory[0]?.[1] ?? 0)}.
          </Text>
        </Card>

        <Card theme={theme}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>Recurring expenses</Text>
          <Text style={[styles.panelBody, { color: theme.textMuted }]}>
            Fixed bills total {formatter.format(recurringTotal)} per cycle. Next up is{" "}
            {nextRecurringExpense?.label ?? "N/A"} on day {nextRecurringExpense?.dueDay ?? "-"}.
          </Text>
          {recurringItems.map((item) => (
            <View key={item.id} style={[styles.reminderBlock, { borderTopColor: theme.border }]}>
              <View style={styles.rowTop}>
                <View>
                  <Text style={[styles.transactionLabel, { color: theme.text }]}>{item.label}</Text>
                  <Text style={[styles.transactionMeta, { color: theme.textMuted }]}>
                    {item.category} | {item.frequency} | Due day {item.dueDay}
                  </Text>
                </View>
                <Text style={[styles.amountExpense, { color: theme.danger }]}>{formatter.format(item.amount)}</Text>
              </View>
              <Text style={[styles.reminderCaption, { color: theme.textMuted }]}>
                Remind: {getReminderLabel(item.remindDaysBefore)} before
              </Text>
              <View style={styles.optionRow}>
                {[1, 3, 7].map((days) => (
                  <ChipButton
                    key={`${item.id}-${days}`}
                    label={days === 1 ? "1 day" : days === 3 ? "3 days" : "1 week"}
                    active={item.remindDaysBefore === days}
                    onPress={() => updateReminderSetting(item.id, days)}
                    theme={theme}
                  />
                ))}
              </View>
            </View>
          ))}
        </Card>

        <Card theme={theme}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>Payment reminders</Text>
          {insufficientFundWarnings.length ? (
            insufficientFundWarnings.map((warning) => (
              <View
                key={warning}
                style={[
                  styles.warningRow,
                  { backgroundColor: theme.primarySoft, borderColor: theme.border },
                ]}
              >
                <Ionicons name="warning-outline" size={18} color={theme.danger} />
                <Text style={[styles.warningText, { color: theme.text }]}>{warning}</Text>
              </View>
            ))
          ) : (
            <Text style={[styles.panelBody, { color: theme.textMuted }]}>
              No insufficient-funds reminders right now. Your current balance covers the bills and
              subscriptions listed in the app.
            </Text>
          )}
        </Card>

        <BankConnectionCard
          theme={theme}
          userId={session.user.id ?? session.user.email ?? "demo-user"}
        />

        <Card theme={theme}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>Recent transactions</Text>
          {transactions.map((item) => (
            <View key={item.id} style={[styles.row, { borderTopColor: theme.border }]}>
              <View>
                <Text style={[styles.transactionLabel, { color: theme.text }]}>{item.label}</Text>
                <Text style={[styles.transactionMeta, { color: theme.textMuted }]}>{item.category}</Text>
              </View>
              <Text
                style={[
                  item.type === "income" ? styles.amountIncome : styles.amountExpense,
                  { color: item.type === "income" ? theme.success : theme.danger },
                ]}
              >
                {item.type === "income" ? "+" : "-"}
                {formatter.format(item.amount)}
              </Text>
            </View>
          ))}
        </Card>
      </ScrollView>
    );
  })();

  return (
    <View style={[styles.app, { backgroundColor: theme.background }]}>
      <Modal
        visible={selectedCalendarDay !== null}
        animationType="slide"
        transparent
        onRequestClose={() => setSelectedCalendarDay(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              {selectedCalendarDay ? `Day ${selectedCalendarDay.day}` : "Calendar"}
            </Text>
            {selectedCalendarDay?.entries.length ? (
              selectedCalendarDay.entries.map((entry) => {
                const reminderDay = Math.max(entry.dueDay - entry.remindDaysBefore, 1);
                const isDueDay = selectedCalendarDay.day === entry.dueDay;
                return (
                  <View
                    key={`selected-${selectedCalendarDay.day}-${entry.id}`}
                    style={[styles.dayDetailCard, { backgroundColor: theme.surfaceMuted, borderColor: theme.border }]}
                  >
                    <Text style={[styles.transactionLabel, { color: theme.text }]}>{entry.label}</Text>
                    <Text style={[styles.transactionMeta, { color: theme.textMuted }]}>
                      {isDueDay
                        ? `Due today | ${formatter.format(entry.amount)}`
                        : `Reminder today for payment due on day ${entry.dueDay} | ${formatter.format(entry.amount)}`}
                    </Text>
                    <Text style={[styles.transactionMeta, { color: theme.textMuted }]}>
                      Reminder setting: {getReminderLabel(entry.remindDaysBefore)} before
                    </Text>
                  </View>
                );
              })
            ) : (
              <Text style={[styles.panelBody, { color: theme.textMuted }]}>
                No reminders or due payments on this date.
              </Text>
            )}
            <Pressable
              style={[styles.primaryAction, { backgroundColor: theme.primaryStrong }]}
              onPress={() => setSelectedCalendarDay(null)}
            >
              <Text style={styles.primaryActionLabel}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal visible={showAddTransaction} animationType="slide" transparent onRequestClose={() => setShowAddTransaction(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>Add transaction</Text>

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>What was it?</Text>
              <TextInput
                value={newTransaction.label}
                onChangeText={(value) => setNewTransaction((current) => ({ ...current, label: value }))}
                placeholder="Coffee, groceries, salary..."
                placeholderTextColor={theme.textMuted}
                style={[
                  styles.textInput,
                  { borderColor: theme.border, backgroundColor: theme.surfaceMuted, color: theme.text },
                ]}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Amount</Text>
              <TextInput
                value={newTransaction.amount}
                onChangeText={(value) => setNewTransaction((current) => ({ ...current, amount: value }))}
                keyboardType="decimal-pad"
                placeholder="0.00"
                placeholderTextColor={theme.textMuted}
                style={[
                  styles.textInput,
                  { borderColor: theme.border, backgroundColor: theme.surfaceMuted, color: theme.text },
                ]}
              />
            </View>

            <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Type</Text>
            <View style={styles.optionRow}>
              {(["expense", "income"] as const).map((type) => (
                <ChipButton
                  key={type}
                  label={type === "expense" ? "Expense" : "Income"}
                  active={newTransaction.type === type}
                  onPress={() => setNewTransaction((current) => ({ ...current, type }))}
                  theme={theme}
                />
              ))}
            </View>

            <Text style={[styles.fieldLabel, { color: theme.textMuted, marginTop: 12 }]}>Category</Text>
            <View style={styles.optionRow}>
              {transactionCategories.map((category) => (
                <ChipButton
                  key={category}
                  label={category}
                  active={newTransaction.category === category}
                  onPress={() => setNewTransaction((current) => ({ ...current, category }))}
                  theme={theme}
                />
              ))}
            </View>

            <View style={styles.actionRow}>
              <Pressable
                style={[styles.secondaryAction, { borderColor: theme.border }]}
                onPress={() => setShowAddTransaction(false)}
              >
                <Text style={[styles.secondaryActionLabel, { color: theme.textMuted }]}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.primaryAction, { backgroundColor: theme.primaryStrong }]}
                onPress={addTransaction}
              >
                <Text style={styles.primaryActionLabel}>Save</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <View style={styles.content}>{screen}</View>
      <Pressable
        style={[styles.floatingButton, { backgroundColor: theme.primaryStrong, shadowColor: theme.shadow }]}
        onPress={() => setShowAddTransaction(true)}
      >
        <Ionicons name="add" size={24} color="#fffdfc" />
        <Text style={styles.floatingButtonLabel}>Add transaction</Text>
      </Pressable>
      <View
        style={[
          styles.tabBar,
          { backgroundColor: theme.surface, borderColor: theme.border, shadowColor: theme.shadow },
        ]}
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <Pressable key={tab.key} style={styles.tabButton} onPress={() => setActiveTab(tab.key)}>
              <Ionicons
                name={tab.icon}
                size={22}
                color={active ? theme.primaryStrong : theme.textMuted}
              />
              <Text
                style={[
                  styles.tabLabel,
                  { color: active ? theme.primaryStrong : theme.textMuted },
                ]}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function ScreenHeader({
  title,
  subtitle,
  theme,
}: {
  title: string;
  subtitle: string;
  theme: ReturnType<typeof getTheme>;
}) {
  return (
    <View style={styles.header}>
      <Text style={[styles.headerTitle, { color: theme.text }]}>{title}</Text>
      <Text style={[styles.headerSubtitle, { color: theme.textMuted }]}>{subtitle}</Text>
    </View>
  );
}

function Card({
  children,
  theme,
}: {
  children: ReactNode;
  theme: ReturnType<typeof getTheme>;
}) {
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
          shadowColor: theme.shadow,
        },
      ]}
    >
      {children}
    </View>
  );
}

function MiniMetric({
  label,
  value,
  theme,
}: {
  label: string;
  value: string;
  theme: ReturnType<typeof getTheme>;
}) {
  return (
    <View style={[styles.metricCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <Text style={[styles.metricLabel, { color: theme.textMuted }]}>{label}</Text>
      <Text style={[styles.metricValue, { color: theme.text }]}>{value}</Text>
    </View>
  );
}

function ChipButton({
  label,
  active,
  onPress,
  theme,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  theme: ReturnType<typeof getTheme>;
}) {
  return (
    <Pressable
      style={[
        styles.chip,
        {
          backgroundColor: active ? theme.primarySoft : theme.surfaceMuted,
          borderColor: active ? theme.primaryStrong : theme.border,
        },
      ]}
      onPress={onPress}
    >
      <Text style={{ color: active ? theme.primaryStrong : theme.textMuted, fontWeight: "700" }}>
        {label}
      </Text>
    </Pressable>
  );
}

function getReminderLabel(days: number) {
  if (days === 1) {
    return "1 day";
  }
  if (days === 3) {
    return "3 days";
  }
  if (days === 7) {
    return "1 week";
  }
  return `${days} days`;
}

const styles = StyleSheet.create({
  app: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
  screenContent: {
    padding: 20,
    paddingBottom: 120,
    gap: 16,
  },
  header: {
    marginBottom: 4,
  },
  headerTitle: {
    fontSize: 30,
    fontWeight: "800",
  },
  headerSubtitle: {
    marginTop: 8,
    fontSize: 15,
    lineHeight: 23,
  },
  heroGrid: {
    gap: 12,
  },
  heroCard: {
    padding: 24,
    borderRadius: 28,
  },
  heroKicker: {
    color: "#eadcff",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.2,
    textTransform: "uppercase",
  },
  heroValue: {
    color: "#fffdfc",
    fontSize: 38,
    fontWeight: "800",
    marginTop: 10,
  },
  heroSubtext: {
    color: "#efe4ff",
    marginTop: 6,
    fontSize: 14,
  },
  sideCard: {
    padding: 20,
    borderRadius: 24,
    borderWidth: 1,
  },
  metricRow: {
    flexDirection: "row",
    gap: 12,
  },
  metricCard: {
    flex: 1,
    padding: 18,
    borderRadius: 22,
    borderWidth: 1,
  },
  metricLabel: {
    fontSize: 14,
  },
  metricValue: {
    fontSize: 24,
    fontWeight: "700",
    marginTop: 6,
  },
  card: {
    padding: 20,
    borderRadius: 24,
    borderWidth: 1,
    shadowOpacity: 1,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
    gap: 14,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: "800",
  },
  panelBody: {
    fontSize: 15,
    lineHeight: 24,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 10,
    borderTopWidth: 1,
  },
  rowTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  reminderBlock: {
    paddingTop: 10,
    borderTopWidth: 1,
    gap: 8,
  },
  transactionLabel: {
    fontSize: 15,
    fontWeight: "700",
  },
  transactionMeta: {
    marginTop: 4,
    fontSize: 13,
  },
  amountIncome: {
    fontWeight: "700",
    fontSize: 15,
  },
  amountExpense: {
    fontWeight: "700",
    fontSize: 15,
  },
  categorySection: {
    gap: 18,
  },
  legendList: {
    gap: 12,
  },
  legendRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  legendDot: {
    width: 12,
    height: 12,
    borderRadius: 999,
  },
  legendCopy: {
    flex: 1,
  },
  progressBlock: {
    gap: 8,
    marginTop: 6,
  },
  progressHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
  progressTrack: {
    height: 10,
    borderRadius: 999,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
  },
  goalCard: {
    gap: 8,
    marginTop: 6,
  },
  goalAmount: {
    fontSize: 24,
    fontWeight: "800",
  },
  reminderCaption: {
    fontSize: 13,
    fontWeight: "600",
  },
  warningRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  warningText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 21,
  },
  calendarHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  calendarWeekday: {
    flex: 1,
    textAlign: "center",
    fontSize: 12,
    fontWeight: "700",
  },
  monthGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  emptyCalendarCell: {
    width: "13.7%",
    aspectRatio: 0.95,
  },
  monthCell: {
    width: "13.7%",
    minHeight: 86,
    borderRadius: 16,
    borderWidth: 1,
    padding: 8,
    gap: 4,
  },
  calendarCell: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    gap: 6,
  },
  calendarDay: {
    fontSize: 18,
    fontWeight: "800",
  },
  calendarEntry: {
    fontSize: 13,
    lineHeight: 19,
  },
  calendarPreview: {
    fontSize: 10,
    lineHeight: 13,
  },
  dayDetailCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    gap: 4,
  },
  profileEmail: {
    fontSize: 20,
    fontWeight: "700",
  },
  optionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
  },
  signOutButton: {
    minHeight: 54,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  signOutLabel: {
    color: "#fffdfc",
    fontSize: 16,
    fontWeight: "700",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(13, 10, 23, 0.35)",
    justifyContent: "flex-end",
  },
  modalCard: {
    maxHeight: "86%",
    padding: 20,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    gap: 14,
  },
  fieldGroup: {
    gap: 8,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: "700",
  },
  textInput: {
    minHeight: 52,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 16,
  },
  actionRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 8,
  },
  primaryAction: {
    flex: 1,
    minHeight: 50,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryActionLabel: {
    color: "#fffdfc",
    fontWeight: "800",
  },
  secondaryAction: {
    minHeight: 50,
    paddingHorizontal: 18,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryActionLabel: {
    fontWeight: "700",
  },
  floatingButton: {
    position: "absolute",
    right: 20,
    bottom: 92,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 999,
    shadowOpacity: 1,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  floatingButtonLabel: {
    color: "#fffdfc",
    fontWeight: "800",
  },
  tabBar: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 22,
    borderWidth: 1,
    shadowOpacity: 1,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 12 },
    elevation: 8,
  },
  tabButton: {
    flex: 1,
    alignItems: "center",
    gap: 4,
  },
  tabLabel: {
    fontSize: 12,
    fontWeight: "700",
  },
});
