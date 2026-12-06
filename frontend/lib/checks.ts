import type { CheckStatus } from "@/lib/api/types";
import type { Status } from "@/lib/design/tokens";

/**
 * Maps the API's rule-check outcomes onto the four pill styles. The wording stays neutral:
 * statuses describe the budget figure, never the office ("Below rule", not "violation").
 */
const CHECK_DISPLAY: Record<CheckStatus, { status: Status; label?: string }> = {
  pass: { status: "pass" },
  // 5% floor check: "at the floor" (4.75–5.25%) is neutral, since meeting the minimum is not a finding either way.
  below: { status: "below", label: "Below the floor" },
  at_floor: { status: "info", label: "At the floor" },
  above: { status: "pass", label: "Above the floor" },
  check: { status: "near", label: "Check split" },
  flag: { status: "near", label: "Needs attention" },
  info: { status: "info" },
  no_data: { status: "info", label: "No data" },
};

export function checkDisplay(status: CheckStatus | string) {
  return CHECK_DISPLAY[status as CheckStatus] ?? CHECK_DISPLAY.no_data;
}
