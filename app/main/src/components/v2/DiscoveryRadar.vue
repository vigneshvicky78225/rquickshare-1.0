<script setup lang="ts">
import { useAppStore } from '../../vue_lib/stores/useAppStore';
import DeviceCard from './DeviceCard.vue';

const store = useAppStore();

async function refreshDiscovery() {
	await store.stopDiscovery();
	setTimeout(() => {
		store.startDiscovery();
	}, 300);
}
</script>

<template>
	<div class="flex flex-col h-full w-full">
		<!-- Section Header -->
		<div class="flex items-center justify-between mb-3 px-1">
			<div class="flex items-center gap-2">
				<h3 class="font-semibold text-base text-m3-on-surface tracking-tight">
					Nearby devices
				</h3>
				<span
					v-if="store.devices.length > 0"
					class="text-xs px-2 py-0.5 rounded-full bg-m3-primary/10 text-m3-primary font-medium">
					{{ store.devices.length }}
				</span>
			</div>

			<button
				@click="refreshDiscovery"
				class="w-8 h-8 rounded-full flex items-center justify-center text-m3-on-surface-variant hover:text-m3-on-surface hover:bg-m3-surface-container-high transition-colors"
				:class="{ 'animate-spin': store.discoveryRunning && store.devices.length === 0 }"
				title="Scan again">
				<span class="material-symbols-rounded text-[18px]">refresh</span>
			</button>
		</div>

		<!-- List of Discovered Devices -->
		<div
			v-if="store.devices.length > 0"
			class="flex-1 overflow-y-auto space-y-2.5 pr-1">
			<DeviceCard
				v-for="device in store.devices"
				:key="device.id"
				:device="device" />
		</div>

		<!-- Zero Devices Found / Searching State -->
		<div
			v-else
			class="flex-1 flex flex-col items-center justify-center p-6 text-center bg-m3-surface/60 rounded-3xl border border-m3-outline-variant/20 relative overflow-hidden">
			<!-- Radar Pulsing Animation -->
			<div class="relative w-28 h-28 flex items-center justify-center mb-5">
				<div class="radar-ring w-20 h-20" />
				<div class="radar-ring w-20 h-20" />
				<div class="radar-ring w-20 h-20" />
				<div class="w-14 h-14 rounded-full bg-m3-primary/15 text-m3-primary flex items-center justify-center shadow-inner z-10">
					<span class="material-symbols-rounded text-[28px] animate-pulse">radar</span>
				</div>
			</div>

			<h4 class="text-base font-semibold text-m3-on-surface mb-1 tracking-tight">
				Searching for nearby devices
			</h4>

			<p class="text-xs text-m3-on-surface-variant max-w-xs leading-relaxed mb-4">
				Make sure the device you want to share with is unlocked and has Quick Share turned on.
			</p>

			<!-- Troubleshooting hints -->
			<div class="w-full max-w-xs text-left bg-m3-surface-container-low/70 rounded-2xl p-3 text-xs text-m3-on-surface-variant space-y-1.5 border border-m3-outline-variant/20 mb-4">
				<div class="flex items-start gap-1.5">
					<span class="material-symbols-rounded text-[14px] text-m3-primary mt-0.5">wifi</span>
					<span>Connected to the same local network</span>
				</div>
				<div class="flex items-start gap-1.5">
					<span class="material-symbols-rounded text-[14px] text-m3-primary mt-0.5">visibility</span>
					<span>Quick Share visibility set to "Everyone"</span>
				</div>
				<div class="flex items-start gap-1.5">
					<span class="material-symbols-rounded text-[14px] text-m3-primary mt-0.5">bluetooth</span>
					<span>Bluetooth is enabled</span>
				</div>
			</div>

			<button
				@click="refreshDiscovery"
				class="btn btn-tonal !h-8 !px-4 !text-xs font-medium">
				<span>Search again</span>
			</button>
		</div>
	</div>
</template>
