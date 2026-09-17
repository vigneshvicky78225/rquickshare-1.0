<script setup lang="ts">
import { ref } from 'vue';
import { useAppStore } from '../../vue_lib/stores/useAppStore';
import { formatBytes, getFileIcon } from '../../vue_lib/formatters';
import { UiIcon, UiButton, UiBadge, UiCard } from '../ui';
import { convertFileSrc } from '@tauri-apps/api/core';

const store = useAppStore();
const imageLoadErrors = ref<Record<string, boolean>>({});

function handleSendToTarget() {
	if (store.targetDevice) {
		store.promptSendConfirmation(store.targetDevice);
	}
}
</script>

<template>
	<div class="flex flex-col h-full w-full select-none">
		<!-- Empty State: Primary Drop Zone -->
		<div
			v-if="store.selectedFiles.length === 0"
			tabindex="0"
			role="region"
			aria-label="Primary drop zone. Drag and drop files here, or press Enter to browse files."
			@keydown.enter.self="store.openFilePicker(false)"
			@keydown.space.self.prevent="store.openFilePicker(false)"
			class="flex-1 flex flex-col justify-center items-center rounded-3xl p-6 sm:p-8 transition-all duration-200 border-2 border-dashed relative overflow-hidden focus-visible:ring-2 focus-visible:ring-m3-primary focus-visible:outline-none"
			:class="[
				store.isDragHovering
					? 'border-m3-primary bg-m3-primary/10 shadow-md ring-4 ring-m3-primary/20 scale-[1.008]'
					: 'border-m3-outline-variant/40 bg-m3-surface hover:border-m3-primary/50 hover:bg-m3-surface-container-low/40'
			]">
			<!-- Step 1 Onboarding Indicator -->
			<div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-m3-primary/10 text-m3-primary text-xs font-semibold mb-3 select-none">
				<span class="w-4 h-4 rounded-full bg-m3-primary text-m3-on-primary flex items-center justify-center text-[10px] font-bold">1</span>
				<span>Step 1: Select files to share</span>
			</div>

			<!-- Drop Icon -->
			<div
				class="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-m3-primary/10 text-m3-primary flex items-center justify-center mb-3 sm:mb-4 transition-transform duration-200"
				:class="{ 'scale-110 -translate-y-1 text-m3-primary': store.isDragHovering }"
				aria-hidden="true">
				<UiIcon name="upload_file" size="xl" />
			</div>

			<h2 class="text-xl font-bold text-m3-on-surface tracking-tight mb-1.5 text-center">
				{{ store.isDragHovering ? 'Release files here' : 'Share anything' }}
			</h2>

			<p class="text-xs text-m3-on-surface-variant max-w-sm text-center mb-6 leading-relaxed">
				Drag and drop files or folders here, or use the buttons below to share instantly with nearby Quick Share devices.
			</p>

			<!-- Action Buttons: Browse Files & Folders -->
			<div class="flex flex-wrap items-center justify-center gap-2.5">
				<UiButton
					variant="primary"
					icon="folder_open"
					size="md"
					aria-label="Browse and select multiple files"
					@click="store.openFilePicker(false)">
					Browse files
				</UiButton>

				<UiButton
					variant="outline"
					icon="create_new_folder"
					size="md"
					aria-label="Browse and select a folder"
					@click="store.openFilePicker(true)">
					Browse folder
				</UiButton>
			</div>
		</div>

		<!-- Files Selected State: File Tray -->
		<UiCard
			v-else
			variant="default"
			padding="none"
			class="flex-1 flex flex-col overflow-hidden shadow-xs"
			:class="{ 'ring-2 ring-m3-primary bg-m3-primary/5': store.isDragHovering }">
			<!-- Staging Header -->
			<div class="flex items-center justify-between px-5 py-3.5 border-b border-m3-outline-variant/20 bg-m3-surface-container-low/50 shrink-0">
				<div class="flex items-center gap-2.5">
					<div class="w-8 h-8 rounded-xl bg-m3-primary/10 text-m3-primary flex items-center justify-center shrink-0">
						<UiIcon name="inventory_2" size="sm" />
					</div>
					<div>
						<h3 class="font-semibold text-sm text-m3-on-surface tracking-tight">
							Files staged for transfer
						</h3>
						<p class="text-xs text-m3-on-surface-variant leading-none mt-0.5">
							{{ store.selectedFiles.length }} {{ store.selectedFiles.length === 1 ? 'item' : 'items' }} · {{ formatBytes(store.totalSelectedSize) }}
						</p>
					</div>
				</div>

				<!-- Actions: Add more & Clear -->
				<div class="flex items-center gap-1.5">
					<UiButton
						variant="secondary"
						size="sm"
						icon="add"
						@click="store.openFilePicker(false)">
						Add
					</UiButton>

					<UiButton
						variant="ghost"
						size="sm"
						@click="store.clearSelectedFiles()"
						class="text-m3-error hover:bg-m3-error/10">
						Clear
					</UiButton>
				</div>
			</div>

			<!-- Files Scrollable List -->
			<div
				role="list"
				aria-label="Files staged for transfer"
				class="flex-1 overflow-y-auto p-3 space-y-1.5">
				<div
					v-for="(file, index) in store.selectedFiles"
					:key="file.path || file.name"
					role="listitem"
					class="flex items-center justify-between p-2.5 rounded-xl bg-m3-surface hover:bg-m3-surface-container-high border border-m3-outline-variant/20 transition-colors group">
					<!-- File Thumbnail / Icon & Details -->
					<div class="flex items-center gap-3 min-w-0 flex-1">
						<div class="w-10 h-10 rounded-xl bg-m3-surface-container-highest flex items-center justify-center shrink-0 overflow-hidden relative border border-m3-outline-variant/25">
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
								size="sm"
								class="text-m3-primary" />
						</div>
						<div class="min-w-0 flex-1 pr-2">
							<p class="text-xs font-semibold text-m3-on-surface truncate leading-tight" :title="file.name">
								{{ file.name }}
							</p>
							<p class="text-[11px] text-m3-on-surface-variant mt-0.5 leading-none">
								{{ formatBytes(file.size) }}
							</p>
						</div>
					</div>

					<!-- Remove File Action -->
					<button
						type="button"
						@click.stop="store.removeFile(index)"
						class="w-7 h-7 rounded-lg flex items-center justify-center text-m3-on-surface-variant hover:text-m3-error hover:bg-m3-error/10 transition-colors cursor-pointer opacity-70 group-hover:opacity-100 focus-visible:ring-2 focus-visible:ring-m3-primary focus:outline-none"
						:title="`Remove ${file.name}`"
						:aria-label="`Remove ${file.name} from transfer selection`">
						<UiIcon name="close" size="xs" />
					</button>
				</div>
			</div>

			<!-- Bottom Guidance Footer -->
			<div class="px-4 py-2.5 bg-m3-surface-container-low/60 border-t border-m3-outline-variant/20 flex items-center justify-between text-xs text-m3-on-surface-variant shrink-0">
				<div class="flex items-center gap-1.5 min-w-0">
					<UiIcon name="touch_app" size="xs" class="text-m3-primary shrink-0" />
					<span class="truncate">Select a nearby device on the right to send</span>
				</div>

				<div v-if="store.targetDevice" class="flex items-center gap-2 shrink-0">
					<UiBadge
						status="info"
						variant="pill"
						size="sm">
						Target: {{ store.targetDevice.name }}
					</UiBadge>
					<UiButton
						variant="primary"
						size="sm"
						icon="send"
						@click="handleSendToTarget">
						Send
					</UiButton>
				</div>
			</div>
		</UiCard>
	</div>
</template>
