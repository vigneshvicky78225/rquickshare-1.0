<script setup lang="ts">
import { computed } from 'vue';
import { useAppStore } from '../../vue_lib/stores/useAppStore';
import { formatBytes, formatSpeed, formatEta, getDeviceIcon } from '../../vue_lib/formatters';
import { open as openUrl } from '@tauri-apps/plugin-shell';
import { writeText } from '@tauri-apps/plugin-clipboard-manager';
import { useToastStore } from '../../vue_lib/stores/useToastStore';
import { ToastType } from '../../vue_lib/types';

const store = useAppStore();
const toastStore = useToastStore();

// Look for an active or recently finished/failed transfer to display
const transfer = computed(() => {
	// First prioritize any ongoing transferring or connecting item
	const ongoing = store.activeTransferList.find((t) =>
		['CONNECTING', 'TRANSFERRING'].includes(t.state)
	);
	if (ongoing) return ongoing;

	// Otherwise, check if there is a recently finished, failed, or cancelled transfer
	return store.activeTransferList.find((t) =>
		['COMPLETED', 'FAILED', 'CANCELLED', 'REJECTED'].includes(t.state)
	);
});

const progressPercent = computed(() => {
	if (!transfer.value || transfer.value.totalBytes === 0) return 0;
	const pct = (transfer.value.ackBytes / transfer.value.totalBytes) * 100;
	return Math.min(Math.max(Math.round(pct), 0), 100);
});

function openDestinationFolder() {
	const dest = transfer.value?.destination || store.settings.downloadPath;
	if (dest) {
		openUrl(dest).catch((e) => {
			console.error('Error opening folder:', e);
			toastStore.addToast('Could not open folder location', ToastType.Error);
		});
	}
}

async function copyTextPayload() {
	if (transfer.value?.textPayload) {
		try {
			await writeText(transfer.value.textPayload);
			toastStore.addToast('Copied to clipboard', ToastType.Success);
		} catch (e) {
			toastStore.addToast('Failed to copy to clipboard', ToastType.Error);
		}
	}
}

function dismissTransfer() {
	if (transfer.value) {
		store.removeTransferFromActive(transfer.value.id);
	}
}

function retryOutbound() {
	if (transfer.value && transfer.value.direction === 'Outbound') {
		const dev = store.devices.find((d) => d.name === transfer.value?.peerName);
		dismissTransfer();
		if (dev) {
			store.sendFilesToDevice(dev);
		} else {
			toastStore.addToast('Device is no longer nearby. Searching again...', ToastType.Info);
			store.startDiscovery();
		}
	}
}
</script>

