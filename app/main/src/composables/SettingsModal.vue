<script setup lang="ts">
import { utils } from '../vue_lib';
import { PropType } from 'vue';
import { TauriVM } from '../vue_lib/helper/ParamsHelper';

const props = defineProps({
	vm: {
		type: Object as PropType<TauriVM>,
		required: true
	}
});

const emit = defineEmits(['close']);

function openDownloadPicker() {
	props.vm.dialogOpen({
		title: "Select the destination for files",
		directory: true,
		multiple: false,
	}).then(async (el) => {
		if (el === null) {
			return;
		}

		await utils.setDownloadPath(props.vm, el as string);
	});
}
</script>

<template>
	<div v-if="vm.settingsOpen" class="absolute z-10 w-full h-full flex justify-center items-center bg-m3-on-surface/30 backdrop-blur-sm transition-all duration-300 ease-out">
		<div class="bg-m3-surface-container-high rounded-[28px] shadow-m3-3 p-8 w-[28rem] text-m3-on-surface transform transition-all duration-300 ease-out">
			<div class="flex flex-row justify-between items-center mb-6">
				<h3 class="font-normal text-2xl tracking-tight">
					Settings
				</h3>
				<div class="btn btn-text !px-0 w-12 h-12 rounded-full flex items-center justify-center text-m3-on-surface-variant hover:text-m3-on-surface" @click="emit('close')">
					<span class="material-symbols-rounded text-[24px]">close</span>
				</div>
			</div>
			<div class="flex flex-col gap-2">
				<div class="form-control hover:bg-m3-surface-variant transition-colors duration-300 ease-out rounded-xl p-3 cursor-pointer" @click="utils.setAutoStart(vm, !vm.autostart)">
					<label class="cursor-pointer flex flex-row justify-between items-center pointer-events-none">
						<span class="label-text text-base">Start on boot</span>
						<input type="checkbox" :checked="vm.autostart" class="checkbox focus:outline-none pointer-events-auto">
					</label>
				</div>
				<div class="form-control hover:bg-m3-surface-variant transition-colors duration-300 ease-out rounded-xl p-3 cursor-pointer" @click="utils.setRealClose(vm, !vm.realclose)">
					<label class="cursor-pointer flex flex-row justify-between items-center pointer-events-none">
						<span class="label-text text-base">Keep running on close</span>
						<input type="checkbox" :checked="!vm.realclose" class="checkbox focus:outline-none pointer-events-auto">
					</label>
				</div>
				<div class="form-control hover:bg-m3-surface-variant transition-colors duration-300 ease-out rounded-xl p-3 cursor-pointer" @click="utils.setStartMinimized(vm, !vm.startminimized)">
					<label class="cursor-pointer flex flex-row justify-between items-center pointer-events-none">
						<span class="label-text text-base">Start minimized</span>
						<input type="checkbox" :checked="vm.startminimized" class="checkbox focus:outline-none pointer-events-auto">
					</label>
				</div>
				<div class="form-control hover:bg-m3-surface-variant transition-colors duration-300 ease-out rounded-xl p-3 cursor-pointer" @click="openDownloadPicker()">
					<label class="cursor-pointer flex flex-col items-start pointer-events-none">
						<span class="label-text text-base">Change download folder</span>
						<span class="overflow-hidden whitespace-nowrap text-ellipsis text-sm text-m3-on-surface-variant mt-1 w-full max-w-[22rem]">
							> {{ vm.downloadPath ?? 'OS User\'s download folder' }}
						</span>
					</label>
				</div>
				<div class="form-control rounded-xl p-3">
					<label class="flex flex-col items-start gap-2">
						<span class="label-text text-base">Theme</span>
						<select :value="vm.theme" @change="(e) => utils.setTheme(vm, (e.target as HTMLSelectElement).value)" class="w-full bg-m3-surface-variant text-m3-on-surface-variant focus:outline-none focus:ring-2 focus:ring-m3-primary rounded-lg p-2 transition-shadow">
							<option value="System">System</option>
							<option value="Light">Light</option>
							<option value="Dark">Dark</option>
						</select>
					</label>
				</div>
				<div class="form-control rounded-xl p-3">
					<label class="flex flex-col items-start gap-2">
						<span class="label-text text-base">Device Name</span>
						<input
							type="text" :value="vm.deviceName" @blur="(e) => utils.setDeviceName(vm, (e.target as HTMLInputElement).value)" class="w-full bg-m3-surface-variant text-m3-on-surface-variant focus:outline-none focus:ring-2 focus:ring-m3-primary rounded-lg p-2 transition-shadow placeholder-m3-on-surface-variant/50"
							placeholder="Enter device name">
					</label>
				</div>
			</div>
		</div>
	</div>
</template>