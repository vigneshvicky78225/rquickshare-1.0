import { describe, it, expect, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useAppStore } from '../../src/vue_lib/stores/useAppStore';
import { NetworkDiagnostics } from '../../src/vue_lib/types';
import { formatBytes } from '../../src/vue_lib/formatters';

describe('V2 Diagnostics Subsystem & System Report', () => {
	beforeEach(() => {
		setActivePinia(createPinia());
	});

	it('ingests rich verified diagnostics payload accurately', () => {
		const store = useAppStore();

		const mockDiag: NetworkDiagnostics = {
			local_ips: ['192.168.1.50'],
			primary_ip: '192.168.1.50',
			port: 37021,
			is_port_bound: true,
			discovery_active: true,
			ble_supported: true,
			device_name: 'vicky acer',
			mdns_service_type: '_FC9F5ED42C8A._tcp.local',
			timestamp: Date.now(),
			interfaces: [
				{
					name: 'wlp0s20f3',
					ip: '192.168.1.50',
					netmask: '255.255.255.0',
					is_loopback: false,
				},
				{
					name: 'lo',
					ip: '127.0.0.1',
					netmask: '255.0.0.0',
					is_loopback: true,
				},
			],
			port_status: {
				port: 37021,
				is_listening: true,
				probe_latency_ms: 1,
			},
			ble_status: {
				available: true,
				adapter_name: 'hci0',
				adapter_address: 'A0:02:A5:0A:A8:F6',
				is_powered: true,
				message: 'Bluetooth controller active and ready for BLE discovery',
			},
			storage_status: {
				download_path: '/home/vicky/Downloads',
				exists: true,
				is_writable: true,
				available_bytes: 48_500_000_000,
			},
		};

		store.diagnostics = mockDiag;

		expect(store.diagnostics.primary_ip).toBe('192.168.1.50');
		expect(store.diagnostics.interfaces?.length).toBe(2);
		expect(store.diagnostics.ble_status?.adapter_name).toBe('hci0');
		expect(store.diagnostics.ble_status?.is_powered).toBe(true);
		expect(store.diagnostics.port_status?.is_listening).toBe(true);
		expect(store.diagnostics.storage_status?.is_writable).toBe(true);
	});

	it('generates a formatted Markdown report for troubleshooting', () => {
		const store = useAppStore();

		store.diagnostics = {
			local_ips: ['192.168.1.50'],
			primary_ip: '192.168.1.50',
			port: 37021,
			is_port_bound: true,
			device_name: 'Fedora Laptop',
			mdns_service_type: '_FC9F5ED42C8A._tcp.local',
			interfaces: [
				{
					name: 'wlp0s20f3',
					ip: '192.168.1.50',
					netmask: '255.255.255.0',
					is_loopback: false,
				},
			],
			port_status: {
				port: 37021,
				is_listening: true,
				probe_latency_ms: 2,
			},
			ble_status: {
				available: true,
				adapter_name: 'hci0',
				adapter_address: 'AA:BB:CC:DD:EE:FF',
				is_powered: true,
				message: 'Bluetooth ready',
			},
			storage_status: {
				download_path: '/home/user/Downloads',
				exists: true,
				is_writable: true,
				available_bytes: 50 * 1024 * 1024 * 1024,
			},
		};

		const report = store.generateDiagnosticsReport();

		expect(report).toContain('# RQuickShare V2 System Diagnostics Report');
		expect(report).toContain('Device Name: Fedora Laptop');
		expect(report).toContain('Primary IP: 192.168.1.50');
		expect(report).toContain('wlp0s20f3: 192.168.1.50');
		expect(report).toContain('Port: 37021');
		expect(report).toContain('Bound & Listening (OK)');
		expect(report).toContain('Loopback Handshake Latency: 2ms');
		expect(report).toContain('Adapter: hci0');
		expect(report).toContain('Address: AA:BB:CC:DD:EE:FF');
		expect(report).toContain('Download Directory: /home/user/Downloads');
		expect(report).toContain('Accessible & Writable: Yes (OK)');
		expect(report).toContain('Available Disk Space: 50.00 GB');
	});

	it('accurately formats free storage bytes into human-readable metric', () => {
		const bytes = 48_500_000_000; // ~45.17 GB
		expect(formatBytes(bytes)).toBe('45.2 GB');

		const smallBytes = 500 * 1024 * 1024;
		expect(formatBytes(smallBytes)).toBe('500 MB');
	});
});
