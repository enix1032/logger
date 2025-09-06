// path: ./logger.types.ts

/**
 * Interface untuk detail lokasi log.
 */
export interface LogLocation {
  at?: string;
  path?: string;
  line?: number;
}

/**
 * Enumerasi untuk tingkat log.
 */
export enum LogLevel {
  DEBUG = 'DEBUG',
  INFO = 'INFO',
  WARN = 'WARN',
  ERROR = 'ERROR',
}

/**
 * Interface untuk format objek dari hasil pembacaan log.
 */
export interface LogEntryObject {
  timestamp: Date;
  level: string;
  message: string | object;
  location?: LogLocation;
}

/**
 * Interface untuk opsi yang digunakan dalam metode `readLogsAsJson`.
 */
export interface ReadLogsOptions {
  limit?: number;
  as?: 'object' | 'array';
  filter?: string | string[];
  parseJsonMessage?: boolean;
}

/**
 * Tipe yang mewakili hasil pembacaan log, yang bisa berupa array objek atau array string.
 */
export type ReadLogsResult = LogEntryObject[] | string[][];
