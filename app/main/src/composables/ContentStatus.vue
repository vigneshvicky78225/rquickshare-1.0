<script setup lang="ts">
import { OutboundPayload } from '@martichou/core_lib/bindings/OutboundPayload';
import { TauriVM } from '../vue_lib/helper/ParamsHelper';
import { PropType } from 'vue';

const props = defineProps({
	vm: {
		type: Object as PropType<TauriVM>,
		required: true
	}
});

const emits = defineEmits(['outboundPayload', 'discoveryRunning']);

function openFilePicker() {
	props.vm.dialogOpen({
		title: "Select a file to send",
		directory: false,
		multiple: true,
	}).then(async (el) => {
		let elem;
		if (el === null) {
			return;
		}

		if (el instanceof Array) {
			if (el.length > 0 && Object.hasOwn(el[0], 'path')) {
				elem = el.map((e) => e.path);
			} else {
				elem = el;
			}
		} else {
			elem = [el];
		}

		emits('outboundPayload', {
			Files: elem
		} as OutboundPayload);
		if (!props.vm.discoveryRunning) await props.vm.invoke('start_discovery');
		emits('discoveryRunning');
	})
}
</script>

<template>
	<h3 class="mb-4 font-medium text-xl text-m3-on-surface">
		<span v-if="props.vm.displayedIsEmpty">Ready to receive{{ props.vm.outboundPayload != undefined ? ' / send' : '' }}</span>
		<span v-else>Nearby devices</span>
	</h3>

	<div v-if="props.vm.displayedIsEmpty && props.vm.endpointsInfo.length === 0" class="m-auto status-indicator status-indicator--success status-indicator--xl opacity-50">
		<div class="circle circle--animated circle-main" />
		<div class="circle circle--animated circle-secondary" />
		<div class="circle circle--animated circle-tertiary" />
	</div>

	<div
		v-if="props.vm.displayedIsEmpty && props.vm.outboundPayload === undefined" class="w-full border-2 border-dashed
        rounded-[28px] p-6 flex flex-col justify-center items-center transition-all mt-auto border-m3-outline-variant text-m3-on-surface-variant"
		:class="{'!border-m3-primary bg-m3-primary-container !text-m3-on-primary-container scale-[1.02]': props.vm.isDragHovering}">
		<span class="material-symbols-rounded text-[44px] mb-3 transition-transform" :class="{'scale-110': props.vm.isDragHovering}">upload</span>
		<h4 class="mt-2 font-medium text-lg">
			Drop files to send
		</h4>
		<div class="btn btn-tonal mt-4" @click="openFilePicker()">
			<span class="material-symbols-rounded text-[20px]">add</span>
			<span>Select files</span>
		</div>
	</div>
</template>