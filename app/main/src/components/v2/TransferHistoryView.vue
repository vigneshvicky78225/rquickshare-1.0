<script setup lang="ts">
import { ref, computed } from 'vue';
import { useAppStore } from '../../vue_lib/stores/useAppStore';
import { formatBytes, formatDate } from '../../vue_lib/formatters';
import { open as openUrl } from '@tauri-apps/plugin-shell';

const store = useAppStore();
const activeFilter = ref<'ALL' | 'SENT' | 'RECEIVED' | 'FAILED'>('ALL');

const filteredTransfers = computed(() => {
	return store.transferHistory.filter((t) => {
		if (activeFilter.value === 'SENT') return t.direction === 'Outbound';
		if (activeFilter.value === 'RECEIVED') return t.direction === 'Inbound';
		if (activeFilter.value === 'FAILED') {
			return ['FAILED', 'CANCELLED', 'REJECTED'].includes(t.state);
		}
		return true;
	});
});

function openLocation(dest?: string) {
	const path = dest || store.settings.downloadPath;
	if (path) {
		openUrl(path).catch(console.error);
	}
}
</script>

<template>
	<div class="flex-1 flex flex-col p-6 overflow-hidden bg-m3-surface-container-low select-none">
		<!-- Header & Controls -->
		<div class="flex items-center justify-between mb-5">
			<div>
				<h2 class="text-xl font-bold tracking-tight text-m3-on-surface">
					Transfer Center
				</h2>
				<p class="text-xs text-m3-on-surface-variant">
					View your recent transfer activity and shared files
				</p>
			</div>

			<button
				v-if="store.transferHistory.length > 0"
				@click="store.clearHistory()"
				class="btn btn-text !h-8 !px-3 !text-xs text-m3-error hover:bg-m3-error/10 flex items-center gap-1">
				<span class="material-symbols-rounded text-[16px]">delete_sweep</span>
				<span>Clear History</span>
			</button>
		</div>

		<!-- Filter Tabs -->
		<div class="flex items-center gap-2 mb-4">
			<button
				@click="activeFilter = 'ALL'"
				class="btn !h-8 !px-3.5 !text-xs rounded-xl"
				:class="activeFilter === 'ALL' ? 'btn-filled' : 'btn-tonal'">
				All ({{ store.transferHistory.length }})
			</button>
			<button
				@click="activeFilter = 'SENT'"
				class="btn !h-8 !px-3.5 !text-xs rounded-xl"
				:class="activeFilter === 'SENT' ? 'btn-filled' : 'btn-tonal'">
				Sent
			</button>
			<button
				@click="activeFilter = 'RECEIVED'"
				class="btn !h-8 !px-3.5 !text-xs rounded-xl"
				:class="activeFilter === 'RECEIVED' ? 'btn-filled' : 'btn-tonal'">
				Received
			</button>
			<button
				@click="activeFilter = 'FAILED'"
				class="btn !h-8 !px-3.5 !text-xs rounded-xl"
				:class="activeFilter === 'FAILED' ? 'btn-filled' : 'btn-tonal'">
				Failed / Cancelled
			</button>
		</div>

		<!-- Transfer List -->
		<div
			v-if="filteredTransfers.length > 0"
			class="flex-1 overflow-y-auto space-y-2.5 pr-1">
			<div
				v-for="item in filteredTransfers"
				:key="item.id + item.timestamp"
				class="flex items-center justify-between p-4 rounded-2xl bg-m3-surface border border-m3-outline-variant/20 shadow-sm hover:shadow transition-shadow">
				<!-- Left: Direction Icon & Details -->
				<div class="flex items-center gap-3.5 min-w-0 flex-1">
					<div
						class="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
						:class="[
							item.state === 'COMPLETED'
								? 'bg-green-500/10 text-green-600 dark:text-green-400'
								: item.state === 'REJECTED'
								? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
								: 'bg-m3-error/10 text-m3-error'
						]">
						<span class="material-symbols-rounded text-[22px]">
							{{ item.direction === 'Outbound' ? 'arrow_upward' : 'arrow_downward' }}
						</span>
					</div>

					<div class="min-w-0 flex-1">
						<div class="flex items-center gap-2">
							<h4 class="font-semibold text-sm text-m3-on-surface truncate">
								{{ item.peerName }}
							</h4>
							<span
								class="text-[10px] font-bold px-2 py-0.5 rounded-full capitalize"
								:class="[
									item.state === 'COMPLETED'
										? 'bg-green-500/15 text-green-700 dark:text-green-300'
										: item.state === 'REJECTED'
										? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
										: 'bg-m3-error/15 text-m3-error'
								]">
								{{ item.state.toLowerCase() }}
							</span>
						</div>

						<p class="text-xs text-m3-on-surface-variant truncate mt-0.5">
							{{ item.files.map((f) => f.name).join(', ') || item.textPayload || 'File transfer' }}
						</p>

						<div class="flex items-center gap-2 mt-1 text-[11px] text-m3-on-surface-variant/80">
							<span>{{ formatBytes(item.totalBytes) }}</span>
							<span>·</span>
							<span>{{ formatDate(item.timestamp) }}</span>
						</div>
					</div>
				</div>

				<!-- Right Actions -->
				<div class="shrink-0 pl-3">
					<button
						v-if="item.direction === 'Inbound' && item.state === 'COMPLETED'"
						@click="openLocation(item.destination)"
						class="btn btn-tonal !h-8 !px-3 !text-xs flex items-center gap-1"
						title="Open download folder">
						<span class="material-symbols-rounded text-[16px]">folder</span>
						<span>Open</span>
					</button>
				</div>
			</div>
		</div>

		<!-- Empty History State -->
		<div
			v-else
			class="flex-1 flex flex-col items-center justify-center p-8 text-center bg-m3-surface rounded-3xl border border-m3-outline-variant/20">
			<div class="w-14 h-14 rounded-2xl bg-m3-surface-container-high text-m3-on-surface-variant flex items-center justify-center mb-3">
				<span class="material-symbols-rounded text-[32px]">history_toggle_off</span>
			</div>
			<h4 class="text-base font-semibold text-m3-on-surface mb-1">
				No transfers found
			</h4>
			<p class="text-xs text-m3-on-surface-variant max-w-xs leading-relaxed">
				Your completed, cancelled, and received file transfers will appear here.
			</p>
		</div>
	</div>
</template>
