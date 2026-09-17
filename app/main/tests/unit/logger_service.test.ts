import { describe, it, expect, vi } from 'vitest';
import { logger, LogLevel } from '../../src/vue_lib/services/loggerService';

describe('V2 Logger Service', () => {
	it('filters log levels according to configuration', () => {
		const debugSpy = vi.spyOn(console, 'debug').mockImplementation(() => {});
		const infoSpy = vi.spyOn(console, 'info').mockImplementation(() => {});
		const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

		// Set to WARN: DEBUG and INFO should not be logged
		logger.setLevel(LogLevel.WARN);

		logger.debug('test debug');
		expect(debugSpy).not.toHaveBeenCalled();

		logger.info('test info');
		expect(infoSpy).not.toHaveBeenCalled();

		logger.warn('test warn');
		expect(warnSpy).toHaveBeenCalled();

		logger.error('test error');
		expect(errorSpy).toHaveBeenCalled();

		// Set to DEBUG: all should be logged
		logger.setLevel(LogLevel.DEBUG);
		logger.debug('test debug 2');
		expect(debugSpy).toHaveBeenCalled();

		// Cleanup
		debugSpy.mockRestore();
		infoSpy.mockRestore();
		warnSpy.mockRestore();
		errorSpy.mockRestore();
	});
});
