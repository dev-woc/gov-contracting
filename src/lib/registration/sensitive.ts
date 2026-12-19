const DIGIT_RUN = /\d{9,}/;
const EIN_FORMAT = /\d{2}-\d{7}/;

const CREDENTIAL_WORDS =
  /\b(password|passcode|passwd|ein|tin|ssn|routing|account\s*number|acct|mpin|cage\s*code|api\s*key|token|secret)\b/i;

const REJECTION_MESSAGE =
  "Note rejected: looks like it contains a credential or identifier; do not record credentials here";

export function assertNoCredentials(text: string): void {
  if (DIGIT_RUN.test(text) || EIN_FORMAT.test(text) || CREDENTIAL_WORDS.test(text)) {
    throw new Error(REJECTION_MESSAGE);
  }
}
