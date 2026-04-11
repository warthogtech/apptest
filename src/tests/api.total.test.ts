import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "@/app/api/total/route";
import { prisma } from "@/lib/prisma";

const mockCounter = prisma.counter as unknown as {
  findUnique: ReturnType<typeof vi.fn>;
};

function makeRequest(userId?: string) {
  const url = userId
    ? `http://localhost/api/total?userId=${userId}`
    : "http://localhost/api/total";
  return new NextRequest(url);
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/total", () => {
  it("returns 400 when userId is missing", async () => {
    const res = await GET(makeRequest());
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBeDefined();
  });

  it("returns total from counter row", async () => {
    mockCounter.findUnique.mockResolvedValue({ userId: "user_1", total: 42 });

    const res = await GET(makeRequest("user_1"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.total).toBe(42);
    expect(mockCounter.findUnique).toHaveBeenCalledWith({ where: { userId: "user_1" } });
  });

  it("returns 0 when no counter row exists", async () => {
    mockCounter.findUnique.mockResolvedValue(null);

    const res = await GET(makeRequest("new_user"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.total).toBe(0);
  });

  it("returns 500 on unexpected error", async () => {
    mockCounter.findUnique.mockRejectedValue(new Error("DB error"));

    const res = await GET(makeRequest("user_1"));
    expect(res.status).toBe(500);
  });
});
