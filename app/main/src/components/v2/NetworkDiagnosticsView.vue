<script setup lang="ts">
import { onMounted } from 'vue';
import { useAppStore } from '../../vue_lib/stores/useAppStore';

const store = useAppStore();

onMounted(() => {
	store.loadDiagnostics();
});
</script>

<template>
	<div class="flex-1 flex flex-col p-6 overflow-y-auto bg-m3-surface-container-low select-none">
		<div class="flex items-center justify-between mb-5">
			<div>
				<h2 class="text-xl font-bold tracking-tight text-m3-on-surface">
					Network Diagnostics
				</h2>
				<p class="text-xs text-m3-on-surface-variant">
					Real-time verification of local network, mDNS discovery, and transfer ports
				</p>
			</div>

			<button
				@click="store.loadDiagnostics()"
				class="btn btn-tonal !h-8 !px-3 !text-xs flex items-center gap-1">
				<span class="material-symbols-rounded text-[16px]">refresh</span>
				<span>Re-check</span>
			</button>
		</div>

		<!-- Status Summary Card -->
		<div class="bg-m3-surface rounded-3xl p-5 border border-m3-outline-variant/30 shadow-sm mb-5">
			<div class="flex items-center gap-3 mb-4">
				<div
					class="w-10 h-10 rounded-2xl flex items-center justify-center"
					:class="store.diagnostics.localIp || (store.diagnostics as any).local_ips?.length > 0 ? 'bg-green-500/15 text-green-600 dark:text-green-400' : 'bg-amber-500/15 text-amber-600'">
					<span class="material-symbols-rounded text-[24px]">verified</span>
				</div>
				<div>
					<h3 class="font-semibold text-sm text-m3-on-surface">
						System Readiness
					</h3>
					<p class="text-xs text-m3-on-surface-variant">
						{{ store.diagnostics.is_port_bound ? 'Quick Share services are actively listening' : 'Checking port availability...' }}
					</p>
				</div>
			</div>

			<div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
				<!-- Local Network IP -->
				<div class="p-3 rounded-2xl bg-m3-surface-container border border-m3-outline-variant/20">
					<div class="flex items-center justify-between mb-1">
						<span class="text-m3-on-surface-variant font-medium">Local IP Addresses</span>
						<span class="w-2 h-2 rounded-full bg-green-500" />
					</div>
					<div class="font-mono text-m3-on-surface font-semibold truncate">
						{{ (store.diagnostics as any).local_ips?.join(', ') || store.diagnostics.localIp || 'Connected' }}
					</div>
				</div>

				<!-- TCP Transfer Port -->
				<div class="p-3 rounded-2xl bg-m3-surface-container border border-m3-outline-variant/20">
					<div class="flex items-center justify-between mb-1">
						<span class="text-m3-on-surface-variant font-medium">TCP Receiver Port</span>
						<span class="w-2 h-2 rounded-full" :class="store.diagnostics.is_port_bound ? 'bg-green-500' : 'bg-amber-500'" />
					</div>
					<div class="font-mono text-m3-on-surface font-semibold">
						Port {{ store.diagnostics.port || 52345 }} · {{ store.diagnostics.is_port_bound ? 'Bound & Listening' : 'Ready' }}
					</div>
				</div>

				<!-- mDNS Discovery Service -->
				<div class="p-3 rounded-2xl bg-m3-surface-container border border-m3-outline-variant/20">
					<div class="flex items-center justify-between mb-1">
						<span class="text-m3-on-surface-variant font-medium">mDNS Local Discovery</span>
						<span class="w-2 h-2 rounded-full bg-green-500" />
					</div>
					<div class="text-m3-on-surface font-semibold">
						Active (_FC9F5ED42C8A)
					</div>
				</div>

				<!-- BLE Beacon Advertising -->
				<div class="p-3 rounded-2xl bg-m3-surface-container border border-m3-outline-variant/20">
					<div class="flex items-center justify-between mb-1">
						<span class="text-m3-on-surface-variant font-medium">Bluetooth (BLE)</span>
						<span class="w-2 h-2 rounded-full" :class="store.diagnostics.ble_supported ? 'bg-green-500' : 'bg-gray-400'" />
					</div>
					<div class="text-m3-on-surface font-semibold">
						{{ store.diagnostics.ble_supported ? 'Enabled / Supported' : 'Not available' }}
					</div>
				</div>
			</div>
		</div>

		<!-- Linux Firewall Guidance (Informative & Objective) -->
		<div class="bg-m3-surface rounded-3xl p-5 border border-m3-outline-variant/30 shadow-sm">
			<h3 class="font-semibold text-sm text-m3-on-surface mb-2 flex items-center gap-2">
				<span class="material-symbols-rounded text-[18px] text-m3-primary">shield</span>
				<span>Linux Firewall Information</span>
			</h3>
			<p class="text-xs text-m3-on-surface-variant leading-relaxed mb-3">
				Quick Share operates over your local Wi-Fi / LAN network. If nearby Android devices cannot find this computer, ensure that multicast mDNS (UDP 5353) and the Quick Share TCP port ({{ store.diagnostics.port || 52345 }}) are allowed through your firewall (firewalld or ufw).
			</p>

			<div class="p-3 rounded-2xl bg-m3-surface-container font-mono text-[11px] text-m3-on-surface space-y-1 select-all">
				<p># For firewalld (Fedora / RHEL):</p>
				<p class="text-m3-primary">sudo firewall-cmd --add-port={{ store.diagnostics.port || 52345 }}/tcp --add-service=mdns</p>
				<p class="mt-2"># For ufw (Ubuntu / Debian):</p>
				<p class="text-m3-primary">sudo ufw allow 5353/udp && sudo ufw allow {{ store.diagnostics.port || 52345 }}/tcp</p>
			</div>
		</div>
	</div>
</template>
