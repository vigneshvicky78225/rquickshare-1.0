<script setup lang="ts">
import { computed, onMounted, onUnmounted, watch } from 'vue';
import { useAppStore } from '../../vue_lib/stores/useAppStore';
import { formatBytes, formatSpeed, formatEta, getDeviceIcon, getFileIcon } from '../../vue_lib/formatters';
import { open as openUrl } from '@tauri-apps/plugin-shell';
import { writeText } from '@tauri-apps/plugin-clipboard-manager';
import { useToastStore } from '../../vue_lib/stores/useToastStore';
import { ToastType } from '../../vue_lib/types';
import { UiDialog, UiButton, UiBadge, UiIcon, UiProgress } from '../ui';

const store = useAppStore();
const toastStore = useToastStore();

// Auto-dismiss terminal transfer modal when an incoming consent request arrives
watch(() => store.incomingConsentRequest, (req) => {
	if (req && transfer.value && ['COMPLETED', 'FAILED', 'CANCELLED', 'REJECTED'].includes(transfer.value.state)) {
		dismissTransfer();
	}
});

// Look for active transfer, or recently finished/failed transfer
const transfer = computed(() => {
	const ongoing = store.activeTransferList.find((t) =>
		['CONNECTING', 'TRANSFERRING', 'PREPARING'].includes(t.state)
	);
	if (ongoing) return ongoing;

	return store.activeTransferList.find((t) =>
		['COMPLETED', 'FAILED', 'CANCELLED', 'REJECTED'].includes(t.state)
	);
});

const isOpen = computed(() => !!transfer.value);

const transferAnnouncement = computed(() => {
	if (!transfer.value) return '';
	switch (transfer.value.state) {
	case 'CONNECTING':
		return `Connecting securely to ${transfer.value.peerName}...`;
	case 'TRANSFERRING':
		return `Transferring files with ${transfer.value.peerName}: ${progressPercent.value}% complete.`;
	case 'COMPLETED':
		return `Transfer complete. ${transfer.value.files.length} file(s) transferred successfully.`;
	case 'CANCELLED':
		return 'Transfer cancelled.';
	case 'FAILED':
		return 'Transfer failed. Connection was lost or refused.';
	case 'REJECTED':
		return `Transfer declined by ${transfer.value.peerName}.`;
	default:
		return '';
	}
});

const progressPercent = computed(() => {
	if (!transfer.value || transfer.value.totalBytes === 0) return 0;
	const pct = (transfer.value.ackBytes / transfer.value.totalBytes) * 100;
	return Math.min(Math.max(Math.round(pct), 0), 100);
});

// Current file info
const currentFileDisplay = computed(() => {
	if (!transfer.value || transfer.value.files.length === 0) return null;
	const files = transfer.value.files;
	const idx = transfer.value.currentFileIndex ?? 0;
	const file = files[idx] || files[0];
	return {
		name: file.name,
		index: idx + 1,
		total: files.length,
	};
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
		} catch {
			toastStore.addToast('Failed to copy to clipboard', ToastType.Error);
		}
	}
}

function dismissTransfer() {
	if (transfer.value) {
		store.removeTransferFromActive(transfer.value.id);
	}
}

function handleCancelTransfer() {
	if (transfer.value) {
		store.cancelTransfer(transfer.value.id);
	}
}

function handleKeydown(event: KeyboardEvent) {
	if (
		event.key === 'Escape' &&
		transfer.value &&
		['CONNECTING', 'TRANSFERRING', 'PREPARING'].includes(transfer.value.state)
	) {
		event.preventDefault();
		handleCancelTransfer();
	}
}

onMounted(() => {
	window.addEventListener('keydown', handleKeydown);
});

