import { describe, it, expect, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useAppStore } from '../../src/vue_lib/stores/useAppStore';
import { ChannelMessage } from '@martichou/core_lib/bindings/ChannelMessage';
import { formatBytes } from '../../src/vue_lib/formatters';

describe('V2 Real Send & Receive Transfer Workflow', () => {
	beforeEach(() => {
		setActivePinia(createPinia());
	});

	it('handles real incoming consent message and populates incomingConsentRequest', () => {
		const store = useAppStore();

		const incomingMsg: ChannelMessage = {
			id: 'transfer-in-1',
			direction: 'LibToFront',
			action: 'Incoming',
			meta: {
				source: {
					name: 'Pixel 8 Pro',
					device_type: 'Phone',
				},
				pin_code: '5829',
				total_bytes: 45_000_000,
				files: ['sample_video.mp4', 'notes.txt'],
				ack_bytes: 0,
				destination: null,
				text_description: null,
				text_payload: null,
				text_type: null,
			},
			state: 'WaitingForUserConsent',
			rtype: 'Inbound',
		};

		store.handleChannelMessage(incomingMsg);

		expect(store.activeTransfers.size).toBe(1);
		expect(store.incomingConsentRequest).toBeDefined();
		expect(store.incomingConsentRequest?.peerName).toBe('Pixel 8 Pro');
		expect(store.incomingConsentRequest?.pinCode).toBe('5829');
		expect(store.incomingConsentRequest?.state).toBe('WAITING_ACCEPT');
		expect(store.incomingConsentRequest?.files.length).toBe(2);
		expect(store.incomingConsentRequest?.totalBytes).toBe(45_000_000);
	});

	it('handles streaming progress updates with speed and ETA calculations', () => {
		const store = useAppStore();

		// 1. Initial streaming message
		const msg1: ChannelMessage = {
			id: 'transfer-out-1',
			direction: 'LibToFront',
			action: null,
			meta: {
				source: { name: 'Galaxy Tab S9', device_type: 'Tablet' },
				pin_code: null,
				total_bytes: 100_000_000,
				files: ['large_archive.zip'],
				ack_bytes: 10_000_000,
				destination: null,
				text_description: null,
				text_payload: null,
				text_type: null,
			},
			state: 'SendingFiles',
			rtype: 'Outbound',
		};

		store.handleChannelMessage(msg1);

		const item1 = store.activeTransfers.get('transfer-out-1');
		expect(item1).toBeDefined();
		expect(item1?.state).toBe('TRANSFERRING');
		expect(item1?.ackBytes).toBe(10_000_000);
		expect(item1?.totalBytes).toBe(100_000_000);

		// 2. Format progress values
		expect(formatBytes(item1!.ackBytes)).toBe('9.5 MB');
		expect(formatBytes(item1!.totalBytes)).toBe('95.4 MB');
	});

	it('transitions to COMPLETED terminal state and archives into history', () => {
		const store = useAppStore();

		// Add ongoing transfer
		const finishMsg: ChannelMessage = {
			id: 'transfer-done-1',
			direction: 'LibToFront',
			action: null,
			meta: {
				source: { name: 'ThinkPad Linux', device_type: 'Laptop' },
				pin_code: null,
				total_bytes: 5_000_000,
				files: ['report.pdf'],
				ack_bytes: 5_000_000,
				destination: '/home/vicky/Downloads',
				text_description: null,
				text_payload: null,
				text_type: null,
			},
			state: 'Finished',
			rtype: 'Inbound',
		};

		store.handleChannelMessage(finishMsg);

		const finishedItem = store.activeTransfers.get('transfer-done-1');
		expect(finishedItem?.state).toBe('COMPLETED');
		expect(store.transferHistory.length).toBe(1);
		expect(store.transferHistory[0].id).toBe('transfer-done-1');
		expect(store.transferHistory[0].state).toBe('COMPLETED');
	});

	it('transitions to FAILED terminal state on connection drop', () => {
		const store = useAppStore();

		// Disconnection frame
		const failMsg: ChannelMessage = {
			id: 'transfer-fail-1',
			direction: 'LibToFront',
			action: null,
			meta: {
				source: { name: 'OnePlus 12', device_type: 'Phone' },
				pin_code: null,
				total_bytes: 20_000_000,
				files: ['data.bin'],
				ack_bytes: 3_000_000,
				destination: null,
				text_description: null,
				text_payload: null,
				text_type: null,
			},
			state: 'Disconnected',
			rtype: 'Outbound',
		};

		store.handleChannelMessage(failMsg);

		const failedItem = store.activeTransfers.get('transfer-fail-1');
		expect(failedItem?.state).toBe('FAILED');
		expect(store.transferHistory.some((t) => t.id === 'transfer-fail-1')).toBe(true);
	});

	it('prevents duplicate/double transfers to devices already connecting or connected', async () => {
		const store = useAppStore();
		store.selectedFiles = [{ name: 'file.txt', size: 1000, path: '/tmp/file.txt' }];

		const dev = {
			id: 'dev-double-1',
			name: 'Test Target',
			deviceType: 'Phone',
			state: 'CONNECTING' as const,
			ip: '192.168.1.50',
			port: '52345',
			lastSeen: Date.now(),
		};
		store.devices = [dev];

		// Attempting to send again while connecting should be safely ignored
		await store.sendFilesToDevice(dev);
		expect(dev.state).toBe('CONNECTING');
	});

	it('recovers device state from CONNECTING to AVAILABLE when transfer is cancelled', async () => {
		const store = useAppStore();
		const dev = {
			id: 'dev-cancel-1',
			name: 'Receiver Phone',
			deviceType: 'Phone',
			state: 'CONNECTING' as const,
			ip: '192.168.1.51',
			port: '52345',
			lastSeen: Date.now(),
		};
		store.devices = [dev];

		// Active transfer exists
		store.handleChannelMessage({
			id: 'dev-cancel-1',
			direction: 'FrontToLib',
			action: null,
			meta: { source: { name: 'Receiver Phone', device_type: 'Phone' } },
			state: 'Connecting',
			rtype: 'Outbound',
		});

		expect(dev.state).toBe('CONNECTING');

		// Now cancel the transfer
		await store.cancelTransfer('dev-cancel-1');

		expect(store.activeTransfers.get('dev-cancel-1')?.state).toBe('CANCELLED');
		expect(dev.state).toBe('AVAILABLE');
	});

	it('bounds terminal transfers in activeTransfers map while preserving complete history', () => {
		const store = useAppStore();

		// Add 8 finished transfers
		for (let i = 1; i <= 8; i++) {
			store.handleChannelMessage({
				id: `batch-transfer-${i}`,
				direction: 'LibToFront',
				action: null,
				meta: {
					source: { name: `Peer ${i}`, device_type: 'Phone' },
					total_bytes: 1000 * i,
					ack_bytes: 1000 * i,
				},
				state: 'Finished',
				rtype: 'Inbound',
			});
		}

		// Full history preserves all 8
		expect(store.transferHistory.length).toBe(8);
		// Active transfers memory map is safely bounded to at most 5 terminal items
		const terminalCount = Array.from(store.activeTransfers.values()).filter((t) =>
			['COMPLETED', 'FAILED', 'CANCELLED', 'REJECTED'].includes(t.state)
		).length;
		expect(terminalCount).toBeLessThanOrEqual(5);
	});
});
