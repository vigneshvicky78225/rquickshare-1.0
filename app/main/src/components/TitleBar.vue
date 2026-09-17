<script setup lang="ts">
import { getCurrentWindow } from '@tauri-apps/api/window';

const appWindow = getCurrentWindow();

function minimize() {
	appWindow.minimize();
}

function toggleMaximize() {
	appWindow.toggleMaximize();
}

function close() {
	appWindow.close();
}
</script>

<template>
	<div class="h-12 w-full flex items-center justify-between px-3 bg-m3-surface text-m3-on-surface select-none relative">
		<div data-tauri-drag-region class="absolute inset-0 z-0" />
		<div class="flex-1 pointer-events-none flex items-center pl-2 z-10">
			<!-- Optional: Place a logo or back button here in the future -->
		</div>
		<div data-tauri-drag-region class="font-medium text-[15px] text-m3-on-surface-variant pointer-events-none tracking-wide z-10">
			RQuickShare
		</div>
		<div class="flex items-center justify-end gap-1 flex-1 h-full z-10">
			<button @click="minimize" class="w-8 h-8 rounded-full flex items-center justify-center hover:bg-m3-surface-variant text-m3-on-surface-variant transition-all duration-300 ease-out cursor-default focus:outline-none z-10 cursor-pointer">
				<span class="material-symbols-rounded text-[16px] pointer-events-none">remove</span>
			</button>
			<button @click="toggleMaximize" class="w-8 h-8 rounded-full flex items-center justify-center hover:bg-m3-surface-variant text-m3-on-surface-variant transition-all duration-300 ease-out cursor-default focus:outline-none z-10 cursor-pointer">
				<span class="material-symbols-rounded text-[14px] pointer-events-none">crop_square</span>
			</button>
			<button @click="close" class="w-8 h-8 rounded-full flex items-center justify-center hover:bg-m3-error hover:text-m3-on-error text-m3-on-surface-variant transition-all duration-300 ease-out cursor-default focus:outline-none z-10 cursor-pointer">
				<span class="material-symbols-rounded text-[18px] pointer-events-none">close</span>
			</button>
		</div>
	</div>
</template>
