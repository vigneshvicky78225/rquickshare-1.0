<script setup lang="ts">
import { DisplayedItem } from '../vue_lib';
import { utils } from '../vue_lib';
import { PropType } from 'vue';

defineProps({
	item: {
		type: Object as PropType<DisplayedItem>,
		required: true
	}
});
</script>

<template>
	<div>
		<div class="relative w-[62px] h-[62px]">
			<svg
				v-if="item.ack_bytes" width="62" height="62" viewBox="0 0 250 250"
				class="circular-progress" :style="utils.getProgress(item)"
				:class="{'error': item.state && ['Cancelled', 'Rejected', 'Disconnected'].includes(item.state)}">
				<circle class="bg" />
				<circle class="fg" />
			</svg>
			<div class="h-14 w-14 rounded-full bg-m3-surface text-m3-primary shadow-sm absolute top-0 left-0 bottom-0 right-0 m-auto">
				<span v-if="item.state === 'Finished'" class="material-symbols-rounded text-[24px] w-full h-full flex items-center justify-center">check_circle</span>
				<span v-else-if="item.deviceType === 'Laptop'" class="material-symbols-rounded text-[24px] w-full h-full flex items-center justify-center">computer</span>
				<span v-else-if="item.deviceType === 'Phone'" class="material-symbols-rounded text-[24px] w-full h-full flex items-center justify-center">smartphone</span>
				<span v-else-if="item.deviceType === 'Tablet'" class="material-symbols-rounded text-[24px] w-full h-full flex items-center justify-center">tablet_mac</span>
				<span v-else class="material-symbols-rounded text-[24px] w-full h-full flex items-center justify-center">devices</span>
			</div>
		</div>

		<p
			v-if="(item.state === 'WaitingForUserConsent' || item.state === 'SentIntroduction') && item.pin_code"
			class="text-center inline-flex gap-1 mt-4 text-sm font-medium text-m3-on-surface-variant items-center">
			<span class="material-symbols-rounded text-[18px]">verified_user</span>
			{{ item.pin_code }}
		</p>
	</div>
</template>