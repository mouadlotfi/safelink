import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  cleanUrl: vi.fn(),
  fetchAlternativeFrontend: vi.fn(),
  copyText: vi.fn(),
  showToast: vi.fn(),
}));

vi.mock("@/lib/api-client", () => ({
  cleanUrl: mocks.cleanUrl,
  fetchAlternativeFrontend: mocks.fetchAlternativeFrontend,
  fetchStats: vi.fn(),
}));

vi.mock("@/lib/clipboard", () => ({
  copyText: mocks.copyText,
}));


vi.mock("@/components/toast", () => ({
  useToast: () => ({ showToast: mocks.showToast }),
}));

vi.mock("@/components/links-cleaned-counter", () => ({
  STATS_UPDATED_EVENT: "safelink:stats-updated",
}));

import { UrlProcessor } from "./url-processor";

const CLEANED = "https://example.com/";
const TRACKED = "https://example.com/?utm_source=newsletter";

const pasteInto = (textarea: HTMLElement, text: string) =>
  fireEvent.paste(textarea, {
    clipboardData: { getData: () => text },
  });

beforeEach(() => {
  mocks.cleanUrl.mockReset();
  mocks.fetchAlternativeFrontend.mockReset();
  mocks.copyText.mockReset();
  mocks.showToast.mockReset();
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("UrlProcessor", () => {
  it("cleans a single pasted URL, shows the result and alternative frontend", async () => {
    mocks.cleanUrl.mockResolvedValue({
      original: TRACKED,
      cleaned: CLEANED,
      wasExpanded: false,
    });
    mocks.fetchAlternativeFrontend.mockResolvedValue({
      original: TRACKED,
      cleaned: CLEANED,
      service: "Example",
      alternative: "https://alt.example/",
      isCustomFrontend: true,
    });

    render(<UrlProcessor />);
    pasteInto(screen.getByLabelText("Enter URLs"), TRACKED);

    expect(await screen.findByText(CLEANED)).toBeInTheDocument();
    expect(screen.getByText("Alternative Frontend")).toBeInTheDocument();
    expect(screen.getByText("Example")).toBeInTheDocument();
    expect(screen.getByText("Custom")).toBeInTheDocument();
    expect(mocks.fetchAlternativeFrontend).toHaveBeenCalledWith(TRACKED);
    expect(screen.getByLabelText<HTMLTextAreaElement>("Enter URLs").value).toBe("");
  });

  it("shows the cleaned result while the alternative lookup is still pending", async () => {
    let resolveAlt!: (value: {
      original: string;
      cleaned: string;
      service: string;
      alternative: string;
      isCustomFrontend: boolean;
    }) => void;
    const altPromise = new Promise<Parameters<typeof resolveAlt>[0]>((resolve) => {
      resolveAlt = resolve;
    });

    mocks.cleanUrl.mockResolvedValue({ original: TRACKED, cleaned: CLEANED, wasExpanded: false });
    mocks.fetchAlternativeFrontend.mockReturnValue(altPromise);

    render(<UrlProcessor />);
    pasteInto(screen.getByLabelText("Enter URLs"), TRACKED);

    expect(await screen.findByText(CLEANED)).toBeInTheDocument();
    expect(screen.queryByText("Alternative Frontend")).not.toBeInTheDocument();
    expect(screen.getByLabelText<HTMLTextAreaElement>("Enter URLs").value).toBe("");

    resolveAlt({
      original: TRACKED,
      cleaned: CLEANED,
      service: "Example",
      alternative: "https://alt.example/",
      isCustomFrontend: false,
    });

    expect(await screen.findByText("Alternative Frontend")).toBeInTheDocument();
    expect(screen.getByText("https://alt.example/")).toBeInTheDocument();
    expect(screen.getByText("Example")).toBeInTheDocument();
  });

  it("ignores trailing text after a URL in URL mode", async () => {
    const url = "https://social.example/user/status/1234567890?s=20";
    mocks.cleanUrl.mockResolvedValue({ original: url, cleaned: url, wasExpanded: false });
    mocks.fetchAlternativeFrontend.mockResolvedValue({
      original: url,
      cleaned: url,
      alternative: null,
      isCustomFrontend: false,
    });

    render(<UrlProcessor />);
    pasteInto(screen.getByLabelText("Enter URLs"), `${url} asdjla`);

    expect(await screen.findByText(url)).toBeInTheDocument();
    expect(mocks.cleanUrl).toHaveBeenCalledWith(url);
    expect(mocks.fetchAlternativeFrontend).toHaveBeenCalledWith(url);
  });

  it("preserves percent-encoded spaces that are part of a URL", async () => {
    const url = "https://example.com/search?q=hello%20world";
    mocks.cleanUrl.mockResolvedValue({ original: url, cleaned: url, wasExpanded: false });
    mocks.fetchAlternativeFrontend.mockResolvedValue({
      original: url,
      cleaned: url,
      alternative: null,
      isCustomFrontend: false,
    });

    render(<UrlProcessor />);
    pasteInto(screen.getByLabelText("Enter URLs"), url);

    expect(await screen.findByText(url)).toBeInTheDocument();
    expect(mocks.cleanUrl).toHaveBeenCalledWith(url);
  });

  it("cleans multiple pasted URLs line by line without an alternative card", async () => {
    mocks.cleanUrl.mockImplementation(async (url: string) => ({
      original: url,
      cleaned: url.replace(/\?.*$/, ""),
      wasExpanded: false,
    }));

    render(<UrlProcessor />);
    pasteInto(screen.getByLabelText("Enter URLs"), `${TRACKED}\nhttps://other.example/?ref=x`);

    expect(
      await screen.findByText("https://example.com/ https://other.example/")
    ).toBeInTheDocument();
    expect(screen.getByText("Cleaned URLs (2)")).toBeInTheDocument();
    expect(screen.queryByText("Alternative Frontend")).not.toBeInTheDocument();
    expect(mocks.fetchAlternativeFrontend).not.toHaveBeenCalled();
  });

  it("still cleans when the alternative-frontend lookup fails", async () => {
    mocks.cleanUrl.mockResolvedValue({ original: TRACKED, cleaned: CLEANED, wasExpanded: false });
    mocks.fetchAlternativeFrontend.mockRejectedValue(new Error("backend down"));

    render(<UrlProcessor />);
    pasteInto(screen.getByLabelText("Enter URLs"), TRACKED);

    expect(await screen.findByText(CLEANED)).toBeInTheDocument();
    expect(screen.queryByText("Alternative Frontend")).not.toBeInTheDocument();
  });

  it("shows a toast and no output for an invalid URL", async () => {
    render(<UrlProcessor />);
    pasteInto(screen.getByLabelText("Enter URLs"), "not a url");

    await waitFor(() =>
      expect(mocks.showToast).toHaveBeenCalledWith("Please enter a valid URL", "error")
    );
    expect(screen.queryByText("Cleaned URL")).not.toBeInTheDocument();
    expect(mocks.cleanUrl).not.toHaveBeenCalled();
  });

  it("shows a toast for an empty paste", async () => {
    render(<UrlProcessor />);
    pasteInto(screen.getByLabelText("Enter URLs"), "  \n ");

    await waitFor(() =>
      expect(mocks.showToast).toHaveBeenCalledWith("Please enter a URL", "error")
    );
    expect(mocks.cleanUrl).not.toHaveBeenCalled();
  });

  it("writes cleaned results to history and dispatches the stats event", async () => {
    const statsListener = vi.fn();
    window.addEventListener("safelink:stats-updated", statsListener);

    mocks.cleanUrl.mockResolvedValue({ original: TRACKED, cleaned: CLEANED, wasExpanded: false });
    mocks.fetchAlternativeFrontend.mockResolvedValue({
      original: TRACKED,
      cleaned: CLEANED,
      service: "Example",
      alternative: null,
      isCustomFrontend: false,
    });

    render(<UrlProcessor />);
    pasteInto(screen.getByLabelText("Enter URLs"), TRACKED);

    await screen.findByText(CLEANED);

    expect(statsListener).toHaveBeenCalledTimes(1);
    const history = JSON.parse(localStorage.getItem("safelink-history") ?? "[]");
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({
      originalUrl: TRACKED,
      cleanedUrl: CLEANED,
      alternativeFrontend: null,
    });
  });

  it("keeps cleaning the remaining URLs when one fails", async () => {
    mocks.cleanUrl.mockImplementation(async (url: string) => {
      if (url.includes("bad")) {
        throw new Error("backend down");
      }
      return { original: url, cleaned: url.replace(/\?.*$/, ""), wasExpanded: false };
    });

    render(<UrlProcessor />);
    pasteInto(screen.getByLabelText("Enter URLs"), `https://bad.example/?x=1
https://good.example/?utm_source=y`);

    expect(await screen.findByText("https://good.example/")).toBeInTheDocument();
    expect(screen.getByText("backend down")).toBeInTheDocument();
    expect(mocks.showToast).toHaveBeenCalledWith(expect.stringContaining("1 URL failed"), "error");
  });

  it("cleans URLs inside pasted text and rewrites it", async () => {
    mocks.cleanUrl.mockImplementation(async (url: string) => ({
      original: url,
      cleaned: url.replace(/\?.*$/, ""),
      wasExpanded: false,
    }));

    render(<UrlProcessor />);
    fireEvent.click(screen.getByRole("button", { name: "Text" }));
    pasteInto(
      screen.getByLabelText("Paste text"),
      "Check https://example.com/?utm_source=x and https://other.example/?ref=y please"
    );

    expect(
      await screen.findByText("Check https://example.com/ and https://other.example/ please")
    ).toBeInTheDocument();
  });

  it("pastes and cleans from clipboard when clicking Paste & Clean", async () => {
    Object.defineProperty(navigator, "clipboard", {
      value: { readText: vi.fn().mockResolvedValue(TRACKED) },
      configurable: true,
    });
    mocks.cleanUrl.mockResolvedValue({ original: TRACKED, cleaned: CLEANED, wasExpanded: false });
    mocks.fetchAlternativeFrontend.mockRejectedValue(new Error("down"));

    render(<UrlProcessor />);

    fireEvent.click(screen.getByRole("button", { name: "Paste & Clean" }));

    expect(await screen.findByText(CLEANED)).toBeInTheDocument();
    Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
  });

  it("copies the cleaned URL to the clipboard", async () => {
    mocks.copyText.mockResolvedValue(undefined);
    mocks.cleanUrl.mockResolvedValue({ original: TRACKED, cleaned: CLEANED, wasExpanded: false });
    mocks.fetchAlternativeFrontend.mockRejectedValue(new Error("down"));

    render(<UrlProcessor />);
    pasteInto(screen.getByLabelText("Enter URLs"), TRACKED);

    const copyButton = await screen.findByRole("button", { name: "Copy" });
    fireEvent.click(copyButton);

    expect(mocks.copyText).toHaveBeenCalledWith(CLEANED);
    expect(await screen.findByRole("button", { name: "Copied" })).toBeInTheDocument();
  });

  it("replays the ash overlay when a new clean finishes over existing results and does not replay on copy", async () => {
    const readText = vi
      .fn()
      .mockResolvedValueOnce(TRACKED)
      .mockResolvedValueOnce("https://second.example/?utm_medium=social");
    Object.defineProperty(navigator, "clipboard", {
      value: { readText },
      configurable: true,
    });
    mocks.copyText.mockResolvedValue(undefined);
    mocks.cleanUrl.mockImplementation(async (url: string) => ({
      original: url,
      cleaned: url.replace(/\?.*$/, ""),
      wasExpanded: false,
    }));
    mocks.fetchAlternativeFrontend.mockRejectedValue(new Error("down"));

    try {
      const { container } = render(<UrlProcessor />);
      expect(container.querySelector(".input-ash-overlay")).toBeNull();

      fireEvent.click(screen.getByRole("button", { name: "Paste & Clean" }));
      await screen.findByText(CLEANED);
      const firstAshOverlay = container.querySelector(".input-ash-overlay");
      expect(firstAshOverlay).not.toBeNull();
      expect(firstAshOverlay).toHaveAttribute("aria-hidden", "true");
      expect(firstAshOverlay?.textContent).toBe(TRACKED);
      const firstAshText = Array.from(firstAshOverlay?.querySelectorAll(".ash-char") ?? [])
        .map((el) => el.textContent)
        .join("");
      expect(firstAshText).toBe("?utm_source=newsletter");

      fireEvent.click(screen.getByRole("button", { name: "Copy" }));
      await screen.findByRole("button", { name: "Copied" });
      expect(container.querySelector(".input-ash-overlay")).toBe(firstAshOverlay);

      fireEvent.click(screen.getByRole("button", { name: "Paste & Clean" }));
      await screen.findByText("https://second.example/");
      const secondAshOverlay = container.querySelector(".input-ash-overlay");
      expect(secondAshOverlay).not.toBeNull();
      expect(secondAshOverlay).not.toBe(firstAshOverlay);
    } finally {
      Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
    }
  });

  it("does not show an ash overlay when every URL fails", async () => {
    mocks.cleanUrl.mockRejectedValue(new Error("backend down"));

    const { container } = render(<UrlProcessor />);
    pasteInto(screen.getByLabelText("Enter URLs"), TRACKED);

    await screen.findByText("backend down");
    expect(container.querySelector(".input-ash-overlay")).toBeNull();
  });

  it("does not ash path/host characters when a short link expands", async () => {
    const shortUrl = "https://web.facebook.com/share/p/19pL2nZ2fv/";
    const expanded =
      "https://www.facebook.com/MetaforDevelopers/posts/example/1619547016872294/";
    const shortTracked = "https://redd.it/abc123?utm_source=x";
    const expandedTracked = "https://www.reddit.com/comments/abc123?utm_source=x";
    const cleanedTracked = "https://www.reddit.com/comments/abc123";

    mocks.cleanUrl
      .mockResolvedValueOnce({
        original: shortUrl,
        expanded,
        cleaned: expanded,
        wasExpanded: true,
      })
      .mockResolvedValueOnce({
        original: shortTracked,
        expanded: expandedTracked,
        cleaned: cleanedTracked,
        wasExpanded: true,
      });
    mocks.fetchAlternativeFrontend.mockRejectedValue(new Error("down"));

    const { container } = render(<UrlProcessor />);

    pasteInto(screen.getByLabelText("Enter URLs"), shortUrl);
    expect(await screen.findByText(expanded)).toBeInTheDocument();
    expect(container.querySelector(".input-ash-overlay")).toBeNull();

    pasteInto(screen.getByLabelText("Enter URLs"), shortTracked);
    expect(await screen.findByText(cleanedTracked)).toBeInTheDocument();
    const overlay = container.querySelector(".input-ash-overlay");
    expect(overlay?.textContent).toBe(expandedTracked);
    const ash = Array.from(overlay?.querySelectorAll(".ash-char") ?? [])
      .map((el) => el.textContent)
      .join("");
    expect(ash).toBe("?utm_source=x");
  });

  it("skips ash crumble and uses a plain fade when original equals cleaned", async () => {
    mocks.cleanUrl.mockResolvedValue({ original: CLEANED, cleaned: CLEANED, wasExpanded: false });
    mocks.fetchAlternativeFrontend.mockRejectedValue(new Error("down"));

    const { container } = render(<UrlProcessor />);
    pasteInto(screen.getByLabelText("Enter URLs"), CLEANED);

    expect(await screen.findByText(CLEANED)).toBeInTheDocument();
    const overlay = container.querySelector(".input-ash-overlay");
    expect(overlay).toHaveClass("input-ash-overlay-plain");
    expect(container.querySelectorAll(".ash-char")).toHaveLength(0);
  });

  it("shows no input overlay while a clean is loading", async () => {
    mocks.cleanUrl.mockImplementation(() => new Promise<void>(() => {}));
    mocks.fetchAlternativeFrontend.mockRejectedValue(new Error("down"));

    const { container } = render(<UrlProcessor />);
    expect(container.querySelector(".input-ash-overlay")).toBeNull();

    pasteInto(screen.getByLabelText("Enter URLs"), TRACKED);
    expect(container.querySelector(".input-ash-overlay")).toBeNull();
  });
});
