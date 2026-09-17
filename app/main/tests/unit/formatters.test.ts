import { describe, it, expect } from 'vitest';
import {
	formatBytes,
	formatSpeed,
	formatEta,
	getDeviceIcon,
	getFileIcon,
} from '../../src/vue_lib/formatters';

describe('V2 Formatters & Utilities', () => {
	it('formats bytes correctly', () => {
		expect(formatBytes(0)).toBe('0 B');
		expect(formatBytes(512)).toBe('512 B');
		expect(formatBytes(1024)).toBe('1 KB');
		expect(formatBytes(1048576)).toBe('1 MB');
		expect(formatBytes(1572864)).toBe('1.5 MB');
		expect(formatBytes(1073741824)).toBe('1 GB');
	});

	it('formats transfer speeds correctly', () => {
		expect(formatSpeed(0)).toBe('0 B/s');
		expect(formatSpeed(1048576)).toBe('1 MB/s');
		expect(formatSpeed(18874368)).toBe('18 MB/s');
	});

	it('formats ETA correctly without fabricating', () => {
		expect(formatEta(undefined)).toBe('');
		expect(formatEta(0)).toBe('');
		expect(formatEta(1)).toBe('~1 second remaining');
		expect(formatEta(15)).toBe('~15 seconds remaining');
		expect(formatEta(75)).toBe('~1m 15s remaining');
	});

	it('maps device icons appropriately', () => {
		expect(getDeviceIcon('Phone')).toBe('smartphone');
		expect(getDeviceIcon('Tablet')).toBe('tablet_mac');
		expect(getDeviceIcon('Laptop')).toBe('laptop');
		expect(getDeviceIcon('Unknown')).toBe('devices');
	});

	it('maps file icons accurately', () => {
		expect(getFileIcon('photo.jpg')).toBe('image');
		expect(getFileIcon('video.mp4')).toBe('movie');
		expect(getFileIcon('audio.flac')).toBe('music_note');
		expect(getFileIcon('doc.pdf')).toBe('picture_as_pdf');
		expect(getFileIcon('archive.tar.gz')).toBe('folder_zip');
		expect(getFileIcon('document.txt')).toBe('description');
		expect(getFileIcon('app.apk')).toBe('deployed_code');
		expect(getFileIcon('random.bin')).toBe('draft');
	});
});
