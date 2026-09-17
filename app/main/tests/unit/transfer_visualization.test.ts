import { describe, it, expect, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useAppStore } from '../../src/vue_lib/stores/useAppStore';
import { ChannelMessage } from '@martichou/core_lib/bindings/ChannelMessage';
import { formatBytes, formatSpeed, formatEta } from '../../src/vue_lib/formatters';

describe('V2 Premium Transfer Visualization & Real Metrics', () => {
	beforeEach(() => {
		setActivePinia(createPinia());
	});

	it('computes metrics accurately for small files (< 1MB)', () => {
		const store = useAppStore();

		const smallMsg: ChannelMessage = {
			id: 'small-1',
			direction: 'LibToFront',
			action: null,
			meta: {
				source: { name: 'Pixel 7', device_type: 'Phone' },
				pin_code: null,
				total_bytes: 250_000,
				files: ['avatar.png'],
				ack_bytes: 125_000,
				destination: null,
				text_description: null,
				text_payload: null,
				text_type: null,
			},
			state: 'ReceivingFiles',
			rtype: 'Inbound',
		};

		store.handleChannelMessage(smallMsg);

		const item = store.activeTransfers.get('small-1');
		expect(item).toBeDefined();
		expect(item?.state).toBe('TRANSFERRING');
		expect(item?.ackBytes).toBe(125_000);
		expect(item?.totalBytes).toBe(250_000);
		expect(formatBytes(item!.ackBytes)).toBe('122.1 KB');
		expect(formatBytes(item!.totalBytes)).toBe('244.1 KB');

		// 50% completed
		const progress = Math.round((item!.ackBytes / item!.totalBytes) * 100);
		expect(progress).toBe(50);
	});

	it('computes metrics accurately for large multi-gigabyte files (> 4GB)', () => {
		const store = useAppStore();
		const total = 4_800_000_000; // 4.8 GB
		const ack = 2_400_000_000;   // 2.4 GB

		const largeMsg: ChannelMessage = {
			id: 'large-1',
			direction: 'LibToFront',
			action: null,
			meta: {
				source: { name: 'Fedora Desktop', device_type: 'Desktop' },
				pin_code: null,
				total_bytes: total,
				files: ['archlinux-x86_64.iso'],
				ack_bytes: ack,
				destination: null,
				text_description: null,
				text_payload: null,
				text_type: null,
			},
			state: 'SendingFiles',
			rtype: 'Outbound',
		};

		store.handleChannelMessage(largeMsg);

		const item = store.activeTransfers.get('large-1');
		expect(item).toBeDefined();
		expect(formatBytes(item!.totalBytes)).toBe('4.5 GB');
		expect(formatBytes(item!.ackBytes)).toBe('2.2 GB');
	});

	it('tracks active current file index during multi-file transfers', () => {
		const store = useAppStore();
		const files = ['intro.mp4', 'chapter1.pdf', 'appendix.zip', 'summary.docx'];

		// Message halfway through a 4-file batch
		const multiMsg: ChannelMessage = {
			id: 'multi-1',
			direction: 'LibToFront',
			action: null,
			meta: {
				source: { name: 'Galaxy Tab', device_type: 'Tablet' },
				pin_code: null,
				total_bytes: 400_000_000,
				files,
				ack_bytes: 250_000_000, // > 50% => 3rd file (index 2)
				destination: null,
				text_description: null,
				text_payload: null,
				text_type: null,
			},
			state: 'SendingFiles',
			rtype: 'Outbound',
		};

		store.handleChannelMessage(multiMsg);

		const item = store.activeTransfers.get('multi-1');
		expect(item).toBeDefined();
		expect(item?.files.length).toBe(4);
		expect(item?.currentFileIndex).toBe(2);
		expect(item?.currentFile).toBe('appendix.zip');
	});

	it('handles slow transfers with low speed and extended ETA', () => {
		const slowSpeed = 50 * 1024; // 50 KB/s
		const remainingSeconds = 120; // 2 minutes

		expect(formatSpeed(slowSpeed)).toBe('50 KB/s');
		expect(formatEta(remainingSeconds)).toBe('~2m 0s remaining');
	});

	it('handles fast local transfers with high speed and low ETA', () => {
		const fastSpeed = 75 * 1024 * 1024; // 75 MB/s
		const remainingSeconds = 4;

		expect(formatSpeed(fastSpeed)).toBe('75 MB/s');
		expect(formatEta(remainingSeconds)).toBe('~4 seconds remaining');
	});

	it('handles cancelled transfers gracefully', () => {
		const store = useAppStore();

		const cancelMsg: ChannelMessage = {
			id: 'cancel-test-1',
			direction: 'LibToFront',
			action: null,
			meta: {
				source: { name: 'Peer Phone', device_type: 'Phone' },
				pin_code: null,
				total_bytes: 10_000_000,
				files: ['sample.pdf'],
				ack_bytes: 2_000_000,
				destination: null,
				text_description: null,
				text_payload: null,
				text_type: null,
			},
			state: 'Cancelled',
			rtype: 'Outbound',
		};

		store.handleChannelMessage(cancelMsg);

		const item = store.activeTransfers.get('cancel-test-1');
		expect(item?.state).toBe('CANCELLED');
	});

	it('handles failed transfers and preserves failure information', () => {
		const store = useAppStore();

		const failMsg: ChannelMessage = {
			id: 'fail-test-1',
			direction: 'LibToFront',
			action: null,
			meta: {
				source: { name: 'Peer Laptop', device_type: 'Laptop' },
				pin_code: null,
				total_bytes: 50_000_000,
				files: ['dataset.tar'],
				ack_bytes: 5_000_000,
				destination: null,
				text_description: null,
				text_payload: null,
				text_type: null,
			},
			state: 'Disconnected',
			rtype: 'Inbound',
		};

		store.handleChannelMessage(failMsg);

		const item = store.activeTransfers.get('fail-test-1');
		expect(item?.state).toBe('FAILED');
	});
});
