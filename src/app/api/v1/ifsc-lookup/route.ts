import { NextResponse } from "next/server";

const ifscPattern = /^[A-Z]{4}0[A-Z0-9]{6}$/;

export async function GET(request: Request) {
  const ifsc = (new URL(request.url).searchParams.get("ifsc") || "").trim().toUpperCase();
  if (!ifscPattern.test(ifsc)) {
    return NextResponse.json({ error: "Enter a valid 11-character IFSC code." }, { status: 400 });
  }

  try {
    const response = await fetch(`https://ifsc.razorpay.com/${encodeURIComponent(ifsc)}`, {
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
    if (response.status === 404) {
      return NextResponse.json({ error: "IFSC code was not found." }, { status: 404 });
    }
    if (!response.ok) throw new Error("IFSC lookup service returned an error.");

    const bank = (await response.json()) as { IFSC?: string; BANK?: string; BRANCH?: string; CITY?: string; STATE?: string };
    return NextResponse.json({
      data: {
        ifsc: String(bank.IFSC || ifsc),
        bankName: String(bank.BANK || ""),
        branch: String(bank.BRANCH || ""),
        city: String(bank.CITY || ""),
        state: String(bank.STATE || ""),
      },
    });
  } catch {
    return NextResponse.json({ error: "Could not look up this IFSC right now. You can enter the bank name manually." }, { status: 502 });
  }
}
