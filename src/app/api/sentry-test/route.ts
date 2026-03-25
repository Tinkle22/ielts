import * as Sentry from "@sentry/nextjs";

export async function GET() {
  throw new Error("Sentry test error: API route failure simulation.");
}

export async function POST() {
  Sentry.captureMessage("Sentry test message: POST /api/sentry-test hit.", "info");
  throw new Error("Sentry test error: API route POST failure simulation.");
}
