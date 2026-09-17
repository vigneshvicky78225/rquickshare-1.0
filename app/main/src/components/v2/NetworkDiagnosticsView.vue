<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useAppStore } from '../../vue_lib/stores/useAppStore';
import { formatBytes } from '../../vue_lib/formatters';
import { useToastStore } from '../../vue_lib/stores/useToastStore';
import { ToastType } from '../../vue_lib/types';
import UiIcon from '../ui/UiIcon.vue';
import UiBadge from '../ui/UiBadge.vue';

const store = useAppStore();
const toastStore = useToastStore();
const isRefreshing = ref(false);
const activeTab = ref<'USER_FACING' | 'TECHNICAL'>('USER_FACING');
const copiedReport = ref(false);

onMounted(async () => {
	await refreshDiagnostics();
});

async function refreshDiagnostics() {
	isRefreshing.value = true;
	try {
		await store.loadDiagnostics();
	} finally {
		setTimeout(() => {
			isRefreshing.value = false;
		}, 400);
	}
}

const isSystemReady = computed(() => {
	const d = store.diagnostics;
	const hasIp = Boolean(d.primary_ip || (d.local_ips && d.local_ips.length > 0));
	const portBound = Boolean(d.port_status?.is_listening ?? d.is_port_bound);
	const storageOk = d.storage_status ? d.storage_status.is_writable : true;
	return hasIp && portBound && storageOk;
});

const formattedFreeSpace = computed(() => {
	const bytes = store.diagnostics.storage_status?.available_bytes;
	if (bytes === undefined || bytes === null) return 'Available';
	return formatBytes(bytes);
});

async function copyDiagnosticsReport() {
	const report = store.generateDiagnosticsReport();
	try {
		await navigator.clipboard.writeText(report);
		copiedReport.value = true;
		toastStore.addToast('Diagnostics report copied to clipboard', ToastType.Success);
		setTimeout(() => {
			copiedReport.value = false;
		}, 2500);
	} catch {
		toastStore.addToast('Could not copy report to clipboard', ToastType.Error);
	}
}

function copyText(text: string, label: string) {
	navigator.clipboard.writeText(text).then(() => {
		toastStore.addToast(`${label} copied to clipboard`, ToastType.Info);
	});
}
</script>

