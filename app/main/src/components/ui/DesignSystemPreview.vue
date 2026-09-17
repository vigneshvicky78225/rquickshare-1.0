<script setup lang="ts">
import { ref } from 'vue';
import {
	UiIcon,
	UiButton,
	UiCard,
	UiInput,
	UiBadge,
	UiProgress,
	UiDialog,
	UiTabs,
	TabItem,
} from './index';
import { useAppStore } from '../../vue_lib/stores/useAppStore';

const store = useAppStore();

const activePreviewTab = ref('all');
const previewTabs: TabItem[] = [
	{ id: 'all', label: 'All Elements', icon: 'grid_view' },
	{ id: 'buttons', label: 'Buttons', icon: 'smart_button' },
	{ id: 'inputs', label: 'Inputs', icon: 'edit' },
	{ id: 'surfaces', label: 'Cards & Surfaces', icon: 'layers' },
	{ id: 'status', label: 'Status & Progress', icon: 'timelapse' },
];

// Interactive state for testing components
const sampleInput = ref('Linux Quick Share');
const sampleErrorInput = ref('Invalid hostname');
const progressValue = ref(68);
const isDialogOpen = ref(false);
const isButtonLoading = ref(false);

function triggerButtonLoading() {
	isButtonLoading.value = true;
	setTimeout(() => {
		isButtonLoading.value = false;
	}, 2000);
}

function selectTheme(theme: 'System' | 'Light' | 'Dark') {
	store.setSetting('theme', theme);
}

function toggleReducedMotion() {
	store.setSetting('reduceMotion', !store.settings.reduceMotion);
}
</script>

