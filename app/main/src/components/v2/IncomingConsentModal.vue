<script setup lang="ts">
import { computed, ref } from 'vue';
import { useAppStore } from '../../vue_lib/stores/useAppStore';
import { formatBytes, getDeviceIcon, getFileIcon } from '../../vue_lib/formatters';
import { UiDialog, UiButton, UiBadge, UiIcon } from '../ui';
import { writeText } from '@tauri-apps/plugin-clipboard-manager';
import { useToastStore } from '../../vue_lib/stores/useToastStore';
import { ToastType } from '../../vue_lib/types';

const store = useAppStore();
const toastStore = useToastStore();
const isActionPending = ref(false);

const request = computed(() => store.incomingConsentRequest);
const isOpen = computed(() => !!request.value);
const isTextTransfer = computed(() => !!request.value?.textPayload || !!request.value?.textType);

async function handleDecline() {
	if (request.value && !isActionPending.value) {
		isActionPending.value = true;
		try {
			await store.rejectTransfer(request.value.id);
		} finally {
			isActionPending.value = false;
		}
	}
}

async function handleAccept() {
	if (request.value && !isActionPending.value) {
		isActionPending.value = true;
		try {
			await store.acceptTransfer(request.value.id);
		} finally {
			isActionPending.value = false;
		}
	}
}

async function copyPayload() {
	if (request.value?.textPayload) {
		try {
			await writeText(request.value.textPayload);
			toastStore.addToast('Text copied to clipboard', ToastType.Success);
		} catch {
			toastStore.addToast('Failed to copy text', ToastType.Error);
		}
	}
}
</script>

<template>
	<UiDialog
		v-if="request"
		:open="isOpen"
		z-index-class="z-[60]"
		@update:open="(val) => !val && handleDecline()"
		title="Incoming Share Request"
		:description="isTextTransfer ? `${request.peerName} wants to share ${request.textType === 'Url' ? 'a web link' : 'text content'} with you` : `${request.peerName} wants to share files with you`"
		max-width="md">
		<div class="flex flex-col gap-4 py-1 select-none">
			<!-- Sender Device Card -->
			<div class="p-3.5 rounded-2xl bg-m3-surface-container border border-m3-outline-variant/30 flex items-center justify-between">
				<div class="flex items-center gap-3 min-w-0 flex-1">
					<div class="w-11 h-11 rounded-xl bg-m3-primary/10 text-m3-primary flex items-center justify-center shrink-0">
						<UiIcon :name="getDeviceIcon(request.peerType)" size="md" />
					</div>
					<div class="min-w-0 flex-1">
						<h4 class="font-semibold text-sm text-m3-on-surface truncate leading-tight">
							{{ request.peerName }}
						</h4>
						<p class="text-xs text-m3-on-surface-variant mt-0.5 leading-none capitalize">
							{{ request.peerType }}
						</p>
					</div>
				</div>

				<!-- Verification PIN Code Badge -->
				<UiBadge
					v-if="request.pinCode"
					status="info"
					variant="pill"
					size="sm"
					:aria-label="`Verification PIN code: ${request.pinCode}`"
					class="font-mono tracking-wider font-bold">
					PIN: {{ request.pinCode }}
				</UiBadge>
			</div>

			<!-- Files / Text Summary -->
			<div class="flex items-center justify-between px-1">
				<span class="text-xs font-semibold text-m3-on-surface uppercase tracking-wider text-label">
					Incoming Content
				</span>
				<UiBadge v-if="isTextTransfer" status="info" variant="subtle" size="sm">
					{{ request.textType === 'Url' ? 'Web Link' : 'Text Content' }}
				</UiBadge>
				<UiBadge v-else status="info" variant="subtle" size="sm">
					{{ request.files.length }} {{ request.files.length === 1 ? 'file' : 'files' }}
					<span v-if="request.totalBytes > 0">· {{ formatBytes(request.totalBytes) }}</span>
				</UiBadge>
			</div>

			<!-- Files List -->
			<div
				role="list"
				aria-label="Incoming files list"
				class="max-h-48 overflow-y-auto space-y-1.5 rounded-2xl p-2 bg-m3-surface-container-low border border-m3-outline-variant/20">
				<div
					v-for="file in request.files"
					:key="file.name"
					role="listitem"
					class="flex items-center gap-2.5 p-2 rounded-xl bg-m3-surface border border-m3-outline-variant/15">
					<div class="w-8 h-8 rounded-lg bg-m3-surface-container flex items-center justify-center shrink-0 text-m3-primary">
						<UiIcon :name="getFileIcon(file.name)" size="xs" />
					</div>
					<span class="text-xs font-medium text-m3-on-surface truncate flex-1">
						{{ file.name }}
					</span>
				</div>

				<!-- Text payload preview if text transfer -->
				<div
					v-if="request.textPayload"
					class="p-2.5 rounded-xl bg-m3-surface border border-m3-outline-variant/15 flex items-center justify-between gap-2">
					<p class="text-xs font-mono text-m3-on-surface select-all truncate flex-1">
						{{ request.textPayload }}
					</p>
					<button
						type="button"
						@click="copyPayload"
						class="text-m3-primary hover:text-m3-primary/80 p-1 rounded-lg hover:bg-m3-surface-container transition-colors cursor-pointer"
						title="Copy to clipboard">
						<UiIcon name="content_copy" size="xs" />
					</button>
				</div>
			</div>

			<p v-if="isTextTransfer" class="text-[11px] text-m3-on-surface-variant/85 leading-relaxed px-1">
				Verify that the PIN code matches on the sender's device. You can copy the content to your clipboard once accepted.
			</p>
			<p v-else class="text-[11px] text-m3-on-surface-variant/85 leading-relaxed px-1">
				Files will be saved to your configured downloads folder. Verify that the PIN code matches on the sender's device.
			</p>
		</div>

		<!-- Footer Actions: Decline & Accept -->
		<template #footer>
			<UiButton
				variant="ghost"
				size="sm"
				class="text-m3-error hover:bg-m3-error/10"
				:disabled="isActionPending"
				@click="handleDecline">
				Decline
			</UiButton>
			<UiButton
				variant="primary"
				size="sm"
				icon="download"
				:disabled="isActionPending"
				@click="handleAccept">
				Accept
			</UiButton>
		</template>
	</UiDialog>
</template>
