import { SettingsView } from "@/components/settings-view";

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <header>
        <span className="kicker mb-3">Safelink</span>
        <h1 className="page-title">Settings</h1>
        <p className="subtitle">Backend and stats</p>
      </header>

      <SettingsView />
    </div>
  );
}
