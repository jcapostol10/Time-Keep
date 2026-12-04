import "server-only";

import { APIError } from "better-auth/api";

import { CatalogError } from "@/server/catalog/errors";
import { ScheduleError } from "@/server/schedule/assignments";
import { TimeEntryError } from "@/server/time-entries";
import { WorkspaceAccessError } from "@/server/workspace-access";
import { type ActionResult, fail } from "@/lib/action-result";

/**
 * The message a server action may show the user. Known errors carry their
 * own (Better Auth's APIError included: its messages are written for the
 * person); anything else (a database error, a bug) is logged and hidden,
 * since its text would be SQL with parameters, or a stack.
 */
export function userErrorMessage(error: unknown): string {
  if (
    error instanceof WorkspaceAccessError ||
    error instanceof CatalogError ||
    error instanceof TimeEntryError ||
    error instanceof ScheduleError ||
    error instanceof APIError
  ) {
    return error.message;
  }
  console.error("[action] unexpected error", error);
  return "Something went wrong on our side. Try again.";
}

/**
 * The failed result for an error; a required-field refusal names its field,
 * and a write into submitted time without a note names `note`, so the client
 * asks for one and retries (Phase 5a).
 */
export function actionFailure(error: unknown): ActionResult<never> {
  const message = userErrorMessage(error);
  if (error instanceof TimeEntryError && error.code === "NOTE_REQUIRED") {
    return fail(message, { note: [message] });
  }
  if (error instanceof TimeEntryError && error.field)
    return fail(message, { [error.field]: [message] });
  if (error instanceof ScheduleError && error.field) {
    return fail(message, { [error.field]: [message] });
  }
  return fail(message);
}

/**
 * The failed result of a catalog action: a change that needs the person's
 * confirmation first (a currency relabel) names `confirmCurrencyChange`, so
 * the form asks and resends, as the workspace settings do.
 */
export function catalogFailure(error: unknown): ActionResult<never> {
  const message = userErrorMessage(error);
  if (error instanceof CatalogError && error.code === "CONFIRM") {
    return fail(message, { confirmCurrencyChange: [message] });
  }
  return fail(message);
}
