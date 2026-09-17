import { invoke } from '@tauri-apps/api/core';
import { listen, UnlistenFn } from '@tauri-apps/api/event';
import { EndpointInfo } from '@martichou/core_lib/bindings/EndpointInfo';
import { ChannelMessage } from '@martichou/core_lib/bindings/ChannelMessage';
import { SendInfo } from '@martichou/core_lib/bindings/SendInfo';
import { Visibility } from '@martichou/core_lib/bindings/Visibility';
import { NetworkDiagnostics } from '../types';
import { logger } from './loggerService';
import { classifyError } from './errorService';

export interface FileMetadataInfo {
	name: string;
	path: string;
	size: number;
	mime: string;
	is_dir: boolean;
}

class TauriService {
	private isTauriEnvironment(): boolean {
		return typeof window !== 'undefined' && ('__TAURI_INTERNALS__' in window || '__TAURI__' in window);
	}

	// ==========================================
	// Discovery Commands
	// ==========================================
	async startDiscovery(): Promise<void> {
		logger.debug('Invoking start_discovery');
		if (!this.isTauriEnvironment()) {
			logger.debug('start_discovery skipped (non-Tauri environment)');
			return;
		}
		try {
			await invoke('start_discovery');
		} catch (e) {
			logger.error('start_discovery failed', e);
			throw classifyError(e, 'discovery initiation');
		}
	}

	async stopDiscovery(): Promise<void> {
		logger.debug('Invoking stop_discovery');
		if (!this.isTauriEnvironment()) {
			logger.debug('stop_discovery skipped (non-Tauri environment)');
			return;
		}
		try {
			await invoke('stop_discovery');
		} catch (e) {
			logger.error('stop_discovery failed', e);
			throw classifyError(e, 'discovery termination');
		}
	}

	// ==========================================
	// Transfer Commands
	// ==========================================
	async sendPayload(message: SendInfo): Promise<void> {
		logger.info('Invoking send_payload', { id: message.id, name: message.name, addr: message.addr });
		if (!this.isTauriEnvironment()) {
			logger.debug('send_payload skipped (non-Tauri environment)');
			return;
		}
		try {
			await invoke('send_payload', { message });
		} catch (e) {
			logger.error('send_payload failed', e);
			throw classifyError(e, `connecting to ${message.name}`);
		}
	}

	async sendToRs(message: ChannelMessage): Promise<void> {
		logger.debug('Invoking send_to_rs', { id: message.id, action: message.action });
		if (!this.isTauriEnvironment()) {
			logger.debug('send_to_rs skipped (non-Tauri environment)');
			return;
		}
		try {
			await invoke('send_to_rs', { message });
		} catch (e) {
			logger.error('send_to_rs failed', e);
			throw classifyError(e, 'transfer action command');
		}
	}

	// ==========================================
	// Device & Settings Commands
	// ==========================================
	async changeVisibility(visibility: Visibility): Promise<void> {
		logger.info('Invoking change_visibility', visibility);
		if (!this.isTauriEnvironment()) return;
		try {
			await invoke('change_visibility', { message: visibility });
		} catch (e) {
			logger.error('change_visibility failed', e);
			throw classifyError(e, 'visibility update');
		}
	}

	async changeDeviceName(deviceName: string): Promise<void> {
		logger.info('Invoking change_device_name', deviceName);
		if (!this.isTauriEnvironment()) return;
		try {
			await invoke('change_device_name', { deviceName });
		} catch (e) {
			logger.error('change_device_name failed', e);
			throw classifyError(e, 'device name update');
		}
	}

	async changeDownloadPath(path: string): Promise<void> {
		logger.info('Invoking change_download_path', path);
		if (!this.isTauriEnvironment()) return;
		try {
			await invoke('change_download_path', { message: path });
		} catch (e) {
			logger.error('change_download_path failed', e);
			throw classifyError(e, 'download folder update');
		}
	}

	async getHostname(): Promise<string> {
		if (!this.isTauriEnvironment()) return 'Unknown';
		try {
			return await invoke<string>('get_hostname');
		} catch (e) {
			logger.warn('get_hostname failed, fallback to Unknown', e);
			return 'Unknown';
		}
	}

	// ==========================================
	// Diagnostics & File Metadata
	// ==========================================
	async getFilesMetadata(paths: string[]): Promise<FileMetadataInfo[]> {
		logger.debug('Invoking get_files_metadata', paths.length);
		if (!this.isTauriEnvironment()) {
			return paths.map((p) => ({
				name: p.split('/').pop() ?? p,
				path: p,
				size: 0,
				mime: 'file',
				is_dir: false,
			}));
		}
		try {
			return await invoke<FileMetadataInfo[]>('get_files_metadata', { paths });
		} catch (e) {
			logger.error('get_files_metadata failed', e);
			// Fallback: construct basic entries with 0 size
			return paths.map((p) => ({
				name: p.split('/').pop() ?? p,
				path: p,
				size: 0,
				mime: 'file',
				is_dir: false,
			}));
		}
	}

	async getNetworkDiagnostics(): Promise<NetworkDiagnostics> {
		logger.debug('Invoking get_network_diagnostics');
		if (!this.isTauriEnvironment()) {
			return {
				port: 52345,
				mdnsRunning: true,
				bleAvailable: true,
				firewallStatus: 'UNKNOWN',
			};
		}
		try {
			return await invoke<NetworkDiagnostics>('get_network_diagnostics');
		} catch (e) {
			logger.error('get_network_diagnostics failed', e);
			return {
				port: 52345,
				mdnsRunning: true,
				bleAvailable: true,
				firewallStatus: 'UNKNOWN',
			};
		}
	}

	async updateTrayStatus(status: string): Promise<void> {
		if (!this.isTauriEnvironment()) return;
		try {
			await invoke('update_tray_status', { status });
		} catch (e) {
			logger.debug('update_tray_status failed or not supported in current environment', e);
		}
	}

	// ==========================================
	// Event Subscriptions
	// ==========================================
	async onEndpointInfo(callback: (info: EndpointInfo) => void): Promise<UnlistenFn> {
		if (!this.isTauriEnvironment()) {
			return () => {};
		}
		return await listen<EndpointInfo>('rs2js_endpointinfo', (event) => {
			callback(event.payload);
		});
	}

	async onChannelMessage(callback: (msg: ChannelMessage) => void): Promise<UnlistenFn> {
		if (!this.isTauriEnvironment()) {
			return () => {};
		}
		return await listen<ChannelMessage>('rs2js_channelmessage', (event) => {
			callback(event.payload);
		});
	}

	async onVisibilityUpdated(callback: () => void): Promise<UnlistenFn> {
		if (!this.isTauriEnvironment()) {
			return () => {};
		}
		return await listen('visibility_updated', () => {
			callback();
		});
	}
}

export const tauriService = new TauriService();
