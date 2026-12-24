/** Receiving details are public checkout configuration, not authentication secrets.
 * Set all five values before building the app to enable manual bank transfer.
 * No real account details or fallback values are stored in source control.
 */
export const BANK_TRANSFER = {
  bank: process.env.NEXT_PUBLIC_BANK_NAME?.trim() ?? "",
  title: process.env.NEXT_PUBLIC_BANK_ACCOUNT_TITLE?.trim() ?? "",
  account: process.env.NEXT_PUBLIC_BANK_ACCOUNT_NUMBER?.trim() ?? "",
  iban: process.env.NEXT_PUBLIC_BANK_IBAN?.trim() ?? "",
  branch: process.env.NEXT_PUBLIC_BANK_BRANCH?.trim() ?? "",
} as const;

export const BANK_TRANSFER_ENABLED = Object.values(BANK_TRANSFER).every(Boolean);
