import { HistoryView } from "@/components/history-view";

export default function HistoryPage() {
  return (
    <div className="space-y-6">
      <header>
        <span className="kicker mb-3">Safelink</span>
        <h1 className="page-title">History</h1>
        <p className="subtitle">View previously cleaned URLs</p>
      </header>

      <HistoryView />
    </div>
  );
}
