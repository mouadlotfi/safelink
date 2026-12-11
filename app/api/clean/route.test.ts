import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  getStats: vi.fn()
}));

vi.mock("@/lib/url-service", () => ({
  getStats: mocks.getStats
}));

const loadStatsRoute = async () => {
  // The limiter reads SAFELINK_TRUST_PROXY once at module load, so each test
  // loads a fresh module instance.
  vi.resetModules();
  return import("@/app/api/stats/route");
};

const statsRequest = (ip: string) =>
  new NextRequest("http://localhost:3000/api/stats", {
    headers: { "x-real-ip": ip }
  });

describe("stats route", () => {
  const originalTrustProxy = process.env.SAFELINK_TRUST_PROXY;

  beforeEach(() => {
    process.env.SAFELINK_TRUST_PROXY = "1";
    mocks.getStats.mockReset();
    mocks.getStats.mockResolvedValue({ total: 0 });
  });

  afterEach(() => {
    if (originalTrustProxy === undefined) {
      delete process.env.SAFELINK_TRUST_PROXY;
    } else {
      process.env.SAFELINK_TRUST_PROXY = originalTrustProxy;
    }
    vi.resetModules();
  });

  it("rate-limits GET after 60 public calls", async () => {
    const { GET } = await loadStatsRoute();
    const ip = `203.0.113.${Math.floor(Math.random() * 200) + 1}`;

    for (let i = 0; i < 60; i += 1) {
      const response = await GET(statsRequest(ip));
      expect(response.status).toBe(200);
    }

    const blocked = await GET(statsRequest(ip));
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThanOrEqual(1);
    expect(mocks.getStats).toHaveBeenCalledTimes(60);
  });

  it("leaves OPTIONS unthrottled", async () => {
    const { OPTIONS } = await loadStatsRoute();
    const response = await OPTIONS();

    expect(response.status).toBe(204);
    expect(response.headers.get("access-control-allow-headers")?.toLowerCase()).toContain(
      "x-api-key"
    );
    expect(mocks.getStats).not.toHaveBeenCalled();
  });
});
