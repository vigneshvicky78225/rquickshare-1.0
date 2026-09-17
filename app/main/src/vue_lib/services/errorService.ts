export type ErrorCategory =
	| 'NETWORK'
	| 'DISCOVERY'
	| 'CONNECTION'
	| 'TRANSFER'
	| 'FILESYSTEM'
	| 'SECURITY'
	| 'USER_CANCELLED';

export type RecoveryAction =
	| 'RETRY'
	| 'SEARCH_AGAIN'
	| 'CHANGE_SETTINGS'
	| 'CHECK_FIREWALL'
	| 'DISMISS';

export interface AppError {
	id: string;
	category: ErrorCategory;
	code: string;
	title: string;
	message: string;
	details?: string;
	recoveryAction: RecoveryAction;
	timestamp: number;
}

export function classifyError(rawError: unknown, context = 'general'): AppError {
	const errStr = rawError instanceof Error ? rawError.message : String(rawError || '');
	const lower = errStr.toLowerCase();
	const id = `err_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

	if (lower.includes('econnrefused') || lower.includes('connection refused')) {
		return {
			id,
			category: 'CONNECTION',
			code: 'ERR_CONNECTION_REFUSED',
			title: 'Connection Refused',
			message: 'Could not connect to the remote device. It may have left the network or closed Quick Share.',
			details: errStr,
			recoveryAction: 'SEARCH_AGAIN',
			timestamp: Date.now(),
		};
	}

	if (lower.includes('timed out') || lower.includes('etimedout') || lower.includes('timeout')) {
		return {
			id,
			category: 'NETWORK',
			code: 'ERR_TIMEOUT',
			title: 'Connection Timed Out',
			message: 'The connection timed out while communicating with the remote device. Verify both devices are on the same Wi-Fi.',
			details: errStr,
			recoveryAction: 'RETRY',
			timestamp: Date.now(),
		};
	}

	if (lower.includes('permission denied') || lower.includes('eacces')) {
		return {
			id,
			category: 'FILESYSTEM',
			code: 'ERR_PERMISSION_DENIED',
			title: 'Permission Denied',
			message: 'Could not access or write to the specified download directory.',
			details: errStr,
			recoveryAction: 'CHANGE_SETTINGS',
			timestamp: Date.now(),
		};
	}

	if (lower.includes('cancelled') || lower.includes('canceled')) {
		return {
			id,
			category: 'USER_CANCELLED',
			code: 'ERR_USER_CANCELLED',
			title: 'Transfer Cancelled',
			message: 'The file transfer was cancelled by the user.',
			recoveryAction: 'DISMISS',
			timestamp: Date.now(),
		};
	}

	if (lower.includes('rejected') || lower.includes('declined')) {
		return {
			id,
			category: 'TRANSFER',
			code: 'ERR_TRANSFER_REJECTED',
			title: 'Transfer Declined',
			message: 'The recipient declined the transfer request.',
			recoveryAction: 'DISMISS',
			timestamp: Date.now(),
		};
	}

	// Default fallback error
	return {
		id,
		category: 'TRANSFER',
		code: 'ERR_TRANSFER_FAILED',
		title: 'Transfer Failed',
		message: `An error occurred during ${context}. Please verify network connectivity and try again.`,
		details: errStr || undefined,
		recoveryAction: 'RETRY',
		timestamp: Date.now(),
	};
}
