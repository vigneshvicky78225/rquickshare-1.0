<script setup lang="ts">
import { getCurrentWindow } from '@tauri-apps/api/window';

let appWindow: any = null;
try {
	appWindow = getCurrentWindow();
} catch {
	// Running outside Tauri context
}

function minimize() {
	appWindow?.minimize?.();
}

function toggleMaximize() {
	appWindow?.toggleMaximize?.();
}

function close() {
	appWindow?.close?.();
}
</script>

<template>
	<div
		@dblclick="toggleMaximize"
		class="h-9 w-full flex items-center justify-between px-3 bg-m3-surface text-m3-on-surface select-none relative border-b border-m3-outline-variant/15 shrink-0">
		<div data-tauri-drag-region class="absolute inset-0 z-0" />
		<div data-tauri-drag-region class="flex items-center gap-2 pl-1 z-10 pointer-events-none">
			<span class="material-symbols-rounded text-[18px] text-m3-primary">nearby</span>
			<span class="font-semibold text-xs text-m3-on-surface tracking-wide">RQuickShare</span>
		</div>
		<div class="flex items-center justify-end gap-1 h-full z-10">
			<button
				@click="minimize"
				class="w-7 h-7 rounded-full flex items-center justify-center hover:bg-m3-surface-variant text-m3-on-surface-variant transition-colors duration-150 cursor-pointer focus-visible:ring-2 focus-visible:ring-m3-primary focus:outline-none"
				title="Minimize"
				aria-label="Minimize window">
				<span class="material-symbols-rounded text-[14px] pointer-events-none">remove</span>
			</button>
			<button
				@click="toggleMaximize"
				class="w-7 h-7 rounded-full flex items-center justify-center hover:bg-m3-surface-variant text-m3-on-surface-variant transition-colors duration-150 cursor-pointer focus-visible:ring-2 focus-visible:ring-m3-primary focus:outline-none"
				title="Maximize"
				aria-label="Maximize window">
				<span class="material-symbols-rounded text-[13px] pointer-events-none">crop_square</span>
			</button>
			<button
				@click="close"
				class="w-7 h-7 rounded-full flex items-center justify-center hover:bg-m3-error hover:text-m3-on-error text-m3-on-surface-variant transition-colors duration-150 cursor-pointer focus-visible:ring-2 focus-visible:ring-m3-error focus:outline-none"
				title="Close"
				aria-label="Close window">
				<span class="material-symbols-rounded text-[15px] pointer-events-none">close</span>
			</button>
		</div>
	</div>
</template>
