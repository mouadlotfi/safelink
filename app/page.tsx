import { LinksCleanedCounter } from "@/components/links-cleaned-counter";
import { UrlProcessor } from "@/components/url-processor";

export default function HomePage() {
  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <span className="kicker mb-3">Safelink</span>
          <h1 className="page-title">Clean URLs</h1>
          <p className="subtitle">Remove trackers and discover alternative URLs</p>
        </div>
        <LinksCleanedCounter />
      </header>

      <UrlProcessor />

      <div className="card p-5">
        <p className="section-title">Cleaner links, private alternatives</p>
        <p className="mt-2 text-[13px] text-[var(--text-dim)]">
          Safelink removes tracking parameters and, when available, gives you an alternative URL for the same content.
        </p>
      </div>
    </div>
  );
}