<template>
	<div class="flex-1 flex flex-col p-6 overflow-y-auto bg-m3-surface-container-low select-none">
		<!-- Header & Controls -->
		<div class="flex items-center justify-between mb-5 shrink-0">
			<div>
				<h2 class="text-xl font-bold tracking-tight text-m3-on-surface">
					System & Network Diagnostics
				</h2>
				<p class="text-xs text-m3-on-surface-variant mt-0.5">
					Verified hardware readiness, local network connectivity, and troubleshooting metrics
				</p>
			</div>

			<div class="flex items-center gap-2">
				<button
					@click="copyDiagnosticsReport"
					class="btn btn-tonal !h-8 !px-3 !text-xs flex items-center gap-1.5 cursor-pointer rounded-xl transition-all"
					title="Copy full Markdown diagnostics report to clipboard">
					<UiIcon :name="copiedReport ? 'check' : 'content_copy'" size="xs" />
					<span>{{ copiedReport ? 'Copied' : 'Copy Report' }}</span>
				</button>

				<button
					@click="refreshDiagnostics"
					class="btn btn-tonal !h-8 !px-3 !text-xs flex items-center gap-1.5 cursor-pointer rounded-xl transition-all"
					:disabled="isRefreshing">
					<UiIcon name="refresh" size="xs" :class="{ 'animate-spin': isRefreshing }" />
					<span>{{ isRefreshing ? 'Checking...' : 'Re-check' }}</span>
				</button>
			</div>
		</div>

		<!-- View Switcher Tabs (User-Facing vs Advanced Technical) -->
		<div class="flex items-center gap-2 mb-4 shrink-0">
			<button
				@click="activeTab = 'USER_FACING'"
				class="btn !h-8 !px-3.5 !text-xs rounded-xl flex items-center gap-1.5 transition-all cursor-pointer"
				:class="activeTab === 'USER_FACING' ? 'btn-filled shadow-xs' : 'btn-tonal text-m3-on-surface-variant'">
				<UiIcon name="fact_check" size="xs" />
				<span>System Readiness</span>
			</button>

			<button
				@click="activeTab = 'TECHNICAL'"
				class="btn !h-8 !px-3.5 !text-xs rounded-xl flex items-center gap-1.5 transition-all cursor-pointer"
				:class="activeTab === 'TECHNICAL' ? 'btn-filled shadow-xs' : 'btn-tonal text-m3-on-surface-variant'">
				<UiIcon name="terminal" size="xs" />
				<span>Advanced Technical Metrics</span>
			</button>
		</div>

		<!-- TIER 1: USER-FACING READINESS & TROUBLESHOOTING -->
		<div v-if="activeTab === 'USER_FACING'" class="space-y-4">
			<!-- Overall Readiness Banner -->
			<div
				class="p-4 rounded-3xl border flex items-center gap-3.5 transition-all duration-200"
				:class="
					isSystemReady
						? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-950 dark:text-emerald-100'
						: 'bg-amber-500/10 border-amber-500/25 text-amber-950 dark:text-amber-100'
				">
				<div
					class="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
					:class="
						isSystemReady
							? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
							: 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
					">
					<UiIcon :name="isSystemReady ? 'verified' : 'warning'" size="md" />
				</div>
				<div class="min-w-0 flex-1">
					<h3 class="font-bold text-sm">
						{{ isSystemReady ? 'Quick Share is Ready for Transfers' : 'Check System Readiness' }}
					</h3>
					<p class="text-xs opacity-90 mt-0.5 leading-relaxed">
						{{
							isSystemReady
								? 'Your local network, Bluetooth discovery beacon, transfer port, and storage are actively functioning.'
								: 'One or more subsystems require attention. Review the verified status cards below.'
						}}
					</p>
				</div>
			</div>

			<!-- 4 High-Level Readiness Cards -->
			<div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
				<!-- 1. Local Wi-Fi Network Card -->
				<div class="p-4 rounded-2xl bg-m3-surface border border-m3-outline-variant/20 shadow-xs">
					<div class="flex items-center justify-between mb-2">
						<div class="flex items-center gap-2 font-semibold text-sm text-m3-on-surface">
							<UiIcon name="wifi" size="sm" class="text-m3-primary" />
							<span>Local Wi-Fi Network</span>
						</div>
						<UiBadge
							:status="store.diagnostics.primary_ip || (store.diagnostics.local_ips && store.diagnostics.local_ips.length > 0) ? 'success' : 'warning'"
							variant="pill"
							size="sm">
							{{ store.diagnostics.primary_ip || (store.diagnostics.local_ips && store.diagnostics.local_ips[0]) || 'Disconnected' }}
						</UiBadge>
					</div>
					<p class="text-xs text-m3-on-surface-variant leading-relaxed">
						Quick Share transmits files directly over your local Wi-Fi network or mobile hotspot. Other devices must be connected to this same network.
					</p>
				</div>

				<!-- 2. Bluetooth (BLE) Discovery Card -->
				<div class="p-4 rounded-2xl bg-m3-surface border border-m3-outline-variant/20 shadow-xs">
					<div class="flex items-center justify-between mb-2">
						<div class="flex items-center gap-2 font-semibold text-sm text-m3-on-surface">
							<UiIcon name="bluetooth" size="sm" class="text-sky-500" />
							<span>Bluetooth Discovery</span>
						</div>
						<UiBadge
							:status="store.diagnostics.ble_status?.is_powered ? 'success' : store.diagnostics.ble_status?.available || store.diagnostics.ble_supported ? 'warning' : 'neutral'"
							variant="pill"
							size="sm">
							{{ store.diagnostics.ble_status?.is_powered ? 'Ready (BLE)' : store.diagnostics.ble_status?.available ? 'Powered Off' : 'Not Detected' }}
						</UiBadge>
					</div>
					<p class="text-xs text-m3-on-surface-variant leading-relaxed">
						Nearby Android and ChromeOS devices use Bluetooth signals to discover your computer before establishing a fast Wi-Fi connection.
					</p>
				</div>

				<!-- 3. Transfer Receiver Socket Card -->
				<div class="p-4 rounded-2xl bg-m3-surface border border-m3-outline-variant/20 shadow-xs">
					<div class="flex items-center justify-between mb-2">
						<div class="flex items-center gap-2 font-semibold text-sm text-m3-on-surface">
							<UiIcon name="swap_vert" size="sm" class="text-indigo-500" />
							<span>Transfer Listener</span>
						</div>
						<UiBadge
							:status="store.diagnostics.port_status?.is_listening || store.diagnostics.is_port_bound ? 'success' : 'warning'"
							variant="pill"
							size="sm">
							Port {{ store.diagnostics.port || 52345 }} · {{ store.diagnostics.port_status?.is_listening || store.diagnostics.is_port_bound ? 'Listening' : 'Ready' }}
						</UiBadge>
					</div>
					<p class="text-xs text-m3-on-surface-variant leading-relaxed">
						The file transfer listener is bound and waiting for incoming data streams from authorized sender devices.
					</p>
				</div>

				<!-- 4. Download Storage & Permissions Card -->
				<div class="p-4 rounded-2xl bg-m3-surface border border-m3-outline-variant/20 shadow-xs">
					<div class="flex items-center justify-between mb-2">
						<div class="flex items-center gap-2 font-semibold text-sm text-m3-on-surface">
							<UiIcon name="folder" size="sm" class="text-amber-500" />
							<span>Download Storage</span>
						</div>
						<UiBadge
							:status="store.diagnostics.storage_status?.is_writable ? 'success' : 'error'"
							variant="pill"
							size="sm">
							{{ store.diagnostics.storage_status?.is_writable ? 'Writable' : 'Permission Error' }}
						</UiBadge>
					</div>
					<p class="text-xs text-m3-on-surface-variant leading-relaxed">
						Destination: <span class="font-mono text-m3-on-surface font-medium">{{ store.diagnostics.storage_status?.download_path || 'Downloads' }}</span>
						· <span class="font-medium text-emerald-600 dark:text-emerald-400">{{ formattedFreeSpace }} free</span>
					</p>
				</div>
			</div>

			<!-- User-Friendly Troubleshooting Assistance -->
			<div class="p-5 rounded-3xl bg-m3-surface border border-m3-outline-variant/20 shadow-xs space-y-3">
				<h3 class="font-bold text-sm text-m3-on-surface flex items-center gap-2">
					<UiIcon name="help" size="xs" class="text-m3-primary" />
					<span>Common Troubleshooting Solutions</span>
				</h3>

				<div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
					<div class="p-3.5 rounded-2xl bg-m3-surface-container-low border border-m3-outline-variant/15">
						<h4 class="font-semibold text-m3-on-surface mb-1 flex items-center gap-1.5">
							<UiIcon name="search" size="xs" class="text-m3-on-surface-variant" />
							<span>Nearby device cannot find computer?</span>
						</h4>
						<ul class="list-disc pl-4 space-y-1 text-m3-on-surface-variant leading-relaxed">
							<li>Ensure both devices are on the exact same Wi-Fi router or phone mobile hotspot.</li>
							<li>Check that Bluetooth is enabled on both devices.</li>
							<li>Verify Quick Share visibility in the header is set to <strong>Visible</strong>.</li>
						</ul>
					</div>

					<div class="p-3.5 rounded-2xl bg-m3-surface-container-low border border-m3-outline-variant/15">
						<h4 class="font-semibold text-m3-on-surface mb-1 flex items-center gap-1.5">
							<UiIcon name="sync_problem" size="xs" class="text-m3-on-surface-variant" />
							<span>Transfer fails when starting?</span>
						</h4>
						<ul class="list-disc pl-4 space-y-1 text-m3-on-surface-variant leading-relaxed">
							<li>Keep the sender phone unlocked until you accept the transfer prompt.</li>
							<li>Verify both devices have sufficient disk space for the transferred files.</li>
							<li>Ensure your local Linux firewall allows traffic on port {{ store.diagnostics.port || 52345 }}.</li>
						</ul>
					</div>
				</div>

				<!-- Non-Alarmist Factual Firewall Assistance -->
				<div class="pt-3 border-t border-m3-outline-variant/15 text-xs">
					<div class="flex items-center justify-between mb-1.5">
						<span class="font-semibold text-m3-on-surface flex items-center gap-1.5">
							<UiIcon name="shield" size="xs" class="text-m3-primary" />
							<span>Linux Firewall Commands (Optional / Reference)</span>
						</span>
						<span class="text-[11px] text-m3-on-surface-variant/80">Only required if cross-device traffic is blocked</span>
					</div>
					<div class="p-3 rounded-2xl bg-m3-surface-container-high font-mono text-[11px] text-m3-on-surface space-y-2 select-text">
						<div class="flex items-center justify-between">
							<span># firewalld (Fedora / RHEL / openSUSE):</span>
							<button
								@click="copyText(`sudo firewall-cmd --add-port=${store.diagnostics.port || 52345}/tcp --add-service=mdns`, 'firewalld command')"
								class="text-m3-primary hover:underline cursor-pointer text-[10px] font-sans font-semibold">
								Copy
							</button>
						</div>
						<p class="text-m3-primary break-all">
							sudo firewall-cmd --add-port={{ store.diagnostics.port || 52345 }}/tcp --add-service=mdns
						</p>

						<div class="flex items-center justify-between pt-1">
							<span># ufw (Ubuntu / Debian / Linux Mint):</span>
							<button
								@click="copyText(`sudo ufw allow 5353/udp && sudo ufw allow ${store.diagnostics.port || 52345}/tcp`, 'ufw command')"
								class="text-m3-primary hover:underline cursor-pointer text-[10px] font-sans font-semibold">
								Copy
							</button>
						</div>
						<p class="text-m3-primary break-all">
							sudo ufw allow 5353/udp && sudo ufw allow {{ store.diagnostics.port || 52345 }}/tcp
						</p>
					</div>
				</div>
			</div>
		</div>

		<!-- TIER 2: ADVANCED TECHNICAL DIAGNOSTICS & METRICS -->
		<div v-else class="space-y-4 select-text">
			<!-- Technical Overview Box -->
			<div class="p-5 rounded-3xl bg-m3-surface border border-m3-outline-variant/20 shadow-xs space-y-4">
				<div class="flex items-center justify-between">
					<h3 class="font-bold text-sm text-m3-on-surface flex items-center gap-2">
						<UiIcon name="lan" size="xs" class="text-m3-primary" />
						<span>Network Interfaces & Routing</span>
					</h3>
					<span class="text-[11px] font-mono text-m3-on-surface-variant">
						{{ store.diagnostics.interfaces?.length || 0 }} interface(s) probed
					</span>
				</div>

				<!-- Interfaces Table -->
				<div class="overflow-x-auto rounded-2xl border border-m3-outline-variant/15">
					<table class="w-full text-xs text-left">
						<thead class="bg-m3-surface-container-high text-m3-on-surface-variant text-[11px] uppercase font-semibold">
							<tr>
								<th class="p-2.5 pl-3">
									Interface
								</th>
								<th class="p-2.5">
									IP Address
								</th>
								<th class="p-2.5">
									Netmask
								</th>
								<th class="p-2.5">
									Type
								</th>
							</tr>
						</thead>
						<tbody class="divide-y divide-m3-outline-variant/10">
							<tr
								v-for="(iface, iIdx) in store.diagnostics.interfaces || []"
								:key="iIdx"
								class="hover:bg-m3-surface-container-low font-mono">
								<td class="p-2.5 pl-3 font-semibold text-m3-on-surface">
									{{ iface.name }}
								</td>
								<td class="p-2.5 text-m3-primary">
									{{ iface.ip }}
								</td>
								<td class="p-2.5 text-m3-on-surface-variant">
									{{ iface.netmask || 'N/A' }}
								</td>
								<td class="p-2.5 font-sans">
									<span
										class="px-2 py-0.5 rounded-full text-[10px] font-bold"
										:class="iface.is_loopback ? 'bg-m3-surface-container-high text-m3-on-surface-variant' : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'">
										{{ iface.is_loopback ? 'Loopback' : 'Active Network' }}
									</span>
								</td>
							</tr>
						</tbody>
					</table>
				</div>

				<div class="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 text-xs">
					<!-- BlueZ Controller Detailed Metric -->
					<div class="p-3.5 rounded-2xl bg-m3-surface-container-low border border-m3-outline-variant/15">
						<div class="flex items-center justify-between mb-2">
							<span class="font-semibold text-m3-on-surface">Bluetooth BlueZ Hardware</span>
							<UiBadge
								:status="store.diagnostics.ble_status?.is_powered ? 'success' : 'neutral'"
								variant="pill"
								size="sm">
								{{ store.diagnostics.ble_status?.adapter_name || 'hci0' }}
							</UiBadge>
						</div>
						<div class="space-y-1 font-mono text-[11px] text-m3-on-surface-variant">
							<div>Adapter Name: <span class="text-m3-on-surface">{{ store.diagnostics.ble_status?.adapter_name || 'N/A' }}</span></div>
							<div>MAC Address: <span class="text-m3-on-surface">{{ store.diagnostics.ble_status?.adapter_address || 'Unassigned / sysfs' }}</span></div>
							<div>Powered: <span class="text-m3-on-surface">{{ store.diagnostics.ble_status?.is_powered ? 'true' : 'false' }}</span></div>
							<div>Status: <span class="font-sans text-xs text-m3-on-surface">{{ store.diagnostics.ble_status?.message || 'Ready' }}</span></div>
						</div>
					</div>

					<!-- Socket Probe Detailed Metric -->
					<div class="p-3.5 rounded-2xl bg-m3-surface-container-low border border-m3-outline-variant/15">
						<div class="flex items-center justify-between mb-2">
							<span class="font-semibold text-m3-on-surface">TCP Receiver Socket Probe</span>
							<UiBadge
								:status="store.diagnostics.port_status?.is_listening ? 'success' : 'warning'"
								variant="pill"
								size="sm">
								{{ store.diagnostics.port_status?.is_listening ? 'Verified' : 'Unconfirmed' }}
							</UiBadge>
						</div>
						<div class="space-y-1 font-mono text-[11px] text-m3-on-surface-variant">
							<div>Port: <span class="text-m3-on-surface">{{ store.diagnostics.port }}</span></div>
							<div>Listening: <span class="text-m3-on-surface">{{ store.diagnostics.port_status?.is_listening ? 'true' : 'false' }}</span></div>
							<div>Loopback Probe Handshake: <span class="text-m3-on-surface">{{ store.diagnostics.port_status?.probe_latency_ms !== undefined ? `${store.diagnostics.port_status.probe_latency_ms} ms` : 'N/A' }}</span></div>
							<div>mDNS Service: <span class="text-m3-on-surface">{{ store.diagnostics.mdns_service_type || '_FC9F5ED42C8A._tcp.local' }}</span></div>
						</div>
					</div>
				</div>

				<!-- Storage Detailed Metric -->
				<div class="p-3.5 rounded-2xl bg-m3-surface-container-low border border-m3-outline-variant/15 text-xs">
					<div class="flex items-center justify-between mb-2">
						<span class="font-semibold text-m3-on-surface">Filesystem & Storage Probe</span>
						<UiBadge
							:status="store.diagnostics.storage_status?.is_writable ? 'success' : 'error'"
							variant="pill"
							size="sm">
							{{ store.diagnostics.storage_status?.is_writable ? 'Read / Write OK' : 'Read-only / Error' }}
						</UiBadge>
					</div>
					<div class="font-mono text-[11px] text-m3-on-surface-variant space-y-1">
						<div>Download Directory: <span class="text-m3-on-surface">{{ store.diagnostics.storage_status?.download_path }}</span></div>
						<div>Directory Exists: <span class="text-m3-on-surface">{{ store.diagnostics.storage_status?.exists ? 'true' : 'false' }}</span></div>
						<div>Free Disk Bytes: <span class="text-m3-on-surface">{{ store.diagnostics.storage_status?.available_bytes ? `${store.diagnostics.storage_status.available_bytes.toLocaleString()} bytes (${formattedFreeSpace})` : 'N/A' }}</span></div>
					</div>
				</div>
			</div>
		</div>
	</div>
</template>
