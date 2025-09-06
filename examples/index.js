// --- Example Usage ---

import Logger from '@en32/logger';
import { LogLevel } from '@en32/logger';

// Run this file with BunJS: `bun run fileLogger.ts`
// Or with NodeJS: `npx ts-node fileLogger.ts` (make sure ts-node is installed)

// Create a logger instance. Logs will be saved to './examples/index.log'
const logger = new Logger('./examples/index.log', LogLevel.DEBUG, true, 5000);

(async () => {
  console.log('--- Starting logger usage example ---');

  await logger.info('Application is running...');
  await logger.debug('This is a debug message.');
  
  // Example log with an object. At the INFO level, this will show as "[Object]"
  await logger.info({ user: 'John Doe', action: 'login', status: 'success' });
  
  // Example log with an error (inside a try...catch). This will show the error details.
  try {
    throw new Error('Database connection failed!');
  } catch (error) {
    await logger.error(error);
  }

  // Adding a log with location information
  await logger.warn('A warning message...', {
    at: '<anonymous>',
    path: '/src/index.ts',
    line: 257,
  });

  // Changing the log level
  logger.setLevel(LogLevel.INFO);
  console.log('\n--- Changing log level to INFO ---');
  await logger.info('Log level changed to INFO.');
  await logger.debug('This debug message will not be visible.');

  console.log('\n--- Done. Check the `./examples/index.log` file for output. ---');

  console.log('\n--- Reading the last 5 logs in JSON format (default) ---');
  const logs = await logger.readLogsAsJson({ limit: 5 });
  if (logs) {
    console.log(JSON.stringify(logs, null, 2));
  }

  console.log('\n--- Reading the last 5 logs in Array format ---');
  const arrayLogs = await logger.readLogsAsJson({ limit: 5, as: 'array' });
  if (arrayLogs) {
    console.log(JSON.stringify(arrayLogs, null, 2));
  }

  console.log('\n--- Reading the last 5 logs, filtered for ERROR and INFO only ---');
  const filteredLogs = await logger.readLogsAsJson({ limit: 5, filter: 'ERROR|INFO' });
  if (filteredLogs) {
    console.log(JSON.stringify(filteredLogs, null, 2));
  }

  console.log('\n--- Reading the last 5 logs without parsing JSON objects ---');
  const rawLogs = await logger.readLogsAsJson({ limit: 5, parseJsonMessage: false });
  if (rawLogs) {
    console.log(JSON.stringify(rawLogs, null, 2));
  }

})();