<template>
	<div class="w-full h-full flex flex-col bg-m3-surface text-m3-on-surface overflow-y-auto p-6 gap-6 select-none">
		<!-- Header / Controls Bar -->
		<div class="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-m3-outline-variant/30">
			<div>
				<div class="flex items-center gap-2">
					<span class="material-symbols-rounded text-m3-primary text-2xl">palette</span>
					<h1 class="text-xl font-bold tracking-tight text-m3-on-surface">
						RQuickShare V2 Design System
					</h1>
					<UiBadge status="info" variant="pill">
						Reference Spec
					</UiBadge>
				</div>
				<p class="text-xs text-m3-on-surface-variant mt-0.5">
					Minimal, modern, native-feeling Linux desktop design system & tokens.
				</p>
			</div>

			<!-- Quick Global Toggles -->
			<div class="flex items-center gap-2">
				<!-- Theme Selector -->
				<div class="flex items-center bg-m3-surface-container rounded-xl p-1 border border-m3-outline-variant/30">
					<button
						v-for="t in (['Light', 'Dark', 'System'] as const)"
						:key="t"
						@click="selectTheme(t)"
						class="px-2.5 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer"
						:class="store.settings.theme === t ? 'bg-m3-primary text-m3-on-primary font-semibold' : 'text-m3-on-surface-variant hover:text-m3-on-surface'">
						{{ t }}
					</button>
				</div>

				<!-- Reduced Motion Toggle -->
				<UiButton
					size="sm"
					:variant="store.settings.reduceMotion ? 'primary' : 'outline'"
					icon="motion_photos_off"
					@click="toggleReducedMotion">
					{{ store.settings.reduceMotion ? 'Reduced Motion: ON' : 'Motion: Normal' }}
				</UiButton>
			</div>
		</div>

		<!-- Component Category Tabs -->
		<div class="flex justify-start">
			<UiTabs
				v-model="activePreviewTab"
				:tabs="previewTabs"
				size="sm" />
		</div>

		<!-- 1. Buttons Showcase -->
		<section
			v-if="activePreviewTab === 'all' || activePreviewTab === 'buttons'"
			class="flex flex-col gap-3">
			<h2 class="text-sm font-semibold tracking-wide text-m3-on-surface uppercase text-label text-m3-primary">
				Buttons & Interactive Controls
			</h2>
			<UiCard variant="default" class="flex flex-col gap-4">
				<!-- Variants -->
				<div class="flex flex-wrap items-center gap-3">
					<UiButton variant="primary">
						Primary Filled
					</UiButton>
					<UiButton variant="secondary">
						Secondary Tonal
					</UiButton>
					<UiButton variant="outline">
						Outline
					</UiButton>
					<UiButton variant="ghost">
						Ghost Text
					</UiButton>
					<UiButton variant="danger">
						Danger Action
					</UiButton>
				</div>

				<!-- Sizes & Icons -->
				<div class="flex flex-wrap items-center gap-3 pt-3 border-t border-m3-outline-variant/20">
					<UiButton size="sm" icon="send">
						Small (32px)
					</UiButton>
					<UiButton size="md" icon="folder">
						Medium (36px)
					</UiButton>
					<UiButton size="lg" icon="cloud_download">
						Large (44px)
					</UiButton>
					<UiButton size="icon" icon="settings" title="Icon Button" />
				</div>

				<!-- States: Loading & Disabled -->
				<div class="flex flex-wrap items-center gap-3 pt-3 border-t border-m3-outline-variant/20">
					<UiButton
						variant="primary"
						:loading="isButtonLoading"
						@click="triggerButtonLoading">
						{{ isButtonLoading ? 'Processing...' : 'Click to Test Loading' }}
					</UiButton>
					<UiButton variant="secondary" :disabled="true">
						Disabled State
					</UiButton>
					<UiButton variant="outline" :disabled="true" icon="block">
						Disabled Outline
					</UiButton>
				</div>
			</UiCard>
		</section>

		<!-- 2. Inputs & Form Controls -->
		<section
			v-if="activePreviewTab === 'all' || activePreviewTab === 'inputs'"
			class="flex flex-col gap-3">
			<h2 class="text-sm font-semibold tracking-wide text-m3-on-surface uppercase text-label text-m3-primary">
				Inputs & Fields
			</h2>
			<UiCard variant="default" class="grid grid-cols-1 md:grid-cols-2 gap-4">
				<UiInput
					v-model="sampleInput"
					label="Device Display Name"
					icon="laptop"
					clearable
					helper-text="Visible to nearby Quick Share receivers." />

				<UiInput
					v-model="sampleErrorInput"
					label="Validation State Example"
					icon="error"
					error="Connection rejected by peer." />

				<UiInput
					model-value="/home/vicky/Downloads"
					label="Download Destination (Readonly)"
					icon="folder"
					readonly
					helper-text="Click Browse in settings to change directory." />

				<UiInput
					model-value="Unavailable on this interface"
					label="Disabled Field"
					icon="lock"
					disabled />
			</UiCard>
		</section>

		<!-- 3. Status Badges & Progress Indicators -->
		<section
			v-if="activePreviewTab === 'all' || activePreviewTab === 'status'"
			class="flex flex-col gap-3">
			<h2 class="text-sm font-semibold tracking-wide text-m3-on-surface uppercase text-label text-m3-primary">
				Status Badges & Progress Indicators
			</h2>
			<UiCard variant="default" class="flex flex-col gap-5">
				<!-- Badges with and without pulse -->
				<div class="flex flex-wrap items-center gap-3">
					<UiBadge status="success" variant="pill" pulse>
						Online / Discoverable
					</UiBadge>
					<UiBadge status="warning" variant="pill" pulse>
						Temporarily Visible (10m)
					</UiBadge>
					<UiBadge status="info" variant="pill">
						Transferring
					</UiBadge>
					<UiBadge status="error" variant="pill">
						Connection Refused
					</UiBadge>
					<UiBadge status="neutral" variant="pill">
						Hidden
					</UiBadge>
					<UiBadge status="success" variant="outline" icon="verified">
						Verified Key
					</UiBadge>
				</div>

				<!-- Progress Bars -->
				<div class="flex flex-col gap-3 pt-3 border-t border-m3-outline-variant/20">
					<div class="flex items-center justify-between text-xs font-semibold text-m3-on-surface">
						<span>Transfer Progress (Adjustable Slider: {{ progressValue }}%)</span>
						<input
							type="range"
							min="0"
							max="100"
							v-model.number="progressValue"
							class="w-32 cursor-pointer">
					</div>
					<UiProgress :value="progressValue" :max="100" variant="primary" show-value />
					<UiProgress :value="100" :max="100" variant="success" size="sm" />
					<div class="text-xs font-medium text-m3-on-surface-variant mt-1">
						Indeterminate Scanning Mode:
					</div>
					<UiProgress :indeterminate="true" variant="primary" size="sm" />
				</div>
			</UiCard>
		</section>

		<!-- 4. Surfaces, Cards & Dialogs -->
		<section
			v-if="activePreviewTab === 'all' || activePreviewTab === 'surfaces'"
			class="flex flex-col gap-3">
			<h2 class="text-sm font-semibold tracking-wide text-m3-on-surface uppercase text-label text-m3-primary">
				Surfaces & Modal Dialogs
			</h2>
			<div class="grid grid-cols-1 md:grid-cols-3 gap-4">
				<UiCard variant="default">
					<div class="text-sm font-semibold mb-1">
						Standard Surface Card
					</div>
					<div class="text-xs text-m3-on-surface-variant">
						Subtle 1px border, default container surface color. Used for panels, lists, and settings.
					</div>
				</UiCard>

				<UiCard variant="elevated">
					<div class="text-sm font-semibold mb-1">
						Elevated Surface Card
					</div>
					<div class="text-xs text-m3-on-surface-variant">
						Slightly higher contrast surface with soft elevation shadow. Used for focused items.
					</div>
				</UiCard>

				<UiCard variant="interactive" @click="isDialogOpen = true">
					<div class="flex items-center justify-between">
						<span class="text-sm font-semibold">Interactive Card</span>
						<UiIcon name="open_in_new" size="xs" class="text-m3-primary" />
					</div>
					<div class="text-xs text-m3-on-surface-variant mt-1">
						Hover and keyboard focus ring. Click to test the accessible UiDialog modal!
					</div>
				</UiCard>
			</div>
		</section>

		<!-- Test Dialog Instance -->
		<UiDialog
			v-model:open="isDialogOpen"
			title="Nearby Share Request"
			description="Pixel 8 Pro wants to share 3 files (42.8 MB) with you.">
			<div class="flex flex-col gap-3 py-2">
				<div class="p-3 bg-m3-surface-container rounded-xl flex items-center justify-between">
					<div class="flex items-center gap-2">
						<UiIcon name="phone_android" size="sm" class="text-m3-primary" />
						<span class="text-xs font-semibold">Pixel 8 Pro</span>
					</div>
					<UiBadge status="info" variant="pill">
						PIN: 8492
					</UiBadge>
				</div>
				<p class="text-xs text-m3-on-surface-variant">
					Files will be downloaded to <span class="font-mono text-m3-on-surface">/home/vicky/Downloads</span>.
				</p>
			</div>

			<template #footer>
				<UiButton variant="ghost" @click="isDialogOpen = false">
					Decline
				</UiButton>
				<UiButton variant="primary" icon="check" @click="isDialogOpen = false">
					Accept Transfer
				</UiButton>
			</template>
		</UiDialog>
	</div>
</template>