<template>
	<div
		v-if="transfer"
		class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm transition-opacity duration-300">
		<div
			class="w-full max-w-lg bg-m3-surface rounded-3xl p-7 shadow-2xl border border-m3-outline-variant/30 flex flex-col text-m3-on-surface transform transition-all duration-300 animate-pop">
			<!-- Header: Device to Device Data Flow -->
			<div class="flex items-center justify-between px-2 py-4 mb-5 bg-m3-surface-container rounded-2xl border border-m3-outline-variant/20">
				<!-- Source -->
				<div class="flex flex-col items-center text-center w-28">
					<div class="w-12 h-12 rounded-2xl bg-m3-surface text-m3-primary flex items-center justify-center shadow-sm mb-1.5">
						<span class="material-symbols-rounded text-[26px]">
							{{ transfer.direction === 'Outbound' ? 'computer' : getDeviceIcon(transfer.peerType) }}
						</span>
					</div>
					<span class="text-xs font-semibold text-m3-on-surface truncate w-full">
						{{ transfer.direction === 'Outbound' ? store.settings.deviceName : transfer.peerName }}
					</span>
				</div>

				<!-- Flow Connection & Particles -->
				<div class="flex-1 flex flex-col items-center justify-center px-4 relative">
					<!-- Direction Arrow & Status -->
					<div class="flex items-center gap-1 mb-1 text-xs font-medium text-m3-primary">
						<span>{{ transfer.direction === 'Outbound' ? 'Sending' : 'Receiving' }}</span>
					</div>

					<div class="w-full h-2 bg-m3-surface-variant/40 rounded-full relative overflow-hidden flex items-center">
						<div
							v-if="['TRANSFERRING', 'CONNECTING'].includes(transfer.state)"
							class="w-8 h-2 bg-m3-primary rounded-full animate-data-flow" />
					</div>
				</div>

				<!-- Destination -->
				<div class="flex flex-col items-center text-center w-28">
					<div class="w-12 h-12 rounded-2xl bg-m3-surface text-m3-primary flex items-center justify-center shadow-sm mb-1.5">
						<span class="material-symbols-rounded text-[26px]">
							{{ transfer.direction === 'Outbound' ? getDeviceIcon(transfer.peerType) : 'computer' }}
						</span>
					</div>
					<span class="text-xs font-semibold text-m3-on-surface truncate w-full">
						{{ transfer.direction === 'Outbound' ? transfer.peerName : store.settings.deviceName }}
					</span>
				</div>
			</div>

			<!-- State 1: Active Transfer / Connecting -->
			<div v-if="['CONNECTING', 'TRANSFERRING', 'PREPARING'].includes(transfer.state)" class="flex flex-col">
				<div class="flex items-center justify-between mb-2">
					<span class="text-sm font-semibold text-m3-on-surface">
						{{ transfer.state === 'CONNECTING' ? 'Establishing secure connection...' : 'Transferring files...' }}
					</span>
					<span class="text-sm font-bold font-mono text-m3-primary">
						{{ progressPercent }}%
					</span>
				</div>

				<!-- Smooth Progress Bar -->
				<div class="w-full h-3 bg-m3-surface-container-highest rounded-full overflow-hidden mb-3">
					<div
						class="h-full bg-m3-primary transition-all duration-300 ease-out rounded-full"
						:style="{ width: `${progressPercent}%` }" />
				</div>

				<!-- Metrics & Speed -->
				<div class="flex items-center justify-between text-xs text-m3-on-surface-variant mb-6">
					<span>
						{{ formatBytes(transfer.ackBytes) }} / {{ formatBytes(transfer.totalBytes) }}
					</span>
					<span v-if="transfer.speedBytesPerSec > 0" class="font-medium">
						{{ formatSpeed(transfer.speedBytesPerSec) }}
						<span v-if="transfer.etaSeconds" class="text-m3-on-surface-variant/70">
							· {{ formatEta(transfer.etaSeconds) }}
						</span>
					</span>
				</div>

				<!-- Cancel Button -->
				<div class="flex justify-end">
					<button
						@click="store.cancelTransfer(transfer.id)"
						class="btn btn-tonal !h-10 !px-5 text-m3-error hover:bg-m3-error/10">
						<span>Cancel</span>
					</button>
				</div>
			</div>

			<!-- State 2: Completed -->
			<div v-else-if="transfer.state === 'COMPLETED'" class="flex flex-col items-center text-center py-2 animate-device-appear">
				<div class="w-14 h-14 rounded-full bg-green-500/15 text-green-600 dark:text-green-400 flex items-center justify-center mb-3 animate-pop">
					<span class="material-symbols-rounded text-[32px]">check_circle</span>
				</div>

				<h4 class="text-lg font-bold text-m3-on-surface mb-1">
					Transfer complete
				</h4>
				<p class="text-xs text-m3-on-surface-variant max-w-xs mb-6">
					{{ formatBytes(transfer.totalBytes) }} successfully {{ transfer.direction === 'Outbound' ? 'sent to' : 'received from' }} {{ transfer.peerName }}.
				</p>

				<div class="flex items-center gap-3">
					<button
						v-if="transfer.textPayload"
						@click="copyTextPayload"
						class="btn btn-tonal !h-10 !px-5 flex items-center gap-1.5">
						<span class="material-symbols-rounded text-[18px]">content_copy</span>
						<span>Copy text</span>
					</button>

					<button
						v-if="transfer.destination || store.settings.downloadPath"
						@click="openDestinationFolder"
						class="btn btn-tonal !h-10 !px-5 flex items-center gap-1.5">
						<span class="material-symbols-rounded text-[18px]">folder_open</span>
						<span>Open folder</span>
					</button>

					<button
						@click="dismissTransfer"
						class="btn btn-filled !h-10 !px-6 font-semibold">
						<span>Done</span>
					</button>
				</div>
			</div>

			<!-- State 3: Cancelled, Rejected, or Failed -->
			<div v-else class="flex flex-col items-center text-center py-2 animate-shake">
				<div class="w-14 h-14 rounded-full bg-m3-error/15 text-m3-error flex items-center justify-center mb-3">
					<span class="material-symbols-rounded text-[32px]">
						{{ transfer.state === 'REJECTED' ? 'block' : 'error' }}
					</span>
				</div>

				<h4 class="text-lg font-bold text-m3-on-surface mb-1">
					{{ transfer.state === 'REJECTED' ? 'Transfer declined' : transfer.state === 'CANCELLED' ? 'Transfer cancelled' : 'Transfer failed' }}
				</h4>

				<p class="text-xs text-m3-on-surface-variant max-w-sm mb-6 leading-relaxed">
					{{
						transfer.state === 'REJECTED'
							? `${transfer.peerName} declined the transfer request.`
							: transfer.state === 'CANCELLED'
							? 'The transfer was cancelled by the user.'
							: `Could not complete the transfer with ${transfer.peerName}. Possible causes: device went out of range, Wi-Fi disconnected, or timeout.`
					}}
				</p>

				<div class="flex items-center gap-3">
					<button
						v-if="transfer.direction === 'Outbound' && transfer.state === 'FAILED'"
						@click="retryOutbound"
						class="btn btn-filled !h-10 !px-5 flex items-center gap-1.5">
						<span class="material-symbols-rounded text-[18px]">replay</span>
						<span>Retry</span>
					</button>

					<button
						@click="dismissTransfer"
						class="btn btn-tonal !h-10 !px-6">
						<span>Close</span>
					</button>
				</div>
			</div>
		</div>
	</div>
</template>
