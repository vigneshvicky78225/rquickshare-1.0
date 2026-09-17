<script setup lang="ts">
import { ref, computed } from 'vue';
import { useAppStore } from '../../vue_lib/stores/useAppStore';
import {
	formatBytes,
	formatDate,
	formatRelativeTime,
	formatSpeed,
	formatEta,
	getDeviceIcon,
	getFileIcon,
} from '../../vue_lib/formatters';
import { TransferItem, TransferCenterFilter } from '../../vue_lib/types';
import UiIcon from '../ui/UiIcon.vue';
import UiDialog from '../ui/UiDialog.vue';
import UiBadge from '../ui/UiBadge.vue';
import UiProgress from '../ui/UiProgress.vue';
import { writeText } from '@tauri-apps/plugin-clipboard-manager';
import { useToastStore } from '../../vue_lib/stores/useToastStore';
import { ToastType } from '../../vue_lib/types';

const store = useAppStore();
const toastStore = useToastStore();
const activeFilter = ref<TransferCenterFilter>('ALL');
const showClearConfirm = ref(false);
const expandedFilesMap = ref<Record<string, boolean>>({});

function toggleFilesExpanded(id: string) {
	expandedFilesMap.value[id] = !expandedFilesMap.value[id];
}

async function copyTextPayload(text: string) {
	try {
		await writeText(text);
		toastStore.addToast('Text copied to clipboard', ToastType.Success);
	} catch {
		toastStore.addToast('Failed to copy text', ToastType.Error);
	}
}

function isUrl(text?: string): boolean {
	if (!text) return false;
	return text.startsWith('http://') || text.startsWith('https://');
}

const filteredTransfers = computed<TransferItem[]>(() => {
	return store.allTransfers.filter((t) => {
		switch (activeFilter.value) {
		case 'ACTIVE':
			return ['CONNECTING', 'TRANSFERRING', 'WAITING_ACCEPT', 'PREPARING', 'QUEUED'].includes(
				t.state
			);
		case 'COMPLETED':
			return t.state === 'COMPLETED';
		case 'FAILED':
			return t.state === 'FAILED';
		case 'CANCELLED':
			return ['CANCELLED', 'REJECTED'].includes(t.state);
		case 'SENT':
			return t.direction === 'Outbound';
		case 'RECEIVED':
			return t.direction === 'Inbound';
		case 'ALL':
		default:
			return true;
		}
	});
});

function calculateProgress(item: TransferItem): number {
	if (item.state === 'COMPLETED') return 100;
	if (!item.totalBytes || item.totalBytes <= 0) return 0;
	return Math.min(100, Math.round((item.ackBytes / item.totalBytes) * 100));
}

function isTransferActive(item: TransferItem): boolean {
	return ['CONNECTING', 'TRANSFERRING', 'WAITING_ACCEPT', 'PREPARING', 'QUEUED'].includes(
		item.state
	);
}

function handleConfirmClearHistory() {
	store.clearHistory();
	showClearConfirm.value = false;
}
</script>

