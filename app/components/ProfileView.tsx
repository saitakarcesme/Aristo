"use client";

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Conversation } from "../lib/types";
import {
  buildTokenUsageProfile,
  formatTokenCount,
  type TokenActivityDay,
  type TokenUsageTotals,
} from "../lib/token-usage";

type ProfileViewProps = {
  conversations: Conversation[];
  onManageData?: () => void;
};

type SummaryMetric = {
  label: string;
  value: number;
  format?: "tokens" | "count";
};

type ActivityPeriod = "daily" | "weekly";

type TokenTooltip = {
  id: string;
  label: string;
  anchorX: number;
  anchorTop: number;
  anchorBottom: number;
};

type TooltipPosition = {
  left: number;
  top: number;
  placement: "above" | "below";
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

function formatExactTokens(tokens: number) {
  const value = new Intl.NumberFormat("en-US").format(tokens);
  return `${value} ${tokens === 1 ? "token" : "tokens"}`;
}

function weeklyTitle(tokens: number, days: TokenActivityDay[]) {
  const availableDays = days.filter((day) => !day.future);
  const start = availableDays[0]?.date;
  const end = availableDays[availableDays.length - 1]?.date;
  if (!start || !end) return "";

  const formatter = new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  return `${formatExactTokens(tokens)} from ${formatter.format(start)} to ${formatter.format(end)}`;
}

function activityIntensity(tokens: number, peakTokens: number) {
  if (tokens <= 0 || peakTokens <= 0) return 0;
  const normalized = Math.log1p(tokens) / Math.log1p(peakTokens);
  return Math.min(5, Math.max(1, Math.ceil(normalized * 5)));
}

export function ProfileView({
  conversations,
  onManageData,
}: ProfileViewProps) {
  const profile = useMemo(
    () => buildTokenUsageProfile(conversations),
    [conversations],
  );
  const [period, setPeriod] = useState<ActivityPeriod>("daily");
  const [tooltip, setTooltip] = useState<TokenTooltip | null>(null);
  const [tooltipPosition, setTooltipPosition] = useState<TooltipPosition>({
    left: 0,
    top: 0,
    placement: "above",
  });
  const tooltipRef = useRef<HTMLDivElement>(null);

  const activeDays = profile.weeks.reduce(
    (total, week) =>
      total + week.days.filter((day) => !day.future && day.tokens > 0).length,
    0,
  );
  const weeklyActivity = useMemo(() => {
    const totals = profile.weeks.map((week) =>
      week.days.reduce(
        (total, day) => total + (day.future ? 0 : day.tokens),
        0,
      ),
    );
    const peak = Math.max(0, ...totals);

    return profile.weeks.map((week, index) => {
      const tokens = totals[index] ?? 0;
      return {
        days: week.days,
        intensity: activityIntensity(tokens, peak),
        key: week.days[0]?.dateKey ?? `week-${index}`,
        title: weeklyTitle(tokens, week.days),
        tokens,
      };
    });
  }, [profile.weeks]);
  const activeWeeks = weeklyActivity.filter((week) => week.tokens > 0).length;

  useLayoutEffect(() => {
    if (!tooltip || !tooltipRef.current) return;

    const tooltipRect = tooltipRef.current.getBoundingClientRect();
    const gutter = 12;
    const gap = 8;
    const minimumLeft = gutter + tooltipRect.width / 2;
    const maximumLeft = Math.max(
      minimumLeft,
      window.innerWidth - gutter - tooltipRect.width / 2,
    );
    const left = Math.min(
      maximumLeft,
      Math.max(minimumLeft, tooltip.anchorX),
    );
    const fitsAbove =
      tooltip.anchorTop - tooltipRect.height - gap >= gutter;

    setTooltipPosition({
      left,
      placement: fitsAbove ? "above" : "below",
      top: fitsAbove ? tooltip.anchorTop - gap : tooltip.anchorBottom + gap,
    });
  }, [tooltip]);

  useEffect(() => {
    if (!tooltip) return;

    const dismiss = () => setTooltip(null);
    window.addEventListener("resize", dismiss);
    window.addEventListener("scroll", dismiss, true);
    return () => {
      window.removeEventListener("resize", dismiss);
      window.removeEventListener("scroll", dismiss, true);
    };
  }, [tooltip]);

  const revealTooltip = (
    target: HTMLElement,
    id: string,
    label: string,
  ) => {
    if (!label) return;
    const rect = target.getBoundingClientRect();
    setTooltip({
      id,
      label,
      anchorX: rect.left + rect.width / 2,
      anchorTop: rect.top,
      anchorBottom: rect.bottom,
    });
  };

  const dismissTooltip = (id: string) => {
    setTooltip((current) => (current?.id === id ? null : current));
  };

  const selectPeriod = (nextPeriod: ActivityPeriod) => {
    setTooltip(null);
    setPeriod(nextPeriod);
  };

  return (
    <main
      id="main"
      className="profile-view"
      aria-labelledby="profile-view-title"
    >
      <div className="profile-view__inner">
        {onManageData && (
          <button
            type="button"
            className="profile-data-button"
            onClick={onManageData}
          >
            Data controls
          </button>
        )}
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
            <div
              className="token-activity__mode"
              role="group"
              aria-label="Activity period"
            >
              <button
                type="button"
                className={period === "daily" ? "is-active" : undefined}
                aria-pressed={period === "daily"}
                onClick={() => selectPeriod("daily")}
              >
                Daily
              </button>
              <button
                type="button"
                className={period === "weekly" ? "is-active" : undefined}
                aria-pressed={period === "weekly"}
                onClick={() => selectPeriod("weekly")}
              >
                Weekly
              </button>
            </div>
          </div>

          <div className="token-activity__scroll">
            <div
              className={`token-activity__grid${
                period === "weekly" ? " is-weekly" : ""
              }`}
              role="grid"
              aria-label={
                period === "daily"
                  ? `${activeDays} active days in the last 53 weeks`
                  : `${activeWeeks} active weeks in the last 53 weeks`
              }
              aria-colcount={53}
              aria-rowcount={period === "daily" ? 7 : 1}
            >
              {period === "daily"
                ? Array.from({ length: 7 }, (_, rowIndex) => (
                    <div
                      className="token-activity__row"
                      role="row"
                      key={`day-row-${rowIndex}`}
                    >
                      {profile.weeks.map((week, weekIndex) => {
                        const day = week.days.find(
                          (candidate) =>
                            (candidate.date.getDay() === 0
                              ? 7
                              : candidate.date.getDay()) ===
                            rowIndex + 1,
                        );
                        if (!day) return null;
                        const tooltipId = `token-tooltip-${day.dateKey}`;
                        return (
                          <span
                            className={`token-activity__cell intensity-${day.intensity}${
                              day.future ? " is-future" : ""
                            }`}
                            role="gridcell"
                            aria-label={day.title || undefined}
                            aria-describedby={
                              tooltip?.id === tooltipId ? tooltipId : undefined
                            }
                            data-date={day.dateKey}
                            key={day.dateKey}
                            tabIndex={!day.future && day.tokens > 0 ? 0 : -1}
                            onMouseEnter={(event) =>
                              revealTooltip(
                                event.currentTarget,
                                tooltipId,
                                day.title,
                              )
                            }
                            onMouseLeave={() => dismissTooltip(tooltipId)}
                            onFocus={(event) =>
                              revealTooltip(
                                event.currentTarget,
                                tooltipId,
                                day.title,
                              )
                            }
                            onBlur={() => dismissTooltip(tooltipId)}
                            style={{
                              gridColumn: weekIndex + 1,
                              gridRow: rowIndex + 1,
                            }}
                          />
                        );
                      })}
                    </div>
                  ))
                : (
                    <div className="token-activity__row" role="row">
                      {weeklyActivity.map((week, weekIndex) => {
                        const tooltipId = `token-tooltip-week-${week.key}`;
                        return (
                          <span
                            className={`token-activity__cell intensity-${week.intensity}`}
                            role="gridcell"
                            aria-label={week.title}
                            aria-describedby={
                              tooltip?.id === tooltipId ? tooltipId : undefined
                            }
                            data-week={week.key}
                            key={week.key}
                            tabIndex={week.tokens > 0 ? 0 : -1}
                            onMouseEnter={(event) =>
                              revealTooltip(
                                event.currentTarget,
                                tooltipId,
                                week.title,
                              )
                            }
                            onMouseLeave={() => dismissTooltip(tooltipId)}
                            onFocus={(event) =>
                              revealTooltip(
                                event.currentTarget,
                                tooltipId,
                                week.title,
                              )
                            }
                            onBlur={() => dismissTooltip(tooltipId)}
                            style={{ gridColumn: weekIndex + 1, gridRow: 1 }}
                          />
                        );
                      })}
                    </div>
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

      {tooltip && (
        <div
          ref={tooltipRef}
          id={tooltip.id}
          className={`token-activity__tooltip is-${tooltipPosition.placement}`}
          role="tooltip"
          style={{
            left: tooltipPosition.left,
            top: tooltipPosition.top,
          }}
        >
          {tooltip.label}
        </div>
      )}
    </main>
  );
}
