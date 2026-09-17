<script setup lang="ts">
import { useAppStore } from '../../vue_lib/stores/useAppStore';
import { formatBytes, getDeviceIcon, getFileIcon } from '../../vue_lib/formatters';

const store = useAppStore();
const request = store.incomingConsentRequest;
</script>

<template>
	<div
		v-if="request"
		class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm transition-opacity duration-300">
		<div
			class="w-full max-w-md bg-m3-surface rounded-3xl p-6 shadow-2xl border border-m3-outline-variant/30 flex flex-col text-m3-on-surface transform transition-all duration-300 animate-pop">
			<!-- Peer Header -->
			<div class="flex items-center gap-3.5 mb-4">
				<div class="w-12 h-12 rounded-2xl bg-m3-primary/10 text-m3-primary flex items-center justify-center shrink-0">
					<span class="material-symbols-rounded text-[28px]">
						{{ getDeviceIcon(request.peerType) }}
					</span>
				</div>
				<div class="min-w-0 flex-1">
					<h3 class="font-bold text-base text-m3-on-surface truncate">
						{{ request.peerName }}
					</h3>
					<p class="text-xs text-m3-on-surface-variant">
						wants to share files with you
					</p>
				</div>

				<!-- Verification PIN badge -->
				<div
					v-if="request.pinCode"
					class="px-2.5 py-1 rounded-xl bg-m3-secondary-container text-m3-on-secondary-container text-xs font-mono font-bold flex items-center gap-1"
					title="Verification PIN code">
					<span class="material-symbols-rounded text-[14px]">pin</span>
					<span>{{ request.pinCode }}</span>
				</div>
			</div>

			<!-- Transfer Content Overview -->
			<div class="bg-m3-surface-container rounded-2xl p-4 mb-5 border border-m3-outline-variant/20">
				<div class="flex items-center justify-between text-xs text-m3-on-surface-variant mb-2">
					<span class="font-medium text-m3-on-surface">
						{{ request.files.length }} {{ request.files.length === 1 ? 'file' : 'files' }}
					</span>
					<span v-if="request.totalBytes > 0">
						{{ formatBytes(request.totalBytes) }}
					</span>
				</div>

				<!-- Files Preview List -->
				<div class="max-h-36 overflow-y-auto space-y-1.5 pr-1 text-xs">
					<div
						v-for="file in request.files"
						:key="file.name"
						class="flex items-center gap-2 py-1 px-2 rounded-lg bg-m3-surface/60">
						<span class="material-symbols-rounded text-[16px] text-m3-primary shrink-0">
							{{ getFileIcon(file.name) }}
						</span>
						<span class="truncate font-medium flex-1">{{ file.name }}</span>
					</div>

					<div
						v-if="request.textPayload"
						class="py-1 px-2 rounded-lg bg-m3-surface/60 font-mono select-all text-xs truncate">
						{{ request.textPayload }}
					</div>
				</div>
			</div>

			<!-- Action Buttons -->
			<div class="flex items-center justify-end gap-3 pt-2">
				<button
					@click="store.rejectTransfer(request.id)"
					class="btn btn-tonal !h-10 !px-5 text-m3-error hover:bg-m3-error/10 font-medium">
					<span>Decline</span>
				</button>
				<button
					@click="store.acceptTransfer(request.id)"
					class="btn btn-filled !h-10 !px-6 font-semibold shadow-md">
					<span class="material-symbols-rounded text-[18px]">download</span>
					<span>Accept</span>
				</button>
			</div>
		</div>
	</div>
</template>
