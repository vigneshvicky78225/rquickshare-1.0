<script setup lang="ts">
import TitleBar from './components/TitleBar.vue';
import MainLayout from './components/v2/MainLayout.vue';
</script>

<template>
	<div class="w-screen h-screen select-none cursor-default bg-transparent p-1.5">
		<div class="w-full h-full flex flex-col rounded-2xl overflow-hidden shadow-2xl border border-m3-outline-variant/30 bg-m3-surface">
			<TitleBar />
			<Suspense>
				<MainLayout class="flex-1 min-h-0" />
			</Suspense>
		</div>
	</div>
</template>
