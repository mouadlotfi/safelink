const URL_PATTERN = /https?:\/\/[^\s"'<>]+/gi;

const stripTrailingPunctuation = (value: string): { url: string; suffix: string } => {
  const match = value.match(/(.*?)([.,;!?]*)$/);
  return { url: match?.[1] ?? value, suffix: match?.[2] ?? "" };
};

/** Extract HTTP/HTTPS URLs from freeform text, stripping trailing punctuation. */
export function extractUrls(text: string): string[] {
  return Array.from(text.matchAll(URL_PATTERN), (match) => stripTrailingPunctuation(match[0]).url);
}

/** Replace extracted URLs in text while preserving surrounding characters and punctuation. */
export function replaceUrlsInText(
  text: string,
  replacements: ReadonlyMap<string, string>
): string {
  const parts: string[] = [];
  let cursor = 0;

  for (const match of text.matchAll(URL_PATTERN)) {
    const { url, suffix } = stripTrailingPunctuation(match[0]);
    parts.push(text.slice(cursor, match.index), replacements.get(url) ?? url, suffix);
    cursor = match.index + match[0].length;
  }

  parts.push(text.slice(cursor));
  return parts.join("");
}

/** Parse multiline URL input into individual URL candidates. */
export function parseInputUrls(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .flatMap((line) => {
      const urls = extractUrls(line);
      return urls.length > 0 ? urls : [line];
    });
}

/** Check whether a string is a valid HTTP or HTTPS URL. */
export function isSafeHttpUrl(candidate: string): boolean {
  try {
    const parsed = new URL(candidate);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/** Return the subset of URLs that are invalid or not HTTP/HTTPS. */
export function getInvalidUrls(urls: string[]): string[] {
  return urls.filter((url) => !isSafeHttpUrl(url));
}

/** Format user-friendly validation error text for invalid URL inputs. */
export function formatInvalidUrlMessage(invalidUrls: string[], total: number): string {
  if (invalidUrls.length === total) {
    return "Please enter a valid HTTP or HTTPS URL";
  }
  const suffix = invalidUrls.length > 1 ? "s" : "";
  return `Invalid URL${suffix}: ${invalidUrls.join(", ")}`;
}
