import { describe, it, expect, vi } from "vitest";

// Use the real eventBus module, not the global mock from setup.ts
vi.unmock("@/lib/eventBus");

describe("eventBus singleton", () => {
  it("is the same instance across imports", async () => {
    const { eventBus: bus1 } = await import("@/lib/eventBus");
    const { eventBus: bus2 } = await import("@/lib/eventBus");
    expect(bus1).toBe(bus2);
  });

  it("emits and receives events", async () => {
    const { eventBus } = await import("@/lib/eventBus");
    const handler = vi.fn();
    eventBus.on("number:added", handler);

    eventBus.emit("number:added", { userId: "u1", value: 5, newTotal: 5 });

    expect(handler).toHaveBeenCalledWith({ userId: "u1", value: 5, newTotal: 5 });
    eventBus.removeListener("number:added", handler);
  });
});
