<script setup lang="ts">
import { computed } from 'vue';

interface Props {
	variant?: 'default' | 'elevated' | 'flat' | 'interactive';
	padding?: 'none' | 'sm' | 'md' | 'lg';
	rounded?: 'md' | 'lg' | 'xl' | '2xl';
}

const props = withDefaults(defineProps<Props>(), {
	variant: 'default',
	padding: 'md',
	rounded: '2xl',
});

const emit = defineEmits<{
	(e: 'click', event: MouseEvent): void;
}>();

const variantClasses = computed(() => {
	switch (props.variant) {
	case 'default':
		return 'bg-m3-surface-container border border-m3-outline-variant/30 text-m3-on-surface';
	case 'elevated':
		return 'bg-m3-surface-container-high border border-m3-outline-variant/35 shadow-sm text-m3-on-surface';
	case 'flat':
		return 'bg-m3-surface-container-low text-m3-on-surface';
	case 'interactive':
		return 'bg-m3-surface-container border border-m3-outline-variant/30 text-m3-on-surface cursor-pointer hover:border-m3-primary/50 hover:bg-m3-surface-container-high transition-all duration-150 active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-m3-primary focus-visible:outline-none';
	default:
		return 'bg-m3-surface-container border border-m3-outline-variant/30 text-m3-on-surface';
	}
});

const paddingClasses = computed(() => {
	switch (props.padding) {
	case 'none': return 'p-0';
	case 'sm': return 'p-3';
	case 'md': return 'p-4';
	case 'lg': return 'p-6';
	default: return 'p-4';
	}
});

const roundedClasses = computed(() => {
	switch (props.rounded) {
	case 'md': return 'rounded-lg';
	case 'lg': return 'rounded-xl';
	case 'xl': return 'rounded-2xl';
	case '2xl': return 'rounded-2xl';
	default: return 'rounded-2xl';
	}
});

function handleClick(event: MouseEvent) {
	if (props.variant === 'interactive') {
		emit('click', event);
	}
}
</script>

<template>
	<div
		:class="[variantClasses, paddingClasses, roundedClasses]"
		:tabindex="variant === 'interactive' ? 0 : undefined"
		:role="variant === 'interactive' ? 'button' : undefined"
		@click="handleClick"
		@keydown.enter.space.prevent="handleClick($event as any)">
		<slot />
	</div>
</template>
