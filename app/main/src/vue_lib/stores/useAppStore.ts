import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { invoke } from '@tauri-apps/api/core';
import { getStore } from '@tauri-apps/plugin-store';
import { open as tauriDialog } from '@tauri-apps/plugin-dialog';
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

export interface FileMetadataResult {
	name: string;
	path: string;
	size: number;
	mime: string;
	is_dir: boolean;
}

export const useAppStore = defineStore('app', () => {
	const toastStore = useToastStore();

	// Navigation & UI state
	const activeTab = ref<'home' | 'history' | 'settings' | 'diagnostics'>('home');
	const isDragHovering = ref(false);
	const discoveryRunning = ref(false);
	const discoveryStartTime = ref<number | null>(null);

	// Devices
	const devices = ref<Device[]>([]);

	// Selected Files for Outbound Sharing
	const selectedFiles = ref<TransferFile[]>([]);
	const targetDevice = ref<Device | null>(null);

	// Transfers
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

	// Computed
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

	// Speed calculation helper map: { id: { lastAck: number, lastTime: number } }
	const speedTrackers = new Map<string, { lastAck: number; lastTime: number }>();

	// ==========================================
	// Device Discovery Actions
	// ==========================================
	async function startDiscovery() {
		try {
			await invoke('start_discovery');
			discoveryRunning.value = true;
			discoveryStartTime.value = Date.now();
		} catch (e) {
			console.error('Failed to start discovery:', e);
			toastStore.addToast('Could not start device discovery', ToastType.Error);
		}
	}

	async function stopDiscovery() {
		try {
			await invoke('stop_discovery');
			discoveryRunning.value = false;
			discoveryStartTime.value = null;
		} catch (e) {
			console.error('Failed to stop discovery:', e);
		}
	}

	function handleEndpointInfo(ei: EndpointInfo) {
		const existingIndex = devices.value.findIndex((d) => d.id === ei.id);

		if (!ei.present) {
			if (existingIndex !== -1) {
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
			devices.value.splice(existingIndex, 1, device);
		} else {
			devices.value.push(device);
		}
	}

	// ==========================================
	// File Selection & Drag-and-Drop
	// ==========================================
	async function addFilePaths(paths: string[]) {
		if (!paths || paths.length === 0) return;

		try {
			const metaList: FileMetadataResult[] = await invoke('get_files_metadata', {
				paths,
			});

			for (const meta of metaList) {
				// Prevent duplicate paths
				if (!selectedFiles.value.some((f) => f.path === meta.path)) {
					selectedFiles.value.push({
						name: meta.name,
						size: meta.size,
						mimeType: meta.mime,
						path: meta.path,
					});
				}
			}

			// Automatically ensure discovery is active so user sees nearby devices immediately
			if (!discoveryRunning.value) {
				await startDiscovery();
			}
		} catch (e) {
			console.error('Failed to query files metadata:', e);
			// Fallback: add by path name with estimated size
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

	async function openFilePicker() {
		try {
			const result = await tauriDialog({
				title: 'Select Files to Share',
				directory: false,
				multiple: true,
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
			console.error('File dialog error:', e);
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

		let item = activeTransfers.value.get(id);

		if (!item) {
			// Create new TransferItem
			const direction = cm.rtype === 'Outbound' ? 'Outbound' : 'Inbound';
			const files: TransferFile[] = (cm.meta?.files ?? []).map((f) => ({
				name: f.split('/').pop() ?? f,
				size: 0,
				path: f,
			}));

			item = {
				id,
				direction,
				peerName: cm.meta?.source?.name ?? 'Nearby Device',
				peerType: cm.meta?.source?.device_type ?? 'Unknown',
				pinCode: cm.meta?.pin_code ?? undefined,
				state: v2State,
				rawState: rustState ?? undefined,
				files,
				totalBytes: Number(cm.meta?.total_bytes ?? 0),
				ackBytes: Number(cm.meta?.ack_bytes ?? 0),
				speedBytesPerSec: 0,
				destination: cm.meta?.destination ?? undefined,
				textType: cm.meta?.text_type ?? undefined,
				textPayload: cm.meta?.text_payload ?? undefined,
				timestamp: now,
			};
		} else {
			// Update existing TransferItem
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

				// Compute speed & ETA
				const tracker = speedTrackers.get(id);
				if (tracker) {
					const timeDelta = (now - tracker.lastTime) / 1000;
					const bytesDelta = currentAck - tracker.lastAck;
					if (timeDelta > 0.4 && bytesDelta >= 0) {
						item.speedBytesPerSec = Math.round(bytesDelta / timeDelta);
						if (item.speedBytesPerSec > 0 && currentTotal > currentAck) {
							item.etaSeconds = Math.round(
								(currentTotal - currentAck) / item.speedBytesPerSec
							);
						}
						speedTrackers.set(id, { lastAck: currentAck, lastTime: now });
					}
				} else {
					speedTrackers.set(id, { lastAck: currentAck, lastTime: now });
				}

				item.ackBytes = currentAck;
				item.totalBytes = currentTotal;
			}
		}

		activeTransfers.value.set(id, { ...item });

		// Handle completion or failure transitions
		if (['COMPLETED', 'CANCELLED', 'REJECTED', 'FAILED'].includes(item.state)) {
			// Clean up speed tracker
			speedTrackers.delete(id);

			// Append to transfer history if not already there
			if (!transferHistory.value.some((h) => h.id === id)) {
				transferHistory.value.unshift({ ...item });
			}

			if (item.state === 'COMPLETED') {
				toastStore.addToast(
					`Transfer completed successfully (${item.peerName})`,
					ToastType.Success
				);
			} else if (item.state === 'REJECTED') {
				toastStore.addToast(`Transfer rejected by ${item.peerName}`, ToastType.Info);
			} else if (item.state === 'FAILED') {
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

		if (!device.ip || !device.port) {
			toastStore.addToast('Target device address unavailable', ToastType.Error);
			return;
		}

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
			await invoke('send_payload', { message: sendInfo });
			toastStore.addToast(`Connecting to ${device.name}...`, ToastType.Info);
		} catch (e) {
			console.error('Failed to send payload:', e);
			toastStore.addToast(`Failed to connect to ${device.name}`, ToastType.Error);
		}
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
			await invoke('send_to_rs', { message: cm });
		} catch (e) {
			console.error('Failed to accept transfer:', e);
			toastStore.addToast('Failed to accept transfer', ToastType.Error);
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
			await invoke('send_to_rs', { message: cm });
		} catch (e) {
			console.error('Failed to reject transfer:', e);
		}
	}

	async function cancelTransfer(id: string) {
		const item = activeTransfers.value.get(id);
		if (item) {
			item.state = 'CANCELLED';
			activeTransfers.value.set(id, { ...item });
		}

		const cm: ChannelMessage = {
			id,
			direction: 'FrontToLib',
			action: 'CancelTransfer' as ChannelAction,
			meta: null,
			state: null,
			rtype: null,
		};

		try {
			await invoke('send_to_rs', { message: cm });
			toastStore.addToast('Transfer cancelled', ToastType.Info);
		} catch (e) {
			console.error('Failed to cancel transfer:', e);
		}
	}

	function removeTransferFromActive(id: string) {
		activeTransfers.value.delete(id);
		speedTrackers.delete(id);
	}

	function clearHistory() {
		transferHistory.value = [];
		toastStore.addToast('Transfer history cleared', ToastType.Info);
	}

	// ==========================================
	// Settings & Theming Actions
	// ==========================================
	async function loadSettings() {
		try {
			const store = await getStore('.settings.json');
			if (!store) return;

			settings.value.autostart = (await store.get(autostartKey)) ?? true;
			settings.value.realclose = (await store.get(realcloseKey)) ?? false;
			settings.value.startminimized = (await store.get(startminimizedKey)) ?? false;
			settings.value.downloadPath = (await store.get(downloadPathKey)) ?? undefined;
			const visNum = (await store.get(visibilityKey)) ?? 0;
			settings.value.visibility = numberToVisibility[Number(visNum)] ?? 'Visible';
			settings.value.theme = (await store.get(themeKey)) ?? 'System';
			settings.value.deviceName = (await store.get(deviceNameKey)) ?? (await invoke('get_hostname'));
			settings.value.reduceMotion = (await store.get(reduceMotionKey)) ?? false;

			applyTheme(settings.value.theme);
		} catch (e) {
			console.error('Failed to load settings:', e);
		}
	}

	async function setSetting<K extends keyof ApplicationSettings>(
		key: K,
		value: ApplicationSettings[K]
	) {
		settings.value[key] = value;
		try {
			const store = await getStore('.settings.json');
			if (!store) return;

			if (key === 'visibility') {
				const vis = value as Visibility;
				await invoke('change_visibility', { message: vis });
				await store.set(visibilityKey, visibilityToNumber[vis]);
			} else if (key === 'theme') {
				const th = value as string;
				await store.set(themeKey, th);
				applyTheme(th);
			} else if (key === 'deviceName') {
				const name = value as string;
				await invoke('change_device_name', { deviceName: name });
				await store.set(deviceNameKey, name);
			} else if (key === 'downloadPath') {
				const path = value as string;
				await invoke('change_download_path', { message: path });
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
		} catch (e) {
			console.error(`Failed to save setting ${String(key)}:`, e);
		}
	}

	function applyTheme(theme: string) {
		const isDark =
			theme === 'Dark' ||
			(theme === 'System' && window.matchMedia('(prefers-color-scheme: dark)').matches);

		if (isDark) {
			document.documentElement.classList.add('dark');
		} else {
			document.documentElement.classList.remove('dark');
		}
	}

	async function loadDiagnostics() {
		try {
			const diag = await invoke<NetworkDiagnostics>('get_network_diagnostics');
			diagnostics.value = diag;
		} catch (e) {
			console.error('Failed to query network diagnostics:', e);
		}
	}

	return {
		activeTab,
		isDragHovering,
		discoveryRunning,
		discoveryStartTime,
		devices,
		selectedFiles,
		targetDevice,
		totalSelectedSize,
		activeTransfers,
		activeTransferList,
		transferHistory,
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
		acceptTransfer,
		rejectTransfer,
		cancelTransfer,
		removeTransferFromActive,
		clearHistory,
		loadSettings,
		setSetting,
		applyTheme,
		loadDiagnostics,
	};
});
