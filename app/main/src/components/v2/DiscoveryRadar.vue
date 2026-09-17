<script setup lang="ts">
import { computed } from 'vue';
import { useAppStore } from '../../vue_lib/stores/useAppStore';
import DeviceCard from './DeviceCard.vue';
import { UiIcon, UiBadge, UiButton, UiCard } from '../ui';

const store = useAppStore();

const discoveryAnnouncement = computed(() => {
	if (store.lastError) {
		return `Error: ${store.lastError.title}. ${store.lastError.message}`;
	}
	if (store.devices.length > 0) {
		return `${store.devices.length} nearby Quick Share device${store.devices.length === 1 ? '' : 's'} available.`;
	}
	if (store.discoveryRunning) {
		return 'Searching for nearby Quick Share devices...';
	}
	return 'No nearby devices found.';
});

async function refreshDiscovery() {
	await store.stopDiscovery();
	setTimeout(() => {
		store.startDiscovery();
	}, 250);
}

function handleDismissError() {
	store.lastError = null;
}

function handleRecoveryAction() {
	const err = store.lastError;
	if (!err) return;

	if (err.recoveryAction === 'RETRY' || err.recoveryAction === 'SEARCH_AGAIN') {
		store.lastError = null;
		refreshDiscovery();
	} else if (err.recoveryAction === 'CHANGE_SETTINGS') {
		store.lastError = null;
		store.activeTab = 'settings';
	} else if (err.recoveryAction === 'CHECK_FIREWALL') {
		store.lastError = null;
		store.activeTab = 'diagnostics';
	} else {
		store.lastError = null;
	}
}
</script>

