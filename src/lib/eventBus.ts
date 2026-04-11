import { EventEmitter } from "events";

export interface AppEvents {
  "number:added": { userId: string; value: number; newTotal: number };
  "counter:reset": { userId: string };
}

const globalForEventBus = globalThis as unknown as { eventBus: EventEmitter };

export const eventBus = globalForEventBus.eventBus || new EventEmitter();

if (process.env.NODE_ENV !== "production") globalForEventBus.eventBus = eventBus;