onUnmounted(() => {
	window.removeEventListener('keydown', handleKeydown);
});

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
	<UiDialog
		v-if="transfer"
		:open="isOpen"
		:show-close-button="['COMPLETED', 'FAILED', 'CANCELLED', 'REJECTED'].includes(transfer.state)"
		@update:open="(val) => !val && dismissTransfer()"
		:title="transfer.direction === 'Outbound' ? `Sending to ${transfer.peerName}` : `Receiving from ${transfer.peerName}`"
		max-width="lg">
		<!-- Accessible live progress announcement for screen-readers -->
		<div role="status" aria-live="polite" class="sr-only">
			{{ transferAnnouncement }}
		</div>

		<div class="flex flex-col gap-4 py-1 select-none">
			<!-- Device-to-Device Visual Connection Flow -->
			<div class="flex items-center justify-between p-4 bg-m3-surface-container rounded-2xl border border-m3-outline-variant/25 relative overflow-hidden">
				<!-- Source Device Node -->
				<div class="flex flex-col items-center text-center w-28 shrink-0 relative">
					<div
						class="w-12 h-12 rounded-2xl bg-m3-surface text-m3-primary flex items-center justify-center shadow-xs mb-1.5 border border-m3-outline-variant/20 relative"
						:class="{ 'connection-pulse': transfer.state === 'CONNECTING' }">
						<UiIcon
							:name="transfer.direction === 'Outbound' ? 'computer' : getDeviceIcon(transfer.peerType)"
							size="lg" />
					</div>
					<span class="text-xs font-semibold text-m3-on-surface truncate w-full" :title="transfer.direction === 'Outbound' ? store.settings.deviceName : transfer.peerName">
						{{ transfer.direction === 'Outbound' ? store.settings.deviceName : transfer.peerName }}
					</span>
					<span class="text-[10px] text-m3-on-surface-variant leading-none mt-0.5">
						{{ transfer.direction === 'Outbound' ? 'This Device' : 'Remote Peer' }}
					</span>
				</div>

				<!-- Bridge / Directional Data-Flow Stream -->
				<div class="flex-1 flex flex-col items-center justify-center px-4 relative">
					<!-- Direction Pill Badge -->
					<UiBadge
						:status="['CONNECTING', 'TRANSFERRING'].includes(transfer.state) ? 'info' : transfer.state === 'COMPLETED' ? 'success' : 'error'"
						variant="pill"
						size="sm"
						:pulse="['CONNECTING', 'TRANSFERRING'].includes(transfer.state)"
						class="mb-2.5">
						{{ transfer.direction === 'Outbound' ? 'Outbound Stream' : 'Inbound Stream' }}
					</UiBadge>

					<!-- Particle Track -->
					<div class="w-full h-2 bg-m3-surface-container-highest/80 rounded-full relative overflow-hidden flex items-center">
						<!-- Active GPU Stream Particles -->
						<div
							v-if="transfer.state === 'TRANSFERRING'"
							class="flow-track w-full h-full relative"
							:class="{ 'flow-reverse': transfer.direction === 'Inbound' }">
							<div class="particle particle-1" />
							<div class="particle particle-2" />
							<div class="particle particle-3" />
						</div>

						<!-- Connecting Handshake Pulse -->
						<div
							v-else-if="transfer.state === 'CONNECTING'"
							class="w-12 h-full bg-m3-primary/60 rounded-full animate-handshake" />

						<!-- Completed Bridge -->
						<div
							v-else-if="transfer.state === 'COMPLETED'"
							class="w-full h-full bg-m3-success rounded-full" />

						<!-- Error Bridge -->
						<div
							v-else
							class="w-full h-full bg-m3-error/40 rounded-full" />
					</div>
				</div>

				<!-- Destination Device Node -->
				<div class="flex flex-col items-center text-center w-28 shrink-0 relative">
					<div
						class="w-12 h-12 rounded-2xl bg-m3-surface text-m3-primary flex items-center justify-center shadow-xs mb-1.5 border border-m3-outline-variant/20 relative"
						:class="{ 'connection-pulse': transfer.state === 'CONNECTING' }">
						<UiIcon
							:name="transfer.direction === 'Outbound' ? getDeviceIcon(transfer.peerType) : 'computer'"
							size="lg" />
					</div>
					<span class="text-xs font-semibold text-m3-on-surface truncate w-full" :title="transfer.direction === 'Outbound' ? transfer.peerName : store.settings.deviceName">
						{{ transfer.direction === 'Outbound' ? transfer.peerName : store.settings.deviceName }}
					</span>
					<span class="text-[10px] text-m3-on-surface-variant leading-none mt-0.5">
						{{ transfer.direction === 'Outbound' ? 'Recipient' : 'This Device' }}
					</span>
				</div>
			</div>

			<!-- State 1: Active Transfer / Handshake -->
			<div
				v-if="['CONNECTING', 'TRANSFERRING', 'PREPARING'].includes(transfer.state)"
				class="flex flex-col gap-2.5">
				<!-- Header Row: Title & Percentage -->
				<div class="flex items-center justify-between">
					<span class="text-sm font-semibold text-m3-on-surface">
						{{ transfer.state === 'CONNECTING' ? 'Securing UKEY2 connection...' : 'Transferring payload...' }}
					</span>
					<span
						v-if="transfer.state === 'TRANSFERRING'"
						class="text-sm font-bold font-mono text-m3-primary">
						{{ progressPercent }}%
					</span>
				</div>

				<!-- Determinate or Indeterminate Progress Bar -->
				<UiProgress
					v-if="transfer.state === 'TRANSFERRING'"
					:value="progressPercent"
					:max="100"
					variant="primary"
					size="md" />
				<UiProgress
					v-else
					:indeterminate="true"
					variant="primary"
					size="md" />

				<!-- Real Metrics: Transferred Bytes, Speed & ETA -->
				<div class="flex items-center justify-between text-xs text-m3-on-surface-variant">
					<span class="font-medium text-m3-on-surface">
						{{ formatBytes(transfer.ackBytes) }}
						<span class="text-m3-on-surface-variant/70 font-normal">/ {{ formatBytes(transfer.totalBytes) }}</span>
					</span>

					<div class="flex items-center gap-2">
						<!-- Real Speed if available -->
						<span v-if="transfer.speedBytesPerSec > 0" class="font-semibold text-m3-on-surface">
							{{ formatSpeed(transfer.speedBytesPerSec) }}
						</span>
						<!-- Real ETA if reliable -->
						<span v-if="transfer.etaSeconds && transfer.speedBytesPerSec > 0" class="text-m3-on-surface-variant/80">
							· {{ formatEta(transfer.etaSeconds) }}
						</span>
					</div>
				</div>

				<!-- Active Current File Transition -->
				<div
					v-if="currentFileDisplay"
					class="mt-1 p-2.5 rounded-xl bg-m3-surface-container-low border border-m3-outline-variant/20 flex items-center justify-between overflow-hidden">
					<Transition name="file-slide" mode="out-in">
						<div
							:key="currentFileDisplay.name"
							class="flex items-center gap-2.5 min-w-0 flex-1">
							<div class="w-7 h-7 rounded-lg bg-m3-surface flex items-center justify-center shrink-0 text-m3-primary border border-m3-outline-variant/15">
								<UiIcon :name="getFileIcon(currentFileDisplay.name)" size="xs" />
							</div>
							<p class="text-xs font-medium text-m3-on-surface truncate flex-1" :title="currentFileDisplay.name">
								{{ currentFileDisplay.name }}
							</p>
						</div>
					</Transition>

					<span
						v-if="currentFileDisplay.total > 1"
						class="text-[11px] font-semibold text-m3-on-surface-variant shrink-0 pl-2">
						{{ currentFileDisplay.index }} / {{ currentFileDisplay.total }}
					</span>
				</div>
			</div>

			<!-- State 2: Completed -->
			<div
				v-else-if="transfer.state === 'COMPLETED'"
				class="flex flex-col items-center text-center py-2">
				<div class="w-14 h-14 rounded-2xl bg-m3-success-container text-m3-on-success-container flex items-center justify-center mb-3 animate-pop shadow-xs">
					<UiIcon name="check_circle" size="xl" />
				</div>
				<h4 class="text-base font-bold text-m3-on-surface">
					Transfer Complete
				</h4>
				<p class="text-xs text-m3-on-surface-variant mt-0.5">
					Successfully transferred {{ transfer.files.length }} {{ transfer.files.length === 1 ? 'file' : 'files' }} ({{ formatBytes(transfer.totalBytes) }})
				</p>

				<!-- Text Payload Preview if text was transferred -->
				<div
					v-if="transfer.textPayload"
					class="mt-3 p-3 rounded-xl bg-m3-surface-container border border-m3-outline-variant/20 text-xs font-mono text-left w-full flex items-center justify-between gap-2">
					<span class="truncate flex-1">{{ transfer.textPayload }}</span>
					<UiButton
						variant="ghost"
						size="sm"
						icon="content_copy"
						@click="copyTextPayload">
						Copy
					</UiButton>
				</div>
			</div>

			<!-- State 3: Failed / Cancelled / Rejected -->
			<div
				v-else-if="['FAILED', 'CANCELLED', 'REJECTED'].includes(transfer.state)"
				class="flex flex-col items-center text-center py-2 animate-shake">
				<div class="w-14 h-14 rounded-2xl bg-m3-error-container text-m3-on-error-container flex items-center justify-center mb-3 shadow-xs">
					<UiIcon
						:name="transfer.state === 'CANCELLED' ? 'cancel' : 'error'"
						size="xl" />
				</div>
				<h4 class="text-base font-bold text-m3-on-surface">
					{{ transfer.state === 'CANCELLED' ? 'Transfer Cancelled' : transfer.state === 'REJECTED' ? 'Transfer Declined' : 'Transfer Failed' }}
				</h4>
				<p class="text-xs text-m3-on-surface-variant max-w-sm mt-0.5">
					{{ transfer.state === 'CANCELLED' ? 'The file transfer was cancelled by user request.' : transfer.state === 'REJECTED' ? `${transfer.peerName} declined the transfer request.` : 'Could not complete transfer. The connection was refused or lost.' }}
				</p>
			</div>
		</div>

		<!-- Footer Actions -->
		<template #footer>
			<!-- In Progress: Cancel Transfer Action -->
			<template v-if="['CONNECTING', 'TRANSFERRING', 'PREPARING'].includes(transfer.state)">
				<UiButton
					variant="ghost"
					size="sm"
					class="text-m3-error hover:bg-m3-error/10"
					@click="handleCancelTransfer">
					Cancel Transfer
				</UiButton>
			</template>

			<!-- Completed: Open Folder & Dismiss -->
			<template v-else-if="transfer.state === 'COMPLETED'">
				<UiButton
					v-if="transfer.direction === 'Inbound'"
					variant="primary"
					size="sm"
					icon="folder_open"
					@click="openDestinationFolder">
					Open Folder
				</UiButton>
				<UiButton
					variant="ghost"
					size="sm"
					@click="dismissTransfer">
					Done
				</UiButton>
			</template>

			<!-- Terminal Error: Retry & Dismiss -->
			<template v-else>
				<UiButton
					v-if="transfer.direction === 'Outbound'"
					variant="primary"
					size="sm"
					icon="refresh"
					@click="retryOutbound">
					Retry
				</UiButton>
				<UiButton
					variant="ghost"
					size="sm"
					@click="dismissTransfer">
					Dismiss
				</UiButton>
			</template>
		</template>
	</UiDialog>
