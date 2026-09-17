<script setup lang="ts">
import { ref } from 'vue';
import { useAppStore } from '../../vue_lib/stores/useAppStore';
import { formatBytes, getDeviceIcon, getFileIcon } from '../../vue_lib/formatters';
import { UiDialog, UiButton, UiBadge, UiIcon } from '../ui';
import { convertFileSrc } from '@tauri-apps/api/core';

const store = useAppStore();
const imageLoadErrors = ref<Record<string, boolean>>({});

function handleClose() {
	store.cancelSendConfirmation();
}

function handleConfirm() {
	store.confirmAndSend();
}
</script>

<template>
	<UiDialog
		:open="store.isConfirmingSend"
		@update:open="(val) => !val && handleClose()"
		title="Confirm Transfer"
		:description="`Send ${store.selectedFiles.length} ${store.selectedFiles.length === 1 ? 'item' : 'items'} to ${store.confirmTargetDevice?.name || 'device'}`"
		max-width="md">
		<div class="flex flex-col gap-4 py-1">
			<!-- Destination Device Card -->
			<div
				v-if="store.confirmTargetDevice"
				class="p-3.5 rounded-2xl bg-m3-surface-container border border-m3-outline-variant/30 flex items-center justify-between">
				<div class="flex items-center gap-3 min-w-0 flex-1">
					<div class="w-10 h-10 rounded-xl bg-m3-primary/10 text-m3-primary flex items-center justify-center shrink-0">
						<UiIcon :name="getDeviceIcon(store.confirmTargetDevice.deviceType)" size="md" />
					</div>
					<div class="min-w-0 flex-1">
						<h4 class="font-semibold text-sm text-m3-on-surface truncate leading-tight">
							{{ store.confirmTargetDevice.name }}
						</h4>
						<p class="text-xs text-m3-on-surface-variant mt-0.5 leading-none">
							{{ store.confirmTargetDevice.deviceType }} · {{ store.confirmTargetDevice.ip }}:{{ store.confirmTargetDevice.port }}
						</p>
					</div>
				</div>

				<UiBadge status="success" variant="pill" size="sm">
					Ready
				</UiBadge>
			</div>

			<!-- Transfer Staging Summary Header -->
			<div class="flex items-center justify-between px-1">
				<span class="text-xs font-semibold text-m3-on-surface uppercase tracking-wider text-label">
					Files to Send ({{ store.selectedFiles.length }})
				</span>
				<UiBadge status="info" variant="subtle" size="sm">
					Total: {{ formatBytes(store.totalSelectedSize) }}
				</UiBadge>
			</div>

			<!-- Staged Files Preview List -->
			<div
				role="list"
				aria-label="Files to send"
				class="max-h-48 overflow-y-auto space-y-1.5 rounded-2xl p-2 bg-m3-surface-container-low border border-m3-outline-variant/20">
				<div
					v-for="file in store.selectedFiles"
					:key="file.path || file.name"
					role="listitem"
					class="flex items-center justify-between p-2 rounded-xl bg-m3-surface border border-m3-outline-variant/15">
					<div class="flex items-center gap-2.5 min-w-0 flex-1">
						<!-- Thumbnail Preview or Icon -->
						<div class="w-8 h-8 rounded-lg bg-m3-surface-container flex items-center justify-center shrink-0 overflow-hidden relative border border-m3-outline-variant/20">
							<img
								v-if="file.mimeType === 'image' && file.path && !imageLoadErrors[file.path]"
								:src="convertFileSrc(file.path)"
								:alt="file.name"
								loading="lazy"
								@error="imageLoadErrors[file.path] = true"
								class="w-full h-full object-cover select-none">
							<UiIcon
								v-else
								:name="getFileIcon(file.mimeType || file.name)"
								size="xs"
								class="text-m3-primary" />
						</div>

						<div class="min-w-0 flex-1 pr-2">
							<p class="text-xs font-medium text-m3-on-surface truncate leading-tight" :title="file.name">
								{{ file.name }}
							</p>
							<p class="text-[10px] text-m3-on-surface-variant leading-none mt-0.5">
								{{ formatBytes(file.size) }}
							</p>
						</div>
					</div>
				</div>
			</div>

			<!-- Notice -->
			<p class="text-[11px] text-m3-on-surface-variant/85 leading-relaxed px-1">
				A prompt will be sent to <span class="font-semibold text-m3-on-surface">{{ store.confirmTargetDevice?.name }}</span> to accept these files.
			</p>
		</div>

		<!-- Footer Actions -->
		<template #footer>
			<UiButton
				variant="ghost"
				size="sm"
				@click="handleClose">
				Cancel
			</UiButton>
			<UiButton
				variant="primary"
				size="sm"
				icon="send"
				@click="handleConfirm">
				Send Now
			</UiButton>
		</template>
	</UiDialog>
</template>