<template>
	<div class="flex-1 flex flex-col p-6 overflow-hidden bg-m3-surface-container-low select-none">
		<!-- Header & Controls -->
		<div class="flex items-center justify-between mb-5 shrink-0">
			<div>
				<div class="flex items-center gap-2.5">
					<h2 class="text-xl font-bold tracking-tight text-m3-on-surface">
						Transfer Center
					</h2>
					<UiBadge
						v-if="store.activeTransfersCount > 0"
						status="info"
						variant="pill"
						size="sm"
						pulse>
						{{ store.activeTransfersCount }} Active
					</UiBadge>
				</div>
				<p class="text-xs text-m3-on-surface-variant mt-0.5">
					Monitor active streams, view transfer history, and manage shared files
				</p>
			</div>

			<div class="flex items-center gap-2">
				<button
					v-if="store.transferHistory.length > 0"
					@click="showClearConfirm = true"
					class="btn btn-text !h-8 !px-3 !text-xs text-m3-error hover:bg-m3-error/10 flex items-center gap-1.5 cursor-pointer rounded-xl transition-colors"
					title="Clear completed and finished transfer history">
					<UiIcon name="delete_sweep" size="sm" />
					<span>Clear History</span>
				</button>
			</div>
		</div>

		<!-- Segmented Filter Bar -->
		<nav
			role="tablist"
			aria-label="Transfer Center Filters"
			class="flex items-center gap-1.5 mb-4 overflow-x-auto pb-1 shrink-0 scrollbar-none">
			<button
				role="tab"
				:aria-selected="activeFilter === 'ALL'"
				:tabindex="activeFilter === 'ALL' ? 0 : -1"
				aria-label="Show all transfers"
				@click="activeFilter = 'ALL'"
				class="btn !h-8 !px-3 !text-xs rounded-xl flex items-center gap-1.5 transition-all cursor-pointer shrink-0 focus-visible:ring-2 focus-visible:ring-m3-primary focus-visible:outline-none"
				:class="activeFilter === 'ALL' ? 'btn-filled shadow-xs' : 'btn-tonal text-m3-on-surface-variant'">
				<span>All</span>
				<span
					class="text-[10px] px-1.5 py-0.2 rounded-full font-bold opacity-80"
					:class="activeFilter === 'ALL' ? 'bg-white/20' : 'bg-m3-surface-container-high'">
					{{ store.allTransfers.length }}
				</span>
			</button>

			<button
				role="tab"
				:aria-selected="activeFilter === 'ACTIVE'"
				:tabindex="activeFilter === 'ACTIVE' ? 0 : -1"
				aria-label="Show active transfers in progress"
				@click="activeFilter = 'ACTIVE'"
				class="btn !h-8 !px-3 !text-xs rounded-xl flex items-center gap-1.5 transition-all cursor-pointer shrink-0 relative focus-visible:ring-2 focus-visible:ring-m3-primary focus-visible:outline-none"
				:class="activeFilter === 'ACTIVE' ? 'btn-filled shadow-xs' : 'btn-tonal text-m3-on-surface-variant'">
				<span
					v-if="store.activeTransfersCount > 0"
					class="w-2 h-2 rounded-full bg-emerald-400 animate-ping absolute top-1 right-1" />
				<span>Active</span>
				<span
					class="text-[10px] px-1.5 py-0.2 rounded-full font-bold opacity-80"
					:class="activeFilter === 'ACTIVE' ? 'bg-white/20' : 'bg-m3-surface-container-high'">
					{{ store.activeTransfersCount }}
				</span>
			</button>

			<button
				role="tab"
				:aria-selected="activeFilter === 'COMPLETED'"
				:tabindex="activeFilter === 'COMPLETED' ? 0 : -1"
				aria-label="Show completed transfers"
				@click="activeFilter = 'COMPLETED'"
				class="btn !h-8 !px-3 !text-xs rounded-xl flex items-center gap-1.5 transition-all cursor-pointer shrink-0 focus-visible:ring-2 focus-visible:ring-m3-primary focus-visible:outline-none"
				:class="activeFilter === 'COMPLETED' ? 'btn-filled shadow-xs' : 'btn-tonal text-m3-on-surface-variant'">
				<span>Completed</span>
				<span
					class="text-[10px] px-1.5 py-0.2 rounded-full font-bold opacity-80"
					:class="activeFilter === 'COMPLETED' ? 'bg-white/20' : 'bg-m3-surface-container-high'">
					{{ store.completedTransfersCount }}
				</span>
			</button>

			<button
				role="tab"
				:aria-selected="activeFilter === 'FAILED'"
				:tabindex="activeFilter === 'FAILED' ? 0 : -1"
				aria-label="Show failed transfers"
				@click="activeFilter = 'FAILED'"
				class="btn !h-8 !px-3 !text-xs rounded-xl flex items-center gap-1.5 transition-all cursor-pointer shrink-0 focus-visible:ring-2 focus-visible:ring-m3-primary focus-visible:outline-none"
				:class="activeFilter === 'FAILED' ? 'btn-filled shadow-xs' : 'btn-tonal text-m3-on-surface-variant'">
				<span>Failed</span>
				<span
					class="text-[10px] px-1.5 py-0.2 rounded-full font-bold opacity-80"
					:class="activeFilter === 'FAILED' ? 'bg-white/20' : 'bg-m3-surface-container-high'">
					{{ store.failedTransfersCount }}
				</span>
			</button>

			<button
				role="tab"
				:aria-selected="activeFilter === 'CANCELLED'"
				:tabindex="activeFilter === 'CANCELLED' ? 0 : -1"
				aria-label="Show cancelled transfers"
				@click="activeFilter = 'CANCELLED'"
				class="btn !h-8 !px-3 !text-xs rounded-xl flex items-center gap-1.5 transition-all cursor-pointer shrink-0 focus-visible:ring-2 focus-visible:ring-m3-primary focus-visible:outline-none"
				:class="activeFilter === 'CANCELLED' ? 'btn-filled shadow-xs' : 'btn-tonal text-m3-on-surface-variant'">
				<span>Cancelled</span>
				<span
					class="text-[10px] px-1.5 py-0.2 rounded-full font-bold opacity-80"
					:class="activeFilter === 'CANCELLED' ? 'btn-filled shadow-xs' : 'btn-tonal text-m3-on-surface-variant'">
					{{ store.cancelledTransfersCount }}
				</span>
			</button>

			<div class="h-4 w-px bg-m3-outline-variant/30 mx-1 shrink-0" />

			<button
				role="tab"
				:aria-selected="activeFilter === 'SENT'"
				:tabindex="activeFilter === 'SENT' ? 0 : -1"
				aria-label="Show outbound sent transfers"
				@click="activeFilter = 'SENT'"
				class="btn !h-8 !px-3 !text-xs rounded-xl flex items-center gap-1.5 transition-all cursor-pointer shrink-0 focus-visible:ring-2 focus-visible:ring-m3-primary focus-visible:outline-none"
				:class="activeFilter === 'SENT' ? 'btn-filled shadow-xs' : 'btn-tonal text-m3-on-surface-variant'">
				<UiIcon name="arrow_upward" size="xs" />
				<span>Sent</span>
				<span
					class="text-[10px] px-1.5 py-0.2 rounded-full font-bold opacity-80"
					:class="activeFilter === 'SENT' ? 'bg-white/20' : 'bg-m3-surface-container-high'">
					{{ store.sentTransfersCount }}
				</span>
			</button>

			<button
				role="tab"
				:aria-selected="activeFilter === 'RECEIVED'"
				:tabindex="activeFilter === 'RECEIVED' ? 0 : -1"
				aria-label="Show inbound received transfers"
				@click="activeFilter = 'RECEIVED'"
				class="btn !h-8 !px-3 !text-xs rounded-xl flex items-center gap-1.5 transition-all cursor-pointer shrink-0 focus-visible:ring-2 focus-visible:ring-m3-primary focus-visible:outline-none"
				:class="activeFilter === 'RECEIVED' ? 'btn-filled shadow-xs' : 'btn-tonal text-m3-on-surface-variant'">
				<UiIcon name="arrow_downward" size="xs" />
				<span>Received</span>
				<span
					class="text-[10px] px-1.5 py-0.2 rounded-full font-bold opacity-80"
					:class="activeFilter === 'RECEIVED' ? 'bg-white/20' : 'bg-m3-surface-container-high'">
					{{ store.receivedTransfersCount }}
				</span>
			</button>
		</nav>

		<!-- Transfer List -->
		<div
			v-if="filteredTransfers.length > 0"
			class="flex-1 overflow-y-auto space-y-3 pr-1 pb-4 select-text">
			<div
				v-for="item in filteredTransfers"
				:key="item.id + item.timestamp"
				class="p-4 rounded-2xl bg-m3-surface border border-m3-outline-variant/20 shadow-xs hover:shadow-sm transition-all duration-200"
				:class="{
					'ring-1 ring-m3-primary/30': isTransferActive(item),
					'border-m3-error/30': item.state === 'FAILED',
				}">
				<!-- Top Row: Icon, Names, Badges, Timestamps, Actions -->
				<div class="flex items-start justify-between gap-3">
					<!-- Direction Avatar & Primary Details -->
					<div class="flex items-start gap-3.5 min-w-0 flex-1">
						<!-- Status & Direction Icon Avatar -->
						<div
							class="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 shadow-xs relative"
							:class="[
								isTransferActive(item)
									? 'bg-m3-primary/10 text-m3-primary ring-2 ring-m3-primary/20'
									: item.state === 'COMPLETED'
										? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
										: item.state === 'FAILED'
											? 'bg-m3-error/10 text-m3-error'
											: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
							]">
							<UiIcon
								:name="
									isTransferActive(item)
										? item.direction === 'Outbound' ? 'upload' : 'download'
										: item.state === 'COMPLETED'
											? 'check_circle'
											: item.state === 'FAILED'
												? 'error'
												: 'cancel'
								"
								size="sm" />
							<span
								v-if="isTransferActive(item)"
								class="w-2.5 h-2.5 rounded-full bg-m3-primary animate-ping absolute -top-0.5 -right-0.5" />
						</div>

						<!-- Metadata & Names -->
						<div class="min-w-0 flex-1">
							<div class="flex items-center gap-2 flex-wrap">
								<!-- Peer Name -->
								<div class="flex items-center gap-1.5 font-semibold text-sm text-m3-on-surface">
									<UiIcon :name="getDeviceIcon(item.peerType)" size="xs" class="text-m3-on-surface-variant" />
									<span class="truncate max-w-[200px]" :title="item.peerName">{{ item.peerName }}</span>
								</div>

								<!-- Direction Pill -->
								<span
									class="text-[11px] px-2 py-0.5 rounded-full font-medium"
									:class="item.direction === 'Outbound' ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300' : 'bg-teal-500/15 text-teal-700 dark:text-teal-300'">
									{{ item.direction === 'Outbound' ? 'Sent' : 'Received' }}
								</span>

								<!-- State Badge -->
								<UiBadge
									:status="
										isTransferActive(item)
											? 'info'
											: item.state === 'COMPLETED'
												? 'success'
												: item.state === 'FAILED'
													? 'error'
													: 'neutral'
									"
									variant="pill"
									size="sm"
									:pulse="isTransferActive(item)">
									{{ item.state.toLowerCase() }}
								</UiBadge>

								<!-- Relative Timestamp -->
								<span
									class="text-[11px] text-m3-on-surface-variant/70 ml-auto cursor-default shrink-0"
									:title="formatDate(item.timestamp)">
									{{ formatRelativeTime(item.timestamp) }}
								</span>
							</div>

							<!-- File Summary -->
							<div class="flex items-center gap-2 mt-1">
								<UiIcon
									:name="item.files.length > 0 ? getFileIcon(item.files[0]?.name) : 'description'"
									size="xs"
									class="text-m3-on-surface-variant/80 shrink-0" />
								<p class="text-xs text-m3-on-surface-variant truncate font-medium">
									{{ item.files[0]?.name || item.textPayload || 'File transfer' }}
								</p>
								<button
									v-if="item.files.length > 1"
									@click="toggleFilesExpanded(item.id)"
									:aria-expanded="Boolean(expandedFilesMap[item.id])"
									:aria-label="`${expandedFilesMap[item.id] ? 'Hide' : 'Show'} ${item.files.length - 1} more file(s) for transfer with ${item.peerName}`"
									class="text-[11px] font-bold text-m3-primary hover:underline px-1.5 py-0.5 rounded-md hover:bg-m3-primary/10 transition-colors shrink-0 cursor-pointer focus-visible:ring-2 focus-visible:ring-m3-primary focus:outline-none">
									+{{ item.files.length - 1 }} more
									<UiIcon
										:name="expandedFilesMap[item.id] ? 'expand_less' : 'expand_more'"
										size="xs"
										class="inline align-middle" />
								</button>
							</div>
						</div>
					</div>

					<!-- Actions -->
					<div class="flex items-center gap-1.5 shrink-0 ml-2">
						<!-- Copy Text Payload -->
						<button
							v-if="item.textPayload"
							@click="copyTextPayload(item.textPayload)"
							class="btn btn-tonal !h-8 !px-2.5 !text-xs flex items-center gap-1 cursor-pointer rounded-xl hover:bg-m3-surface-container-high transition-colors focus-visible:ring-2 focus-visible:ring-m3-primary focus:outline-none"
							:aria-label="`Copy text content from ${item.peerName}`"
							title="Copy text to clipboard">
							<UiIcon name="content_copy" size="xs" />
							<span class="hidden sm:inline">Copy</span>
						</button>

						<!-- Open Web Link -->
						<button
							v-if="item.textType === 'Url' || isUrl(item.textPayload)"
							@click="store.openTransferLocation(item)"
							class="btn btn-tonal !h-8 !px-2.5 !text-xs text-m3-primary flex items-center gap-1 cursor-pointer rounded-xl hover:bg-m3-primary/15 transition-colors focus-visible:ring-2 focus-visible:ring-m3-primary focus:outline-none"
							:aria-label="`Open web link from ${item.peerName}`"
							title="Open link in browser">
							<UiIcon name="open_in_new" size="xs" />
							<span class="hidden sm:inline">Open Link</span>
						</button>

						<!-- Open Location (Completed Inbound or Outbound with paths) -->
						<button
							v-if="(item.state === 'COMPLETED' && !item.textPayload && (item.destination || item.direction === 'Inbound' || item.files.some(f => !!f.path)))"
							@click="store.openTransferLocation(item)"
							class="btn btn-tonal !h-8 !px-2.5 !text-xs flex items-center gap-1 cursor-pointer rounded-xl hover:bg-m3-surface-container-high transition-colors focus-visible:ring-2 focus-visible:ring-m3-primary focus:outline-none"
							:aria-label="`Open folder for files from ${item.peerName}`"
							title="Open download folder or containing directory">
							<UiIcon name="folder_open" size="xs" />
							<span class="hidden sm:inline">Open</span>
						</button>

						<!-- Retry (Failed or Cancelled Outbound) -->
						<button
							v-if="item.direction === 'Outbound' && ['FAILED', 'CANCELLED', 'REJECTED'].includes(item.state)"
							@click="store.retryTransfer(item)"
							class="btn btn-tonal !h-8 !px-2.5 !text-xs text-m3-primary flex items-center gap-1 cursor-pointer rounded-xl hover:bg-m3-primary/15 transition-colors focus-visible:ring-2 focus-visible:ring-m3-primary focus:outline-none"
							:aria-label="`Retry sending files to ${item.peerName}`"
							title="Re-stage files and retry sending">
							<UiIcon name="replay" size="xs" />
							<span>Retry</span>
						</button>

						<!-- Cancel in-flight transfer -->
						<button
							v-if="isTransferActive(item)"
							@click="store.cancelTransfer(item.id)"
							class="btn btn-tonal !h-8 !px-2.5 !text-xs text-m3-error flex items-center gap-1 cursor-pointer rounded-xl hover:bg-m3-error/15 transition-colors focus-visible:ring-2 focus-visible:ring-m3-error focus:outline-none"
							:aria-label="`Cancel active transfer with ${item.peerName}`"
							title="Cancel active transfer">
							<UiIcon name="close" size="xs" />
							<span>Cancel</span>
						</button>

						<!-- Delete / Dismiss History Record -->
						<button
							v-if="!isTransferActive(item)"
							@click="store.removeTransferHistoryItem(item.id)"
							class="w-8 h-8 rounded-xl flex items-center justify-center text-m3-on-surface-variant hover:text-m3-error hover:bg-m3-error/10 transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-m3-primary focus:outline-none"
							:aria-label="`Remove transfer record with ${item.peerName} from history`"
							title="Remove from history">
							<UiIcon name="delete" size="xs" />
						</button>
					</div>
				</div>

				<!-- Middle: Progress Visualizer (for active, failed, or progress tracking) -->
				<div class="mt-3 pt-3 border-t border-m3-outline-variant/15">
					<div class="flex items-center justify-between text-[11px] text-m3-on-surface-variant mb-1.5">
						<div class="flex items-center gap-2">
							<span class="font-semibold text-m3-on-surface">
								{{ formatBytes(item.ackBytes) }} / {{ formatBytes(item.totalBytes) }}
							</span>
							<span v-if="isTransferActive(item) && item.speedBytesPerSec > 0" class="text-m3-primary font-bold">
								· {{ formatSpeed(item.speedBytesPerSec) }}
							</span>
							<span v-if="isTransferActive(item) && item.etaSeconds" class="text-m3-on-surface-variant/80">
								· {{ formatEta(item.etaSeconds) }}
							</span>
						</div>
						<span
							class="font-bold tabular-nums"
							:class="item.state === 'COMPLETED' ? 'text-emerald-600 dark:text-emerald-400' : 'text-m3-primary'">
							{{ calculateProgress(item) }}%
						</span>
					</div>

					<!-- Visual Progress Bar -->
					<UiProgress
						:value="calculateProgress(item)"
						:variant="
							item.state === 'COMPLETED'
								? 'success'
								: item.state === 'FAILED'
									? 'error'
									: 'primary'
						"
						size="sm" />
				</div>

				<!-- Expandable Multi-File Details Tray -->
				<div
					v-if="expandedFilesMap[item.id] && item.files.length > 0"
					class="mt-3 pt-3 border-t border-m3-outline-variant/15 space-y-1.5">
					<div class="text-[11px] font-semibold text-m3-on-surface-variant uppercase tracking-wider mb-2">
						All Files in Batch ({{ item.files.length }})
					</div>
					<div
						v-for="(f, fIdx) in item.files"
						:key="fIdx"
						class="flex items-center justify-between p-2 rounded-xl bg-m3-surface-container-low text-xs">
						<div class="flex items-center gap-2 min-w-0 flex-1">
							<UiIcon :name="getFileIcon(f.name)" size="xs" class="text-m3-on-surface-variant shrink-0" />
							<span class="truncate font-medium text-m3-on-surface" :title="f.name">{{ f.name }}</span>
						</div>
						<span v-if="f.size > 0" class="text-[11px] text-m3-on-surface-variant shrink-0 ml-2 font-mono">
							{{ formatBytes(f.size) }}
						</span>
					</div>
				</div>
			</div>
		</div>

		<!-- Contextual Empty State -->
		<div
			v-else
			class="flex-1 flex flex-col items-center justify-center p-8 text-center bg-m3-surface rounded-3xl border border-m3-outline-variant/20 shadow-xs">
			<div class="w-14 h-14 rounded-2xl bg-m3-surface-container-high text-m3-on-surface-variant flex items-center justify-center mb-3">
				<UiIcon
					:name="
						activeFilter === 'ACTIVE'
							? 'pending_actions'
							: activeFilter === 'COMPLETED'
								? 'check_circle'
								: activeFilter === 'FAILED'
									? 'thumb_up'
									: activeFilter === 'SENT'
										? 'arrow_upward'
										: activeFilter === 'RECEIVED'
											? 'arrow_downward'
											: 'history_toggle_off'
					"
					size="md" />
			</div>
			<h4 class="text-base font-semibold text-m3-on-surface mb-1">
				{{
					activeFilter === 'ACTIVE'
						? 'No active transfers'
						: activeFilter === 'COMPLETED'
							? 'No completed transfers yet'
							: activeFilter === 'FAILED'
								? 'No failed transfers'
								: activeFilter === 'CANCELLED'
									? 'No cancelled transfers'
									: activeFilter === 'SENT'
										? 'No sent files'
										: activeFilter === 'RECEIVED'
											? 'No received files'
											: 'No transfers found'
				}}
			</h4>
			<p class="text-xs text-m3-on-surface-variant max-w-xs leading-relaxed">
				{{
					activeFilter === 'ACTIVE'
						? 'Transfers currently in flight will show real-time progress and controls here.'
						: activeFilter === 'SENT'
							? 'Drag and drop files in the Share tab to send them to nearby Linux, Android, or ChromeOS devices.'
							: activeFilter === 'RECEIVED'
								? 'Files received from nearby devices will be logged here.'
								: 'Your transfer activity, shared files, and progress updates will be kept here.'
				}}
			</p>
		</div>

		<!-- Clear History Confirmation Dialog -->
		<UiDialog
			v-model:open="showClearConfirm"
			title="Clear Transfer History?"
			description="This will clear all finished and cancelled transfer records from history. Received files on your disk will remain intact."
			max-width="sm">
			<template #footer>
				<button
					@click="showClearConfirm = false"
					class="btn btn-tonal !h-9 !px-4 !text-xs rounded-xl cursor-pointer">
					Cancel
				</button>
				<button
					@click="handleConfirmClearHistory"
					class="btn !h-9 !px-4 !text-xs bg-m3-error text-white hover:bg-m3-error/90 rounded-xl cursor-pointer">
					Clear All
				</button>
			</template>
		</UiDialog>
	</div>
</template>
