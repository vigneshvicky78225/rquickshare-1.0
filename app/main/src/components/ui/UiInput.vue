<script setup lang="ts">
import { computed } from 'vue';
import UiIcon from './UiIcon.vue';

interface Props {
	modelValue?: string | number;
	label?: string;
	placeholder?: string;
	disabled?: boolean;
	readonly?: boolean;
	error?: string;
	helperText?: string;
	icon?: string;
	clearable?: boolean;
	type?: string;
	size?: 'sm' | 'md';
}

const props = withDefaults(defineProps<Props>(), {
	modelValue: '',
	placeholder: '',
	disabled: false,
	readonly: false,
	clearable: false,
	type: 'text',
	size: 'md',
});

const emit = defineEmits<{
	(e: 'update:modelValue', val: string): void;
	(e: 'clear'): void;
}>();

function onInput(event: Event) {
	const target = event.target as HTMLInputElement;
	emit('update:modelValue', target.value);
}

function handleClear() {
	emit('update:modelValue', '');
	emit('clear');
}

const hasValue = computed(() => {
	return props.modelValue !== '' && props.modelValue !== null && props.modelValue !== undefined;
});
</script>

<template>
	<div class="flex flex-col gap-1.5 w-full">
		<!-- Label -->
		<label
			v-if="label"
			class="text-xs font-semibold text-m3-on-surface select-none">
			{{ label }}
		</label>

		<!-- Input Container -->
		<div
			class="flex items-center w-full bg-m3-surface-container-low border transition-all duration-150 rounded-xl px-3"
			:class="[
				size === 'sm' ? 'h-8 text-xs' : 'h-10 text-sm',
				error
					? 'border-m3-error focus-within:border-m3-error focus-within:ring-2 focus-within:ring-m3-error/20'
					: 'border-m3-outline-variant/40 hover:border-m3-outline/60 focus-within:border-m3-primary focus-within:ring-2 focus-within:ring-m3-primary/25',
				disabled ? 'opacity-40 cursor-not-allowed pointer-events-none bg-m3-surface-container-highest/20' : ''
			]">
			<!-- Leading Icon -->
			<UiIcon
				v-if="icon"
				:name="icon"
				size="sm"
				class="mr-2 text-m3-on-surface-variant/70 shrink-0" />

			<!-- Native Input -->
			<input
				:type="type"
				:value="modelValue"
				:placeholder="placeholder"
				:disabled="disabled"
				:readonly="readonly"
				@input="onInput"
				class="w-full h-full bg-transparent text-m3-on-surface placeholder:text-m3-on-surface-variant/50 focus:outline-none select-text">

			<!-- Clear Button -->
			<button
				v-if="clearable && hasValue && !disabled && !readonly"
				type="button"
				@click="handleClear"
				class="ml-1 text-m3-on-surface-variant/60 hover:text-m3-on-surface transition-colors p-0.5 rounded-full cursor-pointer focus:outline-none"
				title="Clear">
				<UiIcon name="close" size="xs" />
			</button>
		</div>

		<!-- Error or Helper Text -->
		<div
			v-if="error || helperText"
			class="text-[11px] leading-tight px-1 select-none"
			:class="error ? 'text-m3-error font-medium' : 'text-m3-on-surface-variant/75'">
			{{ error || helperText }}
		</div>
	</div>
</template>
