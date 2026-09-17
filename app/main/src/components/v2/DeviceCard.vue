<script setup lang="ts">
import { PropType } from 'vue';
import { Device } from '../../vue_lib/types';
import { getDeviceIcon } from '../../vue_lib/formatters';
import { useAppStore } from '../../vue_lib/stores/useAppStore';

const props = defineProps({
	device: {
		type: Object as PropType<Device>,
		required: true,
	},
});

const store = useAppStore();

function handleClick() {
	if (store.selectedFiles.length > 0) {
		store.sendFilesToDevice(props.device);
	} else {
		// Prompt to select files or highlight device
		store.targetDevice = props.device;
		store.openFilePicker();
	}
}
</script>

<template>
	<div
		@click="handleClick"
		class="animate-device-appear relative flex items-center justify-between p-4 rounded-2xl bg-m3-surface border border-m3-outline-variant/30 hover:border-m3-primary/60 hover:bg-m3-surface-container-high/70 hover:shadow-md cursor-pointer transition-all duration-200 group active:scale-[0.99] select-none">
		<!-- Left: Device Icon & Info -->
		<div class="flex items-center gap-3.5 min-w-0 flex-1">
			<div
				class="w-12 h-12 rounded-2xl bg-m3-surface-container-high group-hover:bg-m3-primary/10 text-m3-primary flex items-center justify-center transition-colors duration-200 shrink-0">
				<span class="material-symbols-rounded text-[26px]">
					{{ getDeviceIcon(device.deviceType) }}
				</span>
			</div>

			<div class="min-w-0 flex-1">
				<h4 class="font-semibold text-sm text-m3-on-surface truncate group-hover:text-m3-primary transition-colors">
					{{ device.name }}
				</h4>
				<div class="flex items-center gap-1.5 mt-0.5">
					<span class="w-1.5 h-1.5 rounded-full bg-green-500 shrink-0" />
					<span class="text-xs text-m3-on-surface-variant capitalize">
						{{ device.deviceType }} · Available
					</span>
				</div>
			</div>
		</div>

		<!-- Right: Action Badge -->
		<div class="shrink-0 pl-2">
			<button
				v-if="store.selectedFiles.length > 0"
				class="btn btn-filled !h-8 !px-3 !text-xs font-semibold flex items-center gap-1 shadow-sm group-hover:scale-105 transition-transform"
				title="Send selected files to this device">
				<span class="material-symbols-rounded text-[16px]">send</span>
				<span>Send</span>
			</button>
			<div
				v-else
				class="w-8 h-8 rounded-full flex items-center justify-center text-m3-on-surface-variant group-hover:text-m3-primary group-hover:translate-x-0.5 transition-all">
				<span class="material-symbols-rounded text-[20px]">chevron_right</span>
			</div>
		</div>
	</div>
</template>
