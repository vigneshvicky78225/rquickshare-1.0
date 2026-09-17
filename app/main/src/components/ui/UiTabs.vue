<script setup lang="ts">
import UiIcon from './UiIcon.vue';

export interface TabItem {
	id: string;
	label: string;
	icon?: string;
	badge?: number | string;
}

interface Props {
	tabs: TabItem[];
	modelValue: string;
	variant?: 'pills' | 'segmented';
	size?: 'sm' | 'md';
}

const props = withDefaults(defineProps<Props>(), {
	variant: 'segmented',
	size: 'sm',
});

const emit = defineEmits<{
	(e: 'update:modelValue', id: string): void;
}>();

function selectTab(id: string) {
	emit('update:modelValue', id);
}

function handleKeydown(event: KeyboardEvent, currentIndex: number) {
	let nextIndex = currentIndex;
	if (event.key === 'ArrowRight') {
		nextIndex = (currentIndex + 1) % props.tabs.length;
	} else if (event.key === 'ArrowLeft') {
		nextIndex = (currentIndex - 1 + props.tabs.length) % props.tabs.length;
	} else {
		return;
	}
	event.preventDefault();
	const nextTab = props.tabs[nextIndex];
	if (nextTab) {
		selectTab(nextTab.id);
	}
}
</script>

<template>
	<nav
		role="tablist"
		class="inline-flex items-center p-1 bg-m3-surface-container-high/80 rounded-xl border border-m3-outline-variant/25 select-none"
		:class="size === 'sm' ? 'h-9 gap-0.5' : 'h-11 gap-1'">
		<button
			v-for="(tab, idx) in tabs"
			:key="tab.id"
			type="button"
			role="tab"
			:aria-selected="modelValue === tab.id"
			:tabindex="modelValue === tab.id ? 0 : -1"
			@click="selectTab(tab.id)"
			@keydown="handleKeydown($event, idx)"
			class="relative flex items-center justify-center font-medium transition-all duration-150 rounded-lg cursor-pointer focus-visible:ring-2 focus-visible:ring-m3-primary focus-visible:outline-none"
			:class="[
				size === 'sm' ? 'px-3 py-1 text-xs gap-1.5' : 'px-4 py-1.5 text-sm gap-2',
				modelValue === tab.id
					? 'bg-m3-surface text-m3-primary shadow-xs font-semibold'
					: 'text-m3-on-surface-variant hover:text-m3-on-surface hover:bg-m3-surface/50'
			]">
			<!-- Tab Icon -->
			<UiIcon
				v-if="tab.icon"
				:name="tab.icon"
				:size="size === 'sm' ? 'xs' : 'sm'" />

			<!-- Tab Label -->
			<span>{{ tab.label }}</span>

			<!-- Optional Badge -->
			<span
				v-if="tab.badge !== undefined"
				class="ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-semibold bg-m3-primary text-m3-on-primary leading-tight">
				{{ tab.badge }}
			</span>
		</button>
	</nav>
</template>
