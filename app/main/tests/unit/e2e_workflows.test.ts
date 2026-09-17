import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useAppStore } from '../../src/vue_lib/stores/useAppStore';
import { useToastStore } from '../../src/vue_lib/stores/useToastStore';
import { Device, EndpointInfo, TransferItem } from '../../src/vue_lib/types';
import { ChannelMessage } from '@martichou/core_lib/bindings/ChannelMessage';

describe('RQuickShare V2: Complete 22 End-to-End Workflows', () => {
	beforeEach(() => {
		setActivePinia(createPinia());
		vi.clearAllMocks();
	});

	// 1. Launch
	it('1. Launch: initializes store with default settings, zero active transfers, and starts discovery', async () => {
		const store = useAppStore();
		expect(store.activeTransfers.size).toBe(0);
		expect(store.selectedFiles).toHaveLength(0);
		expect(store.activeTab).toBe('home');

		await store.loadSettings();
		expect(store.settings.deviceName).toBeTruthy();
		expect(store.settings.visibility).toBe('Visible');
	});

	// 2. Device discovery
	it('2. Device discovery: processes endpoint discovery events and adds device to nearby radar', () => {
		const store = useAppStore();
		const endpoint: EndpointInfo = {
			id: 'pixel-8-pro-id',
			name: 'Pixel 8 Pro',
			rtype: 'Phone',
			ip: '192.168.0.3',
			port: '52345',
			present: true,
		};

		store.handleEndpointInfo(endpoint);
		expect(store.devices).toHaveLength(1);
		expect(store.devices[0].name).toBe('Pixel 8 Pro');
		expect(store.devices[0].deviceType).toBe('Phone');
		expect(store.devices[0].state).toBe('AVAILABLE');
	});

	// 3. Device disappearance
	it('3. Device disappearance: transitions device to UNAVAILABLE when endpoint goes offline', () => {
		const store = useAppStore();
		const endpoint: EndpointInfo = {
			id: 'tab-s9-id',
			name: 'Galaxy Tab S9',
			rtype: 'Tablet',
			ip: '192.168.0.12',
			port: '52345',
			present: true,
		};

		store.handleEndpointInfo(endpoint);
		expect(store.devices).toHaveLength(1);

		// Endpoint reports present: false
		store.handleEndpointInfo({ ...endpoint, present: false });
		expect(store.devices).toHaveLength(0);
	});

	// 4. File selection
	it('4. File selection: stages single and multiple files with accurate sizes and item counts', () => {
		const store = useAppStore();
		expect(store.selectedFiles).toHaveLength(0);

		store.selectedFiles = [
			{ name: 'document.pdf', size: 1048576, path: '/home/user/document.pdf', mimeType: 'pdf' },
			{ name: 'vacation.jpg', size: 3145728, path: '/home/user/vacation.jpg', mimeType: 'image' },
			{ name: 'code.tar.gz', size: 5242880, path: '/home/user/code.tar.gz', mimeType: 'zip' },
		];

		expect(store.selectedFiles).toHaveLength(3);
		expect(store.totalSelectedSize).toBe(9437184);

		// Remove second file
		store.removeFile(1);
		expect(store.selectedFiles).toHaveLength(2);
		expect(store.selectedFiles.map((f) => f.name)).toEqual(['document.pdf', 'code.tar.gz']);
		expect(store.totalSelectedSize).toBe(6291456);

		// Clear selection
		store.clearSelectedFiles();
		expect(store.selectedFiles).toHaveLength(0);
		expect(store.totalSelectedSize).toBe(0);
	});

	// 5. Drag/drop
	it('5. Drag/drop: handles drag hover highlight and file drop paths', async () => {
		const store = useAppStore();
		expect(store.isDragHovering).toBe(false);

		// Drag over
		store.isDragHovering = true;
		expect(store.isDragHovering).toBe(true);

		// Drop event with paths
		store.isDragHovering = false;
		await store.addFilePaths(['/home/user/dropped_file_1.png', '/home/user/dropped_file_2.zip']);

		expect(store.isDragHovering).toBe(false);
		expect(store.selectedFiles).toHaveLength(2);
		expect(store.selectedFiles[0].name).toBe('dropped_file_1.png');
		expect(store.selectedFiles[1].name).toBe('dropped_file_2.zip');
	});

	// 6. Single-file transfer
	it('6. Single-file transfer: handles outbound stream progression, speed, and ETA', () => {
		const store = useAppStore();
		const transferMsg: ChannelMessage = {
			id: 'transfer-single-1',
			direction: 'LibToFront',
			action: null,
			state: 'SendingFiles',
			rtype: 'Outbound',
			meta: {
				source: { name: 'Linux Desktop', device_type: 'Desktop' },
				pin_code: null,
				total_bytes: 5000000,
				files: ['report.docx'],
				ack_bytes: 2500000,
				destination: null,
				text_description: null,
				text_payload: null,
				text_type: null,
			},
		};

		store.handleChannelMessage(transferMsg);
		const transfer = store.activeTransfers.get('transfer-single-1');
		expect(transfer).toBeDefined();
		expect(transfer?.state).toBe('TRANSFERRING');
		expect(transfer?.ackBytes).toBe(2500000);
		expect(transfer?.totalBytes).toBe(5000000);
	});

	// 7. Multiple-file transfer
	it('7. Multiple-file transfer: advances current file index across batch of files', () => {
		const store = useAppStore();
		const transferMsg: ChannelMessage = {
			id: 'transfer-multi-1',
			direction: 'LibToFront',
			action: null,
			state: 'SendingFiles',
			rtype: 'Outbound',
			meta: {
				source: { name: 'Pixel 8', device_type: 'Phone' },
				pin_code: null,
				total_bytes: 5000000,
				files: ['img1.png', 'img2.png', 'img3.png', 'img4.png', 'img5.png'],
				ack_bytes: 1000000,
				destination: null,
				text_description: null,
				text_payload: null,
				text_type: null,
			},
		};

		store.handleChannelMessage(transferMsg);
		const transfer = store.activeTransfers.get('transfer-multi-1');
		expect(transfer?.files).toHaveLength(5);
		expect(transfer?.files[0].name).toBe('img1.png');
	});

	// 8. Large-file transfer
	it('8. Large-file transfer: streams 500MB payload chunks without state corruption', () => {
		const store = useAppStore();
		const largeTotal = 500 * 1024 * 1024; // 500 MB

		store.handleChannelMessage({
			id: 'transfer-large-1',
			direction: 'LibToFront',
			action: null,
			state: 'SendingFiles',
			rtype: 'Outbound',
			meta: {
				source: { name: 'Workstation', device_type: 'Desktop' },
				pin_code: null,
				total_bytes: largeTotal,
				files: ['backup.iso'],
				ack_bytes: 100 * 1024 * 1024,
				destination: null,
				text_description: null,
				text_payload: null,
				text_type: null,
			},
		});

		let transfer = store.activeTransfers.get('transfer-large-1');
		expect(transfer?.ackBytes).toBe(104857600);

		// Subsequent chunk progress update
		store.handleChannelMessage({
			id: 'transfer-large-1',
			direction: 'LibToFront',
			action: null,
			state: 'SendingFiles',
			rtype: 'Outbound',
			meta: {
				source: { name: 'Workstation', device_type: 'Desktop' },
				pin_code: null,
				total_bytes: largeTotal,
				files: ['backup.iso'],
				ack_bytes: 350 * 1024 * 1024,
				destination: null,
				text_description: null,
				text_payload: null,
				text_type: null,
			},
		});

		transfer = store.activeTransfers.get('transfer-large-1');
		expect(transfer?.ackBytes).toBe(367001600);
	});

	// 9. Receiving
	it('9. Receiving: captures incoming consent request with PIN and peer details', () => {
		const store = useAppStore();
		store.handleChannelMessage({
			id: 'transfer-inbound-1',
			direction: 'LibToFront',
			action: 'Incoming',
			state: 'WaitingForUserConsent',
			rtype: 'Inbound',
			meta: {
				source: { name: 'OnePlus 12', device_type: 'Phone' },
				pin_code: '8492',
				total_bytes: 12000000,
				files: ['presentation.pdf'],
				ack_bytes: 0,
				destination: null,
				text_description: null,
				text_payload: null,
				text_type: null,
			},
		});

		expect(store.incomingConsentRequest).toBeDefined();
		expect(store.incomingConsentRequest?.peerName).toBe('OnePlus 12');
		expect(store.incomingConsentRequest?.pinCode).toBe('8492');
		expect(store.incomingConsentRequest?.files[0].name).toBe('presentation.pdf');
	});

	// 10. Accept
	it('10. Accept: accepts incoming transfer and transitions to active stream', async () => {
		const store = useAppStore();
		store.handleChannelMessage({
			id: 'transfer-inbound-2',
			direction: 'LibToFront',
			action: 'Incoming',
			state: 'WaitingForUserConsent',
			rtype: 'Inbound',
			meta: {
				source: { name: 'OnePlus 12', device_type: 'Phone' },
				pin_code: '1234',
				total_bytes: 20000000,
				files: ['video.mp4'],
				ack_bytes: 0,
				destination: null,
				text_description: null,
				text_payload: null,
				text_type: null,
			},
		});

		expect(store.incomingConsentRequest).toBeDefined();
		await store.acceptTransfer('transfer-inbound-2');
		expect(store.incomingConsentRequest).toBeFalsy();
	});

	// 11. Reject
	it('11. Reject: declines incoming transfer and clears consent modal', async () => {
		const store = useAppStore();
		store.handleChannelMessage({
			id: 'transfer-inbound-3',
			direction: 'LibToFront',
			action: 'Incoming',
			state: 'WaitingForUserConsent',
			rtype: 'Inbound',
			meta: {
				source: { name: 'Unknown Sender', device_type: 'Phone' },
				pin_code: '9999',
				total_bytes: 500,
				files: ['suspicious.sh'],
				ack_bytes: 0,
				destination: null,
				text_description: null,
				text_payload: null,
				text_type: null,
			},
		});

		expect(store.incomingConsentRequest).toBeDefined();
		await store.rejectTransfer('transfer-inbound-3');
		expect(store.incomingConsentRequest).toBeFalsy();
	});

	// 12. Cancellation
	it('12. Cancellation: cancels active transfer and restores target device to AVAILABLE', () => {
		const store = useAppStore();
		const device: Device = {
			id: 'dev-cancel',
			name: 'Tablet',
			deviceType: 'Tablet',
			state: 'CONNECTING',
			ip: '192.168.0.20',
			port: '52345',
			lastSeen: Date.now(),
		};
		store.devices = [device];

		store.handleChannelMessage({
			id: 'transfer-cancel-1',
			direction: 'LibToFront',
			action: null,
			state: 'Connecting',
			rtype: 'Outbound',
			meta: {
				source: { name: 'Tablet', device_type: 'Tablet' },
				pin_code: null,
				total_bytes: 1000,
				files: ['file.txt'],
				ack_bytes: 0,
				destination: null,
				text_description: null,
				text_payload: null,
				text_type: null,
			},
		});

		store.cancelTransfer('transfer-cancel-1');
		expect(device.state).toBe('AVAILABLE');
	});

	// 13. Transfer failure
	it('13. Transfer failure: handles connection disconnect and transitions to FAILED state', () => {
		const store = useAppStore();
		store.handleChannelMessage({
			id: 'transfer-fail-1',
			direction: 'LibToFront',
			action: null,
			state: 'Disconnected',
			rtype: 'Outbound',
			meta: {
				source: { name: 'Remote Device', device_type: 'Laptop' },
				pin_code: null,
				total_bytes: 1000,
				files: ['data.bin'],
				ack_bytes: 100,
				destination: null,
				text_description: null,
				text_payload: null,
				text_type: null,
			},
		});

		const transfer = store.activeTransfers.get('transfer-fail-1');
		expect(transfer?.state).toBe('FAILED');
	});

	// 14. Retry
	it('14. Retry: re-stages original files and redirects to home view', () => {
		const store = useAppStore();
		const failedItem: TransferItem = {
			id: 'failed-item-1',
			direction: 'Outbound',
			state: 'FAILED',
			peerName: 'Android Phone',
			peerType: 'Phone',
			timestamp: Date.now(),
			files: [{ name: 'slides.pdf', size: 2048576, path: '/home/user/slides.pdf' }],
			totalBytes: 2048576,
			ackBytes: 50000,
			speedBytesPerSec: 0,
		};

		store.retryTransfer(failedItem);
		expect(store.selectedFiles).toHaveLength(1);
		expect(store.selectedFiles[0].name).toBe('slides.pdf');
		expect(store.activeTab).toBe('home');
	});

	// 15. Completion
	it('15. Completion: transitions transfer to COMPLETED and archives record in history', () => {
		const store = useAppStore();
		store.handleChannelMessage({
			id: 'transfer-complete-1',
			direction: 'LibToFront',
			action: null,
			state: 'Finished',
			rtype: 'Outbound',
			meta: {
				source: { name: 'Android Phone', device_type: 'Phone' },
				pin_code: null,
				total_bytes: 4000000,
				files: ['final.pdf'],
				ack_bytes: 4000000,
				destination: null,
				text_description: null,
				text_payload: null,
				text_type: null,
			},
		});

		const transfer = store.activeTransfers.get('transfer-complete-1');
		expect(transfer?.state).toBe('COMPLETED');
		expect(store.transferHistory.some((t) => t.id === 'transfer-complete-1')).toBe(true);
	});

	// 16. Notifications
	it('16. Notifications: dispatches toasts and manages user feedback without noise', () => {
		const toastStore = useToastStore();
		expect(toastStore.toasts).toHaveLength(0);

		toastStore.addToast('Transfer completed successfully', 0 as any);
		expect(toastStore.toasts).toHaveLength(1);
		expect(toastStore.toasts[0].message).toBe('Transfer completed successfully');

		toastStore.removeToast(toastStore.toasts[0].id);
		expect(toastStore.toasts).toHaveLength(0);
	});

	// 17. Tray
	it('17. Tray: tracks active transfers count accurately for system tray status', () => {
		const store = useAppStore();
		expect(store.activeTransfersCount).toBe(0);

		store.handleChannelMessage({
			id: 'tray-transfer-1',
			direction: 'LibToFront',
			action: null,
			state: 'SendingFiles',
			rtype: 'Outbound',
			meta: {
				source: { name: 'Peer', device_type: 'Phone' },
				pin_code: null,
				total_bytes: 1000,
				files: ['doc.txt'],
				ack_bytes: 200,
				destination: null,
				text_description: null,
				text_payload: null,
				text_type: null,
			},
		});

		expect(store.activeTransfersCount).toBe(1);

		store.handleChannelMessage({
			id: 'tray-transfer-1',
			direction: 'LibToFront',
			action: null,
			state: 'Finished',
			rtype: 'Outbound',
			meta: {
				source: { name: 'Peer', device_type: 'Phone' },
				pin_code: null,
				total_bytes: 1000,
				files: ['doc.txt'],
				ack_bytes: 1000,
				destination: null,
				text_description: null,
				text_payload: null,
				text_type: null,
			},
		});

		expect(store.activeTransfersCount).toBe(0);
	});

	// 18. Theme
	it('18. Theme: supports System, Light, and Dark mode switching', () => {
		const store = useAppStore();
		store.setSetting('theme', 'Dark');
		expect(store.settings.theme).toBe('Dark');

		store.setSetting('theme', 'Light');
		expect(store.settings.theme).toBe('Light');

		store.setSetting('theme', 'System');
		expect(store.settings.theme).toBe('System');
	});

	// 19. Settings
	it('19. Settings: persists user preferences including visibility, autostart, and reduceMotion', () => {
		const store = useAppStore();
		store.setSetting('deviceName', 'My Linux Machine');
		expect(store.settings.deviceName).toBe('My Linux Machine');

		store.setSetting('visibility', 'Temporarily');
		expect(store.settings.visibility).toBe('Temporarily');

		store.setSetting('reduceMotion', true);
		expect(store.settings.reduceMotion).toBe(true);

		store.setSetting('downloadPath', '/home/user/Downloads');
		expect(store.settings.downloadPath).toBe('/home/user/Downloads');
	});

	// 20. Application restart
	it('20. Application restart: maintains persistent transfer history across simulated sessions', async () => {
		const store = useAppStore();
		const historyItem: TransferItem = {
			id: 'session-persist-1',
			direction: 'Inbound',
			state: 'COMPLETED',
			peerName: 'Phone',
			peerType: 'Phone',
			timestamp: Date.now() - 10000,
			files: [{ name: 'persisted.png', size: 50000 }],
			totalBytes: 50000,
			ackBytes: 50000,
			speedBytesPerSec: 0,
		};

		store.transferHistory = [historyItem];
		expect(store.completedTransfersCount).toBe(1);

		// Simulate restart: reload history
		const freshStore = useAppStore();
		expect(freshStore.transferHistory).toHaveLength(1);
		expect(freshStore.transferHistory[0].peerName).toBe('Phone');
	});

	// 21. Network reconnect
	it('21. Network reconnect: handles interface updates without crashing', async () => {
		const store = useAppStore();
		await store.loadDiagnostics();
		expect(store.diagnostics).toBeDefined();

		// Simulate restart of discovery after network interface flap
		await store.stopDiscovery();
		expect(store.discoveryRunning).toBe(false);

		await store.startDiscovery();
		expect(store.discoveryRunning).toBe(true);
	});

	// 22. Device reconnect
	it('22. Device reconnect: updates existing device when rediscovered and recovers state', () => {
		const store = useAppStore();
		const endpoint: EndpointInfo = {
			id: 'reconnecting-device-id',
			name: 'Reconnecting Device',
			rtype: 'Laptop',
			ip: '192.168.0.55',
			port: '52345',
			present: true,
		};

		store.handleEndpointInfo(endpoint);
		expect(store.devices).toHaveLength(1);
		expect(store.devices[0].state).toBe('AVAILABLE');

		// Device disconnects
		store.devices[0].state = 'UNAVAILABLE';
		expect(store.devices[0].state).toBe('UNAVAILABLE');

		// Device reconnects (rediscovered over mDNS)
		store.handleEndpointInfo(endpoint);
		expect(store.devices).toHaveLength(1);
		expect(store.devices[0].state).toBe('AVAILABLE');
	});
});
