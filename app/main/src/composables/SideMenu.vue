<script setup lang="ts">
import { TauriVM } from '../vue_lib/helper/ParamsHelper';
import { PropType } from 'vue';

const props = defineProps({
	vm: {
		type: Object as PropType<TauriVM>,
		required: true
	}
});

const emits = defineEmits(['invertVisibility', 'clearSending']);

const pluralize = (n: number, s: string) => n === 1 ? s : `${s}s`;
</script>

<template>
	<div class="w-72 p-6 bg-m3-surface text-m3-on-surface" v-if="props.vm.outboundPayload === undefined">
		<p class="mt-4 mb-2 pt-3 px-1 text-m3-on-surface-variant font-medium text-sm">
			Visibility state
		</p>
		<h4
			tabindex="0" role="button" class="btn btn-tonal flex flex-row !justify-between w-full
            items-center p-3 mt-2" @click="emits('invertVisibility')">
			<span v-if="props.vm.visibility === 'Visible'">Always visible</span>
			<span v-else-if="props.vm.visibility === 'Invisible'">Hidden from everyone</span>
			<span v-else>Temporarily visible</span>

			<span
				class="material-symbols-rounded transition-transform duration-300"
				:class="{'rotate-90': props.vm.visibility === 'Invisible'}">
				chevron_right
			</span>
		</h4>
		<p class="text-xs mt-4 pb-3 px-1 text-m3-on-surface-variant leading-relaxed">
			<span v-if="props.vm.visibility === 'Visible'">
				Nearby devices can share files with you, but you'll always be
				notified and have to approve each transfer before receiving it.
			</span>
			<span v-else-if="props.vm.visibility === 'Invisible'">
				No one can see your device at the moment. However, keep in mind that if another
				device has saved yours before, it might still attempt to start a transfer with you.
				<br>
				<br>
				You will get a notification when someone nearby is sharing
				giving you the ability to become visible for 1 minute.
			</span>
			<span v-else>
				You are temporarily visible to everyone.
			</span>
		</p>
	</div>
	<div class="w-72 p-8 flex flex-col justify-between bg-m3-surface text-m3-on-surface" v-else>
		<div>
			<p class="mt-4 mb-6 font-medium text-[15px] tracking-wide text-m3-primary uppercase">
				Sharing {{ props.vm.outboundPayload.Files.length }} {{ pluralize(props.vm.outboundPayload.Files.length, "file") }}
			</p>
			<div class="bg-m3-surface-container-high w-32 h-32 rounded-[28px] mb-6 flex justify-center items-center shadow-sm">
				<span class="material-symbols-rounded text-[48px] text-m3-primary">description</span>
			</div>
			<p v-for="f in props.vm.outboundPayload.Files" :key="f" class="overflow-hidden whitespace-nowrap text-ellipsis font-medium mb-1">
				{{ f.split('/').pop() }}
			</p>

			<p class="text-xs mt-6 text-m3-on-surface-variant leading-relaxed">
				Make sure both devices are unlocked, close together, and have bluetooth turned on. Devices you're sharing with need
				Quick Share turned on and visible to you.
			</p>
		</div>

		<p
			@click="emits('clearSending')"
			class="btn btn-filled w-full mt-8">
			Cancel
		</p>
	</div>
</template>