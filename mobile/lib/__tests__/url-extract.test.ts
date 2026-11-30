/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import {
  extractUrls,
  formatInvalidUrlMessage,
  getInvalidUrls,
  isSafeHttpUrl,
  parseInputUrls,
  replaceUrlsInText,
} from "../url-extract";

describe("url-extract", () => {
  test("extractUrls strips trailing punctuation", () => {
    const text = "Check https://example.com/?utm_source=x, and http://test.org/path?a=1!";
    expect(extractUrls(text)).toEqual([
      "https://example.com/?utm_source=x",
      "http://test.org/path?a=1",
    ]);
  });

  test("replaceUrlsInText preserves surrounding text and punctuation", () => {
    const text = "Look at https://a.com/?utm=1, and https://b.com/?fbclid=2.";
    const map = new Map<string, string>([
      ["https://a.com/?utm=1", "https://a.com/"],
      ["https://b.com/?fbclid=2", "https://b.com/"],
    ]);
    expect(replaceUrlsInText(text, map)).toBe("Look at https://a.com/, and https://b.com/.");
  });

  test("parseInputUrls handles YouTube-style share text", () => {
    const shared = "Cool Video Title https://youtu.be/dQw4w9WgXcQ?si=abc";
    expect(parseInputUrls(shared)).toEqual(["https://youtu.be/dQw4w9WgXcQ?si=abc"]);
  });

  test("isSafeHttpUrl allows only http and https", () => {
    expect(isSafeHttpUrl("https://safelink.mouadlotfi.com")).toBe(true);
    expect(isSafeHttpUrl("http://localhost:3000")).toBe(true);
    expect(isSafeHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeHttpUrl("not-a-url")).toBe(false);
  });

  test("getInvalidUrls and formatInvalidUrlMessage report bad inputs", () => {
    const urls = ["https://valid.com", "ftp://bad.com", "not-url"];
    const invalid = getInvalidUrls(urls);
    expect(invalid).toEqual(["ftp://bad.com", "not-url"]);
    expect(formatInvalidUrlMessage(invalid, urls.length)).toBe(
      "Invalid URLs: ftp://bad.com, not-url"
    );
    expect(formatInvalidUrlMessage(["bad"], 1)).toBe("Please enter a valid HTTP or HTTPS URL");
  });
});
