<script setup lang="ts">
import { computed } from 'vue';

interface Props {
	value?: number;
	max?: number;
	indeterminate?: boolean;
	variant?: 'primary' | 'success' | 'error';
	size?: 'sm' | 'md' | 'lg';
	showValue?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
	value: 0,
	max: 100,
	indeterminate: false,
	variant: 'primary',
	size: 'md',
	showValue: false,
});

const percentage = computed(() => {
	if (props.max <= 0) return 0;
	const pct = (props.value / props.max) * 100;
	return Math.min(100, Math.max(0, Math.round(pct)));
});

const barColor = computed(() => {
	switch (props.variant) {
	case 'success': return 'bg-m3-success';
	case 'error': return 'bg-m3-error';
	case 'primary':
	default: return 'bg-m3-primary';
	}
});

const heightClass = computed(() => {
	switch (props.size) {
	case 'sm': return 'h-1.5';
	case 'lg': return 'h-3.5';
	case 'md':
	default: return 'h-2';
	}
});
</script>

<template>
	<div class="w-full flex flex-col gap-1 select-none">
		<div
			v-if="showValue"
			class="flex justify-between items-center text-xs font-medium text-m3-on-surface-variant">
			<span>Progress</span>
			<span>{{ percentage }}%</span>
		</div>

		<!-- Track -->
		<div
			class="w-full bg-m3-surface-container-highest/80 overflow-hidden rounded-full relative"
			:class="heightClass"
			role="progressbar"
			:aria-valuenow="indeterminate ? undefined : percentage"
			:aria-valuemin="0"
			:aria-valuemax="100">
			<!-- Indeterminate Animation -->
			<div
				v-if="indeterminate"
				class="h-full w-1/3 rounded-full animate-indeterminate"
				:class="barColor" />

			<!-- Determinate Fill -->
			<div
				v-else
				class="h-full rounded-full transition-all duration-200 ease-out"
				:class="barColor"
				:style="{ width: `${percentage}%` }" />
		</div>
	</div>
</template>

<style scoped>
@keyframes indeterminate {
	0% {
		transform: translateX(-100%);
	}
	50% {
		transform: translateX(150%);
	}
	100% {
		transform: translateX(350%);
	}
}

.animate-indeterminate {
	animation: indeterminate 1.8s cubic-bezier(0.65, 0.815, 0.735, 0.395) infinite;
}

@media (prefers-reduced-motion: reduce) {
	.animate-indeterminate {
		animation-duration: 0.01ms !important;
	}
}
</style>
