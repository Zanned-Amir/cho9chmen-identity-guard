export const SYSTEM_LOG_LEVEL = {
  info: 'info',
  warn: 'warn',
  error: 'error',
} as const;

export type SystemLogLevel = (typeof SYSTEM_LOG_LEVEL)[keyof typeof SYSTEM_LOG_LEVEL];

export interface LogSystemEventInput {
  level: SystemLogLevel;
  service: string;
  message: string;
  req_id: string;
  method?: string | null;
  path?: string | null;
  status_code?: number | null;
  duration_ms?: number | null;
  stack?: string | null;
  user_id?: number | null;
  ip_address?: string | null;
}

/** One parsed line from the log file — the shape returned to the frontend. */
export interface SystemLogEntry extends LogSystemEventInput {
  created_at: string; // ISO timestamp
}

export interface SystemLogQuery {
  page?: number;
  limit?: number;
  search?: string;
  level?: SystemLogLevel;
  service?: string;
  since?: Date;
}
