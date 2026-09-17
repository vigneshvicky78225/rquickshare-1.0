import { State } from '@martichou/core_lib/bindings/State';
import { DeviceType as CoreDeviceType } from '@martichou/core_lib/bindings/DeviceType';
import { Visibility } from '@martichou/core_lib/bindings/Visibility';

export type DeviceType = CoreDeviceType;

export type DeviceState =
	| 'DISCOVERING'
	| 'AVAILABLE'
	| 'CONNECTING'
	| 'CONNECTED'
	| 'UNAVAILABLE'
	| 'ERROR';

export type ConnectionState =
	| 'IDLE'
	| 'CONNECTING'
	| 'CONNECTED'
	| 'DISCONNECTED'
	| 'FAILED';

export type TransferDirection = 'Inbound' | 'Outbound';

export type TransferState =
	| 'QUEUED'
	| 'PREPARING'
	| 'WAITING_ACCEPT'
	| 'CONNECTING'
	| 'TRANSFERRING'
	| 'COMPLETED'
	| 'CANCELLED'
	| 'REJECTED'
	| 'FAILED';

export interface TransferFile {
	name: string;
	size: number;
	mimeType?: string;
	path?: string;
}

export interface TransferItem {
	id: string;
	direction: TransferDirection;
	peerName: string;
	peerType: DeviceType;
	pinCode?: string;
	state: TransferState;
	rawState?: State;
	files: TransferFile[];
	currentFile?: string;
	totalBytes: number;
	ackBytes: number;
	speedBytesPerSec: number;
	etaSeconds?: number;
	errorMessage?: string;
	destination?: string;
	textType?: string;
	textPayload?: string;
	timestamp: number;
}

export interface Device {
	id: string;
	name: string;
	deviceType: DeviceType;
	state: DeviceState;
	ip?: string;
	port?: string;
	lastSeen: number;
}

export interface ApplicationSettings {
	autostart: boolean;
	realclose: boolean;
	startminimized: boolean;
	downloadPath?: string;
	visibility: Visibility;
	theme: 'System' | 'Light' | 'Dark';
	deviceName: string;
	reduceMotion: boolean;
}

export interface ErrorState {
	id: string;
	title: string;
	message: string;
	details?: string;
	recoveryAction?: 'RETRY' | 'DISMISS' | 'SEARCH_AGAIN' | 'SETTINGS';
}

export interface NetworkDiagnostics {
	localIp?: string;
	local_ips?: string[];
	interfaceName?: string;
	port: number;
	is_port_bound?: boolean;
	mdnsRunning?: boolean;
	discovery_active?: boolean;
	bleAvailable?: boolean;
	ble_supported?: boolean;
	firewallStatus?: 'OK' | 'WARNING' | 'UNKNOWN';
}

// Backward-compatible types for existing components
export interface ToDelete {
	id: string;
	triggered: number;
}

export interface DisplayedItem {
	id: string;
	name: string;
	deviceType: DeviceType;
	endpoint: boolean;

	state?: State;
	pin_code?: string;
	files?: string[];
	text_description?: string;
	text_payload?: string;
	text_type?: string;
	destination?: string;
	total_bytes?: number;
	ack_bytes?: number;
}

export const visibilityToNumber: { [key in Visibility]: number } = {
	'Visible': 0,
	'Invisible': 1,
	'Temporarily': 2,
};

export const numberToVisibility: { [key: number]: Visibility } = {
	0: 'Visible',
	1: 'Invisible',
	2: 'Temporarily',
};

export const autostartKey = 'autostart';
export const realcloseKey = 'realclose';
export const startminimizedKey = 'startminimized';
export const visibilityKey = 'visibility';
export const downloadPathKey = 'download_path';
export const themeKey = 'theme';
export const deviceNameKey = 'device_name';
export const reduceMotionKey = 'reduce_motion';

export const stateToDisplay: Array<Partial<State>> = [
	'ReceivedPairedKeyResult',
	'WaitingForUserConsent',
	'ReceivingFiles',
	'Disconnected',
	'Finished',
	'SentIntroduction',
	'SendingFiles',
	'Cancelled',
	'Rejected',
];

export interface Toast {
	id: number;
	type: ToastType;
	message: string;
}

export enum ToastType {
	Success = 'SUCCESS',
	Error = 'ERROR',
	Info = 'INFO',
}

/**
 * Maps Rust backend transfer state to canonical V2 TransferState
 */
export function mapRustStateToTransferState(rustState: State | undefined): TransferState {
	if (!rustState) return 'QUEUED';
	switch (rustState) {
		case 'Initial':
			return 'PREPARING';
		case 'ReceivedConnectionRequest':
		case 'SentUkeyServerInit':
		case 'SentUkeyClientInit':
		case 'SentUkeyClientFinish':
		case 'SentPairedKeyEncryption':
		case 'ReceivedUkeyClientFinish':
		case 'SentConnectionResponse':
		case 'SentPairedKeyResult':
		case 'SentIntroduction':
		case 'ReceivedPairedKeyResult':
			return 'CONNECTING';
		case 'WaitingForUserConsent':
			return 'WAITING_ACCEPT';
		case 'ReceivingFiles':
		case 'SendingFiles':
			return 'TRANSFERRING';
		case 'Finished':
			return 'COMPLETED';
		case 'Cancelled':
			return 'CANCELLED';
		case 'Rejected':
			return 'REJECTED';
		case 'Disconnected':
			return 'FAILED';
		default:
			return 'PREPARING';
	}
}