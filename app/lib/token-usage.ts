import type { Conversation, MessageTokenUsage } from "./types";

const ACTIVITY_WEEK_COUNT = 53;
const DAYS_PER_WEEK = 7;

export type TokenUsageTotals = {
  lifetimeTokens: number;
  promptTokens: number;
  outputTokens: number;
  peakResponse: number;
  trackedReplies: number;
};

export type TokenActivityDay = {
  date: Date;
  dateKey: string;
  tokens: number;
  intensity: 0 | 1 | 2 | 3 | 4 | 5;
  future: boolean;
  title: string;
};

export type TokenActivityWeek = {
  days: TokenActivityDay[];
};

export type TokenMonthLabel = {
  column: number;
  label: string;
};

export type TokenUsageProfile = {
  totals: TokenUsageTotals;
  weeks: TokenActivityWeek[];
  monthLabels: TokenMonthLabel[];
};

function finiteTokenCount(value: number) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.round(value));
}

function normalizeUsage(usage: MessageTokenUsage) {
  const promptTokens = finiteTokenCount(usage.promptTokens);
  const outputTokens = finiteTokenCount(usage.outputTokens);
  const reportedTotal = finiteTokenCount(usage.totalTokens);

  return {
    promptTokens,
    outputTokens,
    totalTokens: Math.max(reportedTotal, promptTokens + outputTokens),
  };
}

function startOfLocalDay(value: Date) {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate());
}

function addLocalDays(value: Date, days: number) {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate() + days);
}

function startOfLocalWeek(value: Date) {
  const mondayOffset = (value.getDay() + 6) % DAYS_PER_WEEK;
  return addLocalDays(startOfLocalDay(value), -mondayOffset);
}

function localDateKey(value: Date) {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function activityTitle(date: Date, tokens: number) {
  const formattedDate = new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
  const formattedTokens = new Intl.NumberFormat("en-US").format(tokens);
  return `${formattedTokens} ${tokens === 1 ? "token" : "tokens"} on ${formattedDate}`;
}

function activityIntensity(tokens: number, peakTokens: number) {
  if (tokens <= 0 || peakTokens <= 0) return 0;

  const normalized = Math.log1p(tokens) / Math.log1p(peakTokens);
  return Math.min(5, Math.max(1, Math.ceil(normalized * 5))) as
    | 1
    | 2
    | 3
    | 4
    | 5;
}

function collectUsage(conversations: Conversation[]) {
  const totals: TokenUsageTotals = {
    lifetimeTokens: 0,
    promptTokens: 0,
    outputTokens: 0,
    peakResponse: 0,
    trackedReplies: 0,
  };
  const tokensByDate = new Map<string, number>();

  for (const conversation of conversations) {
    for (const message of conversation.messages) {
      if (message.role !== "assistant" || !message.usage) continue;

      const usage = normalizeUsage(message.usage);
      totals.lifetimeTokens += usage.totalTokens;
      totals.promptTokens += usage.promptTokens;
      totals.outputTokens += usage.outputTokens;
      totals.peakResponse = Math.max(
        totals.peakResponse,
        usage.outputTokens,
      );
      totals.trackedReplies += 1;

      const completedAt = message.completedAt ?? message.createdAt;
      const completedDate = new Date(completedAt);
      if (Number.isNaN(completedDate.getTime())) continue;

      const key = localDateKey(completedDate);
      tokensByDate.set(key, (tokensByDate.get(key) ?? 0) + usage.totalTokens);
    }
  }

  return { totals, tokensByDate };
}

function buildMonthLabels(weeks: TokenActivityWeek[]) {
  const labels: TokenMonthLabel[] = [];
  const seenMonths = new Set<string>();

  for (let column = 0; column < weeks.length; column += 1) {
    const days = weeks[column]?.days ?? [];
    const firstOfMonth = days.find((day) => day.date.getDate() === 1);
    const labelDate =
      firstOfMonth?.date ?? (column === 0 ? days[0]?.date : undefined);
    if (!labelDate) continue;

    const monthKey = `${labelDate.getFullYear()}-${labelDate.getMonth()}`;
    if (seenMonths.has(monthKey)) continue;
    seenMonths.add(monthKey);

    labels.push({
      column,
      label: new Intl.DateTimeFormat("en-US", { month: "short" }).format(
        labelDate,
      ),
    });
  }

  if (
    labels.length > 1 &&
    labels[0]?.column === 0 &&
    (labels[1]?.column ?? 4) < 4
  ) {
    labels.shift();
  }

  return labels;
}

export function buildTokenUsageProfile(
  conversations: Conversation[],
  now = new Date(),
): TokenUsageProfile {
  const today = startOfLocalDay(now);
  const currentWeekStart = startOfLocalWeek(today);
  const firstWeekStart = addLocalDays(
    currentWeekStart,
    -(ACTIVITY_WEEK_COUNT - 1) * DAYS_PER_WEEK,
  );
  const { totals, tokensByDate } = collectUsage(conversations);
  const peakDailyTokens = Math.max(0, ...tokensByDate.values());
  const weeks: TokenActivityWeek[] = [];

  for (let weekIndex = 0; weekIndex < ACTIVITY_WEEK_COUNT; weekIndex += 1) {
    const weekStart = addLocalDays(
      firstWeekStart,
      weekIndex * DAYS_PER_WEEK,
    );
    const days: TokenActivityDay[] = [];

    for (let dayIndex = 0; dayIndex < DAYS_PER_WEEK; dayIndex += 1) {
      const date = addLocalDays(weekStart, dayIndex);
      const dateKey = localDateKey(date);
      const tokens = tokensByDate.get(dateKey) ?? 0;
      const future = date.getTime() > today.getTime();

      days.push({
        date,
        dateKey,
        tokens,
        intensity: future ? 0 : activityIntensity(tokens, peakDailyTokens),
        future,
        title: future ? "" : activityTitle(date, tokens),
      });
    }

    weeks.push({ days });
  }

  return {
    totals,
    weeks,
    monthLabels: buildMonthLabels(weeks),
  };
}

export function formatTokenCount(value: number) {
  const tokens = finiteTokenCount(value);

  if (tokens >= 1_000_000_000) {
    return `${formatCompactValue(tokens / 1_000_000_000)}bn`;
  }
  if (tokens >= 1_000_000) {
    return `${formatCompactValue(tokens / 1_000_000)}m`;
  }
  if (tokens >= 1_000) {
    return `${formatCompactValue(tokens / 1_000)}k`;
  }

  return new Intl.NumberFormat("en-US").format(tokens);
}

function formatCompactValue(value: number) {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: value >= 100 ? 0 : 1,
  }).format(value);
}
