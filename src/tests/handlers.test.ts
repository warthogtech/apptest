import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { EventEmitter } from "events";

// Isolated real EventEmitter per test file — not the global mock from setup.ts
const emitter = new EventEmitter();
vi.mock("@/lib/eventBus", () => ({ eventBus: emitter }));

describe("registerHandlers", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetModules();
    emitter.removeAllListeners();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("logs notification after number:added event", async () => {
    const consoleSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const { registerHandlers } = await import("@/lib/handlers");
    registerHandlers();

    emitter.emit("number:added", { userId: "user_1", value: 7, newTotal: 42 });
    vi.advanceTimersByTime(600);

    expect(consoleSpy).toHaveBeenCalledWith(
      "[BackgroundJob] Notification: user user_1 added 7, new total: 42"
    );
    consoleSpy.mockRestore();
  });

  it("logs audit after counter:reset event", async () => {
    const consoleSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const { registerHandlers } = await import("@/lib/handlers");
    registerHandlers();

    emitter.emit("counter:reset", { userId: "user_1" });
    vi.advanceTimersByTime(600);

    expect(consoleSpy).toHaveBeenCalledWith(
      "[BackgroundJob] Audit: user user_1 reset their counter"
    );
    consoleSpy.mockRestore();
  });

  it("does not register listeners twice when called multiple times", async () => {
    const { registerHandlers } = await import("@/lib/handlers");

    registerHandlers();
    registerHandlers();
    registerHandlers();

    expect(emitter.listenerCount("number:added")).toBe(1);
    expect(emitter.listenerCount("counter:reset")).toBe(1);
  });
});
