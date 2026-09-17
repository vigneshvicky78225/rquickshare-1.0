<script setup lang="ts">
import { computed } from 'vue';
import UiIcon from './UiIcon.vue';

interface Props {
	status?: 'success' | 'warning' | 'error' | 'info' | 'neutral';
	variant?: 'subtle' | 'pill' | 'outline';
	pulse?: boolean;
	icon?: string;
	size?: 'sm' | 'md';
}

const props = withDefaults(defineProps<Props>(), {
	status: 'neutral',
	variant: 'subtle',
	pulse: false,
	size: 'sm',
});

const statusClasses = computed(() => {
	switch (props.status) {
	case 'success':
		return props.variant === 'outline'
			? 'border border-m3-success text-m3-success bg-transparent'
			: 'bg-m3-success-container text-m3-on-success-container';
	case 'warning':
		return props.variant === 'outline'
			? 'border border-m3-warning text-m3-warning bg-transparent'
			: 'bg-m3-warning-container text-m3-on-warning-container';
	case 'error':
		return props.variant === 'outline'
			? 'border border-m3-error text-m3-error bg-transparent'
			: 'bg-m3-error-container text-m3-on-error-container';
	case 'info':
		return props.variant === 'outline'
			? 'border border-m3-info text-m3-info bg-transparent'
			: 'bg-m3-info-container text-m3-on-info-container';
	case 'neutral':
	default:
		return props.variant === 'outline'
			? 'border border-m3-outline-variant/50 text-m3-on-surface-variant bg-transparent'
			: 'bg-m3-surface-variant text-m3-on-surface-variant';
	}
});

const dotColor = computed(() => {
	switch (props.status) {
	case 'success': return 'bg-m3-success';
	case 'warning': return 'bg-m3-warning';
	case 'error': return 'bg-m3-error';
	case 'info': return 'bg-m3-info';
	case 'neutral':
	default: return 'bg-m3-outline';
	}
});
</script>

<template>
	<span
		class="inline-flex items-center font-medium select-none"
		:class="[
			statusClasses,
			size === 'sm' ? 'h-6 px-2.5 text-[11px] gap-1.5' : 'h-7 px-3 text-xs gap-2',
			variant === 'pill' ? 'rounded-full' : 'rounded-lg'
		]">
		<!-- Status Pulse Dot -->
		<span
			v-if="pulse"
			class="relative flex h-2 w-2 shrink-0">
			<span
				class="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75"
				:class="dotColor" />
			<span
				class="relative inline-flex rounded-full h-2 w-2"
				:class="dotColor" />
		</span>

		<!-- Optional Icon -->
		<UiIcon
			v-else-if="icon"
			:name="icon"
			size="xs" />

		<!-- Badge Content Slot -->
		<span><slot /></span>
	</span>
</template>
