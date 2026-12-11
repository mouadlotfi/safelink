const URL_PATTERN = /https?:\/\/[^\s"'<>]+/gi;

const BRACKET_PAIRS: Record<string, string> = { ")": "(", "]": "[", "}": "{" };

const countChar = (value: string, char: string): number => {
  let count = 0;
  for (const candidate of value) {
    if (candidate === char) {
      count += 1;
    }
  }
  return count;
};

// Trailing sentence punctuation always belongs to the surrounding text. A
// closing bracket does too only when it is unmatched within the URL, so
// balanced brackets (e.g. Wikipedia's `Foo_(bar)`) stay intact.
const stripTrailingPunctuation = (value: string): { url: string; suffix: string } => {
  let end = value.length;

  while (end > 0) {
    const last = value[end - 1];

    if (".,;!?".includes(last)) {
      end -= 1;
      continue;
    }

    const opener = BRACKET_PAIRS[last];
    if (opener) {
      const candidate = value.slice(0, end);
      if (countChar(candidate, last) > countChar(candidate, opener)) {
        end -= 1;
        continue;
      }
    }

    break;
  }

  return { url: value.slice(0, end), suffix: value.slice(end) };
};

export function extractUrls(text: string): string[] {
  return Array.from(text.matchAll(URL_PATTERN), (match) => stripTrailingPunctuation(match[0]).url);
}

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
