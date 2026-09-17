<script setup lang="ts">
import { PropType } from 'vue';
import { TauriVM } from '../vue_lib/helper/ParamsHelper';

defineProps({
	vm: {
		type: Object as PropType<TauriVM>,
		required: true
	},
	openUrl: {
		type: Function as PropType<(url: string) => void>,
		required: true
	}
});

const emit = defineEmits(['openSettings']);
</script>

<template>
	<div class="flex flex-row justify-between items-center px-8 py-6 bg-m3-surface text-m3-on-surface">
		<!-- Header, Pc name left and options right -->
		<div>
			<h4 class="text-[13px] tracking-wide font-medium text-m3-on-surface-variant uppercase mb-0.5">
				Device name
			</h4>
			<h2 class="text-3xl font-normal tracking-tight">
				{{ vm.hostname }}
			</h2>
		</div>
		<div class="flex justify-center items-center gap-4">
			<div
				class="flex items-center gap-2 text-sm transition-all"
				:class="{'btn btn-tonal': vm.new_version, 'text-m3-on-surface-variant font-medium': !vm.new_version}"
				@click="vm.new_version && openUrl('https://github.com/Martichou/rquickshare/releases/latest')">
				<span v-if="vm.new_version">Update available</span>
				<p>v{{ vm.version }}</p>
				<p v-if="vm.new_version" class="text-lg">
					→
				</p>
				<p v-if="vm.new_version">
					v{{ vm.new_version }}
				</p>
			</div>
			<div class="btn btn-text !px-0 w-12 h-12 rounded-full flex items-center justify-center text-m3-on-surface-variant hover:text-m3-on-surface" @click="emit('openSettings')">
				<span class="material-symbols-rounded text-[26px]">settings</span>
			</div>
		</div>
	</div>
</template>