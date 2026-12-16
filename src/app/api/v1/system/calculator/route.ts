import { NextResponse } from "next/server";

// Native applications must never be launched by a request from a remote browser.
// The transaction form now provides its own client-side calculator.
export async function POST() {
  return NextResponse.json(
    {
      success: false,
      error: "The native calculator endpoint is disabled. Use the in-app calculator.",
    },
    { status: 410 },
  );
}
