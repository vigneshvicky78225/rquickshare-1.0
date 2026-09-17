<script setup lang="ts">
import { computed } from 'vue';

interface Props {
	name: string;
	size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | number;
	filled?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
	size: 'md',
	filled: true,
});

const sizeClass = computed(() => {
	if (typeof props.size === 'number') {
		return `text-[${props.size}px]`;
	}
	switch (props.size) {
	case 'xs': return 'text-[14px]';
	case 'sm': return 'text-[16px]';
	case 'md': return 'text-[20px]';
	case 'lg': return 'text-[24px]';
	case 'xl': return 'text-[32px]';
	default: return 'text-[20px]';
	}
});

const fontVariation = computed(() => {
	return props.filled
		? "'FILL' 1, 'wght' 400, 'GRAD' 0, 'opsz' 24"
		: "'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24";
});
</script>

<template>
	<span
		class="material-symbols-rounded inline-flex items-center justify-center leading-none select-none shrink-0"
		:class="sizeClass"
		:style="{ fontVariationSettings: fontVariation }"
		aria-hidden="true">
		{{ name }}
	</span>
</template>
