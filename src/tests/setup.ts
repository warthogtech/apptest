import { vi } from "vitest";

// Mock Prisma so tests never need a real database
vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      upsert: vi.fn(),
    },
    counter: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
      updateMany: vi.fn(),
    },
    history: {
      findMany: vi.fn(),
      create: vi.fn(),
      deleteMany: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

// Mock the event bus so tests can assert emits without side effects
vi.mock("@/lib/eventBus", () => ({
  eventBus: {
    emit: vi.fn(),
    on: vi.fn(),
  },
}));
