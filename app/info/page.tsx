import { SearchEngineSetup } from "@/components/search-engine-setup";

const socials: { label: string; href: string }[] = [
  { label: "GitHub", href: "https://github.com/mouadlotfi/safelink" }
];

export default function InfoPage() {
  return (
    <div className="space-y-6">
      <header>
        <span className="kicker mb-3">Safelink</span>
        <h1 className="page-title">Info</h1>
        <p className="subtitle">Cleaner links, fewer trackers</p>
      </header>

      <section className="card p-6">
        <h2 className="section-title">About Safelink</h2>
        <p className="mt-3 text-[13px] text-[var(--text-dim)]">
          Safelink removes tracking parameters from the links you share and offers alternative URLs for supported websites.
        </p>
      </section>

      <SearchEngineSetup />

      <section className="card p-6">
        <h3 className="section-title">Links</h3>
        <ul className="mt-4 grid gap-3">
          {socials.map((item) => (
            <li key={item.href}>
              <a
                href={item.href}
                target="_blank"
                rel="noreferrer"
                className="block border border-[var(--border)] bg-[rgba(255,255,255,0.02)] px-4 py-3 text-[11px] uppercase tracking-[2px] text-[var(--accent)] transition-colors hover:border-[rgba(59,130,246,0.34)]"
              >
                {item.label}
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
