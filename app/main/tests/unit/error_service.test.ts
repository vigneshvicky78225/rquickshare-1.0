import { describe, it, expect } from 'vitest';
import { classifyError } from '../../src/vue_lib/services/errorService';

describe('V2 Error Model & Classification', () => {
	it('classifies connection refused errors with SEARCH_AGAIN recovery', () => {
		const err = classifyError('Os { code: 111, kind: ConnectionRefused, message: "Connection refused" }');
		expect(err.category).toBe('CONNECTION');
		expect(err.code).toBe('ERR_CONNECTION_REFUSED');
		expect(err.recoveryAction).toBe('SEARCH_AGAIN');
	});

	it('classifies network timeouts with RETRY recovery', () => {
		const err = classifyError(new Error('connection timed out after 30s'));
		expect(err.category).toBe('NETWORK');
		expect(err.code).toBe('ERR_TIMEOUT');
		expect(err.recoveryAction).toBe('RETRY');
	});

	it('classifies filesystem permission errors with CHANGE_SETTINGS recovery', () => {
		const err = classifyError('Permission denied (os error 13)');
		expect(err.category).toBe('FILESYSTEM');
		expect(err.code).toBe('ERR_PERMISSION_DENIED');
		expect(err.recoveryAction).toBe('CHANGE_SETTINGS');
	});

	it('classifies cancellations with DISMISS recovery', () => {
		const err = classifyError('Transfer was cancelled by user');
		expect(err.category).toBe('USER_CANCELLED');
		expect(err.recoveryAction).toBe('DISMISS');
	});

	it('classifies rejections with DISMISS recovery', () => {
		const err = classifyError('Transfer rejected by peer device');
		expect(err.category).toBe('TRANSFER');
		expect(err.code).toBe('ERR_TRANSFER_REJECTED');
		expect(err.recoveryAction).toBe('DISMISS');
	});

	it('provides safe fallback for unknown errors', () => {
		const err = classifyError('unknown protocol anomaly', 'outbound transfer');
		expect(err.category).toBe('TRANSFER');
		expect(err.recoveryAction).toBe('RETRY');
		expect(err.message).toContain('outbound transfer');
	});
});
