import { formatDateKey } from "@timekeep/core";
import { and, type DbExecutor, eq, inArray, membership, user } from "@timekeep/db";

import type { EmailContent } from "../mail";

/** The invoice emails (Phase 6d), sent through the outbox, and who gets the workspace's. */

type Email = { subject: string } & EmailContent;

/** The active owners' and admins' addresses: who hears about overdue and unsent invoices. */
export async function activeAdminEmails(
  db: Pick<DbExecutor, "select">,
  workspaceId: string,
): Promise<string[]> {
  const rows = await db
    .select({ email: user.email })
    .from(membership)
    .innerJoin(user, eq(user.id, membership.userId))
    .where(
      and(
        eq(membership.workspaceId, workspaceId),
        eq(membership.status, "ACTIVE"),
        inArray(membership.role, ["owner", "admin"]),
      ),
    )
    .orderBy(user.email);
  return [...new Set(rows.map((r) => r.email.trim().toLowerCase()))];
}

/** To the client, with the PDF attached (decision 24). */
export function invoiceSentEmail(b: {
  appUrl: string;
  number: string;
  companyName: string;
  /** Formatted: "₱1,562.40". */
  totalText: string;
  dueDate: string;
  publicPath: string;
}): Email {
  return {
    subject: `Invoice ${b.number} from ${b.companyName}`,
    title: `Invoice ${b.number}`,
    intro: `${b.companyName} sent you invoice ${b.number} for ${b.totalText}, due ${formatDateKey(b.dueDate)}. The PDF is attached.`,
    cta: { label: "View invoice", url: `${b.appUrl}${b.publicPath}` },
  };
}

/** To the owners and admins, once per invoice, by the daily job (decision 21). */
export function invoiceOverdueEmail(b: {
  appUrl: string;
  slug: string;
  invoiceId: string;
  number: string;
  clientName: string;
  balanceText: string;
  dueDate: string;
}): Email {
  return {
    subject: `Invoice ${b.number} is overdue`,
    title: `${b.number} is overdue`,
    intro: `${b.clientName}'s invoice ${b.number} was due ${formatDateKey(b.dueDate)}; ${b.balanceText} is still outstanding.`,
    cta: { label: "Open invoice", url: `${b.appUrl}/w/${b.slug}/invoices/${b.invoiceId}` },
  };
}

/** To the owners and admins, once, when the client's email of a sent invoice could not be delivered. */
export function invoiceSendFailedEmail(b: {
  appUrl: string;
  slug: string;
  invoiceId: string;
  number: string;
  clientName: string;
}): Email {
  return {
    subject: `${b.number} could not be emailed to ${b.clientName}`,
    title: `${b.number} was not delivered`,
    intro: `The invoice ${b.number} is marked as sent, but its email to ${b.clientName} could not be delivered after several tries. Check the client's email address, then send them the invoice's link or PDF yourself.`,
    cta: { label: "Open invoice", url: `${b.appUrl}/w/${b.slug}/invoices/${b.invoiceId}` },
  };
}

/** To the owners and admins, once per template and period, when a recurring template could not run. */
export function recurringFailedEmail(b: {
  appUrl: string;
  slug: string;
  templateName: string;
  clientName: string;
  /** The service's message, or "Something went wrong on our side. Try again." */
  reason: string;
}): Email {
  return {
    subject: `${b.templateName}: the recurring invoice could not be created`,
    title: "A recurring invoice was not created",
    intro: `The recurring invoice "${b.templateName}" for ${b.clientName} could not be created: ${b.reason} The daily job tries again for a month; fix the template or create the invoice by hand.`,
    cta: {
      label: "Open recurring invoices",
      url: `${b.appUrl}/w/${b.slug}/invoices?tab=recurring`,
    },
  };
}

/** To the owners and admins when a recurring template set to send left a draft (decision 27). */
export function recurringUnsentEmail(b: {
  appUrl: string;
  slug: string;
  invoiceId: string;
  number: string;
  templateName: string;
  clientName: string;
  /** Why it was not sent: "the client has no email address." */
  reason: string;
}): Email {
  return {
    subject: `${b.templateName}: ${b.number} needs sending`,
    title: `${b.number} is waiting as a draft`,
    intro: `The recurring invoice "${b.templateName}" created ${b.number} for ${b.clientName} but could not send it: ${b.reason} Fix that, or send the draft by hand.`,
    cta: { label: "Open invoice", url: `${b.appUrl}/w/${b.slug}/invoices/${b.invoiceId}` },
  };
}
