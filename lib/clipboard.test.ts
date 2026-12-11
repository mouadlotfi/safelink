import { afterEach, describe, expect, it, vi } from "vitest";
import { copyText } from "./clipboard";

const setClipboard = (value: unknown): void => {
  Object.defineProperty(navigator, "clipboard", { value, configurable: true });
};

afterEach(() => {
  setClipboard(undefined);
});

describe("copyText", () => {
  it("throws when the clipboard API is unavailable", async () => {
    setClipboard(undefined);

    await expect(copyText("https://example.com/")).rejects.toThrow(/clipboard/i);
  });

  it("writes the value when the clipboard API is available", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    setClipboard({ writeText });

    await copyText("https://example.com/");

    expect(writeText).toHaveBeenCalledWith("https://example.com/");
  });

  it("propagates clipboard write failures", async () => {
    const writeText = vi.fn().mockRejectedValue(new Error("denied"));
    setClipboard({ writeText });

    await expect(copyText("https://example.com/")).rejects.toThrow("denied");
  });
});