<template>
	<div class="flex flex-col h-full w-full select-none">
		<!-- Accessible live status for assistive tech -->
		<div role="status" aria-live="polite" class="sr-only">
			{{ discoveryAnnouncement }}
		</div>

		<!-- Section Header -->
		<div class="flex items-center justify-between mb-3 px-1 shrink-0">
			<div class="flex items-center gap-2">
				<h3 class="font-semibold text-sm text-m3-on-surface tracking-tight">
					Nearby devices
				</h3>
				<UiBadge
					v-if="store.devices.length > 0"
					status="info"
					variant="pill"
					size="sm">
					{{ store.devices.length }}
				</UiBadge>
				<UiBadge
					v-else-if="store.discoveryRunning"
					status="info"
					variant="subtle"
					:pulse="true"
					size="sm">
					Scanning
				</UiBadge>
			</div>

			<!-- Scan Again / Refresh Action -->
			<UiButton
				variant="ghost"
				size="sm"
				icon="refresh"
				:loading="store.discoveryRunning && store.devices.length === 0"
				@click="refreshDiscovery"
				:aria-label="store.discoveryRunning ? 'Scanning for nearby devices...' : 'Scan for nearby devices'"
				title="Scan for nearby devices" />
		</div>

		<!-- Contextual Error Banner if lastError is present -->
		<div
			v-if="store.lastError"
			role="alert"
			aria-live="assertive"
			class="mb-3 p-3 rounded-2xl bg-m3-error-container text-m3-on-error-container border border-m3-error/20 flex flex-col gap-2 shrink-0 animate-shake">
			<div class="flex items-start justify-between gap-2">
				<div class="flex items-start gap-2">
					<UiIcon name="error" size="sm" class="text-m3-error mt-0.5" />
					<div>
						<h4 class="text-xs font-semibold leading-tight">
							{{ store.lastError.title }}
						</h4>
						<p class="text-[11px] leading-relaxed mt-0.5 opacity-90">
							{{ store.lastError.message }}
						</p>
					</div>
				</div>
				<button
					type="button"
					@click="handleDismissError"
					class="text-m3-on-error-container/70 hover:text-m3-on-error-container p-0.5 rounded cursor-pointer"
					title="Dismiss">
					<UiIcon name="close" size="xs" />
				</button>
			</div>

			<div class="flex items-center justify-end gap-2 pt-1 border-t border-m3-error/15">
				<UiButton
					variant="ghost"
					size="sm"
					class="!h-6 !text-[11px] !px-2"
					@click="handleDismissError">
					Dismiss
				</UiButton>
				<UiButton
					v-if="store.lastError.recoveryAction !== 'DISMISS'"
					variant="primary"
					size="sm"
					class="!h-6 !text-[11px] !px-2.5 !bg-m3-error !text-m3-on-error"
					@click="handleRecoveryAction">
					{{ store.lastError.recoveryAction === 'CHECK_FIREWALL' ? 'Check Firewall' : store.lastError.recoveryAction === 'CHANGE_SETTINGS' ? 'Settings' : 'Retry' }}
				</UiButton>
			</div>
		</div>

		<!-- List of Discovered Devices with FLIP Layout Transitions -->
		<div
			v-if="store.devices.length > 0"
			class="flex-1 overflow-y-auto pr-1 relative">
			<TransitionGroup
				name="device-list"
				tag="div"
				class="space-y-2 relative">
				<DeviceCard
					v-for="device in store.devices"
					:key="device.id"
					:device="device" />
			</TransitionGroup>
		</div>

		<!-- Zero Devices Found / Searching State -->
		<UiCard
			v-else
			variant="default"
			padding="md"
			class="flex-1 flex flex-col items-center justify-center text-center relative overflow-hidden bg-m3-surface-container-low/50">
			<!-- Animated Discovery Radar Rings -->
			<div class="relative w-24 h-24 flex items-center justify-center mb-4" aria-hidden="true">
				<div class="radar-ring w-16 h-16" />
				<div class="radar-ring w-16 h-16" />
				<div class="radar-ring w-16 h-16" />
				<div class="w-12 h-12 rounded-2xl bg-m3-primary/15 text-m3-primary flex items-center justify-center shadow-xs z-10">
					<UiIcon name="radar" size="md" class="animate-pulse" />
				</div>
			</div>

			<h4 class="text-sm font-semibold text-m3-on-surface mb-1 tracking-tight">
				Searching for nearby devices
			</h4>

			<p class="text-xs text-m3-on-surface-variant max-w-xs leading-relaxed mb-4">
				Make sure the device you want to share with has Quick Share turned on and is unlocked.
			</p>

			<!-- Quick Checklist Hints -->
			<div class="w-full max-w-xs text-left bg-m3-surface rounded-xl p-3 text-[11px] text-m3-on-surface-variant space-y-2 border border-m3-outline-variant/20 mb-4">
				<div class="flex items-center gap-2">
					<UiIcon name="wifi" size="xs" class="text-m3-primary" />
					<span>Both devices on the same Wi-Fi network</span>
				</div>
				<div class="flex items-center gap-2">
					<UiIcon name="visibility" size="xs" class="text-m3-primary" />
					<span>Receiver visibility set to "Everyone"</span>
				</div>
				<div class="flex items-center gap-2">
					<UiIcon name="bluetooth" size="xs" class="text-m3-primary" />
					<span>Bluetooth enabled for nearby detection</span>
				</div>
			</div>

			<UiButton
				variant="secondary"
				size="sm"
				icon="refresh"
				@click="refreshDiscovery">
				Scan again
			</UiButton>
		</UiCard>
	</div>
</template>

<style scoped>
/* Vue TransitionGroup FLIP layout animations for device appearance and disappearance */
.device-list-move,
.device-list-enter-active,
.device-list-leave-active {
	transition: all 200ms cubic-bezier(0.16, 1, 0.3, 1);
}

.device-list-enter-from {
	opacity: 0;
	transform: translateY(8px) scale(0.98);
}

.device-list-leave-to {
	opacity: 0;
	transform: translateY(-8px) scale(0.98);
}

.device-list-leave-active {
	position: absolute;
	width: 100%;
}

@media (prefers-reduced-motion: reduce) {
	.device-list-move,
	.device-list-enter-active,
	.device-list-leave-active {
		transition: none !important;
	}
}

html.reduce-motion .device-list-move,
html.reduce-motion .device-list-enter-active,
html.reduce-motion .device-list-leave-active {
	transition: none !important;
}
</style>
