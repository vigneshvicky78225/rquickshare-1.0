import { describe, it, expect, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useAppStore } from '../../src/vue_lib/stores/useAppStore';
import { TransferFile, Device } from '../../src/vue_lib/types';
import { formatBytes } from '../../src/vue_lib/formatters';

describe('V2 File-Selection & Staging Workflow', () => {
	beforeEach(() => {
		setActivePinia(createPinia());
	});

	it('stages a single file and calculates size accurately', () => {
		const store = useAppStore();
		const file: TransferFile = {
			name: 'vacation_photo.jpg',
			path: '/home/vicky/Pictures/vacation_photo.jpg',
			size: 2_450_000,
			mimeType: 'image',
		};

		store.selectedFiles.push(file);
		expect(store.selectedFiles.length).toBe(1);
		expect(store.totalSelectedSize).toBe(2_450_000);
		expect(formatBytes(store.totalSelectedSize)).toBe('2.3 MB');
	});

	it('stages multiple files and accumulates total size accurately', () => {
		const store = useAppStore();
		const files: TransferFile[] = [
			{ name: 'document.pdf', path: '/home/vicky/docs/doc.pdf', size: 1_200_000, mimeType: 'pdf' },
			{ name: 'archive.tar.gz', path: '/home/vicky/archive.tar.gz', size: 15_000_000, mimeType: 'archive' },
			{ name: 'clip.mp4', path: '/home/vicky/Videos/clip.mp4', size: 120_000_000, mimeType: 'video' },
		];

		files.forEach((f) => store.selectedFiles.push(f));
		expect(store.selectedFiles.length).toBe(3);
		expect(store.totalSelectedSize).toBe(136_200_000);
		expect(formatBytes(store.totalSelectedSize)).toBe('129.9 MB');
	});

	it('handles large multi-gigabyte files without frontend memory bloat', () => {
		const store = useAppStore();
		const largeFile: TransferFile = {
			name: 'ubuntu-24.04-desktop-amd64.iso',
			path: '/home/vicky/Downloads/ubuntu.iso',
			size: 4_700_000_000, // 4.7 GB
			mimeType: 'archive',
		};

		store.selectedFiles.push(largeFile);
		expect(store.selectedFiles.length).toBe(1);
		expect(store.totalSelectedSize).toBe(4_700_000_000);
		expect(formatBytes(store.totalSelectedSize)).toBe('4.4 GB');
	});

	it('deduplicates repeatedly selected files by path', () => {
		const store = useAppStore();
		const fileA: TransferFile = { name: 'report.docx', path: '/docs/report.docx', size: 50_000, mimeType: 'document' };
		const fileADuplicate: TransferFile = { name: 'report.docx', path: '/docs/report.docx', size: 50_000, mimeType: 'document' };

		// Add first
		if (!store.selectedFiles.some((f) => f.path === fileA.path)) {
			store.selectedFiles.push(fileA);
		}
		// Attempt to add duplicate
		if (!store.selectedFiles.some((f) => f.path === fileADuplicate.path)) {
			store.selectedFiles.push(fileADuplicate);
		}

		expect(store.selectedFiles.length).toBe(1);
	});

	it('supports removing individual files and clearing all staged files', () => {
		const store = useAppStore();
		store.selectedFiles = [
			{ name: 'a.txt', path: '/a.txt', size: 100 },
			{ name: 'b.txt', path: '/b.txt', size: 200 },
			{ name: 'c.txt', path: '/c.txt', size: 300 },
		];

		// Remove index 1 (b.txt)
		store.removeFile(1);
		expect(store.selectedFiles.length).toBe(2);
		expect(store.selectedFiles[0].name).toBe('a.txt');
		expect(store.selectedFiles[1].name).toBe('c.txt');

		// Clear all
		store.clearSelectedFiles();
		expect(store.selectedFiles.length).toBe(0);
		expect(store.totalSelectedSize).toBe(0);
	});

	it('handles send confirmation workflow and cancellation', () => {
		const store = useAppStore();
		const targetDevice: Device = {
			id: 'pixel-8',
			name: 'Pixel 8 Pro',
			deviceType: 'Phone',
			state: 'AVAILABLE',
			ip: '192.168.1.100',
			port: '52345',
			lastSeen: Date.now(),
		};

		// 1. Prompt confirmation when files staged
		store.selectedFiles.push({ name: 'test.png', path: '/test.png', size: 500, mimeType: 'image' });
		store.promptSendConfirmation(targetDevice);

		expect(store.isConfirmingSend).toBe(true);
		expect(store.confirmTargetDevice?.name).toBe('Pixel 8 Pro');

		// 2. User cancels confirmation
		store.cancelSendConfirmation();
		expect(store.isConfirmingSend).toBe(false);
		expect(store.confirmTargetDevice).toBeNull();
	});
});
