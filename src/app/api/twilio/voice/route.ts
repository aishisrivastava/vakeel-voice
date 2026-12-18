import { NextResponse } from "next/server";
import { generateGeminiText } from "@/lib/gemini";

export const maxDuration = 30;

function escapeXml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const speechResult = String(formData.get("SpeechResult") || "").trim();
    const callSid = String(formData.get("CallSid") || "PSTN-CALL");
    const merchant = String(
      new URL(request.url).searchParams.get("merchant") || "the merchant"
    );
    const amount = String(
      new URL(request.url).searchParams.get("amount") || "the disputed amount"
    );
    const orderId = String(
      new URL(request.url).searchParams.get("orderId") || "the order ID"
    );

    let reply =
      `Hello, I am calling via VakeelVoice on behalf of the customer regarding delayed refund of rupees ${amount} for order ${orderId} with ${merchant}. Please provide a grievance ticket ID and refund SLA under RBI guidelines.`;

    if (speechResult) {
      const prompt = `You are VakeelVoice on a live PSTN phone call (${callSid}) with ${merchant} support regarding a â‚¹${amount} refund for Order ${orderId}.
The support agent or IVR just said: "${speechResult}"
Respond in 2 concise spoken sentences (no markdown). Cite RBI TAT / Consumer Protection E-Commerce Rules 2020 if they stall, and ask for Ticket ID and SLA days.`;
      const generated = await generateGeminiText(prompt, 0.3);
      if (generated) reply = generated;
    }

    const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Gather input="speech" language="en-IN" speechTimeout="auto" action="/api/twilio/voice?merchant=${encodeURIComponent(merchant)}&amp;amount=${encodeURIComponent(amount)}&amp;orderId=${encodeURIComponent(orderId)}" method="POST">
    <Say voice="Polly.Aditi" language="en-IN">${escapeXml(reply)}</Say>
  </Gather>
  <Say voice="Polly.Aditi" language="en-IN">We did not receive a response. Please note our statutory notice has been logged. Goodbye.</Say>
</Response>`;

    return new NextResponse(twiml, {
      status: 200,
      headers: { "Content-Type": "text/xml; charset=utf-8" },
    });
  } catch (error) {
    const msg =
      error instanceof Error ? error.message : "Twilio webhook processing error";
    const fallbackTwiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say>VakeelVoice encountered a temporary error: ${escapeXml(msg)}</Say>
</Response>`;
    return new NextResponse(fallbackTwiml, {
      status: 200,
      headers: { "Content-Type": "text/xml; charset=utf-8" },
    });
  }
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  return NextResponse.json({
    endpoint: "/api/twilio/voice",
    status: "ready",
    usage:
      "Configure this URL as the Voice Webhook (HTTP POST) in Twilio Console to bridge real PSTN calls into Gemini.",
    webhookExample: `${url.origin}/api/twilio/voice?merchant=AeroIndia&amount=14500&orderId=ORD-99421`,
  });
}

