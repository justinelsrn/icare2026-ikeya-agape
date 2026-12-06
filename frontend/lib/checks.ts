import type { CheckStatus } from "@/lib/api/types";
import type { Status } from "@/lib/design/tokens";

/**
 * Maps the API's rule-check outcomes onto the four pill styles. The wording stays neutral:
 * statuses describe the budget figure, never the office ("Below rule", not "violation").
 */
const CHECK_DISPLAY: Record<CheckStatus, { status: Status; label?: string }> = {
  pass: { status: "pass" },
  near: { status: "near" },
  below: { status: "below" },
  check: { status: "near", label: "Check split" },
  flag: { status: "near", label: "Needs attention" },
  info: { status: "info" },
  no_data: { status: "info", label: "No data" },
};

export function checkDisplay(status: CheckStatus | string) {
  return CHECK_DISPLAY[status as CheckStatus] ?? CHECK_DISPLAY.no_data;
}
