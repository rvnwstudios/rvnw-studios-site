import { createElement } from "react";
import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { inquirySchema } from "@/lib/inquiry";
import { detectBlockingBotHeuristic, isPlausiblePhone } from "@/lib/inquiry-heuristics.server";
import { sql } from "@/lib/db";
import InternalNotificationEmail from "@/emails/InternalNotificationEmail";
import ConfirmationEmail from "@/emails/ConfirmationEmail";

const INTERNAL_INBOX = "marcos@rvnwstudios.com";
const FROM_ADDRESS = "RVNW Studios <notifications@rvnwstudios.com>";

// Anti-bot: minimum time (ms) between form load and submit. Real users
// take several seconds to fill this out; bots submit near-instantly.
const MIN_SUBMIT_MS = 3000;

const TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

// Logs and persists a bot rejection. `detail` carries the specific
// value(s) that tripped the check (for later false-positive auditing);
// `rawBody` is the full submitted payload for deeper inspection. Awaited
// before the response returns so the write isn't lost to an early
// function teardown, but a DB hiccup here must never block the
// fake-success response the caller is about to send.
async function logRejection(reason: string, detail: Record<string, unknown>, rawBody: unknown) {
  console.log(`bot_rejected: ${reason}`, detail);
  try {
    await sql`
      insert into rejected_inquiries (reason, detail, raw_payload)
      values (${reason}, ${JSON.stringify(detail)}::jsonb, ${JSON.stringify(rawBody)}::jsonb)
    `;
  } catch (err) {
    console.error("Failed to persist rejected inquiry", err);
  }
}

type TurnstileOutcome =
  | { status: "verified" }
  | { status: "failed"; errorCodes: string[] }
  | { status: "unreachable"; reason: string };

