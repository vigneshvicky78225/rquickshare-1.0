<script setup lang="ts">
import HomePage from './components/HomePage.vue'
import TitleBar from './components/TitleBar.vue'
</script>

<template>
	<div class="w-screen h-screen select-none cursor-default bg-transparent p-2">
		<div class="w-full h-full flex flex-col rounded-xl overflow-hidden shadow-2xl border border-m3-surface-variant/50 bg-m3-surface">
			<TitleBar />
			<Suspense>
				<HomePage class="flex-1 min-h-0" />
			</Suspense>
		</div>
	</div>
</template>
