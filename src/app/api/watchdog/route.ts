import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      ticketId = "GRV-4920-902",
      merchantName = "SkyYatra Aviation & Holidays Pvt. Ltd.",
      disputedAmountInr = 14850,
      slaDays = 5,
      simulatedDaysElapsed = 6,
    } = body;

    const overdueDays = Math.max(0, Number(simulatedDaysElapsed) - Number(slaDays));
    const accruedRbiPenaltyInr = overdueDays * 100;
    const isBreached = overdueDays > 0;

    return NextResponse.json({
      checkedAt: new Date().toISOString(),
      schedulerSource: "Cloud Scheduler / VakeelVoice Watchdog Cron",
      ticketId,
      merchantName,
      disputedAmountInr: Number(disputedAmountInr),
      promisedSlaDays: Number(slaDays),
      simulatedDaysElapsed: Number(simulatedDaysElapsed),
      overdueDays,
      accruedRbiPenaltyInr,
      totalClaimableInr: Number(disputedAmountInr) + accruedRbiPenaltyInr,
      status: isBreached ? "SLA_BREACHED_AUTO_ESCALATED" : "WITHIN_SLA_MONITORING",
      rbiCircular: "RBI/2019-20/67 DPSS.CO.PD No. 629/02.14.006/2019-20 (₹100/day TAT Penalty)",
      recommendedAction: isBreached
        ? "Auto-trigger Stage 3 Forensic Bank Statement Audit & Stage 4 Chargeback / RB-IOS 2021 Filing."
        : "Continue passive daily ledger polling until SLA deadline expires.",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Watchdog check failed." },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json({
    service: "VakeelVoice Autonomous SLA Watchdog",
    status: "ARMED",
    mandate: "RBI TAT Circular DPSS.CO.PD No. 629 (₹100/day auto-compensation)",
    timestamp: new Date().toISOString(),
  });
}

