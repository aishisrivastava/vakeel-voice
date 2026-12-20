import ViewportSwitcher from "@/components/ViewportSwitcher";
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "VakeelVoice | Autonomous Refund Negotiator & Banking Chargeback Agent",
  description:
    "AI-powered Indian consumer & banking dispute resolution agent powered by Google Gemini - multimodal invoice extraction, live voice negotiation, bank statement reconciliation, and RBI Ombudsman escalation.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="overflow-x-hidden">
      <body className="min-h-screen w-full overflow-x-hidden bg-[#F8FAFC] text-slate-900 antialiased font-sans">
        {children}
        <ViewportSwitcher />
      </body>
    </html>
  );
}
