import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { getStore } from '@tauri-apps/plugin-store';
import { open as tauriDialog } from '@tauri-apps/plugin-dialog';
import { open as openUrl } from '@tauri-apps/plugin-shell';
import { ChannelMessage } from '@martichou/core_lib/bindings/ChannelMessage';
import { EndpointInfo } from '@martichou/core_lib/bindings/EndpointInfo';
import { OutboundPayload } from '@martichou/core_lib/bindings/OutboundPayload';
import { Visibility } from '@martichou/core_lib/bindings/Visibility';
import { ChannelAction } from '@martichou/core_lib';
import {
	Device,
	TransferItem,
	TransferFile,
	mapRustStateToTransferState,
	ApplicationSettings,
	NetworkDiagnostics,
	autostartKey,
	realcloseKey,
	startminimizedKey,
	downloadPathKey,
	visibilityKey,
	themeKey,
	deviceNameKey,
	reduceMotionKey,
	numberToVisibility,
	visibilityToNumber,
} from '../types';
import { useToastStore } from './useToastStore';
import { ToastType } from '../types';
import { tauriService } from '../services/tauriService';
import { logger } from '../services/loggerService';
import { classifyError, AppError } from '../services/errorService';

export const useAppStore = defineStore('app', () => {
	const toastStore = useToastStore();

	// Navigation & UI state
	const activeTab = ref<'home' | 'history' | 'settings' | 'diagnostics' | 'design-system'>('home');
	const isDragHovering = ref(false);
	const discoveryRunning = ref(false);
	const discoveryStartTime = ref<number | null>(null);
	const lastError = ref<AppError | null>(null);

	// Devices State Machine: DISCOVERING | AVAILABLE | CONNECTING | CONNECTED | UNAVAILABLE | ERROR
	const devices = ref<Device[]>([]);

	// Selected Files for Outbound Sharing
	const selectedFiles = ref<TransferFile[]>([]);
	const targetDevice = ref<Device | null>(null);

	// Send Confirmation Workflow
	const isConfirmingSend = ref(false);
	const confirmTargetDevice = ref<Device | null>(null);

	// Transfers State Machine: QUEUED | PREPARING | WAITING_ACCEPT | CONNECTING | TRANSFERRING | COMPLETED | CANCELLED | REJECTED | FAILED
	const activeTransfers = ref<Map<string, TransferItem>>(new Map());
	const transferHistory = ref<TransferItem[]>([]);

	// Settings
	const settings = ref<ApplicationSettings>({
		autostart: true,
		realclose: false,
		startminimized: false,
		downloadPath: undefined,
		visibility: 'Visible',
		theme: 'System',
		deviceName: 'Unknown',
		reduceMotion: false,
	});

	// Network Diagnostics
	const diagnostics = ref<NetworkDiagnostics>({
		localIp: undefined,
		interfaceName: undefined,
		port: 52345,
		mdnsRunning: true,
		bleAvailable: true,
		firewallStatus: 'OK',
	});

	const appVersion = ref('0.11.5');
	const newVersionAvailable = ref<string | null>(null);

	// Computed properties
	const totalSelectedSize = computed(() => {
		return selectedFiles.value.reduce((acc, f) => acc + f.size, 0);
	});

	const activeTransferList = computed<TransferItem[]>(() => {
		return Array.from(activeTransfers.value.values());
	});

	const incomingConsentRequest = computed<TransferItem | undefined>(() => {
		return activeTransferList.value.find(
			(t) => t.direction === 'Inbound' && t.state === 'WAITING_ACCEPT'
		);
	});

	const ongoingTransfer = computed<TransferItem | undefined>(() => {
		return activeTransferList.value.find((t) =>
			['CONNECTING', 'TRANSFERRING'].includes(t.state)
		);
	});

	const allTransfers = computed<TransferItem[]>(() => {
		const items: TransferItem[] = [];
		const seenIds = new Set<string>();

		// Active in-flight transfers first
		for (const item of activeTransferList.value) {
			items.push(item);
			seenIds.add(item.id);
		}

		// Historical transfers (avoiding duplicates if still in activeTransfers)
		for (const item of transferHistory.value) {
			if (!seenIds.has(item.id)) {
				items.push(item);
				seenIds.add(item.id);
			}
		}

		return items.sort((a, b) => b.timestamp - a.timestamp);
	});

	const activeTransfersCount = computed(() => {
		return allTransfers.value.filter((t) =>
			['CONNECTING', 'TRANSFERRING', 'WAITING_ACCEPT', 'PREPARING', 'QUEUED'].includes(t.state)
		).length;
	});

	const completedTransfersCount = computed(() => {
		return allTransfers.value.filter((t) => t.state === 'COMPLETED').length;
	});

	const failedTransfersCount = computed(() => {
		return allTransfers.value.filter((t) => t.state === 'FAILED').length;
	});

	const cancelledTransfersCount = computed(() => {
		return allTransfers.value.filter((t) => ['CANCELLED', 'REJECTED'].includes(t.state)).length;
	});

	const sentTransfersCount = computed(() => {
		return allTransfers.value.filter((t) => t.direction === 'Outbound').length;
	});

	const receivedTransfersCount = computed(() => {
		return allTransfers.value.filter((t) => t.direction === 'Inbound').length;
	});

	// Speed calculation helper map: { id: { lastAck: number, lastTime: number } }
	const speedTrackers = new Map<string, { lastAck: number; lastTime: number }>();

	// ==========================================
	// Device Discovery Actions
	// ==========================================
	async function startDiscovery() {
		logger.info('Starting device discovery');
		try {
			await tauriService.startDiscovery();
			discoveryRunning.value = true;
			discoveryStartTime.value = Date.now();
			await tauriService.updateTrayStatus('Scanning for devices...');
		} catch (e: any) {
			logger.error('Failed to start discovery', e);
			lastError.value = e;
			toastStore.addToast(e.message || 'Could not start device discovery', ToastType.Error);
		}
	}

	async function stopDiscovery() {
		logger.info('Stopping device discovery');
		try {
			await tauriService.stopDiscovery();
			discoveryRunning.value = false;
			discoveryStartTime.value = null;
			await tauriService.updateTrayStatus('Ready');
		} catch (e) {
			logger.error('Failed to stop discovery', e);
		}
	}

	function handleEndpointInfo(ei: EndpointInfo) {
		const existingIndex = devices.value.findIndex((d) => d.id === ei.id);

		if (!ei.present) {
			logger.debug('Endpoint no longer present', ei.id);
			if (existingIndex !== -1) {
				// Mark as unavailable before removing or remove cleanly
				devices.value[existingIndex].state = 'UNAVAILABLE';
				devices.value.splice(existingIndex, 1);
			}
			return;
		}

		const device: Device = {
			id: ei.id,
			name: ei.name ?? 'Unknown Device',
			deviceType: ei.rtype ?? 'Unknown',
			state: 'AVAILABLE',
			ip: ei.ip ?? undefined,
			port: ei.port ?? undefined,
			lastSeen: Date.now(),
		};

		if (existingIndex !== -1) {
			// Preserve state if currently connecting or connected
			const currState = devices.value[existingIndex].state;
			if (['CONNECTING', 'CONNECTED'].includes(currState)) {
				device.state = currState;
			}
			devices.value.splice(existingIndex, 1, device);
		} else {
			logger.info('Discovered new device', { name: device.name, id: device.id, ip: device.ip });
			devices.value.push(device);
		}
	}

	// ==========================================
	// File Selection & Drag-and-Drop
	// ==========================================
	async function addFilePaths(paths: string[]) {
		if (!paths || paths.length === 0) return;

		try {
			logger.debug('Inspecting file metadata for paths', paths);
			const metaList = await tauriService.getFilesMetadata(paths);

			for (const meta of metaList) {
				if (meta.is_dir && meta.size === 0) {
					toastStore.addToast(`Folder "${meta.name}" is empty, no files to share`, ToastType.Warning);
					continue;
				}
				if (!selectedFiles.value.some((f) => f.path === meta.path)) {
					selectedFiles.value.push({
						name: meta.name,
						size: meta.size,
						mimeType: meta.mime,
						path: meta.path,
					});
				}
			}

			if (!discoveryRunning.value) {
				await startDiscovery();
			}
		} catch (e) {
			logger.error('Failed to get files metadata, fallback to basic names', e);
			for (const p of paths) {
				const name = p.split('/').pop() ?? p;
				if (!selectedFiles.value.some((f) => f.path === p)) {
					selectedFiles.value.push({
						name,
						size: 0,
						path: p,
					});
				}
			}
		}
	}

	function removeFile(index: number) {
		selectedFiles.value.splice(index, 1);
	}

	function clearSelectedFiles() {
		selectedFiles.value = [];
		targetDevice.value = null;
	}

	async function openFilePicker(directory = false) {
		try {
			const result = await tauriDialog({
				title: directory ? 'Select Folder to Share' : 'Select Files to Share',
				directory,
				multiple: !directory,
			});

			if (result === null) return;

			let paths: string[] = [];
			if (Array.isArray(result)) {
				paths = (result as any[]).map((item) =>
					typeof item === 'string' ? item : item.path
				);
			} else if (typeof result === 'string') {
				paths = [result];
			}

			await addFilePaths(paths);
		} catch (e) {
			logger.error('File dialog error', e);
		}
	}

	// ==========================================
	// Transfer State Handling
	// ==========================================
	function handleChannelMessage(cm: ChannelMessage) {
		const id = cm.id;
		const rustState = cm.state ?? undefined;
		const v2State = mapRustStateToTransferState(rustState);
		const now = Date.now();

		logger.debug('Channel message received', { id, rawState: rustState, v2State });

		let item = activeTransfers.value.get(id);

		if (!item) {
			const direction = cm.rtype === 'Outbound' ? 'Outbound' : 'Inbound';
			const files: TransferFile[] = (cm.meta?.files ?? []).map((f) => ({
				name: f.split('/').pop() ?? f,
				size: 0,
				path: f,
			}));

			const totalBytes = Number(cm.meta?.total_bytes ?? 0);
			const ackBytes = Number(cm.meta?.ack_bytes ?? 0);

			let currentFileIndex: number | undefined = undefined;
			let currentFile: string | undefined = undefined;
			if (files.length > 0) {
				if (totalBytes > 0) {
					const progressRatio = Math.min(1, Math.max(0, ackBytes / totalBytes));
					currentFileIndex = Math.min(files.length - 1, Math.floor(progressRatio * files.length));
					currentFile = files[currentFileIndex]?.name;
				} else {
					currentFileIndex = 0;
					currentFile = files[0]?.name;
				}
			}

			item = {
				id,
				direction,
				peerName: cm.meta?.source?.name ?? 'Nearby Device',
				peerType: cm.meta?.source?.device_type ?? 'Unknown',
				pinCode: cm.meta?.pin_code ?? undefined,
				state: v2State,
				rawState: rustState ?? undefined,
				files,
				currentFileIndex,
				currentFile,
				totalBytes,
				ackBytes,
				speedBytesPerSec: 0,
				destination: cm.meta?.destination ?? undefined,
				textType: cm.meta?.text_type ?? undefined,
				textPayload: cm.meta?.text_payload ?? undefined,
				timestamp: now,
			};
			speedTrackers.set(id, { lastAck: ackBytes, lastTime: now });
		} else {
			item.rawState = rustState ?? item.rawState;
			item.state = v2State;

			if (cm.meta) {
				if (cm.meta.source) {
					item.peerName = cm.meta.source.name || item.peerName;
					item.peerType = cm.meta.source.device_type || item.peerType;
				}
				if (cm.meta.pin_code) item.pinCode = cm.meta.pin_code;
				if (cm.meta.destination) item.destination = cm.meta.destination;
				if (cm.meta.text_type) item.textType = cm.meta.text_type;
				if (cm.meta.text_payload) item.textPayload = cm.meta.text_payload;
				if (cm.meta.files && cm.meta.files.length > 0) {
					item.files = cm.meta.files.map((f) => ({
						name: f.split('/').pop() ?? f,
						size: 0,
						path: f,
					}));
				}

				const currentAck = Number(cm.meta.ack_bytes ?? item.ackBytes);
				const currentTotal = Number(cm.meta.total_bytes ?? item.totalBytes);

				// Compute smoothed speed & ETA with sliding-window averaging
				const tracker = speedTrackers.get(id);
				if (tracker) {
					const timeDelta = (now - tracker.lastTime) / 1000;
					const bytesDelta = currentAck - tracker.lastAck;
					if (timeDelta > 0.35 && bytesDelta >= 0) {
						const instantSpeed = Math.round(bytesDelta / timeDelta);
						// Exponential moving average for jitter-free real speed
						item.speedBytesPerSec = item.speedBytesPerSec > 0
							? Math.round(0.65 * item.speedBytesPerSec + 0.35 * instantSpeed)
							: instantSpeed;

						if (item.speedBytesPerSec > 0 && currentTotal > currentAck) {
							const instantEta = Math.round((currentTotal - currentAck) / item.speedBytesPerSec);
							item.etaSeconds = item.etaSeconds
								? Math.round(0.7 * item.etaSeconds + 0.3 * instantEta)
								: instantEta;
						}
						speedTrackers.set(id, { lastAck: currentAck, lastTime: now });
					}
				} else {
					speedTrackers.set(id, { lastAck: currentAck, lastTime: now });
				}

				// Determine active file index and filename
				if (item.files.length > 0) {
					if (currentTotal > 0) {
						const progressRatio = Math.min(1, Math.max(0, currentAck / currentTotal));
						const fileIdx = Math.min(item.files.length - 1, Math.floor(progressRatio * item.files.length));
						item.currentFileIndex = fileIdx;
						item.currentFile = item.files[fileIdx]?.name;
					} else {
						item.currentFileIndex = 0;
						item.currentFile = item.files[0]?.name;
					}
				}

				item.ackBytes = currentAck;
				item.totalBytes = currentTotal;
			}
		}

		// Update associated device state
		const targetDev = devices.value.find((d) => d.id === id || d.name === item?.peerName);
		if (targetDev) {
			if (item.state === 'CONNECTING') {
				targetDev.state = 'CONNECTING';
			} else if (item.state === 'TRANSFERRING') {
				targetDev.state = 'CONNECTED';
			} else if (item.state === 'FAILED') {
				targetDev.state = 'ERROR';
			} else if (['COMPLETED', 'CANCELLED', 'REJECTED'].includes(item.state)) {
				targetDev.state = 'AVAILABLE';
			}
		}

		activeTransfers.value.set(id, { ...item });

		// Handle terminal states
		if (['COMPLETED', 'CANCELLED', 'REJECTED', 'FAILED'].includes(item.state)) {
			speedTrackers.delete(id);

			if (!transferHistory.value.some((h) => h.id === id)) {
				transferHistory.value.unshift({ ...item });
			}
			saveTransferHistory();

			// Bound terminal items kept in activeTransfers to 5 to prevent unbounded map growth
			const terminalInActive = Array.from(activeTransfers.value.values()).filter((t) =>
				['COMPLETED', 'CANCELLED', 'REJECTED', 'FAILED'].includes(t.state)
			);
			if (terminalInActive.length > 5) {
				const oldest = terminalInActive.sort((a, b) => a.timestamp - b.timestamp)[0];
				if (oldest && oldest.id !== id) {
					activeTransfers.value.delete(oldest.id);
				}
			}

			if (item.state === 'COMPLETED') {
				logger.info('Transfer completed successfully', { peer: item.peerName, bytes: item.totalBytes });
				toastStore.addToast(
					`Transfer completed successfully (${item.peerName})`,
					ToastType.Success
				);
			} else if (item.state === 'REJECTED') {
				logger.warn('Transfer rejected by peer', item.peerName);
				toastStore.addToast(`Transfer rejected by ${item.peerName}`, ToastType.Info);
			} else if (item.state === 'FAILED') {
				logger.error('Transfer failed or disconnected', item.peerName);
				toastStore.addToast(
					`Transfer with ${item.peerName} failed or disconnected`,
					ToastType.Error
				);
			}
		}
	}

	async function sendFilesToDevice(device: Device) {
		if (selectedFiles.value.length === 0) {
			toastStore.addToast('Select files before sending', ToastType.Info);
			return;
		}

		// Guard against double transfers or duplicate rapid clicks
		if (['CONNECTING', 'CONNECTED'].includes(device.state)) {
			logger.warn('Transfer already in progress for device', { id: device.id, state: device.state });
			return;
		}

		// Also check if any existing active transfer is actively sending to this device
		const existingActive = Array.from(activeTransfers.value.values()).find(
			(t) => (t.id === device.id || t.peerName === device.name) && ['CONNECTING', 'TRANSFERRING', 'PREPARING'].includes(t.state)
		);
		if (existingActive) {
			logger.warn('An active transfer is already running for device', { id: device.id, transferId: existingActive.id });
			return;
		}

		if (!device.ip || !device.port) {
			const err = classifyError('Target device address unavailable', 'device routing');
			lastError.value = err;
			toastStore.addToast(err.message, ToastType.Error);
			return;
		}

		device.state = 'CONNECTING';

		const paths = selectedFiles.value.map((f) => f.path || f.name);
		const outboundPayload: OutboundPayload = {
			Files: paths,
		};

		const sendInfo = {
			id: device.id,
			name: device.name,
			addr: `${device.ip}:${device.port}`,
			ob: outboundPayload,
		};

		try {
			logger.info('Initiating transfer to device', { id: device.id, name: device.name });
			await tauriService.sendPayload(sendInfo);
			toastStore.addToast(`Connecting to ${device.name}...`, ToastType.Info);
		} catch (e: any) {
			device.state = 'ERROR';
			lastError.value = e;
			toastStore.addToast(e.message || `Failed to connect to ${device.name}`, ToastType.Error);
		}
	}

	function promptSendConfirmation(device: Device) {
		if (selectedFiles.value.length === 0) {
			targetDevice.value = device;
			openFilePicker(false);
			return;
		}
		targetDevice.value = device;
		confirmTargetDevice.value = device;
		isConfirmingSend.value = true;
	}

	async function confirmAndSend() {
		if (!confirmTargetDevice.value) return;
		const dev = confirmTargetDevice.value;
		isConfirmingSend.value = false;
		await sendFilesToDevice(dev);
	}

	function cancelSendConfirmation() {
		isConfirmingSend.value = false;
		confirmTargetDevice.value = null;
	}

	async function acceptTransfer(id: string) {
		const item = activeTransfers.value.get(id);
		if (item) {
			item.state = 'TRANSFERRING';
			activeTransfers.value.set(id, { ...item });
		}

		const cm: ChannelMessage = {
			id,
			direction: 'FrontToLib',
			action: 'AcceptTransfer' as ChannelAction,
			meta: null,
			state: null,
			rtype: null,
		};

		try {
			logger.info('Accepting incoming transfer', id);
			await tauriService.sendToRs(cm);
		} catch (e: any) {
			lastError.value = e;
			toastStore.addToast(e.message || 'Failed to accept transfer', ToastType.Error);
		}
	}

	async function rejectTransfer(id: string) {
		const item = activeTransfers.value.get(id);
		if (item) {
			item.state = 'REJECTED';
			activeTransfers.value.set(id, { ...item });
		}

		const cm: ChannelMessage = {
			id,
			direction: 'FrontToLib',
			action: 'RejectTransfer' as ChannelAction,
			meta: null,
			state: null,
			rtype: null,
		};

		try {
			logger.info('Rejecting transfer', id);
			await tauriService.sendToRs(cm);
		} catch (e) {
			logger.error('Failed to reject transfer', e);
		}
	}

	async function cancelTransfer(id: string) {
		const item = activeTransfers.value.get(id);
		if (item) {
			item.state = 'CANCELLED';
			activeTransfers.value.set(id, { ...item });

			// Immediately reset associated device state to AVAILABLE to prevent stuck spinner
			const associatedDev = devices.value.find((d) => d.id === id || d.name === item.peerName);
			if (associatedDev && ['CONNECTING', 'CONNECTED'].includes(associatedDev.state)) {
				associatedDev.state = 'AVAILABLE';
			}
		}
		speedTrackers.delete(id);

		const cm: ChannelMessage = {
			id,
			direction: 'FrontToLib',
			action: 'CancelTransfer' as ChannelAction,
			meta: null,
			state: null,
			rtype: null,
		};

		try {
			logger.info('Cancelling transfer', id);
			await tauriService.sendToRs(cm);
			toastStore.addToast('Transfer cancelled', ToastType.Info);
		} catch (e) {
			logger.error('Failed to cancel transfer', e);
		}
	}

	function removeTransferFromActive(id: string) {
		activeTransfers.value.delete(id);
		speedTrackers.delete(id);
	}

	const historyStoreKey = '.history.json';
	const historyStorageKey = 'rqs_transfer_history_v2';
	const MAX_HISTORY_ITEMS = 100;

	function sanitizeHistoryForStorage(items: TransferItem[]): any[] {
		return items.slice(0, MAX_HISTORY_ITEMS).map((item) => ({
			id: item.id,
			direction: item.direction,
			peerName: item.peerName,
			peerType: item.peerType,
			state: item.state,
			rawState: item.rawState,
			totalBytes: item.totalBytes,
			ackBytes: item.ackBytes,
			timestamp: item.timestamp,
			destination: item.destination,
			textType: item.textType,
			textPayload: item.textPayload ? item.textPayload.slice(0, 500) : undefined,
			files: (item.files || []).map((f) => ({
				name: f.name,
				size: f.size || 0,
				path: f.path,
			})),
		}));
	}

	function sanitizeHistoryRecords(raw: any[]): TransferItem[] {
		return raw
			.filter((r) => r && typeof r === 'object' && r.id)
			.map((r) => ({
				id: String(r.id),
				direction: r.direction === 'Inbound' ? 'Inbound' : 'Outbound',
				peerName: String(r.peerName || 'Nearby Device'),
				peerType: r.peerType || 'Unknown',
				state: r.state || 'COMPLETED',
				rawState: r.rawState || undefined,
				totalBytes: Number(r.totalBytes || 0),
				ackBytes: Number(r.ackBytes || 0),
				speedBytesPerSec: 0,
				timestamp: Number(r.timestamp || Date.now()),
				destination: r.destination || undefined,
				textType: r.textType || undefined,
				textPayload: r.textPayload || undefined,
				files: Array.isArray(r.files)
					? r.files.map((f: any) => ({
						name: String(f.name || 'file'),
						size: Number(f.size || 0),
						path: f.path || undefined,
					  }))
					: [],
			}));
	}

	async function loadTransferHistory() {
		try {
			let store: any = null;
			try {
				store = await getStore(historyStoreKey);
			} catch {
				// Running outside Tauri webview
			}

			if (store) {
				const raw = await store.get('transfers');
				if (Array.isArray(raw)) {
					transferHistory.value = sanitizeHistoryRecords(raw);
				}
			} else if (typeof localStorage !== 'undefined') {
				const raw = localStorage.getItem(historyStorageKey);
				if (raw) {
					try {
						const parsed = JSON.parse(raw);
						if (Array.isArray(parsed)) {
							transferHistory.value = sanitizeHistoryRecords(parsed);
						}
					} catch {
						// Ignore parse error
					}
				}
			}
			logger.debug('Transfer history loaded', { count: transferHistory.value.length });
		} catch (e) {
			logger.error('Failed to load transfer history', e);
		}
	}

	async function saveTransferHistory() {
		try {
			const sanitized = sanitizeHistoryForStorage(transferHistory.value);
			let store: any = null;
			try {
				store = await getStore(historyStoreKey);
			} catch {
				// Running outside Tauri webview
			}

			if (store) {
				await store.set('transfers', sanitized);
				await store.save();
			} else if (typeof localStorage !== 'undefined') {
				localStorage.setItem(historyStorageKey, JSON.stringify(sanitized));
			}
		} catch (e) {
			logger.error('Failed to save transfer history', e);
		}
	}

	async function clearHistory() {
		transferHistory.value = [];
		try {
			let store: any = null;
			try {
				store = await getStore(historyStoreKey);
			} catch (storeErr) {
				logger.debug('History store not initialized or available', storeErr);
			}
			if (store) {
				await store.set('transfers', []);
				await store.save();
			} else if (typeof localStorage !== 'undefined') {
				localStorage.removeItem(historyStorageKey);
			}
		} catch (e) {
			logger.error('Failed to clear persisted history', e);
		}
		toastStore.addToast('Transfer history cleared', ToastType.Info);
	}

	async function removeTransferHistoryItem(id: string) {
		transferHistory.value = transferHistory.value.filter((h) => h.id !== id);
		activeTransfers.value.delete(id);
		speedTrackers.delete(id);
		await saveTransferHistory();
		toastStore.addToast('Transfer removed from history', ToastType.Info);
	}

	async function openTransferLocation(item: TransferItem) {
		try {
			if (item.textType === 'Url' || (item.textPayload && (item.textPayload.startsWith('http://') || item.textPayload.startsWith('https://')))) {
				await openUrl(item.textPayload!);
				return;
			}

			let targetPath = item.destination;
			if (!targetPath && item.direction === 'Inbound' && item.files.length > 0) {
				targetPath = settings.value.downloadPath;
			} else if (!targetPath && item.direction === 'Outbound' && item.files.length > 0) {
				const firstFilePath = item.files[0]?.path;
				if (firstFilePath) {
					const parts = firstFilePath.split('/');
					parts.pop();
					targetPath = parts.join('/') || '/';
				}
			}

			if (targetPath) {
				await openUrl(targetPath);
			} else {
				toastStore.addToast('Location path is not available', ToastType.Warning);
			}
		} catch (e: any) {
			logger.error('Failed to open transfer location', e);
			toastStore.addToast('Could not open file location', ToastType.Error);
		}
	}

	async function retryTransfer(item: TransferItem) {
		if (item.direction !== 'Outbound') {
			toastStore.addToast('Only sent transfers can be retried', ToastType.Info);
			return;
		}

		if (!item.files || item.files.length === 0) {
			toastStore.addToast('No files associated with this transfer to retry', ToastType.Warning);
			return;
		}

		const filesToStage = item.files.filter((f) => !!f.path).map((f) => ({
			path: f.path!,
			name: f.name,
			size: f.size,
		}));

		if (filesToStage.length === 0) {
			toastStore.addToast('Original file paths are no longer available on disk to retry', ToastType.Warning);
			return;
		}

		selectedFiles.value = filesToStage;

		const matchedDevice = devices.value.find(
			(d) => d.name.toLowerCase() === item.peerName.toLowerCase() || d.id === item.id
		);

		if (matchedDevice) {
			activeTab.value = 'home';
			confirmTargetDevice.value = matchedDevice;
			isConfirmingSend.value = true;
			toastStore.addToast(`Staged ${filesToStage.length} file(s) for ${matchedDevice.name}. Confirm to send.`, ToastType.Info);
		} else {
			activeTab.value = 'home';
			toastStore.addToast(`Staged ${filesToStage.length} file(s). Searching for ${item.peerName} on network...`, ToastType.Info);
		}
	}

	// ==========================================
	// Settings & Theming Actions
	// ==========================================
	async function loadSettings() {
		try {
			let store: any = null;
			try {
				store = await getStore('.settings.json');
			} catch {
				// Running outside Tauri webview
			}

			if (store) {
				settings.value.autostart = (await store.get(autostartKey)) ?? true;
				settings.value.realclose = (await store.get(realcloseKey)) ?? false;
				settings.value.startminimized = (await store.get(startminimizedKey)) ?? false;
				settings.value.downloadPath = (await store.get(downloadPathKey)) ?? undefined;
				const visNum = (await store.get(visibilityKey)) ?? 0;
				settings.value.visibility = numberToVisibility[Number(visNum)] ?? 'Visible';
				settings.value.theme = (await store.get(themeKey)) ?? 'System';
				settings.value.deviceName = (await store.get(deviceNameKey)) ?? (await tauriService.getHostname());
				settings.value.reduceMotion = (await store.get(reduceMotionKey)) ?? false;
			} else if (typeof localStorage !== 'undefined') {
				const savedTheme = localStorage.getItem(themeKey);
				settings.value.theme = (savedTheme === 'Light' || savedTheme === 'Dark' || savedTheme === 'System') ? savedTheme : 'System';
				settings.value.reduceMotion = localStorage.getItem(reduceMotionKey) === 'true';
				settings.value.deviceName = localStorage.getItem(deviceNameKey) ?? 'Linux Quick Share';
			}

			applyTheme(settings.value.theme);
		} catch (e) {
			logger.error('Failed to load settings', e);
		}
	}

	async function setSetting<K extends keyof ApplicationSettings>(
		key: K,
		value: ApplicationSettings[K]
	) {
		settings.value[key] = value;
		try {
			let store: any = null;
			try {
				store = await getStore('.settings.json');
			} catch {
				// Running outside Tauri webview
			}

			if (store) {
				if (key === 'visibility') {
					const vis = value as Visibility;
					await tauriService.changeVisibility(vis);
					await store.set(visibilityKey, visibilityToNumber[vis]);
				} else if (key === 'theme') {
					const th = value as string;
					await store.set(themeKey, th);
					applyTheme(th);
				} else if (key === 'deviceName') {
					const name = value as string;
					await tauriService.changeDeviceName(name);
					await store.set(deviceNameKey, name);
				} else if (key === 'downloadPath') {
					const path = value as string;
					await tauriService.changeDownloadPath(path);
					await store.set(downloadPathKey, path);
				} else if (key === 'autostart') {
					await store.set(autostartKey, value);
				} else if (key === 'realclose') {
					await store.set(realcloseKey, value);
				} else if (key === 'startminimized') {
					await store.set(startminimizedKey, value);
				} else if (key === 'reduceMotion') {
					await store.set(reduceMotionKey, value);
				}
				await store.save();
			} else if (typeof localStorage !== 'undefined') {
				localStorage.setItem(String(key), String(value));
				if (key === 'theme') {
					applyTheme(value as string);
				}
			}

			logger.info('Setting updated', { key, value });
		} catch (e: any) {
			logger.error(`Failed to save setting ${String(key)}`, e);
			lastError.value = classifyError(e, `saving setting ${String(key)}`);
		}
	}

	let colorSchemeListenerAttached = false;

	function applyTheme(theme: string) {
		const isDark =
			theme === 'Dark' ||
			(theme === 'System' && window.matchMedia('(prefers-color-scheme: dark)').matches);

		if (isDark) {
			document.documentElement.classList.add('dark');
		} else {
			document.documentElement.classList.remove('dark');
		}

		if (!colorSchemeListenerAttached && typeof window !== 'undefined' && window.matchMedia) {
			colorSchemeListenerAttached = true;
			window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
				if (settings.value.theme === 'System') {
					applyTheme('System');
				}
			});
		}
	}

	async function loadDiagnostics() {
		try {
			const diag = await tauriService.getNetworkDiagnostics();
			diagnostics.value = diag;
			logger.info('Network diagnostics updated', {
				primaryIp: diag.primary_ip || diag.localIp,
				port: diag.port,
				isListening: diag.port_status?.is_listening ?? diag.is_port_bound,
				bleAvailable: diag.ble_status?.available ?? diag.ble_supported,
			});
		} catch (e) {
			logger.error('Failed to query network diagnostics', e);
		}
	}

	function generateDiagnosticsReport(): string {
		const d = diagnostics.value;
		const lines: string[] = [];
		lines.push('# RQuickShare V2 System Diagnostics Report');
		lines.push(`Generated: ${new Date().toISOString()}`);
		lines.push(`App Version: ${appVersion.value}`);
		lines.push(`Device Name: ${d.device_name || settings.value.deviceName}`);
		lines.push('');
		lines.push('## 1. Network Subsystem');
		lines.push(`- Primary IP: ${d.primary_ip || d.localIp || 'None'}`);
		lines.push(`- Local IPs: ${(d.local_ips || []).join(', ') || 'None'}`);
		if (d.interfaces && d.interfaces.length > 0) {
			lines.push('- Interfaces:');
			for (const iface of d.interfaces) {
				lines.push(`  - ${iface.name}: ${iface.ip} (netmask: ${iface.netmask || 'N/A'}, loopback: ${iface.is_loopback})`);
			}
		}
		lines.push('');
		lines.push('## 2. Transfer Listener');
		lines.push(`- Port: ${d.port}`);
		lines.push(`- Status: ${d.port_status?.is_listening || d.is_port_bound ? 'Bound & Listening (OK)' : 'Not Bound'}`);
		if (d.port_status?.probe_latency_ms !== undefined) {
			lines.push(`- Loopback Handshake Latency: ${d.port_status.probe_latency_ms}ms`);
		}
		lines.push('');
		lines.push('## 3. Bluetooth (BLE) Subsystem');
		const ble = d.ble_status;
		lines.push(`- Available: ${ble?.available ?? d.ble_supported ? 'Yes' : 'No'}`);
		if (ble?.adapter_name) lines.push(`- Adapter: ${ble.adapter_name}`);
		if (ble?.adapter_address) lines.push(`- Address: ${ble.adapter_address}`);
		lines.push(`- Powered: ${ble?.is_powered ? 'Yes' : 'No'}`);
		if (ble?.message) lines.push(`- Message: ${ble.message}`);
		lines.push('');
		lines.push('## 4. Local Discovery (mDNS)');
		lines.push(`- Service Type: ${d.mdns_service_type || '_FC9F5ED42C8A._tcp.local'}`);
		lines.push(`- Multicast Group: 224.0.0.251:5353`);
		lines.push(`- Discovery Scanner: ${discoveryRunning.value ? 'Scanning' : 'Idle'}`);
		lines.push('');
		lines.push('## 5. Storage & Permissions');
		const st = d.storage_status;
		lines.push(`- Download Directory: ${st?.download_path || settings.value.downloadPath || 'Default'}`);
		lines.push(`- Accessible & Writable: ${st?.is_writable ? 'Yes (OK)' : 'No'}`);
		if (st?.available_bytes) {
			lines.push(`- Available Disk Space: ${(st.available_bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`);
		}
		return lines.join('\n');
	}

	return {
		activeTab,
		isDragHovering,
		discoveryRunning,
		discoveryStartTime,
		lastError,
		devices,
		selectedFiles,
		targetDevice,
		totalSelectedSize,
		activeTransfers,
		activeTransferList,
		transferHistory,
		allTransfers,
		activeTransfersCount,
		completedTransfersCount,
		failedTransfersCount,
		cancelledTransfersCount,
		sentTransfersCount,
		receivedTransfersCount,
		incomingConsentRequest,
		ongoingTransfer,
		settings,
		diagnostics,
		appVersion,
		newVersionAvailable,

		startDiscovery,
		stopDiscovery,
		handleEndpointInfo,
		addFilePaths,
		removeFile,
		clearSelectedFiles,
		openFilePicker,
		handleChannelMessage,
		sendFilesToDevice,
		isConfirmingSend,
		confirmTargetDevice,
		promptSendConfirmation,
		confirmAndSend,
		cancelSendConfirmation,
		acceptTransfer,
		rejectTransfer,
		cancelTransfer,
		removeTransferFromActive,
		clearHistory,
		removeTransferHistoryItem,
		loadTransferHistory,
		saveTransferHistory,
		openTransferLocation,
		retryTransfer,
		loadSettings,
		setSetting,
		applyTheme,
		loadDiagnostics,
		generateDiagnosticsReport,
	};
});
