<script setup lang="ts">
import { useAppStore } from '../../vue_lib/stores/useAppStore';
import { formatBytes, getFileIcon } from '../../vue_lib/formatters';

const store = useAppStore();
</script>

<template>
	<div class="flex flex-col h-full w-full">
		<!-- Empty state: Large Drop Zone -->
		<div
			v-if="store.selectedFiles.length === 0"
			class="flex-1 flex flex-col justify-center items-center border-2 border-dashed rounded-3xl p-8 transition-all duration-200"
			:class="[
				store.isDragHovering
					? 'border-m3-primary bg-m3-primary/10 scale-[1.01] shadow-lg ring-4 ring-m3-primary/20'
					: 'border-m3-outline-variant/40 bg-m3-surface hover:border-m3-primary/60 hover:bg-m3-surface-container-high/40'
			]">
			<div
				class="w-16 h-16 rounded-2xl bg-m3-primary/10 text-m3-primary flex items-center justify-center mb-4 transition-transform duration-200"
				:class="{ 'scale-110 -translate-y-1': store.isDragHovering }">
				<span class="material-symbols-rounded text-[36px]">upload_file</span>
			</div>

			<h3 class="text-xl font-semibold text-m3-on-surface tracking-tight mb-1">
				{{ store.isDragHovering ? 'Release anywhere to share' : 'Share anything' }}
			</h3>

			<p class="text-sm text-m3-on-surface-variant max-w-sm text-center mb-6 leading-relaxed">
				Drop files or folders here to send to any nearby Android or Linux Quick Share device.
			</p>

			<button
				@click="store.openFilePicker()"
				class="btn btn-filled shadow-sm flex items-center gap-2">
				<span class="material-symbols-rounded text-[20px]">folder_open</span>
				<span>Browse files</span>
			</button>
		</div>

		<!-- Files Selected State: File Tray -->
		<div
			v-else
			class="flex-1 flex flex-col bg-m3-surface rounded-3xl border border-m3-outline-variant/30 p-5 shadow-sm overflow-hidden"
			:class="{ 'ring-2 ring-m3-primary bg-m3-primary/5': store.isDragHovering }">
			<!-- Header of Selected Files -->
			<div class="flex items-center justify-between pb-3 border-b border-m3-outline-variant/20 mb-3">
				<div>
					<h3 class="font-semibold text-base text-m3-on-surface tracking-tight">
						Ready to send
					</h3>
					<p class="text-xs text-m3-on-surface-variant">
						{{ store.selectedFiles.length }} {{ store.selectedFiles.length === 1 ? 'file' : 'files' }} · {{ formatBytes(store.totalSelectedSize) }}
					</p>
				</div>

				<div class="flex items-center gap-2">
					<button
						@click="store.openFilePicker()"
						class="btn btn-tonal !h-8 !px-3 !text-xs flex items-center gap-1">
						<span class="material-symbols-rounded text-[16px]">add</span>
						<span>Add</span>
					</button>

					<button
						@click="store.clearSelectedFiles()"
						class="btn btn-text !h-8 !px-3 !text-xs text-m3-error hover:bg-m3-error/10"
						title="Clear selection">
						<span>Clear</span>
					</button>
				</div>
			</div>

			<!-- Files Scrollable List -->
			<div class="flex-1 overflow-y-auto space-y-2 pr-1">
				<div
					v-for="(file, index) in store.selectedFiles"
					:key="file.path || file.name"
					class="flex items-center justify-between p-3 rounded-2xl bg-m3-surface-container hover:bg-m3-surface-container-high transition-colors group">
					<div class="flex items-center gap-3 min-w-0 flex-1">
						<div class="w-10 h-10 rounded-xl bg-m3-primary/10 text-m3-primary flex items-center justify-center shrink-0">
							<span class="material-symbols-rounded text-[22px]">
								{{ getFileIcon(file.mimeType || file.name) }}
							</span>
						</div>
						<div class="min-w-0 flex-1">
							<p class="text-sm font-medium text-m3-on-surface truncate leading-tight" :title="file.name">
								{{ file.name }}
							</p>
							<p class="text-xs text-m3-on-surface-variant mt-0.5">
								{{ formatBytes(file.size) }}
							</p>
						</div>
					</div>

					<button
						@click.stop="store.removeFile(index)"
						class="w-8 h-8 rounded-full flex items-center justify-center text-m3-on-surface-variant hover:text-m3-error hover:bg-m3-error/10 transition-colors opacity-70 group-hover:opacity-100"
						title="Remove file">
						<span class="material-symbols-rounded text-[18px]">close</span>
					</button>
				</div>
			</div>

			<!-- Quick Tip Footer -->
			<div class="mt-3 pt-3 border-t border-m3-outline-variant/20 flex items-center justify-between text-xs text-m3-on-surface-variant">
				<span>Select a device on the right to start sending</span>
				<span class="material-symbols-rounded text-[18px] text-m3-primary">arrow_forward</span>
			</div>
		</div>
	</div>
</template>
