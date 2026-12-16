export type LogLevel = "info" | "warn" | "error";

export interface AppLogEntry {
  id: string;
  timestamp: string;
  level: LogLevel;
  scope: string;
  message: string;
  meta?: Record<string, unknown>;
}

const MAX_LOGS = 120;

const globalLogStore = globalThis as unknown as {
  __ticbizLogs?: AppLogEntry[];
};

const logs: AppLogEntry[] =
  globalLogStore.__ticbizLogs ?? (globalLogStore.__ticbizLogs = []);

export function logEvent(
  level: LogLevel,
  scope: string,
  message: string,
  meta?: Record<string, unknown>
): void {
  const entry: AppLogEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    level,
    scope,
    message,
    meta,
  };

  logs.unshift(entry);
  if (logs.length > MAX_LOGS) {
    logs.length = MAX_LOGS;
  }

  const line = `[TicBiz][${scope}] ${message}${
    meta ? ` ${JSON.stringify(meta)}` : ""
  }`;
  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export function getRecentLogs(limit = 60): AppLogEntry[] {
  return logs.slice(0, limit);
}

export function clearLogs(): void {
  logs.length = 0;
}
