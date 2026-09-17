import { describe, it, expect, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useAppStore } from '../../src/vue_lib/stores/useAppStore';
import { TransferItem, Device } from '../../src/vue_lib/types';
import { formatRelativeTime } from '../../src/vue_lib/formatters';

describe('V2 Transfer Center Logic & Persistence', () => {
	let storageMock: Record<string, string> = {};

	beforeEach(() => {
		setActivePinia(createPinia());
		storageMock = {};
		(globalThis as any).localStorage = {
			getItem: (key: string) => storageMock[key] ?? null,
			setItem: (key: string, value: string) => {
				storageMock[key] = value;
			},
			removeItem: (key: string) => {
				delete storageMock[key];
			},
			clear: () => {
				storageMock = {};
			},
		};
	});

	it('unifies active and historical transfers into allTransfers without duplicates', () => {
		const store = useAppStore();

		const activeItem: TransferItem = {
			id: 'active-1',
			direction: 'Outbound',
			peerName: 'Pixel 8',
			peerType: 'Phone',
			state: 'TRANSFERRING',
			files: [{ name: 'video.mp4', size: 10_000_000, path: '/tmp/video.mp4' }],
			totalBytes: 10_000_000,
			ackBytes: 5_000_000,
			speedBytesPerSec: 1_000_000,
			timestamp: Date.now() - 5000,
		};

		const completedItem: TransferItem = {
			id: 'history-1',
			direction: 'Inbound',
			peerName: 'ThinkPad',
			peerType: 'Laptop',
			state: 'COMPLETED',
			files: [{ name: 'doc.pdf', size: 2_000_000, path: '/home/user/Downloads/doc.pdf' }],
			totalBytes: 2_000_000,
			ackBytes: 2_000_000,
			speedBytesPerSec: 0,
			timestamp: Date.now() - 60000,
		};

		store.activeTransfers.set(activeItem.id, activeItem);
		store.transferHistory.push(completedItem);

		expect(store.allTransfers.length).toBe(2);
		expect(store.activeTransfersCount).toBe(1);
		expect(store.completedTransfersCount).toBe(1);
		expect(store.sentTransfersCount).toBe(1);
		expect(store.receivedTransfersCount).toBe(1);

		// If the active item also gets pushed to history, it should NOT duplicate in allTransfers
		store.transferHistory.push({ ...activeItem });
		expect(store.allTransfers.length).toBe(2);
	});

	it('correctly tracks category counts for Active, Completed, Failed, Cancelled, Sent, Received', () => {
		const store = useAppStore();

		const items: TransferItem[] = [
			{
				id: 't-1',
				direction: 'Outbound',
				peerName: 'Device A',
				peerType: 'Phone',
				state: 'CONNECTING',
				files: [{ name: 'a.txt', size: 100 }],
				totalBytes: 100,
				ackBytes: 0,
				speedBytesPerSec: 0,
				timestamp: Date.now(),
			},
			{
				id: 't-2',
				direction: 'Outbound',
				peerName: 'Device B',
				peerType: 'Laptop',
				state: 'COMPLETED',
				files: [{ name: 'b.txt', size: 200 }],
				totalBytes: 200,
				ackBytes: 200,
				speedBytesPerSec: 0,
				timestamp: Date.now() - 1000,
			},
			{
				id: 't-3',
				direction: 'Inbound',
				peerName: 'Device C',
				peerType: 'Tablet',
				state: 'FAILED',
				files: [{ name: 'c.txt', size: 300 }],
				totalBytes: 300,
				ackBytes: 50,
				speedBytesPerSec: 0,
				timestamp: Date.now() - 2000,
			},
			{
				id: 't-4',
				direction: 'Inbound',
				peerName: 'Device D',
				peerType: 'Desktop',
				state: 'CANCELLED',
				files: [{ name: 'd.txt', size: 400 }],
				totalBytes: 400,
				ackBytes: 0,
				speedBytesPerSec: 0,
				timestamp: Date.now() - 3000,
			},
			{
				id: 't-5',
				direction: 'Inbound',
				peerName: 'Device E',
				peerType: 'Phone',
				state: 'REJECTED',
				files: [{ name: 'e.txt', size: 500 }],
				totalBytes: 500,
				ackBytes: 0,
				speedBytesPerSec: 0,
				timestamp: Date.now() - 4000,
			},
		];

		items.forEach((it) => store.transferHistory.push(it));

		expect(store.allTransfers.length).toBe(5);
		expect(store.activeTransfersCount).toBe(1);
		expect(store.completedTransfersCount).toBe(1);
		expect(store.failedTransfersCount).toBe(1);
		expect(store.cancelledTransfersCount).toBe(2); // CANCELLED + REJECTED
		expect(store.sentTransfersCount).toBe(2);
		expect(store.receivedTransfersCount).toBe(3);
	});

	it('supports retrying failed outbound transfers by re-staging files and locating device', async () => {
		const store = useAppStore();

		const discoveredDevice: Device = {
			id: 'dev-1',
			name: 'Galaxy Phone',
			deviceType: 'Phone',
			state: 'AVAILABLE',
			lastSeen: Date.now(),
		};
		store.devices.push(discoveredDevice);

		const failedTransfer: TransferItem = {
			id: 'failed-send-1',
			direction: 'Outbound',
			peerName: 'Galaxy Phone',
			peerType: 'Phone',
			state: 'FAILED',
			files: [
				{ name: 'report.pdf', size: 1024, path: '/home/user/Documents/report.pdf' },
			],
			totalBytes: 1024,
			ackBytes: 0,
			speedBytesPerSec: 0,
			timestamp: Date.now(),
		};

		await store.retryTransfer(failedTransfer);

		// Verified that file is staged into selectedFiles
		expect(store.selectedFiles.length).toBe(1);
		expect(store.selectedFiles[0].name).toBe('report.pdf');
		expect(store.selectedFiles[0].path).toBe('/home/user/Documents/report.pdf');

		// Since device was found, send confirmation modal is prepared
		expect(store.confirmTargetDevice?.name).toBe('Galaxy Phone');
		expect(store.isConfirmingSend).toBe(true);
		expect(store.activeTab).toBe('home');
	});

	it('safely serializes transfer history without PIN codes or file binary content', async () => {
		const store = useAppStore();

		const itemWithPin: TransferItem = {
			id: 'secure-transfer-1',
			direction: 'Inbound',
			peerName: 'Secure Device',
			peerType: 'Phone',
			pinCode: '1234', // Sensitive UKEY2 pin code
			state: 'COMPLETED',
			files: [{ name: 'safe.png', size: 50000, path: '/tmp/safe.png' }],
			totalBytes: 50000,
			ackBytes: 50000,
			speedBytesPerSec: 0,
			timestamp: Date.now(),
		};

		store.transferHistory.push(itemWithPin);
		await store.saveTransferHistory();

		// Check saved JSON in localStorage
		const saved = localStorage.getItem('rqs_transfer_history_v2');
		expect(saved).toBeDefined();
		const parsed = JSON.parse(saved!);
		expect(parsed.length).toBe(1);
		expect(parsed[0].id).toBe('secure-transfer-1');
		// PIN must NOT be stored
		expect(parsed[0].pinCode).toBeUndefined();
		// Only metadata stored
		expect(parsed[0].files[0].name).toBe('safe.png');
		expect(parsed[0].files[0].size).toBe(50000);
	});

	it('removes single items and clears all history cleanly', async () => {
		const store = useAppStore();

		store.transferHistory.push(
			{
				id: 'remove-1',
				direction: 'Outbound',
				peerName: 'Dev 1',
				peerType: 'Phone',
				state: 'COMPLETED',
				files: [{ name: 'f1.txt', size: 10 }],
				totalBytes: 10,
				ackBytes: 10,
				speedBytesPerSec: 0,
				timestamp: Date.now(),
			},
			{
				id: 'remove-2',
				direction: 'Inbound',
				peerName: 'Dev 2',
				peerType: 'Laptop',
				state: 'COMPLETED',
				files: [{ name: 'f2.txt', size: 20 }],
				totalBytes: 20,
				ackBytes: 20,
				speedBytesPerSec: 0,
				timestamp: Date.now(),
			}
		);

		expect(store.transferHistory.length).toBe(2);

		// Remove first item
		await store.removeTransferHistoryItem('remove-1');
		expect(store.transferHistory.length).toBe(1);
		expect(store.transferHistory[0].id).toBe('remove-2');

		// Clear all history
		await store.clearHistory();
		expect(store.transferHistory.length).toBe(0);
		expect(store.allTransfers.length).toBe(0);
	});

	it('formats relative times accurately', () => {
		const now = Date.now();
		expect(formatRelativeTime(now - 10_000)).toBe('Just now');
		expect(formatRelativeTime(now - 3 * 60_000)).toBe('3m ago');
		expect(formatRelativeTime(now - 2 * 3600_000)).toBe('2h ago');
		expect(formatRelativeTime(now - 2 * 86400_000)).toBe('2d ago');
	});

	it('properly represents text payload and web link items in transfer history', () => {
		const store = useAppStore();

		const textItem: TransferItem = {
			id: 'text-transfer-1',
			direction: 'Inbound',
			peerName: 'Pixel 8',
			peerType: 'Phone',
			state: 'COMPLETED',
			files: [],
			textPayload: 'https://github.com/Martichou/rquickshare',
			totalBytes: 42,
			ackBytes: 42,
			speedBytesPerSec: 0,
			timestamp: Date.now(),
		};

		store.transferHistory.push(textItem);
		expect(store.allTransfers.length).toBe(1);
		expect(store.allTransfers[0].textPayload).toBe('https://github.com/Martichou/rquickshare');
		expect(store.allTransfers[0].textPayload?.startsWith('https://')).toBe(true);
	});
});
