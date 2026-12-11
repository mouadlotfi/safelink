export async function copyText(value: string): Promise<void> {
  if (!value) {
    return;
  }
  if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) {
    throw new Error("Clipboard access is unavailable in this browser.");
  }
  await navigator.clipboard.writeText(value);
}
