<script setup lang="ts">
import { ref } from 'vue';
import { useAppStore } from '../../vue_lib/stores/useAppStore';
import { open as tauriDialog } from '@tauri-apps/plugin-dialog';
import { open as openUrl } from '@tauri-apps/plugin-shell';

const store = useAppStore();
const activeSettingsSection = ref<'general' | 'appearance' | 'sharing' | 'about'>('general');

const tempDeviceName = ref(store.settings.deviceName);

function saveDeviceName() {
	if (tempDeviceName.value.trim().length > 0) {
		store.setSetting('deviceName', tempDeviceName.value.trim());
	}
}

async function chooseDownloadFolder() {
	try {
		const result = await tauriDialog({
			title: 'Select Destination Folder for Received Files',
			directory: true,
			multiple: false,
		});

		if (result && typeof result === 'string') {
			await store.setSetting('downloadPath', result);
		}
	} catch (e) {
		console.error('Error choosing download folder:', e);
	}
}
</script>

<template>
	<div class="flex-1 flex flex-col md:flex-row p-6 overflow-hidden bg-m3-surface-container-low select-none gap-6">
		<!-- Sidebar Categories -->
		<!-- Sidebar Categories -->
		<nav
			role="tablist"
			aria-label="Settings Categories"
			class="w-full md:w-56 flex flex-row md:flex-col gap-1.5 shrink-0">
			<div class="hidden md:block mb-3 px-2">
				<h2 class="text-xl font-bold tracking-tight text-m3-on-surface">
					Settings
				</h2>
				<p class="text-xs text-m3-on-surface-variant">
					Configure your Quick Share preferences
				</p>
			</div>

			<button
				role="tab"
				:aria-selected="activeSettingsSection === 'general'"
				:tabindex="activeSettingsSection === 'general' ? 0 : -1"
				@click="activeSettingsSection = 'general'"
				class="btn !h-10 !px-4 !text-xs font-medium rounded-2xl flex items-center justify-start gap-2.5 transition-colors focus-visible:ring-2 focus-visible:ring-m3-primary focus-visible:outline-none"
				:class="activeSettingsSection === 'general' ? 'btn-filled' : 'btn-text text-m3-on-surface-variant'">
				<span class="material-symbols-rounded text-[20px]">tune</span>
				<span>General</span>
			</button>

			<button
				role="tab"
				:aria-selected="activeSettingsSection === 'appearance'"
				:tabindex="activeSettingsSection === 'appearance' ? 0 : -1"
				@click="activeSettingsSection = 'appearance'"
				class="btn !h-10 !px-4 !text-xs font-medium rounded-2xl flex items-center justify-start gap-2.5 transition-colors focus-visible:ring-2 focus-visible:ring-m3-primary focus-visible:outline-none"
				:class="activeSettingsSection === 'appearance' ? 'btn-filled' : 'btn-text text-m3-on-surface-variant'">
				<span class="material-symbols-rounded text-[20px]">palette</span>
				<span>Appearance</span>
			</button>

			<button
				role="tab"
				:aria-selected="activeSettingsSection === 'sharing'"
				:tabindex="activeSettingsSection === 'sharing' ? 0 : -1"
				@click="activeSettingsSection = 'sharing'"
				class="btn !h-10 !px-4 !text-xs font-medium rounded-2xl flex items-center justify-start gap-2.5 transition-colors focus-visible:ring-2 focus-visible:ring-m3-primary focus-visible:outline-none"
				:class="activeSettingsSection === 'sharing' ? 'btn-filled' : 'btn-text text-m3-on-surface-variant'">
				<span class="material-symbols-rounded text-[20px]">share</span>
				<span>Sharing</span>
			</button>

			<button
				role="tab"
				:aria-selected="activeSettingsSection === 'about'"
				:tabindex="activeSettingsSection === 'about' ? 0 : -1"
				@click="activeSettingsSection = 'about'"
				class="btn !h-10 !px-4 !text-xs font-medium rounded-2xl flex items-center justify-start gap-2.5 transition-colors focus-visible:ring-2 focus-visible:ring-m3-primary focus-visible:outline-none"
				:class="activeSettingsSection === 'about' ? 'btn-filled' : 'btn-text text-m3-on-surface-variant'">
				<span class="material-symbols-rounded text-[20px]">info</span>
				<span>About</span>
			</button>
		</nav>

		<!-- Content Panel -->
		<div class="flex-1 bg-m3-surface rounded-3xl p-6 border border-m3-outline-variant/30 shadow-sm overflow-y-auto">
			<!-- Section 1: General -->
			<div v-if="activeSettingsSection === 'general'" class="space-y-4">
				<h3 class="font-semibold text-base text-m3-on-surface mb-3">
					General Settings
				</h3>

				<!-- Autostart -->
				<div
					tabindex="0"
					role="switch"
					:aria-checked="store.settings.autostart"
					aria-label="Start on boot: Automatically launch RQuickShare on system startup"
					@click="store.setSetting('autostart', !store.settings.autostart)"
					@keydown.space.prevent="store.setSetting('autostart', !store.settings.autostart)"
					@keydown.enter.prevent="store.setSetting('autostart', !store.settings.autostart)"
					class="flex items-center justify-between p-3.5 rounded-2xl bg-m3-surface-container hover:bg-m3-surface-container-high transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-m3-primary focus-visible:outline-none">
					<div>
						<h4 class="text-sm font-semibold text-m3-on-surface">
							Start on boot
						</h4>
						<p class="text-xs text-m3-on-surface-variant">
							Automatically launch RQuickShare on system startup
						</p>
					</div>
					<input
						type="checkbox"
						tabindex="-1"
						aria-hidden="true"
						:checked="store.settings.autostart"
						class="w-5 h-5 accent-m3-primary cursor-pointer pointer-events-none">
				</div>

				<!-- Keep Running on Close (RealClose) -->
				<div
					tabindex="0"
					role="switch"
					:aria-checked="!store.settings.realclose"
					aria-label="Minimize to tray on close: Keep RQuickShare running in background system tray when window is closed"
					@click="store.setSetting('realclose', !store.settings.realclose)"
					@keydown.space.prevent="store.setSetting('realclose', !store.settings.realclose)"
					@keydown.enter.prevent="store.setSetting('realclose', !store.settings.realclose)"
					class="flex items-center justify-between p-3.5 rounded-2xl bg-m3-surface-container hover:bg-m3-surface-container-high transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-m3-primary focus-visible:outline-none">
					<div>
						<h4 class="text-sm font-semibold text-m3-on-surface">
							Minimize to tray on close
						</h4>
						<p class="text-xs text-m3-on-surface-variant">
							Keep RQuickShare running in background system tray when window is closed
						</p>
					</div>
					<input
						type="checkbox"
						tabindex="-1"
						aria-hidden="true"
						:checked="!store.settings.realclose"
						class="w-5 h-5 accent-m3-primary cursor-pointer pointer-events-none">
				</div>

				<!-- Start Minimized -->
				<div
					tabindex="0"
					role="switch"
					:aria-checked="store.settings.startminimized"
					aria-label="Start minimized: Start the application silently in system tray"
					@click="store.setSetting('startminimized', !store.settings.startminimized)"
					@keydown.space.prevent="store.setSetting('startminimized', !store.settings.startminimized)"
					@keydown.enter.prevent="store.setSetting('startminimized', !store.settings.startminimized)"
					class="flex items-center justify-between p-3.5 rounded-2xl bg-m3-surface-container hover:bg-m3-surface-container-high transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-m3-primary focus-visible:outline-none">
					<div>
						<h4 class="text-sm font-semibold text-m3-on-surface">
							Start minimized
						</h4>
						<p class="text-xs text-m3-on-surface-variant">
							Start the application silently in system tray
						</p>
					</div>
					<input
						type="checkbox"
						tabindex="-1"
						aria-hidden="true"
						:checked="store.settings.startminimized"
						class="w-5 h-5 accent-m3-primary cursor-pointer pointer-events-none">
				</div>
			</div>

			<!-- Section 2: Appearance -->
			<div v-else-if="activeSettingsSection === 'appearance'" class="space-y-4">
				<h3 class="font-semibold text-base text-m3-on-surface mb-3">
					Appearance & Motion
				</h3>

				<!-- Theme Selector -->
				<div class="p-4 rounded-2xl bg-m3-surface-container">
					<label class="block text-sm font-semibold text-m3-on-surface mb-1">
						Interface Theme
					</label>
					<p class="text-xs text-m3-on-surface-variant mb-3">
						Select your preferred visual style
					</p>

					<div role="radiogroup" aria-label="Interface Theme" class="grid grid-cols-3 gap-2">
						<button
							role="radio"
							:aria-checked="store.settings.theme === 'System'"
							@click="store.setSetting('theme', 'System')"
							class="btn !h-9 !text-xs rounded-xl font-medium focus-visible:ring-2 focus-visible:ring-m3-primary focus-visible:outline-none"
							:class="store.settings.theme === 'System' ? 'btn-filled shadow-xs' : 'btn-tonal'">
							System
						</button>
						<button
							role="radio"
							:aria-checked="store.settings.theme === 'Light'"
							@click="store.setSetting('theme', 'Light')"
							class="btn !h-9 !text-xs rounded-xl font-medium focus-visible:ring-2 focus-visible:ring-m3-primary focus-visible:outline-none"
							:class="store.settings.theme === 'Light' ? 'btn-filled shadow-xs' : 'btn-tonal'">
							Light
						</button>
						<button
							role="radio"
							:aria-checked="store.settings.theme === 'Dark'"
							@click="store.setSetting('theme', 'Dark')"
							class="btn !h-9 !text-xs rounded-xl font-medium focus-visible:ring-2 focus-visible:ring-m3-primary focus-visible:outline-none"
							:class="store.settings.theme === 'Dark' ? 'btn-filled shadow-xs' : 'btn-tonal'">
							Dark
						</button>
					</div>
				</div>

				<!-- Reduce Motion (Accessibility) -->
				<div
					tabindex="0"
					role="switch"
					:aria-checked="store.settings.reduceMotion"
					aria-label="Reduce motion: Disable radar animations and particle effects for a calmer, accessible experience"
					@click="store.setSetting('reduceMotion', !store.settings.reduceMotion)"
					@keydown.space.prevent="store.setSetting('reduceMotion', !store.settings.reduceMotion)"
					@keydown.enter.prevent="store.setSetting('reduceMotion', !store.settings.reduceMotion)"
					class="flex items-center justify-between p-3.5 rounded-2xl bg-m3-surface-container hover:bg-m3-surface-container-high transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-m3-primary focus-visible:outline-none">
					<div>
						<h4 class="text-sm font-semibold text-m3-on-surface">
							Reduce motion
						</h4>
						<p class="text-xs text-m3-on-surface-variant">
							Disable radar animations and particle effects for a calmer, accessible experience
						</p>
					</div>
					<input
						type="checkbox"
						tabindex="-1"
						aria-hidden="true"
						:checked="store.settings.reduceMotion"
						class="w-5 h-5 accent-m3-primary cursor-pointer pointer-events-none">
				</div>
			</div>

			<!-- Section 3: Sharing -->
			<div v-else-if="activeSettingsSection === 'sharing'" class="space-y-4">
				<h3 class="font-semibold text-base text-m3-on-surface mb-3">
					Sharing & Identity
				</h3>

				<!-- Device Name -->
				<div class="p-4 rounded-2xl bg-m3-surface-container">
					<label class="block text-sm font-semibold text-m3-on-surface mb-1">
						Display Device Name
					</label>
					<p class="text-xs text-m3-on-surface-variant mb-2.5">
						This name is broadcasted over mDNS to nearby Android and Quick Share devices
					</p>
					<div class="flex items-center gap-2">
						<input
							v-model="tempDeviceName"
							@blur="saveDeviceName"
							@keydown.enter="saveDeviceName"
							type="text"
							class="flex-1 px-3.5 py-2 rounded-xl bg-m3-surface border border-m3-outline-variant/40 text-sm text-m3-on-surface focus:outline-none focus:ring-2 focus:ring-m3-primary">
						<button
							@click="saveDeviceName"
							class="btn btn-filled !h-9 !px-4 !text-xs">
							Save
						</button>
					</div>
				</div>

				<!-- Visibility -->
				<div class="p-4 rounded-2xl bg-m3-surface-container">
					<label class="block text-sm font-semibold text-m3-on-surface mb-1">
						Visibility Status
					</label>
					<p class="text-xs text-m3-on-surface-variant mb-3">
						Determine who can see your device when searching nearby
					</p>
					<div role="radiogroup" aria-label="Visibility Status" class="grid grid-cols-3 gap-2">
						<button
							role="radio"
							:aria-checked="store.settings.visibility === 'Visible'"
							@click="store.setSetting('visibility', 'Visible')"
							class="btn !h-9 !text-xs rounded-xl font-medium focus-visible:ring-2 focus-visible:ring-m3-primary focus-visible:outline-none"
							:class="store.settings.visibility === 'Visible' ? 'btn-filled shadow-xs' : 'btn-tonal'">
							Visible
						</button>
						<button
							role="radio"
							:aria-checked="store.settings.visibility === 'Temporarily'"
							@click="store.setSetting('visibility', 'Temporarily')"
							class="btn !h-9 !text-xs rounded-xl font-medium focus-visible:ring-2 focus-visible:ring-m3-primary focus-visible:outline-none"
							:class="store.settings.visibility === 'Temporarily' ? 'btn-filled shadow-xs' : 'btn-tonal'">
							Temporarily
						</button>
						<button
							role="radio"
							:aria-checked="store.settings.visibility === 'Invisible'"
							@click="store.setSetting('visibility', 'Invisible')"
							class="btn !h-9 !text-xs rounded-xl font-medium focus-visible:ring-2 focus-visible:ring-m3-primary focus-visible:outline-none"
							:class="store.settings.visibility === 'Invisible' ? 'btn-filled shadow-xs' : 'btn-tonal'">
							Hidden
						</button>
					</div>
				</div>

				<!-- Download Path -->
				<div class="p-4 rounded-2xl bg-m3-surface-container">
					<label class="block text-sm font-semibold text-m3-on-surface mb-1">
						Received Files Location
					</label>
					<p class="text-xs text-m3-on-surface-variant mb-2.5">
						Default directory where accepted files are saved
					</p>
					<div class="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-m3-surface border border-m3-outline-variant/30 text-xs text-m3-on-surface">
						<span class="truncate font-mono">{{ store.settings.downloadPath || 'Default OS Downloads folder' }}</span>
						<button
							@click="chooseDownloadFolder"
							class="btn btn-tonal !h-7 !px-3 !text-xs shrink-0">
							Change
						</button>
					</div>
				</div>
			</div>

			<!-- Section 4: About -->
			<div v-else class="space-y-4">
				<div class="flex items-center gap-3.5 mb-4">
					<div class="w-12 h-12 rounded-2xl bg-m3-primary/10 text-m3-primary flex items-center justify-center font-bold">
						<span class="material-symbols-rounded text-[28px]">nearby</span>
					</div>
					<div>
						<h3 class="font-bold text-base text-m3-on-surface">
							RQuickShare V2
						</h3>
						<p class="text-xs text-m3-on-surface-variant">
							Version {{ store.appVersion }} · Linux Native Quick Share Client
						</p>
					</div>
				</div>

				<div class="p-4 rounded-2xl bg-m3-surface-container text-xs text-m3-on-surface-variant space-y-2 leading-relaxed">
					<p>
						RQuickShare provides seamless local file sharing between Linux computers and compatible Android / Quick Share devices using secure mDNS, BLE, and UKEY2 encrypted TCP connections.
					</p>
					<p>
						Licensed under the GNU Affero General Public License (AGPL-3.0).
					</p>
				</div>

				<div class="flex items-center gap-3 pt-2">
					<button
						@click="openUrl('https://github.com/Martichou/rquickshare')"
						class="btn btn-tonal !h-9 !px-4 !text-xs flex items-center gap-1.5">
						<span class="material-symbols-rounded text-[18px]">code</span>
						<span>Source Code</span>
					</button>

					<button
						@click="openUrl('https://github.com/Martichou/rquickshare/releases')"
						class="btn btn-text !h-9 !px-4 !text-xs flex items-center gap-1.5 text-m3-primary">
						<span class="material-symbols-rounded text-[18px]">history</span>
						<span>Release Notes</span>
					</button>
				</div>
			</div>
		</div>
	</div>
</template>
