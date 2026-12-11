import { NextRequest, NextResponse } from "next/server";
import {
  OPTIONS_HEADERS,
  enforceRateLimit,
  serviceErrorResponse,
  successResponse
} from "@/app/api/_shared";
import { getStats } from "@/lib/url-service";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: OPTIONS_HEADERS
  });
}

export async function GET(request: NextRequest) {
  const limited = enforceRateLimit(request);
  if (limited) {
    return limited;
  }

  try {
    const payload = await getStats();
    return successResponse(payload);
  } catch (error) {
    return serviceErrorResponse(error, "Failed to load stats");
  }
}
