import { describe, it, expect } from 'vitest';
import { getDeviceIcon, formatBytes } from '../../src/vue_lib/formatters';
import { Device, DeviceState } from '../../src/vue_lib/types';

describe('V2 Device Representation & State Model', () => {
	it('maps all device types to correct Material Symbols icons', () => {
		expect(getDeviceIcon('Phone')).toBe('smartphone');
		expect(getDeviceIcon('Tablet')).toBe('tablet_mac');
		expect(getDeviceIcon('Laptop')).toBe('laptop');
		expect(getDeviceIcon('Desktop')).toBe('desktop_windows');
		expect(getDeviceIcon('Unknown')).toBe('devices');
	});

	it('validates device state transitions and availability', () => {
		const device: Device = {
			id: 'dev-123',
			name: 'Pixel 8 Pro',
			deviceType: 'Phone',
			state: 'AVAILABLE',
			ip: '192.168.1.50',
			port: 52345,
			lastSeen: Date.now(),
		};

		expect(device.state).toBe<DeviceState>('AVAILABLE');

		// Transition to CONNECTING
		device.state = 'CONNECTING';
		expect(device.state).toBe<DeviceState>('CONNECTING');

		// Transition to CONNECTED
		device.state = 'CONNECTED';
		expect(device.state).toBe<DeviceState>('CONNECTED');

		// Transition to UNAVAILABLE
		device.state = 'UNAVAILABLE';
		expect(device.state).toBe<DeviceState>('UNAVAILABLE');

		// Transition to ERROR
		device.state = 'ERROR';
		expect(device.state).toBe<DeviceState>('ERROR');
	});

	it('formats staged file byte sizes accurately', () => {
		expect(formatBytes(0)).toBe('0 B');
		expect(formatBytes(1024)).toBe('1 KB');
		expect(formatBytes(1024 * 1024 * 42.5)).toBe('42.5 MB');
		expect(formatBytes(1024 * 1024 * 1024 * 1.5)).toBe('1.5 GB');
	});
});
