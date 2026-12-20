export interface GeminiReasoningLog {
  id: string;
  callNumber: number;
  stage: string;
  endpoint: string;
  model: string;
  timestamp: string;
  latencyMs: number;
  status: "success" | "error";
  promptTokens?: number;
  candidatesTokens?: number;
  thoughtsTokens?: number;
  totalTokens?: number;
  thinkingSummary: string;
  decisionSummary: string;
  rawOutputPreview?: string;
}

export interface ApplicableGuideline {
  code: string;
  title: string;
  authority: string;
  relevance: string;
}

export interface InvoiceExtraction {
  merchantName: string;
  merchantCategory: string;
  transactionDate: string;
  orderId: string;
  utrId: string;
  disputedAmountInr: number;
  paymentMethod: string;
  customerName: string;
  customerEmail: string;
  bankName: string;
  disputeSummary: string;
  disputeRaised?: boolean;
  userProblemStatement?: string;
  applicableGuidelines: ApplicableGuideline[];
  reasoningTrace: string;
  nodalOfficerEmail?: string;
  customerSupportContact?: string;
  groundingSources?: Array<{ title: string; uri: string }>;
}

export interface TranscriptMessage {
  id: string;
  speaker: "SUPPORT_AGENT" | "VAKEEL_AI" | "SYSTEM";
  text: string;
  timestamp: string;
  citedRule?: string;
  tacticalIntent?: string;
}

export interface NegotiationTerms {
  ticketId: string | null;
  confirmedRefundAmountInr: number | null;
  slaDays: number | null;
  agentName: string | null;
  escalationLevel: string;
  negotiationStatus: "IN_PROGRESS" | "TERMS_SECURED" | "HOSTILE_REFUSAL";
}

export interface NegotiateResponse {
  replyText: string;
  citedRule: string;
  tacticalIntent: string;
  extractedTerms: NegotiationTerms;
  reasoningTrace: string;
  log: GeminiReasoningLog;
}

export interface NodalOfficerEmail {
  toEmail: string;
  ccEmail: string;
  subject: string;
  body: string;
  timestampIso: string;
  legalBasis: string;
  reasoningTrace: string;
}

export interface MatchedTransaction {
  date: string;
  description: string;
  referenceId: string;
  debitInr: number;
  creditInr: number;
  matchReason: string;
}

export interface StatementReconciliation {
  refund_found: boolean;
  matching_transactions: MatchedTransaction[];
  scanned_transaction_count: number;
  statement_period: string;
  original_debit_verified: boolean;
  sla_deadline_date: string;
  penalty_eligible_days: number;
  estimated_rbi_compensation_inr: number;
  discrepancy_summary: string;
  reasoning_trace: string;
}

export interface LegalDocumentData {
  title: string;
  referenceNumber: string;
  date: string;
  recipientBlock: string;
  senderBlock: string;
  subject: string;
  sections: Array<{
    heading: string;
    body: string;
  }>;
  factsTable: Array<{
    field: string;
    value: string;
  }>;
  annexures: string[];
  prayerRelief: string;
  signatureBlock: string;
}

export interface GeneratedLegalSuite {
  chargebackApplication: LegalDocumentData;
  ombudsmanNotice: LegalDocumentData;
  reasoningTrace: string;
}