</template>

<style scoped>
/* GPU-accelerated stream particle flow (transform/opacity only) */
.flow-track {
	position: absolute;
	inset: 0;
}

.particle {
	position: absolute;
	top: 0;
	bottom: 0;
	width: 24px;
	border-radius: 9999px;
	background-color: var(--m3-primary);
	will-change: transform, opacity;
	animation: particleStream 1.6s cubic-bezier(0.4, 0, 0.6, 1) infinite;
}

.particle-1 {
	animation-delay: 0s;
}
.particle-2 {
	animation-delay: 0.53s;
}
.particle-3 {
	animation-delay: 1.06s;
}

.flow-reverse .particle {
	animation-direction: reverse;
}

@keyframes particleStream {
	0% {
		transform: translateX(-24px);
		opacity: 0;
	}
	20% {
		opacity: 0.85;
	}
	80% {
		opacity: 0.85;
	}
	100% {
		transform: translateX(200px);
		opacity: 0;
	}
}

/* Handshake connection pulse */
@keyframes handshakePulse {
	0%, 100% {
		transform: scale(0.97);
		opacity: 0.5;
	}
	50% {
		transform: scale(1.03);
		opacity: 1;
	}
}
.animate-handshake {
	animation: handshakePulse 1.2s ease-in-out infinite;
}

