import type { SamOpportunityRow } from "@/lib/sam/normalize";
import type { PoolLlmConfig } from "@/lib/fit-scoring/pool-llm";
import { draftQuote } from "@/lib/quote-drafts/pool-llm";
import { reviewDraft, reviewStatusFor, type ReviewStatus } from "@/lib/quote-drafts/review";
import { COMPANY_PROFILE } from "@/config/company-profile";

export const DRAFT_VERSION = "draft-v1";

export type GenerateQuoteDraftOptions = {
  llm: PoolLlmConfig;
  registrationStatus: string;
};

export type GenerateQuoteDraftSuccess = {
  ok: true;
  noticeId: string;
  model: string;
  draftVersion: string;
  draftText: string;
  reviewStatus: ReviewStatus;
  reviewFlags: string[];
};

export type GenerateQuoteDraftFailure = {
  ok: false;
  noticeId: string;
  reason: string;
};

export type GenerateQuoteDraftResult =
  | GenerateQuoteDraftSuccess
  | GenerateQuoteDraftFailure;

export async function generateQuoteDraft(
  row: SamOpportunityRow,
  fitRationale: string,
  { llm, registrationStatus }: GenerateQuoteDraftOptions,
): Promise<GenerateQuoteDraftResult> {
  const llmResult = await draftQuote(row, fitRationale, registrationStatus, llm);

  if (!llmResult.ok) {
    return { ok: false, noticeId: row.notice_id, reason: llmResult.reason };
  }

  const review = reviewDraft(llmResult.draft, COMPANY_PROFILE, registrationStatus);

  return {
    ok: true,
    noticeId: row.notice_id,
    model: llm.model,
    draftVersion: DRAFT_VERSION,
    draftText: review.finalText,
    reviewStatus: reviewStatusFor(review.flags),
    reviewFlags: review.flags,
  };
}
