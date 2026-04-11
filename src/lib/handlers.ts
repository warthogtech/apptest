import { eventBus, type AppEvents } from "./eventBus";

let registered = false;

export function registerHandlers() {
  if (registered) return;
  registered = true;

  eventBus.on(
    "number:added",
    (payload: AppEvents["number:added"]) => {
      setTimeout(() => {
        console.log(
          `[BackgroundJob] Notification: user ${payload.userId} added ${payload.value}, new total: ${payload.newTotal}`
        );
      }, 500);
    }
  );

  eventBus.on(
    "counter:reset",
    (payload: AppEvents["counter:reset"]) => {
      setTimeout(() => {
        console.log(
          `[BackgroundJob] Audit: user ${payload.userId} reset their counter`
        );
      }, 500);
    }
  );
}