/* Connection node ring pulse */
.connection-pulse::after {
	content: '';
	position: absolute;
	inset: -4px;
	border-radius: 1rem;
	border: 2px solid var(--m3-primary);
	opacity: 0;
	animation: nodePulse 2s cubic-bezier(0.2, 0.8, 0.4, 1) infinite;
}

@keyframes nodePulse {
	0% {
		transform: scale(0.95);
		opacity: 0.8;
	}
	100% {
		transform: scale(1.25);
		opacity: 0;
	}
}

/* File transition animations */
.file-slide-enter-active,
.file-slide-leave-active {
	transition: opacity 150ms ease, transform 150ms ease;
}

.file-slide-enter-from {
	opacity: 0;
	transform: translateY(4px);
}

.file-slide-leave-to {
	opacity: 0;
	transform: translateY(-4px);
}

/* Spring pop for completion checkmark */
@keyframes popSpring {
	0% {
		transform: scale(0.7);
		opacity: 0;
	}
	70% {
		transform: scale(1.08);
		opacity: 1;
	}
	100% {
		transform: scale(1);
		opacity: 1;
	}
}
.animate-pop {
	animation: popSpring 350ms cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
}

/* Subtle error shake (GPU transform only) */
@keyframes errorShake {
	0%, 100% {
		transform: translateX(0);
	}
	20%, 60% {
		transform: translateX(-4px);
	}
	40%, 80% {
		transform: translateX(4px);
	}
}
.animate-shake {
	animation: errorShake 300ms ease-in-out;
}

/* Reduced Motion Mode Support */
@media (prefers-reduced-motion: reduce) {
	.particle,
	.animate-handshake,
	.connection-pulse::after,
	.animate-pop,
	.animate-shake {
		animation: none !important;
	}
	.file-slide-enter-active,
	.file-slide-leave-active {
		transition: none !important;
	}
}

html.reduce-motion .particle,
html.reduce-motion .animate-handshake,
html.reduce-motion .connection-pulse::after,
html.reduce-motion .animate-pop,
html.reduce-motion .animate-shake {
	animation: none !important;
}

html.reduce-motion .file-slide-enter-active,
html.reduce-motion .file-slide-leave-active {
	transition: none !important;
}
</style>
