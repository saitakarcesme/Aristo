import type { Conversation } from "../lib/types";
import {
  buildTokenUsageProfile,
  formatTokenCount,
  type TokenUsageTotals,
} from "../lib/token-usage";

type ProfileViewProps = {
  conversations: Conversation[];
};

type SummaryMetric = {
  label: string;
  value: number;
  format?: "tokens" | "count";
};

function summaryMetrics(totals: TokenUsageTotals): SummaryMetric[] {
  return [
    { label: "Lifetime tokens", value: totals.lifetimeTokens },
    { label: "Prompt tokens", value: totals.promptTokens },
    { label: "Output tokens", value: totals.outputTokens },
    { label: "Peak response", value: totals.peakResponse },
    {
      label: "Tracked replies",
      value: totals.trackedReplies,
      format: "count",
    },
  ];
}

function formatMetric(metric: SummaryMetric) {
  if (metric.format === "count") {
    return new Intl.NumberFormat("en-US").format(metric.value);
  }
  return formatTokenCount(metric.value);
}

export function ProfileView({ conversations }: ProfileViewProps) {
  const profile = buildTokenUsageProfile(conversations);
  const activeDays = profile.weeks.reduce(
    (total, week) =>
      total + week.days.filter((day) => !day.future && day.tokens > 0).length,
    0,
  );

  return (
    <main
      id="main"
      className="profile-view"
      aria-labelledby="profile-view-title"
    >
      <div className="profile-view__inner">
        <header className="profile-identity">
          <div className="profile-identity__avatar" aria-hidden="true">
            <span>SA</span>
          </div>
          <h1 id="profile-view-title">Sait Akarçeşme</h1>
          <div className="profile-identity__meta">
            <span>@saitakarcesme</span>
            <span className="profile-identity__separator" aria-hidden="true">
              ·
            </span>
            <span className="profile-identity__plan">Pro</span>
          </div>
        </header>

        <dl className="token-summary" aria-label="Token usage summary">
          {summaryMetrics(profile.totals).map((metric) => (
            <div className="token-summary__metric" key={metric.label}>
              <dd>{formatMetric(metric)}</dd>
              <dt>{metric.label}</dt>
            </div>
          ))}
        </dl>

        <section className="token-activity" aria-labelledby="token-activity-title">
          <div className="token-activity__header">
            <h2 id="token-activity-title">Token activity</h2>
            <div className="token-activity__mode" aria-label="Activity period">
              <span className="is-active">Daily</span>
              <span aria-disabled="true">Weekly</span>
            </div>
          </div>

          <div
            className="token-activity__scroll"
            role="img"
            aria-label={`${activeDays} active days in the last 53 weeks`}
          >
            <div className="token-activity__grid" aria-hidden="true">
              {profile.weeks.map((week, weekIndex) =>
                week.days.map((day) => (
                  <span
                    className={`token-activity__cell intensity-${day.intensity}${
                      day.future ? " is-future" : ""
                    }`}
                    data-date={day.dateKey}
                    key={day.dateKey}
                    title={day.title || undefined}
                    style={{
                      gridColumn: weekIndex + 1,
                      gridRow: day.date.getDay() === 0 ? 7 : day.date.getDay(),
                    }}
                  />
                )),
              )}
            </div>

            <div className="token-activity__months" aria-hidden="true">
              {profile.monthLabels.map((month) => (
                <span
                  key={`${month.column}-${month.label}`}
                  style={{ gridColumn: `${month.column + 1} / span 4` }}
                >
                  {month.label}
                </span>
              ))}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
