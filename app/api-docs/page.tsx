"use client";

import { useState } from "react";
import { IconCopy, IconCheck } from "@/components/icons";
import { copyText } from "@/lib/clipboard";
import { useToast } from "@/components/toast";

const API_BASE = process.env.NEXT_PUBLIC_WEBSITE_URL || "http://localhost:3000";

export default function ApiDocsPage() {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const { showToast } = useToast();

  const handleCopy = async (text: string, id: string) => {
    try {
      await copyText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      showToast("Failed to copy to clipboard", "error");
    }
  };

  return (
    <div className="space-y-6">
      <header>
        <span className="kicker mb-3">Safelink</span>
        <h1 className="page-title">API</h1>
        <p className="subtitle">Use Safelink programmatically</p>
      </header>

      <section className="card p-6">
        <h2 className="section-title">Clean URLs</h2>
        <p className="mt-3 text-[13px] text-[var(--text-dim)]">Remove tracking parameters from any URL.</p>

        <div className="mt-4 space-y-4">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="meta-key">GET Request</h3>
              <button
                onClick={() => handleCopy(`curl --get --data-urlencode "url=https://example.com/?utm_source=newsletter" "${API_BASE}/api/clean"`, "clean-get")}
                aria-label="Copy GET clean cURL command"
                className="text-[var(--text-dim)] transition-[color,transform] duration-[120ms] ease-[cubic-bezier(0.23,1,0.32,1)] hover:text-[var(--text)] active:scale-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                <span className="swap">
                  <span className={`swap-item ${copiedId === "clean-get" ? "swap-item-out" : ""}`} aria-hidden={copiedId === "clean-get"}>
                    <IconCopy className="h-4 w-4" />
                  </span>
                  <span className={`swap-item ${copiedId === "clean-get" ? "" : "swap-item-out"}`} aria-hidden={copiedId !== "clean-get"}>
                    <IconCheck className="h-4 w-4" />
                  </span>
                </span>
              </button>
            </div>
            <pre className="code-block overflow-x-auto" tabIndex={0} role="region" aria-label="Clean GET cURL example">
{`curl --get \
  --data-urlencode "url=https://example.com/?utm_source=newsletter" \
  "${API_BASE}/api/clean"`}
            </pre>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="meta-key">POST Request</h3>
              <button
                onClick={() =>
                  handleCopy(
                    `curl -X POST ${API_BASE}/api/clean -H "Content-Type: application/json" -d '{"url": "https://example.com/?utm_source=newsletter"}'`,
                    "clean-post"
                  )
                }
                aria-label="Copy POST clean cURL command"
                className="text-[var(--text-dim)] transition-[color,transform] duration-[120ms] ease-[cubic-bezier(0.23,1,0.32,1)] hover:text-[var(--text)] active:scale-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                <span className="swap">
                  <span className={`swap-item ${copiedId === "clean-post" ? "swap-item-out" : ""}`} aria-hidden={copiedId === "clean-post"}>
                    <IconCopy className="h-4 w-4" />
                  </span>
                  <span className={`swap-item ${copiedId === "clean-post" ? "" : "swap-item-out"}`} aria-hidden={copiedId !== "clean-post"}>
                    <IconCheck className="h-4 w-4" />
                  </span>
                </span>
              </button>
            </div>
            <pre className="code-block overflow-x-auto" tabIndex={0} role="region" aria-label="Clean POST cURL example">
{`curl -X POST ${API_BASE}/api/clean \
  -H "Content-Type: application/json" \
  -d '{"url": "https://example.com/?utm_source=newsletter"}'`}
            </pre>
          </div>

          <div>
            <h3 className="meta-key mb-2">Response</h3>
            <pre className="code-block overflow-x-auto" tabIndex={0} role="region" aria-label="Clean response example">
{`{
  "original": "https://example.com/?utm_source=newsletter",
  "expanded": null,
  "cleaned": "https://example.com/",
  "wasExpanded": false
}`}
            </pre>
          </div>
        </div>
      </section>

      <section className="card p-6">
        <h2 className="section-title">Find Alternative Frontends</h2>
        <p className="mt-3 text-[13px] text-[var(--text-dim)]">
          Get privacy-friendly alternative frontends for popular services like YouTube, Twitter, and Reddit.
        </p>

        <div className="mt-4 space-y-4">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="meta-key">GET Request</h3>
              <button
                onClick={() => handleCopy(`curl --get --data-urlencode "url=https://www.youtube.com/watch?v=dQw4w9WgXcQ" "${API_BASE}/api/alt"`, "alt-get")}
                aria-label="Copy GET alt cURL command"
                className="text-[var(--text-dim)] transition-[color,transform] duration-[120ms] ease-[cubic-bezier(0.23,1,0.32,1)] hover:text-[var(--text)] active:scale-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                <span className="swap">
                  <span className={`swap-item ${copiedId === "alt-get" ? "swap-item-out" : ""}`} aria-hidden={copiedId === "alt-get"}>
                    <IconCopy className="h-4 w-4" />
                  </span>
                  <span className={`swap-item ${copiedId === "alt-get" ? "" : "swap-item-out"}`} aria-hidden={copiedId !== "alt-get"}>
                    <IconCheck className="h-4 w-4" />
                  </span>
                </span>
              </button>
            </div>
            <pre className="code-block overflow-x-auto" tabIndex={0} role="region" aria-label="Alternative frontend GET cURL example">
{`curl --get \
  --data-urlencode "url=https://www.youtube.com/watch?v=dQw4w9WgXcQ" \
  "${API_BASE}/api/alt"`}
            </pre>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="meta-key">POST Request</h3>
              <button
                onClick={() =>
                  handleCopy(
                    `curl -X POST ${API_BASE}/api/alt -H "Content-Type: application/json" -d '{"url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ"}'`,
                    "alt-post"
                  )
                }
                aria-label="Copy POST alt cURL command"
                className="text-[var(--text-dim)] transition-[color,transform] duration-[120ms] ease-[cubic-bezier(0.23,1,0.32,1)] hover:text-[var(--text)] active:scale-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                <span className="swap">
                  <span className={`swap-item ${copiedId === "alt-post" ? "swap-item-out" : ""}`} aria-hidden={copiedId === "alt-post"}>
                    <IconCopy className="h-4 w-4" />
                  </span>
                  <span className={`swap-item ${copiedId === "alt-post" ? "" : "swap-item-out"}`} aria-hidden={copiedId !== "alt-post"}>
                    <IconCheck className="h-4 w-4" />
                  </span>
                </span>
              </button>
            </div>
            <pre className="code-block overflow-x-auto" tabIndex={0} role="region" aria-label="Alternative frontend POST cURL example">
{`curl -X POST ${API_BASE}/api/alt \
  -H "Content-Type: application/json" \
  -d '{"url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ"}'`}
            </pre>
          </div>

          <div>
            <h3 className="meta-key mb-2">Response (when found)</h3>
            <pre className="code-block overflow-x-auto" tabIndex={0} role="region" aria-label="Alternative frontend found response example">
{`{
  "original": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
  "expanded": null,
  "cleaned": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
  "service": "YouTube",
  "alternative": "https://invidious.example/watch?v=dQw4w9WgXcQ",
  "isCustomFrontend": true
}`}
            </pre>
            <p className="mt-2 text-[11px] text-[var(--text-dim)]">
              <code className="border border-[var(--border)] bg-[rgba(255,255,255,0.03)] px-1.5 py-0.5">isCustomFrontend</code> is <code className="border border-[var(--border)] bg-[rgba(255,255,255,0.03)] px-1.5 py-0.5">true</code>
              when the result comes from a custom override rather than the LibRedirect dataset.
            </p>
          </div>

          <div>
            <h3 className="meta-key mb-2">Response (when not found)</h3>
            <pre className="code-block overflow-x-auto" tabIndex={0} role="region" aria-label="Alternative frontend not found response example">
{`{
  "original": "https://example.com",
  "expanded": null,
  "cleaned": "https://example.com",
  "service": null,
  "alternative": null,
  "isCustomFrontend": false
}`}
            </pre>
          </div>
        </div>
      </section>

      <section className="card p-6">
        <h2 className="section-title">JavaScript Example</h2>
        <div className="mt-4 space-y-4">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="meta-key">Clean a URL</h3>
              <button
                onClick={() =>
                  handleCopy(
                    `async function cleanUrl(url) {\n  const response = await fetch(\n    '${API_BASE}/api/clean?url=' + encodeURIComponent(url)\n  );\n  const data = await response.json();\n  return data.cleaned;\n}\n\n// Usage\nconst cleaned = await cleanUrl('https://example.com/?utm_source=test');\nconsole.log(cleaned);`,
                    "js-clean"
                  )
                }
                aria-label="Copy clean JavaScript example"
                className="text-[var(--text-dim)] transition-[color,transform] duration-[120ms] ease-[cubic-bezier(0.23,1,0.32,1)] hover:text-[var(--text)] active:scale-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                <span className="swap">
                  <span className={`swap-item ${copiedId === "js-clean" ? "swap-item-out" : ""}`} aria-hidden={copiedId === "js-clean"}>
                    <IconCopy className="h-4 w-4" />
                  </span>
                  <span className={`swap-item ${copiedId === "js-clean" ? "" : "swap-item-out"}`} aria-hidden={copiedId !== "js-clean"}>
                    <IconCheck className="h-4 w-4" />
                  </span>
                </span>
              </button>
            </div>
            <pre className="code-block overflow-x-auto" tabIndex={0} role="region" aria-label="Clean URL JavaScript example">
{`async function cleanUrl(url) {
  const response = await fetch(
    '${API_BASE}/api/clean?url=' + encodeURIComponent(url)
  );
  const data = await response.json();
  return data.cleaned;
}

// Usage
const cleaned = await cleanUrl('https://example.com/?utm_source=test');
console.log(cleaned);`}
            </pre>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="meta-key">Find alternative frontend</h3>
              <button
                onClick={() =>
                  handleCopy(
                    `async function findAlternative(url) {\n  const response = await fetch('${API_BASE}/api/alt', {\n    method: 'POST',\n    headers: { 'Content-Type': 'application/json' },\n    body: JSON.stringify({ url })\n  });\n  const data = await response.json();\n  return data.alternative;\n}\n\n// Usage\nconst altUrl = await findAlternative('https://youtube.com/watch?v=...');\nif (altUrl) console.log(altUrl);`,
                    "js-alt"
                  )
                }
                aria-label="Copy alt JavaScript example"
                className="text-[var(--text-dim)] transition-[color,transform] duration-[120ms] ease-[cubic-bezier(0.23,1,0.32,1)] hover:text-[var(--text)] active:scale-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                <span className="swap">
                  <span className={`swap-item ${copiedId === "js-alt" ? "swap-item-out" : ""}`} aria-hidden={copiedId === "js-alt"}>
                    <IconCopy className="h-4 w-4" />
                  </span>
                  <span className={`swap-item ${copiedId === "js-alt" ? "" : "swap-item-out"}`} aria-hidden={copiedId !== "js-alt"}>
                    <IconCheck className="h-4 w-4" />
                  </span>
                </span>
              </button>
            </div>
            <pre className="code-block overflow-x-auto" tabIndex={0} role="region" aria-label="Find alternative frontend JavaScript example">
{`async function findAlternative(url) {
  const response = await fetch('${API_BASE}/api/alt', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url })
  });
  const data = await response.json();
  return data.alternative;
}

// Usage
const altUrl = await findAlternative('https://youtube.com/watch?v=...');
if (altUrl) console.log(altUrl);`}
            </pre>
          </div>
        </div>
      </section>

      <section className="card border-[rgba(59,130,246,0.2)] bg-[rgba(59,130,246,0.05)] p-6">
        <h2 className="section-title text-[var(--accent)]">CORS Enabled</h2>
        <p className="mt-2 text-[13px] text-[var(--text-dim)]">
          All API endpoints send <code className="border border-[var(--border)] bg-[rgba(255,255,255,0.03)] px-1.5 py-0.5">Access-Control-Allow-Origin: *</code>, so you can
          call them directly from any website or application.
        </p>
      </section>

    </div>
  );
}
