<script setup lang="ts">
import { PropType, computed } from 'vue';
import { Device } from '../../vue_lib/types';
import { getDeviceIcon } from '../../vue_lib/formatters';
import { useAppStore } from '../../vue_lib/stores/useAppStore';
import { UiIcon, UiBadge, UiButton } from '../ui';

const props = defineProps({
	device: {
		type: Object as PropType<Device>,
		required: true,
	},
});

const store = useAppStore();

const isSelected = computed(() => store.targetDevice?.id === props.device.id);

const statusBadge = computed(() => {
	switch (props.device.state) {
	case 'AVAILABLE':
		return { status: 'success' as const, label: 'Available', pulse: true };
	case 'CONNECTING':
		return { status: 'info' as const, label: 'Connecting...', pulse: true };
	case 'CONNECTED':
		return { status: 'success' as const, label: 'Connected', pulse: false };
	case 'UNAVAILABLE':
		return { status: 'neutral' as const, label: 'Offline', pulse: false };
	case 'ERROR':
		return { status: 'error' as const, label: 'Failed', pulse: false };
	default:
		return { status: 'success' as const, label: 'Available', pulse: true };
	}
});

const accessibleLabel = computed(() => {
	if (props.device.state === 'UNAVAILABLE') {
		return `Device ${props.device.name}, type ${props.device.deviceType}, status Offline. Device is currently unreachable.`;
	}
	if (store.selectedFiles.length > 0) {
		return `Device ${props.device.name}, type ${props.device.deviceType}, status ${statusBadge.value.label}. Press Enter to send ${store.selectedFiles.length} staged file(s).`;
	}
	return `Device ${props.device.name}, type ${props.device.deviceType}, status ${statusBadge.value.label}. Press Enter to select files to send to this device.`;
});

function handleCardClick() {
	if (props.device.state === 'UNAVAILABLE') return;

	if (store.selectedFiles.length > 0) {
		store.promptSendConfirmation(props.device);
	} else {
		// Set target device and trigger file picker
		store.targetDevice = props.device;
		store.openFilePicker(false);
	}
}
</script>

<template>
	<div
		tabindex="0"
		role="button"
		:aria-disabled="device.state === 'UNAVAILABLE'"
		:aria-label="accessibleLabel"
		@click="handleCardClick"
		@keydown.enter.space.prevent="handleCardClick"
		class="relative flex items-center justify-between p-3.5 rounded-2xl bg-m3-surface border transition-all duration-150 cursor-pointer select-none group focus-visible:ring-2 focus-visible:ring-m3-primary focus-visible:ring-offset-2 focus-visible:outline-none"
		:class="[
			isSelected
				? 'border-m3-primary bg-m3-primary/5 shadow-sm ring-1 ring-m3-primary/40'
				: 'border-m3-outline-variant/30 hover:border-m3-primary/50 hover:bg-m3-surface-container-high/60 active:scale-[0.99]',
			device.state === 'UNAVAILABLE' ? 'opacity-50 cursor-not-allowed' : ''
		]">
		<!-- Left: Device Icon & Information -->
		<div class="flex items-center gap-3 min-w-0 flex-1">
			<!-- Device Type Icon Container -->
			<div
				class="w-11 h-11 rounded-xl flex items-center justify-center transition-colors duration-150 shrink-0"
				:class="[
					isSelected
						? 'bg-m3-primary text-m3-on-primary shadow-xs'
						: 'bg-m3-surface-container-high group-hover:bg-m3-primary/10 text-m3-primary'
				]">
				<UiIcon
					:name="getDeviceIcon(device.deviceType)"
					size="md" />
			</div>

			<!-- Name, Type, and Status Badge -->
			<div class="min-w-0 flex-1 pr-2">
				<h4 class="font-semibold text-sm text-m3-on-surface truncate group-hover:text-m3-primary transition-colors">
					{{ device.name }}
				</h4>
				<div class="flex items-center gap-2 mt-1">
					<span class="text-xs text-m3-on-surface-variant capitalize leading-none">
						{{ device.deviceType }}
					</span>
					<span class="text-m3-outline-variant text-[10px]">·</span>
					<UiBadge
						:status="statusBadge.status"
						variant="subtle"
						:pulse="statusBadge.pulse"
						size="sm"
						class="!h-5 !px-2 !text-[10px]">
						{{ statusBadge.label }}
					</UiBadge>
				</div>
			</div>
		</div>

		<!-- Right: Action Button or Chevron -->
		<div class="shrink-0 pl-1">
			<!-- If files are staged, show prominent Send button -->
			<UiButton
				v-if="store.selectedFiles.length > 0 && device.state !== 'UNAVAILABLE'"
				variant="primary"
				size="sm"
				icon="send"
				:loading="device.state === 'CONNECTING'"
				@click.stop="handleCardClick">
				Send
			</UiButton>

			<!-- Otherwise, show subtle action affordance -->
			<div
				v-else
				class="w-8 h-8 rounded-full flex items-center justify-center text-m3-on-surface-variant group-hover:text-m3-primary group-hover:translate-x-0.5 transition-all">
				<UiIcon name="chevron_right" size="sm" />
			</div>
		</div>
	</div>
</template>
