// path: fileLogger.ts
import * as fs from 'fs/promises';
import { existsSync } from 'fs';
import {
  LogLocation,
  LogLevel,
  // LogEntryObject,
  ReadLogsOptions,
  ReadLogsResult
} from './../types';

/**
 * A function to remove all ANSI escape codes from a string.
 * This is useful for cleaning up colored terminal output.
 *
 * @param text - The string that may contain ANSI codes.
 * @returns The cleaned string.
 */
function cleanAnsi(text: string): string {
  // Regular expression to match ANSI escape codes.
  // This matches \u001b[...m
  return text.replace(/\u001b\[(?:\d{1,3}(?:;\d{1,3})*)?m/g, '');
}

/**
 * A Logger class for writing log messages to a file.
 * It is compatible with both BunJS and NodeJS.
 */
export class Logger {
  private logFilePath: string;
  private currentLevel: LogLevel;
  private allowed: boolean;
  private truncateLimit: number;

  /**
   * Creates a new Logger instance.
   * @param filePath The path to the log file.
   * @param level The minimum log level to be written. Defaults to INFO.
   * @param allowed Opsi untuk mengizinkan atau menonaktifkan penulisan log.
   * @param truncateLimit The character length limit to truncate object messages. Defaults to 2000.
   */
  constructor(
    filePath: string,
    level: LogLevel = LogLevel.INFO,
    allowed: boolean = false,
    truncateLimit: number = 2000
  ) {
    this.logFilePath = filePath;
    this.currentLevel = level;
    this.allowed = allowed;
    this.truncateLimit = truncateLimit;
    this.ensureDirectoryExists(filePath);
  }

  /**
   * Ensures the directory for the log file exists.
   * @param filePath The full path to the log file.
   */
  private async ensureDirectoryExists(filePath: string): Promise<void> {
    const dir = filePath.substring(0, filePath.lastIndexOf('/'));
    if (dir && !existsSync(dir)) {
      try {
        await fs.mkdir(dir, { recursive: true });
        console.log(`Log directory created: ${dir}`);
      } catch (error) {
        console.error(`Failed to create log directory: ${dir}`, error);
      }
    }
  }

  /**
   * Sets the minimum log level.
   * @param level The new log level.
   */
  public setLevel(level: LogLevel): void {
    this.currentLevel = level;
  }

  /**
   * Converts an object or error into a loggable string, with truncation.
   * @param data The data to be converted.
   * @returns The formatted string.
   */
  private formatLogMessage(data: string | object | Error): string {    
    if (typeof data === 'string') {
      return data;
    }

    let message: string;
    if (data instanceof Error) {
      // Get error details and stack trace
      let stackTrace = data.stack || '';
      // Merge each line of the stack trace with a single space
      stackTrace = stackTrace.replace(/\s*\n\s*/g, ' ');
      message = `Error: ${data.name} - ${data.message} | Stack: ${stackTrace}`;
    } else {
      try {
        // Convert the object to a single-line JSON string
        message = JSON.stringify(data);
      } catch (e) {
        message = `[Object] - Failed to convert object to string: ${e}`;
      }
    }

    if (message.length > this.truncateLimit) {
      return message.substring(0, this.truncateLimit) + '... (truncated)';
    }

    return message;
  }

  /**
   * Writes a log message to the file.
   * @param level The log level of the message.
   * @param message The message to be logged (string, object, or Error).
   * @param location Optional location information.
   * @param writeFile Opsi untuk mengizinkan menulis file (default `true`)
   * @param callback Opsi untuk format penulisan atau penyimpanan log data ke dalam database.
   */
  private async writeLog(
    level: LogLevel,
    message: string | object | Error,
    location?: LogLocation,
    writeFile: boolean = true,
    customSave?: Function,
  ): Promise<void> {
    if(!!!this.allowed) return;

    if (level < this.currentLevel) {
      return;
    }

    // Automatically converts and truncates for all levels
    const messageToLog = this.formatLogMessage(message);
    
    const timestamp = new Date().toISOString();
    const levelStr = LogLevel[level].toUpperCase();
    
    // Determine the longest level string for alignment
    const maxLevelLength = Math.max(...Object.values(LogLevel).filter(v => typeof v === 'string').map(v => v.length));
    const paddedLevel = levelStr.padEnd(maxLevelLength);

    // Add location information if available
    let locationInfo = '';
    if (location && (location.at || location.path || location.line)) {
      const at = !!!location.at || location.at === 'N/A' ? '<anonymous>' : location.at
      const pathAndLine = location.path || location.line ? `(${location.path || ''}:${location.line || ''})` : '';
      locationInfo = ` [@ ${at} ${pathAndLine}]`;
    }

    if(customSave && typeof customSave === 'function') {
      customSave({timestamp, level: levelStr, message: messageToLog, location: locationInfo, ...location})
    }

    if(!!!writeFile) return;

    const logEntry = `${timestamp} [${paddedLevel}]: ${messageToLog}${locationInfo}\n`;

    try {
      await fs.appendFile(this.logFilePath, logEntry, 'utf-8');
    } catch (error) {
      console.error(`Failed to write to log file: ${this.logFilePath}`, error);
    }
  }

  /**
   * Reads and converts the latest log lines to JSON format.
   * Useful for analysis or visualization.
   * @param options An options object containing limit, format, filter, and whether to parse JSON messages.
   * @returns An array of objects, or null if an error occurred.
   */
  public async readLogsAsJson(options: ReadLogsOptions = {}): Promise<ReadLogsResult | null> {
    const { limit = 100, as = 'object', filter, parseJsonMessage = true } = options;

    try {
      if (!existsSync(this.logFilePath)) {
        console.warn('Log file not found.');
        return as === 'array' ? [] : [];
      }

      const content = await fs.readFile(this.logFilePath, 'utf-8');
      const lines = content.split('\n').filter(line => line.trim() !== '');

      const recentLines = lines.slice(-limit);
      
      // Change the type of logEntries to 'any' for easier data addition
      const logEntries: any[] = [];

      // Convert the filter to an uppercase string array for easy matching
      const filterLevels = filter ? (Array.isArray(filter) ? filter : filter.split('|')).map(f => f.toUpperCase()) : null;

      for (const line of recentLines) {
        // Use a more flexible regex to handle padding spaces and location info
        const match = line.match(/^(\S+) \[(.*?)\]: (.*?)(?: \[@ (.*?) \((.*?)\)\])?$/);
        if (match) {
          const [, timestamp, paddedLevel, messageString, at, pathAndLine] = match;
          const level = paddedLevel.trim();

          // Apply level filter
          if (filterLevels && !filterLevels.includes(level)) {
            continue;
          }

          let parsedMessage: string | object;
          if (parseJsonMessage) {
            try {
              // Try to parse the string as JSON
              parsedMessage = JSON.parse(messageString);
            } catch (e) {
              // If it fails, use the original string
              parsedMessage = messageString;
            }
          } else {
            parsedMessage = messageString;
          }

          let locationObject: LogLocation | undefined = undefined;
          if (at && pathAndLine) {
            const [path, line] = pathAndLine.split(':');
            locationObject = { at, path, line: parseInt(line, 10) };
          }
          
          if (as === 'array') {
            // Ensure parsedMessage is a string when stored in an array
            const messageForArray = typeof parsedMessage === 'string' ? parsedMessage : JSON.stringify(parsedMessage);
            const locationForArray = locationObject ? JSON.stringify(locationObject) : '';
            logEntries.push([timestamp, level, messageForArray, locationForArray]);
          } else {
            logEntries.push({
              timestamp: new Date(timestamp),
              level,
              message: parsedMessage,
              location: locationObject
            });
          }
        }
      }
      return logEntries;
    } catch (error) {
      console.error('Failed to read or parse log file:', error);
      return null;
    }
  }

  /**
   * Logs a debug message.
   * @param message The message to be logged.
   * @param location Optional location information.
   */
  public debug(message: string | object, location?: LogLocation): Promise<void> {
    return this.writeLog(LogLevel.DEBUG, message, location);
  }

  /**
   * Logs an info message.
   * @param message The message to be logged.
   * @param location Optional location information.
   */
  public info(message: string | object, location?: LogLocation): Promise<void> {
    return this.writeLog(LogLevel.INFO, message, location);
  }

  /**
   * Logs a warning message.
   * @param message The message to be logged.
   * @param location Optional location information.
   */
  public warn(message: string | object | Error, location?: LogLocation): Promise<void> {
    return this.writeLog(LogLevel.WARN, message, location);
  }

  /**
   * Logs an error message.
   * @param message The message to be logged.
   * @param location Optional location information.
   */
  public error(message: string | object | Error, location?: LogLocation): Promise<void> {
    return this.writeLog(LogLevel.ERROR, message, location);
  }
}

export {
  cleanAnsi,
  Logger as default,
  LogLevel,
}
