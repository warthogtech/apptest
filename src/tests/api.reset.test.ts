import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/reset/route";
import { prisma } from "@/lib/prisma";
import { eventBus } from "@/lib/eventBus";

const mockPrisma = prisma as unknown as {
  counter: { updateMany: ReturnType<typeof vi.fn> };
  history: { deleteMany: ReturnType<typeof vi.fn> };
  $transaction: ReturnType<typeof vi.fn>;
};

function makeRequest(body: object) {
  return new NextRequest("http://localhost/api/reset", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("POST /api/reset", () => {
  it("returns 400 when userId is missing", async () => {
    const res = await POST(makeRequest({}));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBeDefined();
  });

  it("runs transaction to reset counter and delete history", async () => {
    mockPrisma.$transaction.mockResolvedValue([{}, {}]);

    const res = await POST(makeRequest({ userId: "user_1" }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.total).toBe(0);

    expect(mockPrisma.$transaction).toHaveBeenCalledOnce();
  });

  it("emits counter:reset event", async () => {
    mockPrisma.$transaction.mockResolvedValue([{}, {}]);

    await POST(makeRequest({ userId: "user_1" }));

    expect(eventBus.emit).toHaveBeenCalledWith("counter:reset", { userId: "user_1" });
  });

  it("returns 500 on unexpected error", async () => {
    mockPrisma.$transaction.mockRejectedValue(new Error("DB error"));

    const res = await POST(makeRequest({ userId: "user_1" }));
    expect(res.status).toBe(500);
  });
});
