import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/add/route";
import { prisma } from "@/lib/prisma";
import { eventBus } from "@/lib/eventBus";

const mockPrisma = prisma as unknown as {
  user: { upsert: ReturnType<typeof vi.fn> };
  counter: { upsert: ReturnType<typeof vi.fn> };
  history: { create: ReturnType<typeof vi.fn> };
  $transaction: ReturnType<typeof vi.fn>;
};

function makeRequest(body: object) {
  return new NextRequest("http://localhost/api/add", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("POST /api/add", () => {
  it("returns 400 when userId is missing", async () => {
    const res = await POST(makeRequest({ number: 5 }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBeDefined();
  });

  it("returns 400 when number is missing", async () => {
    const res = await POST(makeRequest({ userId: "user_1" }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBeDefined();
  });

  it("returns 400 when number is not a number type", async () => {
    const res = await POST(makeRequest({ userId: "user_1", number: "five" }));
    expect(res.status).toBe(400);
  });

  it("upserts user, runs transaction, returns updated total", async () => {
    mockPrisma.user.upsert.mockResolvedValue({ id: "user_1" });
    mockPrisma.$transaction.mockResolvedValue([{ userId: "user_1", total: 15 }, {}]);

    const res = await POST(makeRequest({ userId: "user_1", number: 5 }));

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.total).toBe(15);

    expect(mockPrisma.user.upsert).toHaveBeenCalledWith({
      where: { id: "user_1" },
      create: { id: "user_1" },
      update: {},
    });
    expect(mockPrisma.$transaction).toHaveBeenCalledOnce();
  });

  it("emits number:added event with correct payload", async () => {
    mockPrisma.user.upsert.mockResolvedValue({ id: "user_1" });
    mockPrisma.$transaction.mockResolvedValue([{ userId: "user_1", total: 10 }, {}]);

    await POST(makeRequest({ userId: "user_1", number: 10 }));

    expect(eventBus.emit).toHaveBeenCalledWith("number:added", {
      userId: "user_1",
      value: 10,
      newTotal: 10,
    });
  });

  it("returns 500 on unexpected error", async () => {
    mockPrisma.user.upsert.mockRejectedValue(new Error("DB error"));

    const res = await POST(makeRequest({ userId: "user_1", number: 5 }));
    expect(res.status).toBe(500);
  });
});
