<script setup lang="ts">
import { useAppStore } from '../../vue_lib/stores/useAppStore';
import { open as openUrl } from '@tauri-apps/plugin-shell';

const store = useAppStore();

function cycleVisibility() {
	if (store.settings.visibility === 'Visible') {
		store.setSetting('visibility', 'Invisible');
	} else if (store.settings.visibility === 'Invisible') {
		store.setSetting('visibility', 'Visible');
	} else {
		store.setSetting('visibility', 'Visible');
	}
}

function openLatestRelease() {
	openUrl('https://github.com/Martichou/rquickshare/releases/latest');
}
</script>

<template>
	<header class="flex flex-row items-center justify-between px-6 py-3 bg-m3-surface border-b border-m3-outline-variant/20 select-none shrink-0">
		<!-- Left: Device Identity & Visibility Status -->
		<div class="flex items-center gap-3">
			<div class="flex items-center gap-2">
				<div class="w-8 h-8 rounded-xl bg-m3-primary/10 text-m3-primary flex items-center justify-center">
					<span class="material-symbols-rounded text-[20px]">laptop</span>
				</div>
				<div class="flex flex-col">
					<span class="text-xs font-semibold text-m3-on-surface leading-tight">
						{{ store.settings.deviceName }}
					</span>
					<span class="text-[11px] text-m3-on-surface-variant leading-tight">
						Quick Share Active
					</span>
				</div>
			</div>

			<!-- Quick Visibility Chip Toggle -->
			<button
				@click="cycleVisibility"
				class="btn btn-tonal !h-7 !px-2.5 !text-xs flex items-center gap-1.5 transition-all ml-1"
				:class="{
					'bg-green-500/10 text-green-700 dark:text-green-300 hover:bg-green-500/20': store.settings.visibility === 'Visible',
					'bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20': store.settings.visibility === 'Temporarily',
					'bg-m3-outline-variant/30 text-m3-on-surface-variant hover:bg-m3-outline-variant/40': store.settings.visibility === 'Invisible'
				}"
				:title="'Current visibility: ' + store.settings.visibility + '. Click to toggle.'">
				<span class="w-2 h-2 rounded-full" :class="{
					'bg-green-500 animate-pulse': store.settings.visibility === 'Visible',
					'bg-amber-500 animate-pulse': store.settings.visibility === 'Temporarily',
					'bg-gray-400': store.settings.visibility === 'Invisible'
				}" />
				<span class="font-medium text-[11px]">
					{{ store.settings.visibility === 'Visible' ? 'Visible to all' : store.settings.visibility === 'Temporarily' ? 'Temporarily' : 'Hidden' }}
				</span>
			</button>
		</div>

		<!-- Right: Navigation tabs -->
		<div class="flex items-center gap-1">
			<!-- Version update indicator if new release available -->
			<button
				v-if="store.newVersionAvailable"
				@click="openLatestRelease"
				class="btn !h-8 !px-2.5 !text-xs bg-amber-500/15 text-amber-700 dark:text-amber-300 hover:bg-amber-500/25 flex items-center gap-1 mr-1">
				<span class="material-symbols-rounded text-[15px]">update</span>
				<span>v{{ store.newVersionAvailable }}</span>
			</button>

			<button
				@click="store.activeTab = 'home'"
				class="btn !h-8 !px-3 !text-xs font-medium rounded-xl flex items-center gap-1.5"
				:class="store.activeTab === 'home' ? 'btn-filled' : 'btn-text text-m3-on-surface-variant'">
				<span class="material-symbols-rounded text-[17px]">share</span>
				<span>Share</span>
			</button>

			<button
				@click="store.activeTab = 'history'"
				class="btn !h-8 !px-3 !text-xs font-medium rounded-xl flex items-center gap-1.5 relative"
				:class="store.activeTab === 'history' ? 'btn-filled' : 'btn-text text-m3-on-surface-variant'">
				<span class="material-symbols-rounded text-[17px]">history</span>
				<span>Transfers</span>
				<span
					v-if="store.activeTransferList.length > 0"
					class="w-2 h-2 rounded-full bg-m3-primary animate-ping absolute top-1 right-1" />
			</button>

			<button
				@click="store.activeTab = 'diagnostics'"
				class="btn !h-8 !px-2.5 !text-xs font-medium rounded-xl flex items-center justify-center"
				:class="store.activeTab === 'diagnostics' ? 'btn-filled' : 'btn-text text-m3-on-surface-variant'"
				title="Network Diagnostics">
				<span class="material-symbols-rounded text-[17px]">network_check</span>
			</button>

			<button
				@click="store.activeTab = 'settings'"
				class="btn !h-8 !px-2.5 !text-xs font-medium rounded-xl flex items-center justify-center"
				:class="store.activeTab === 'settings' ? 'btn-filled' : 'btn-text text-m3-on-surface-variant'"
				title="Settings">
				<span class="material-symbols-rounded text-[17px]">settings</span>
			</button>
		</div>
	</header>
</template>
