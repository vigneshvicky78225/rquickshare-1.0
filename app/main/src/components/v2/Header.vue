<script setup lang="ts">
import { computed } from 'vue';
import { useAppStore } from '../../vue_lib/stores/useAppStore';
import { open as openUrl } from '@tauri-apps/plugin-shell';
import { UiIcon, UiBadge } from '../ui';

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

const visibilityBadgeStatus = computed(() => {
	switch (store.settings.visibility) {
	case 'Visible': return 'success';
	case 'Temporarily': return 'warning';
	case 'Invisible':
	default: return 'neutral';
	}
});

const visibilityLabel = computed(() => {
	switch (store.settings.visibility) {
	case 'Visible': return 'Visible to all';
	case 'Temporarily': return 'Temporarily visible';
	case 'Invisible':
	default: return 'Hidden';
	}
});
</script>

<template>
	<header class="flex flex-row items-center justify-between px-5 py-2.5 bg-m3-surface border-b border-m3-outline-variant/20 select-none shrink-0">
		<!-- Left: Device Identity & Quick Share Visibility -->
		<div class="flex items-center gap-3">
			<div class="flex items-center gap-2.5">
				<div class="w-8 h-8 rounded-xl bg-m3-primary/10 text-m3-primary flex items-center justify-center shrink-0">
					<UiIcon name="laptop" size="sm" />
				</div>
				<div class="flex flex-col">
					<span class="text-xs font-semibold text-m3-on-surface leading-tight truncate max-w-[140px] sm:max-w-[180px]">
						{{ store.settings.deviceName }}
					</span>
					<span class="text-[10px] font-medium text-m3-on-surface-variant/80 leading-tight">
						Quick Share Linux
					</span>
				</div>
			</div>

			<!-- Clickable Visibility Pill -->
			<button
				type="button"
				role="switch"
				:aria-checked="store.settings.visibility !== 'Invisible'"
				:aria-label="`Quick Share visibility: ${visibilityLabel}. Press Enter or Space to toggle.`"
				@click="cycleVisibility"
				@keydown.enter.space.prevent="cycleVisibility"
				class="group flex items-center rounded-full transition-transform active:scale-95 focus-visible:ring-2 focus-visible:ring-m3-primary focus-visible:outline-none cursor-pointer"
				:title="`Current visibility: ${visibilityLabel}. Click to toggle.`">
				<UiBadge
					:status="visibilityBadgeStatus"
					variant="pill"
					:pulse="store.settings.visibility === 'Visible' || store.settings.visibility === 'Temporarily'"
					size="sm"
					class="group-hover:brightness-105 transition-all">
					<span class="text-[11px] font-medium">{{ visibilityLabel }}</span>
				</UiBadge>
			</button>
		</div>

		<!-- Right: Navigation controls -->
		<div class="flex items-center gap-1.5">
			<!-- Version update indicator if new release available -->
			<button
				v-if="store.newVersionAvailable"
				@click="openLatestRelease"
				@keydown.enter.space.prevent="openLatestRelease"
				:aria-label="`Update available: version ${store.newVersionAvailable}. Open release page in browser.`"
				class="h-7 px-2.5 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 hover:bg-amber-500/25 flex items-center gap-1 text-xs font-semibold transition-colors cursor-pointer mr-1 focus-visible:ring-2 focus-visible:ring-amber-500 focus:outline-none">
				<UiIcon name="update" size="xs" />
				<span>v{{ store.newVersionAvailable }}</span>
			</button>

			<!-- Primary Navigation Tabs -->
			<nav
				role="tablist"
				aria-label="Main Navigation"
				class="flex items-center p-0.5 bg-m3-surface-container rounded-xl border border-m3-outline-variant/20">
				<button
					role="tab"
					:aria-selected="store.activeTab === 'home'"
					:tabindex="store.activeTab === 'home' ? 0 : -1"
					aria-label="Share files and view nearby devices"
					@click="store.activeTab = 'home'"
					class="h-7 px-3 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all duration-150 cursor-pointer focus-visible:ring-2 focus-visible:ring-m3-primary focus-visible:outline-none"
					:class="store.activeTab === 'home' ? 'bg-m3-surface text-m3-primary font-semibold shadow-xs' : 'text-m3-on-surface-variant hover:text-m3-on-surface'">
					<UiIcon name="share" size="xs" />
					<span>Share</span>
				</button>

				<button
					role="tab"
					:aria-selected="store.activeTab === 'history'"
					:tabindex="store.activeTab === 'history' ? 0 : -1"
					aria-label="Transfer Center and History"
					@click="store.activeTab = 'history'"
					class="h-7 px-3 rounded-lg text-xs font-medium flex items-center gap-1.5 relative transition-all duration-150 cursor-pointer focus-visible:ring-2 focus-visible:ring-m3-primary focus-visible:outline-none"
					:class="store.activeTab === 'history' ? 'bg-m3-surface text-m3-primary font-semibold shadow-xs' : 'text-m3-on-surface-variant hover:text-m3-on-surface'">
					<UiIcon name="swap_horiz" size="xs" />
					<span>Transfers</span>
					<span
						v-if="store.activeTransfersCount > 0"
						class="px-1.5 py-0.5 bg-m3-primary text-white text-[10px] font-bold rounded-full leading-none ml-0.5 animate-pulse"
						:aria-label="`${store.activeTransfersCount} active transfers`">
						{{ store.activeTransfersCount }}
					</span>
				</button>

				<button
					role="tab"
					:aria-selected="store.activeTab === 'diagnostics'"
					:tabindex="store.activeTab === 'diagnostics' ? 0 : -1"
					aria-label="Network and System Diagnostics"
					@click="store.activeTab = 'diagnostics'"
					class="w-7 h-7 rounded-lg flex items-center justify-center transition-all duration-150 cursor-pointer focus-visible:ring-2 focus-visible:ring-m3-primary focus-visible:outline-none"
					:class="store.activeTab === 'diagnostics' ? 'bg-m3-surface text-m3-primary shadow-xs' : 'text-m3-on-surface-variant hover:text-m3-on-surface'"
					title="Network Diagnostics">
					<UiIcon name="network_check" size="xs" />
				</button>

				<button
					role="tab"
					:aria-selected="store.activeTab === 'settings'"
					:tabindex="store.activeTab === 'settings' ? 0 : -1"
					aria-label="Application Settings"
					@click="store.activeTab = 'settings'"
					class="w-7 h-7 rounded-lg flex items-center justify-center transition-all duration-150 cursor-pointer focus-visible:ring-2 focus-visible:ring-m3-primary focus-visible:outline-none"
					:class="store.activeTab === 'settings' ? 'bg-m3-surface text-m3-primary shadow-xs' : 'text-m3-on-surface-variant hover:text-m3-on-surface'"
					title="Settings">
					<UiIcon name="settings" size="xs" />
				</button>
			</nav>

			<!-- Design System Spec Shortcut -->
			<button
				@click="store.activeTab = 'design-system'"
				class="w-7 h-7 rounded-lg flex items-center justify-center text-m3-on-surface-variant hover:text-m3-primary hover:bg-m3-surface-container transition-colors cursor-pointer ml-0.5 focus-visible:ring-2 focus-visible:ring-m3-primary focus:outline-none"
				:class="store.activeTab === 'design-system' ? 'text-m3-primary bg-m3-surface-container' : ''"
				title="Design System Reference"
				aria-label="Design System Showcase">
				<UiIcon name="palette" size="xs" />
			</button>
		</div>
	</header>
</template>