// Verifies the client-side Turnstile token against Cloudflare's siteverify
// API. A genuine verification failure (bad/missing token) is a bot signal
// and returns "failed". Cloudflare's API being unreachable — or
// TURNSTILE_SECRET_KEY not being configured yet — is NOT evidence about
// the submitter and returns "unreachable" instead; the caller must fail
// open on that status rather than reject a real submission over an outage
// or a not-yet-finished setup.
async function verifyTurnstile(token: string | undefined, remoteIp: string | undefined): Promise<TurnstileOutcome> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    return { status: "unreachable", reason: "TURNSTILE_SECRET_KEY is not configured" };
  }
  if (!token) {
    return { status: "failed", errorCodes: ["missing-input-response"] };
  }

  const params = new URLSearchParams({ secret, response: token });
  if (remoteIp) params.set("remoteip", remoteIp);

  try {
    const res = await fetch(TURNSTILE_VERIFY_URL, { method: "POST", body: params });
    if (!res.ok) {
      return { status: "unreachable", reason: `siteverify responded ${res.status}` };
    }
    const json = (await res.json()) as { success: boolean; "error-codes"?: string[] };
    if (json.success) return { status: "verified" };
    return { status: "failed", errorCodes: json["error-codes"] ?? [] };
  } catch (err) {
    return { status: "unreachable", reason: err instanceof Error ? err.message : "unknown fetch error" };
  }
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "That request wasn't readable." }, { status: 400 });
  }

  if (body && typeof body === "object") {
    const rawBody = body;
    const { turnstileToken, company_website, formLoadedAt, ...rest } = body as Record<string, unknown>;

    // Layer 0: Turnstile, verified before honeypot/time-trap per spec.
    const remoteIp =
      request.headers.get("x-nf-client-connection-ip") ??
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      undefined;
    const turnstileOutcome = await verifyTurnstile(
      typeof turnstileToken === "string" ? turnstileToken : undefined,
      remoteIp,
    );
    if (turnstileOutcome.status === "failed") {
      await logRejection("turnstile_failed", { errorCodes: turnstileOutcome.errorCodes }, rawBody);
      return NextResponse.json({ ok: true });
    }
    if (turnstileOutcome.status === "unreachable") {
      // Fail open: an outage or an unset secret key isn't evidence the
      // submitter is a bot. Let the request continue through the
      // remaining checks instead of eating a real submission.
      console.warn("turnstile_unreachable — proceeding without verification", { reason: turnstileOutcome.reason });
    }

    if (typeof company_website === "string" && company_website.trim() !== "") {
      await logRejection("honeypot_filled", { company_website }, rawBody);
      return NextResponse.json({ ok: true });
    }

    const elapsed = typeof formLoadedAt === "number" ? Date.now() - formLoadedAt : undefined;
    if (elapsed === undefined || elapsed < MIN_SUBMIT_MS) {
      await logRejection("submitted_too_fast", { elapsedMs: elapsed ?? null, formLoadedAt: formLoadedAt ?? null }, rawBody);
      return NextResponse.json({ ok: true });
    }

    body = rest;
  }

  // Server-side validation before either email sends, regardless of the
  // form's own client-side checks (Inquiry Email Template.md).
  const parsed = inquirySchema.safeParse(body);
  if (!parsed.success) {
    const fieldErrors = parsed.error.flatten().fieldErrors;
    return NextResponse.json({ error: "Some fields need a second look.", fieldErrors }, { status: 400 });
  }

  const data = parsed.data;

  // Second bot layer: patient/scripted submissions that clear the
  // honeypot and time-trap but drop garbage into otherwise valid-shaped
  // fields. Runs on the already-validated payload so a real user's
  // genuine validation error still surfaces normally above, and only
  // heuristically-flagged garbage gets the silent fake-success treatment.
  // Phone is intentionally NOT part of this gate — see below.
  const botCheck = detectBlockingBotHeuristic(data);
  if (botCheck) {
    const detail = botCheck === "name_heuristic" ? { name: data.name } : { projectDetails: data.projectDetails };
    await logRejection(botCheck, detail, data);
    return NextResponse.json({ ok: true });
  }

  // Phone heuristic never rejects a submission — an optional field with a
  // false positive there shouldn't be able to disappear a real lead. It
  // only gets flagged for a human to eyeball, via the internal email and
  // a non-blocking log line.
  const phoneSuspicious = data.phone ? !isPlausiblePhone(data.phone) : false;
  if (phoneSuspicious) {
    console.log("phone_suspicious", { phone: data.phone, name: data.name, email: data.email });
  }

  // Best-effort: a DB hiccup shouldn't block a lead from reaching email,
  // which is why this isn't awaited into the error response below.
  try {
    await sql`
      insert into inquiries (
        name, email, phone, company, project_details, vertical, disciplines, budget, timeline,
        source_vertical, source_page, utm_source, utm_medium, utm_campaign, utm_content, utm_term
      )
      values (
        ${data.name}, ${data.email}, ${data.phone || null}, ${data.company || null}, ${data.projectDetails}, ${data.vertical || null}, ${data.disciplines}, ${data.budget || null}, ${data.timeline || null},
        ${data.sourceVertical || null}, ${data.sourcePage || null}, ${data.utmSource || null}, ${data.utmMedium || null}, ${data.utmCampaign || null}, ${data.utmContent || null}, ${data.utmTerm || null}
      )
    `;
  } catch (err) {
    console.error("Failed to log inquiry to database", err);
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error("RESEND_API_KEY is not configured.");
    return NextResponse.json({ error: "Email delivery isn't configured yet." }, { status: 500 });
  }

  const resend = new Resend(apiKey);
  const submittedAt = new Date().toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/Los_Angeles",
  });

  try {
    const [internalResult, confirmationResult] = await Promise.all([
      resend.emails.send({
        from: FROM_ADDRESS,
        to: INTERNAL_INBOX,
        replyTo: data.email,
        subject: `New inquiry — ${data.name}`,
        react: createElement(InternalNotificationEmail, { ...data, submittedAt, phoneSuspicious }),
      }),
      resend.emails.send({
        from: FROM_ADDRESS,
        to: data.email,
        replyTo: "hello@rvnwstudios.com",
        subject: "We've got your project details",
        react: createElement(ConfirmationEmail, { name: data.name }),
      }),
    ]);

    if (internalResult.error || confirmationResult.error) {
      console.error("Resend error", internalResult.error, confirmationResult.error);
      return NextResponse.json({ error: "Something went wrong sending that." }, { status: 502 });
    }
  } catch (err) {
    console.error("Inquiry email send failed", err);
    return NextResponse.json({ error: "Something went wrong sending that." }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
