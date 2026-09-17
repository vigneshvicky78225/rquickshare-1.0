<script setup lang="ts">
import { computed } from 'vue';
import UiIcon from './UiIcon.vue';

interface Props {
	variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
	size?: 'sm' | 'md' | 'lg' | 'icon';
	disabled?: boolean;
	loading?: boolean;
	icon?: string;
	trailingIcon?: string;
	type?: 'button' | 'submit' | 'reset';
	fullWidth?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
	variant: 'primary',
	size: 'md',
	disabled: false,
	loading: false,
	type: 'button',
	fullWidth: false,
});

const emit = defineEmits<{
	(e: 'click', event: MouseEvent): void;
}>();

const variantClasses = computed(() => {
	switch (props.variant) {
	case 'primary':
		return 'bg-m3-primary text-m3-on-primary hover:brightness-105 active:brightness-95 shadow-sm';
	case 'secondary':
		return 'bg-m3-secondary-container text-m3-on-secondary-container hover:brightness-105 active:brightness-95';
	case 'outline':
		return 'border border-m3-outline/35 bg-transparent text-m3-on-surface hover:bg-m3-surface-variant/50 active:bg-m3-surface-variant/80';
	case 'ghost':
		return 'bg-transparent text-m3-on-surface-variant hover:bg-m3-surface-variant/50 active:bg-m3-surface-variant hover:text-m3-on-surface';
	case 'danger':
		return 'bg-m3-error text-m3-on-error hover:brightness-105 active:brightness-95 shadow-sm';
	default:
		return 'bg-m3-primary text-m3-on-primary';
	}
});

const sizeClasses = computed(() => {
	switch (props.size) {
	case 'sm':
		return 'h-8 px-3 text-xs gap-1.5 rounded-lg';
	case 'md':
		return 'h-9 px-4 text-sm gap-2 rounded-xl';
	case 'lg':
		return 'h-11 px-5 text-sm font-medium gap-2.5 rounded-xl';
	case 'icon':
		return 'w-9 h-9 p-0 rounded-xl justify-center';
	default:
		return 'h-9 px-4 text-sm gap-2 rounded-xl';
	}
});

const iconSize = computed(() => {
	switch (props.size) {
	case 'sm': return 'xs';
	case 'lg': return 'lg';
	default: return 'sm';
	}
});

function handleClick(event: MouseEvent) {
	if (!props.disabled && !props.loading) {
		emit('click', event);
	}
}
</script>

<template>
	<button
		:type="type"
		:disabled="disabled || loading"
		@click="handleClick"
		class="inline-flex items-center justify-center font-medium select-none cursor-pointer transition-colors duration-150 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-m3-primary focus-visible:ring-offset-2 focus-visible:outline-none"
		:class="[
			variantClasses,
			sizeClasses,
			fullWidth ? 'w-full' : '',
			disabled || loading ? 'opacity-40 cursor-not-allowed pointer-events-none active:scale-100' : ''
		]">
		<!-- Loading Spinner -->
		<svg
			v-if="loading"
			class="animate-spin text-current"
			:class="size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4'"
			xmlns="http://www.w3.org/2000/svg"
			fill="none"
			viewBox="0 0 24 24">
			<circle
				class="opacity-25" cx="12" cy="12" r="10"
				stroke="currentColor" stroke-width="3" />
			<path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
		</svg>

		<!-- Leading Icon -->
		<UiIcon
			v-else-if="icon"
			:name="icon"
			:size="iconSize" />

		<!-- Button Label Slot -->
		<slot />

		<!-- Trailing Icon -->
		<UiIcon
			v-if="!loading && trailingIcon"
			:name="trailingIcon"
			:size="iconSize" />
	</button>
</template>
