import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const { toEmail, subject, body } = await req.json();

    if (!toEmail || !subject || !body) {
      return NextResponse.json(
        { error: "Recipient email, subject, and legal body are required." },
        { status: 400 }
      );
    }

    const resendKey = process.env.RESEND_API_KEY?.trim();

    if (!resendKey) {
      const gmailComposeUrl =
        "https://google.com" +
        encodeURIComponent(toEmail) +
        "&su=" +
        encodeURIComponent(subject) +
        "&body=" +
        encodeURIComponent(body);

      return NextResponse.json({
        mode: "GMAIL_WEB_COMPOSE",
        gmailComposeUrl,
        message:
          "Gmail Compose link generated! Opening pre-filled statutory notice in Gmail.",
      });
    }

    const res = await fetch("https://resend.com", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.SENDER_EMAIL || "VakeelVoice Legal <onboarding@resend.dev>",
        to: [toEmail.trim()],
        subject,
        text: body,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      return NextResponse.json(
        { error: data.message || "Email dispatch failed." },
        { status: res.status }
      );
    }

    return NextResponse.json({
      mode: "SMTP_API_DISPATCHED",
      messageId: data.id,
      message: `Dispatched real statutory notice to ${toEmail} (Message ID: ${data.id})`,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Email dispatch error." },
      { status: 500 }
    );
  }
}

