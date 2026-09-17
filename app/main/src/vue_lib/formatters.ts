import { DeviceType } from './types';

export function formatBytes(bytes: number, decimals = 1): string {
	if (!bytes || bytes === 0) return '0 B';
	const k = 1024;
	const dm = decimals < 0 ? 0 : decimals;
	const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
	const i = Math.floor(Math.log(bytes) / Math.log(k));
	const idx = Math.min(i, sizes.length - 1);
	return `${parseFloat((bytes / Math.pow(k, idx)).toFixed(dm))} ${sizes[idx]}`;
}

export function formatSpeed(bytesPerSec: number): string {
	if (!bytesPerSec || bytesPerSec <= 0) return '0 B/s';
	return `${formatBytes(bytesPerSec, 1)}/s`;
}

export function formatEta(seconds?: number): string {
	if (seconds === undefined || seconds === null || seconds <= 0) return '';
	if (seconds < 2) return '~1 second remaining';
	if (seconds < 60) return `~${Math.round(seconds)} seconds remaining`;
	const mins = Math.floor(seconds / 60);
	const remSec = Math.round(seconds % 60);
	return `~${mins}m ${remSec}s remaining`;
}

export function formatDate(timestamp: number): string {
	const date = new Date(timestamp);
	const now = new Date();
	const isToday =
		date.getDate() === now.getDate() &&
		date.getMonth() === now.getMonth() &&
		date.getFullYear() === now.getFullYear();

	const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

	if (isToday) {
		return `Today, ${timeStr}`;
	}

	const yesterday = new Date(now);
	yesterday.setDate(now.getDate() - 1);
	const isYesterday =
		date.getDate() === yesterday.getDate() &&
		date.getMonth() === yesterday.getMonth() &&
		date.getFullYear() === yesterday.getFullYear();

	if (isYesterday) {
		return `Yesterday, ${timeStr}`;
	}

	return `${date.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${timeStr}`;
}

export function formatRelativeTime(timestamp: number): string {
	const now = Date.now();
	const diffMs = Math.max(0, now - timestamp);
	const diffSec = Math.floor(diffMs / 1000);
	if (diffSec < 60) return 'Just now';
	const diffMin = Math.floor(diffSec / 60);
	if (diffMin < 60) return `${diffMin}m ago`;
	const diffHours = Math.floor(diffMin / 60);
	if (diffHours < 24) return `${diffHours}h ago`;
	const diffDays = Math.floor(diffHours / 24);
	if (diffDays < 7) return `${diffDays}d ago`;
	return formatDate(timestamp);
}

export function getDeviceIcon(type: DeviceType): string {
	switch (type) {
	case 'Phone':
		return 'smartphone';
	case 'Tablet':
		return 'tablet_mac';
	case 'Laptop':
		return 'laptop';
	case 'Desktop':
		return 'desktop_windows';
	case 'Unknown':
	default:
		return 'devices';
	}
}

export function getFileIcon(mimeOrName: string): string {
	const lower = (mimeOrName || '').toLowerCase();
	if (lower.includes('image') || /\.(jpg|jpeg|png|gif|webp|svg|bmp)$/i.test(lower)) {
		return 'image';
	}
	if (lower.includes('video') || /\.(mp4|mkv|webm|avi|mov)$/i.test(lower)) {
		return 'movie';
	}
	if (lower.includes('audio') || /\.(mp3|flac|wav|ogg|m4a|aac)$/i.test(lower)) {
		return 'music_note';
	}
	if (lower.includes('pdf') || lower.endsWith('.pdf')) {
		return 'picture_as_pdf';
	}
	if (lower.includes('archive') || /\.(zip|tar|gz|7z|rar|bz2|xz)$/i.test(lower)) {
		return 'folder_zip';
	}
	if (lower.includes('text') || /\.(txt|md|json|csv|xml|yaml|yml)$/i.test(lower)) {
		return 'description';
	}
	if (/\.(apk|deb|rpm)$/i.test(lower)) {
		return 'deployed_code';
	}
	if (lower.includes('folder')) {
		return 'folder';
	}
	return 'draft';
}
