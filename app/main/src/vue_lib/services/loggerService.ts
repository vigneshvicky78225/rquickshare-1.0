export enum LogLevel {
	DEBUG = 0,
	INFO = 1,
	WARN = 2,
	ERROR = 3,
}

class LoggerService {
	private level: LogLevel = LogLevel.INFO;

	constructor() {
		// Default to DEBUG in development mode
		if (import.meta.env.DEV) {
			this.level = LogLevel.DEBUG;
		}
	}

	setLevel(level: LogLevel) {
		this.level = level;
	}

	debug(message: string, ...args: unknown[]) {
		if (this.level <= LogLevel.DEBUG) {
			console.debug(`%c[RQS-V2:DEBUG] ${new Date().toISOString()}`, 'color: #888', message, ...args);
		}
	}

	info(message: string, ...args: unknown[]) {
		if (this.level <= LogLevel.INFO) {
			console.info(`%c[RQS-V2:INFO] ${new Date().toISOString()}`, 'color: #006874; font-weight: bold', message, ...args);
		}
	}

	warn(message: string, ...args: unknown[]) {
		if (this.level <= LogLevel.WARN) {
			console.warn(`%c[RQS-V2:WARN] ${new Date().toISOString()}`, 'color: #f59e0b; font-weight: bold', message, ...args);
		}
	}

	error(message: string, error?: unknown, ...args: unknown[]) {
		if (this.level <= LogLevel.ERROR) {
			console.error(`%c[RQS-V2:ERROR] ${new Date().toISOString()}`, 'color: #ef4444; font-weight: bold', message, error ?? '', ...args);
		}
	}
}

export const logger = new LoggerService();
