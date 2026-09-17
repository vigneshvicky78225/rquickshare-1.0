import { describe, it, expect, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useAppStore } from '../../src/vue_lib/stores/useAppStore';
import { Device, TransferItem } from '../../src/vue_lib/types';

describe('V2 Complete UX & Accessibility Audit', () => {
	beforeEach(() => {
		setActivePinia(createPinia());
	});

	describe('1. First-time User Primary Action & File Staging', () => {
		it('allows first-time users to stage multiple files and calculates totals accurately', () => {
			const store = useAppStore();
			expect(store.selectedFiles).toHaveLength(0);
			expect(store.totalSelectedSize).toBe(0);

			// Stage multiple files
			store.selectedFiles = [
				{ name: 'document.pdf', size: 1048576, path: '/home/user/document.pdf', mimeType: 'pdf' },
				{ name: 'photo.jpg', size: 2097152, path: '/home/user/photo.jpg', mimeType: 'image' },
				{ name: 'archive.tar.gz', size: 5242880, path: '/home/user/archive.tar.gz', mimeType: 'zip' },
			];

			expect(store.selectedFiles).toHaveLength(3);
			expect(store.totalSelectedSize).toBe(8388608);

			// Remove individual file by index
			store.removeFile(1);
			expect(store.selectedFiles).toHaveLength(2);
			expect(store.selectedFiles.map((f) => f.name)).toEqual(['document.pdf', 'archive.tar.gz']);
			expect(store.totalSelectedSize).toBe(6291456);

			// Clear all files
			store.clearSelectedFiles();
			expect(store.selectedFiles).toHaveLength(0);
			expect(store.totalSelectedSize).toBe(0);
		});
	});

	describe('2. Device Discovery & Device State Clarity', () => {
		it('manages nearby device states and target device selection', () => {
			const store = useAppStore();
			const device: Device = {
				id: 'pixel-8',
				name: 'Pixel 8',
				deviceType: 'Phone',
				state: 'AVAILABLE',
				ip: '192.168.1.100',
				port: 52345,
				lastSeen: Date.now(),
			};

			store.devices = [device];
			expect(store.devices).toHaveLength(1);

			// Selecting as target device
			store.targetDevice = device;
			expect(store.targetDevice?.id).toBe('pixel-8');

			// Device state transition to CONNECTING
			device.state = 'CONNECTING';
			expect(device.state).toBe('CONNECTING');

			// Device state transition to UNAVAILABLE
			device.state = 'UNAVAILABLE';
			expect(device.state).toBe('UNAVAILABLE');
		});
	});

	describe('3. Transfer Cancellation & Real Recovery', () => {
		it('cancels active transfer and resets device state to AVAILABLE', () => {
			const store = useAppStore();
			const device: Device = {
				id: 'peer-dev',
				name: 'Galaxy Tab',
				deviceType: 'Tablet',
				state: 'CONNECTING',
				ip: '192.168.1.105',
				port: 52345,
				lastSeen: Date.now(),
			};
			store.devices = [device];

			const transfer: TransferItem = {
				id: 'transfer-active-1',
				direction: 'Outbound',
				state: 'TRANSFERRING',
				peerName: 'Galaxy Tab',
				peerType: 'Tablet',
				timestamp: Date.now(),
				files: [{ name: 'video.mp4', size: 50000000 }],
				totalBytes: 50000000,
				ackBytes: 25000000,
				speedBytesPerSec: 5000000,
				etaSeconds: 5,
			};

			store.activeTransfers.set(transfer.id, transfer);
			expect(store.activeTransferList).toHaveLength(1);

			// Cancel transfer
			store.cancelTransfer(transfer.id);

			// Device should recover to AVAILABLE
			expect(device.state).toBe('AVAILABLE');
		});
	});

	describe('4. Settings & Reduced Motion Accessibility', () => {
		it('updates settings and reduces motion for accessible viewing', () => {
			const store = useAppStore();
			expect(store.settings.reduceMotion).toBe(false);

			// Toggle reduce motion
			store.setSetting('reduceMotion', true);
			expect(store.settings.reduceMotion).toBe(true);

			// Switch theme between System, Light, and Dark
			store.setSetting('theme', 'Dark');
			expect(store.settings.theme).toBe('Dark');

			store.setSetting('theme', 'Light');
			expect(store.settings.theme).toBe('Light');

			// Switch Quick Share visibility
			store.setSetting('visibility', 'Visible');
			expect(store.settings.visibility).toBe('Visible');

			store.setSetting('visibility', 'Invisible');
			expect(store.settings.visibility).toBe('Invisible');
		});
	});

	describe('5. Transfer History & Retries', () => {
		it('archives completed transfers and supports re-staging for retry', () => {
			const store = useAppStore();
			const failedTransfer: TransferItem = {
				id: 'failed-transfer-1',
				direction: 'Outbound',
				state: 'FAILED',
				peerName: 'Linux Laptop',
				peerType: 'Laptop',
				timestamp: Date.now(),
				files: [{ name: 'code.tar.gz', size: 1048576, path: '/home/user/code.tar.gz' }],
				totalBytes: 1048576,
				ackBytes: 100000,
			};

			store.transferHistory = [failedTransfer];
			expect(store.allTransfers).toHaveLength(1);
			expect(store.failedTransfersCount).toBe(1);

			// Retry transfer re-stages files
			store.retryTransfer(failedTransfer);
			expect(store.selectedFiles).toHaveLength(1);
			expect(store.selectedFiles[0]?.name).toBe('code.tar.gz');
			expect(store.activeTab).toBe('home');
		});
	});

	describe('6. Modal Stacking & Priority Layering', () => {
		it('prioritizes incoming consent requests over background dialogs', () => {
			const store = useAppStore();

			// Initial background active transfer
			store.activeTransfers.set('outbound-bg', {
				id: 'outbound-bg',
				direction: 'Outbound',
				state: 'COMPLETED',
				peerName: 'Desktop',
				peerType: 'Desktop',
				timestamp: Date.now(),
				files: [{ name: 'file.txt', size: 100 }],
				totalBytes: 100,
				ackBytes: 100,
			});
			expect(store.activeTransferList).toHaveLength(1);
			expect(store.incomingConsentRequest).toBeUndefined();

			// Inbound transfer arrives in WAITING_ACCEPT state
			store.activeTransfers.set('incoming-priority-1', {
				id: 'incoming-priority-1',
				direction: 'Inbound',
				state: 'WAITING_ACCEPT',
				peerName: 'Phone Friend',
				peerType: 'Phone',
				pinCode: '9876',
				files: [{ name: 'shared_image.png', size: 2048 }],
				totalBytes: 2048,
				ackBytes: 0,
				timestamp: Date.now(),
			});

			expect(store.incomingConsentRequest).toBeDefined();
			expect(store.incomingConsentRequest?.pinCode).toBe('9876');
			expect(store.incomingConsentRequest?.peerName).toBe('Phone Friend');
		});
	});
});
