<script setup lang="ts">
import { watch, onMounted, onUnmounted } from 'vue';
import UiIcon from './UiIcon.vue';

interface Props {
	open: boolean;
	title?: string;
	description?: string;
	maxWidth?: 'sm' | 'md' | 'lg' | 'xl';
	closeOnBackdrop?: boolean;
	closeOnEscape?: boolean;
	showCloseButton?: boolean;
	zIndexClass?: string;
}

const props = withDefaults(defineProps<Props>(), {
	maxWidth: 'md',
	closeOnBackdrop: true,
	closeOnEscape: true,
	showCloseButton: true,
	zIndexClass: 'z-50',
});

const emit = defineEmits<{
	(e: 'update:open', value: boolean): void;
	(e: 'close'): void;
}>();

function handleClose() {
	emit('update:open', false);
	emit('close');
}

function handleBackdropClick() {
	if (props.closeOnBackdrop) {
		handleClose();
	}
}

function handleKeydown(event: KeyboardEvent) {
	if (event.key === 'Escape' && props.open && props.closeOnEscape) {
		handleClose();
	}
}

watch(
	() => props.open,
	(val) => {
		if (val) {
			window.addEventListener('keydown', handleKeydown);
		} else {
			window.removeEventListener('keydown', handleKeydown);
		}
	},
	{ immediate: true }
);

onMounted(() => {
	if (props.open) {
		window.addEventListener('keydown', handleKeydown);
	}
});

onUnmounted(() => {
	window.removeEventListener('keydown', handleKeydown);
});
</script>

<template>
	<Teleport to="body">
		<Transition
			enter-active-class="transition duration-150 ease-out"
			enter-from-class="opacity-0"
			enter-to-class="opacity-100"
			leave-active-class="transition duration-100 ease-in"
			leave-from-class="opacity-100"
			leave-to-class="opacity-0">
			<div
				v-if="open"
				class="fixed inset-0 flex items-center justify-center p-4 bg-black/60 select-none"
				:class="zIndexClass"
				@click="handleBackdropClick"
				role="dialog"
				aria-modal="true"
				:aria-labelledby="title ? 'dialog-title' : undefined">
				<!-- Dialog Container -->
				<Transition
					enter-active-class="transition duration-150 ease-out"
					enter-from-class="opacity-0 scale-95"
					enter-to-class="opacity-100 scale-100"
					leave-active-class="transition duration-100 ease-in"
					leave-from-class="opacity-100 scale-100"
					leave-to-class="opacity-0 scale-95">
					<div
						v-if="open"
						class="w-full bg-m3-surface text-m3-on-surface border border-m3-outline-variant/35 rounded-2xl shadow-xl flex flex-col overflow-hidden max-h-[90vh]"
						:class="{
							'max-w-sm': maxWidth === 'sm',
							'max-w-md': maxWidth === 'md',
							'max-w-lg': maxWidth === 'lg',
							'max-w-xl': maxWidth === 'xl',
						}"
						@click.stop>
						<!-- Dialog Header -->
						<div
							v-if="title || $slots.header || showCloseButton"
							class="flex items-center justify-between px-6 pt-5 pb-3 shrink-0">
							<slot name="header">
								<div class="flex flex-col">
									<h3
										v-if="title"
										id="dialog-title"
										class="text-base font-semibold text-m3-on-surface leading-snug">
										{{ title }}
									</h3>
									<p
										v-if="description"
										class="text-xs text-m3-on-surface-variant mt-0.5">
										{{ description }}
									</p>
								</div>
							</slot>

							<button
								v-if="showCloseButton"
								@click="handleClose"
								class="w-7 h-7 rounded-full flex items-center justify-center text-m3-on-surface-variant hover:bg-m3-surface-variant transition-colors ml-auto focus-visible:ring-2 focus-visible:ring-m3-primary focus:outline-none"
								title="Close dialog"
								aria-label="Close dialog">
								<UiIcon name="close" size="sm" />
							</button>
						</div>

						<!-- Dialog Body -->
						<div class="px-6 py-3 overflow-y-auto flex-1 text-sm text-m3-on-surface">
							<slot />
						</div>

						<!-- Dialog Footer -->
						<div
							v-if="$slots.footer"
							class="px-6 py-4 bg-m3-surface-container-low/70 border-t border-m3-outline-variant/20 flex items-center justify-end gap-2.5 shrink-0">
							<slot name="footer" />
						</div>
					</div>
				</Transition>
			</div>
		</Transition>
	</Teleport>
</template>
