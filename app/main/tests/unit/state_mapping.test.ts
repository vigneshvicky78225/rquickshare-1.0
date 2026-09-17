import { describe, it, expect } from 'vitest';
import { mapRustStateToTransferState } from '../../src/vue_lib/types';
import { State } from '@martichou/core_lib/bindings/State';

describe('V2 Transfer State Mapping', () => {
	it('maps Initial to PREPARING', () => {
		expect(mapRustStateToTransferState('Initial')).toBe('PREPARING');
		expect(mapRustStateToTransferState(undefined)).toBe('QUEUED');
	});

	it('maps handshake states to CONNECTING', () => {
		const connectingStates: State[] = [
			'ReceivedConnectionRequest',
			'SentUkeyServerInit',
			'SentUkeyClientInit',
			'SentUkeyClientFinish',
			'SentPairedKeyEncryption',
			'ReceivedUkeyClientFinish',
			'SentConnectionResponse',
			'SentPairedKeyResult',
			'SentIntroduction',
			'ReceivedPairedKeyResult',
		];

		for (const state of connectingStates) {
			expect(mapRustStateToTransferState(state)).toBe('CONNECTING');
		}
	});

	it('maps user consent to WAITING_ACCEPT', () => {
		expect(mapRustStateToTransferState('WaitingForUserConsent')).toBe('WAITING_ACCEPT');
	});

	it('maps streaming states to TRANSFERRING', () => {
		expect(mapRustStateToTransferState('ReceivingFiles')).toBe('TRANSFERRING');
		expect(mapRustStateToTransferState('SendingFiles')).toBe('TRANSFERRING');
	});

	it('maps terminal states correctly', () => {
		expect(mapRustStateToTransferState('Finished')).toBe('COMPLETED');
		expect(mapRustStateToTransferState('Cancelled')).toBe('CANCELLED');
		expect(mapRustStateToTransferState('Rejected')).toBe('REJECTED');
		expect(mapRustStateToTransferState('Disconnected')).toBe('FAILED');
	});
});
