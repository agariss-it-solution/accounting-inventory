import { compare } from "bcryptjs";

export async function verifyTransactionPasscode(settings: Record<string, unknown>) {
  if (!settings.passcodeTransactionEditDelete) return true;
  const expected = String(settings.transactionEditPasscodeHash || "");
  if (!expected) {
    window.alert("Set a transaction edit/delete passcode in Settings first.");
    return false;
  }
  const value = window.prompt("Enter the transaction edit/delete passcode");
  if (value === null) return false;
  const matches = await compare(value, expected);
  if (!matches) window.alert("Incorrect passcode.");
  return matches;
}
