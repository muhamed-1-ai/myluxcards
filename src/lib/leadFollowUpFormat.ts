/**
 * Formats a scheduled follow-up date and time into a readable label,
 * with relative dates (Today, Tomorrow, Overdue), distant date warnings,
 * and full localized tooltips.
 */
export function formatFollowUpReadable(
  scheduledAt: string | null | undefined,
  type?: string,
  note?: string
) {
  if (!scheduledAt) {
    return {
      isScheduled: false,
      badgeText: "Schedule follow-up",
      subText: undefined,
      badgeClass: "",
      fullTooltip: "No follow-up scheduled. Click to schedule.",
    };
  }

  const date = new Date(scheduledAt);
  if (isNaN(date.getTime())) {
    return {
      isScheduled: false,
      badgeText: "Schedule follow-up",
      subText: undefined,
      badgeClass: "",
      fullTooltip: "Invalid follow-up date.",
    };
  }

  const now = new Date();
  const timeStr = date.toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });

  const fullTooltip = `${date.toLocaleDateString("en-IN", {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })} ${type ? `(${type})` : ""} ${note ? `· ${note}` : ""}`.trim();

  // Check distant year (> 2035)
  if (date.getFullYear() > 2035) {
    const formattedDate = date.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    return {
      isScheduled: true,
      badgeText: `⚠️ ${formattedDate}`,
      subText: timeStr,
      badgeClass: "crm-followup-badge-distant",
      fullTooltip: `Distant follow-up: ${fullTooltip}`,
    };
  }

  const todayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const targetDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffTime = targetDate.getTime() - todayDate.getTime();
  const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    const absDays = Math.abs(diffDays);
    const overdueLabel = absDays === 1 ? "Overdue · 1 day" : `Overdue · ${absDays} days`;
    return {
      isScheduled: true,
      badgeText: overdueLabel,
      subText: timeStr,
      badgeClass: "crm-followup-badge-overdue",
      fullTooltip: `Overdue follow-up: ${fullTooltip}`,
    };
  } else if (diffDays === 0) {
    if (date.getTime() < now.getTime()) {
      return {
        isScheduled: true,
        badgeText: "Overdue · Today",
        subText: timeStr,
        badgeClass: "crm-followup-badge-overdue",
        fullTooltip: `Overdue today: ${fullTooltip}`,
      };
    }
    return {
      isScheduled: true,
      badgeText: `Today, ${timeStr}`,
      subText: type ? type.toUpperCase() : undefined,
      badgeClass: "crm-followup-badge-today",
      fullTooltip,
    };
  } else if (diffDays === 1) {
    return {
      isScheduled: true,
      badgeText: `Tomorrow, ${timeStr}`,
      subText: type ? type.toUpperCase() : undefined,
      badgeClass: "crm-followup-badge-tomorrow",
      fullTooltip,
    };
  } else {
    const formattedDate = date.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: date.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
    });
    return {
      isScheduled: true,
      badgeText: `${formattedDate}, ${timeStr}`,
      subText: type ? type.toUpperCase() : undefined,
      badgeClass: "crm-followup-badge-future",
      fullTooltip,
    };
  }
}
