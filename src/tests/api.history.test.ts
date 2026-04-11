import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "@/app/api/history/route";
import { prisma } from "@/lib/prisma";

const mockHistory = prisma.history as unknown as {
  findMany: ReturnType<typeof vi.fn>;
};

function makeRequest(userId?: string) {
  const url = userId
    ? `http://localhost/api/history?userId=${userId}`
    : "http://localhost/api/history";
  return new NextRequest(url);
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/history", () => {
  it("returns 400 when userId is missing", async () => {
    const res = await GET(makeRequest());
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBeDefined();
  });

  it("returns history entries ordered by createdAt desc", async () => {
    const entries = [
      { id: 2, userId: "user_1", value: 10, createdAt: new Date("2026-01-02") },
      { id: 1, userId: "user_1", value: 5, createdAt: new Date("2026-01-01") },
    ];
    mockHistory.findMany.mockResolvedValue(entries);

    const res = await GET(makeRequest("user_1"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.history).toHaveLength(2);
    expect(body.history[0].id).toBe(2);

    expect(mockHistory.findMany).toHaveBeenCalledWith({
      where: { userId: "user_1" },
      orderBy: { createdAt: "desc" },
    });
  });

  it("returns empty array when no history exists", async () => {
    mockHistory.findMany.mockResolvedValue([]);

    const res = await GET(makeRequest("new_user"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.history).toEqual([]);
  });

  it("returns 500 on unexpected error", async () => {
    mockHistory.findMany.mockRejectedValue(new Error("DB error"));

    const res = await GET(makeRequest("user_1"));
    expect(res.status).toBe(500);
  });
});
