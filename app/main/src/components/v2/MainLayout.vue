<script setup lang="ts">
import { onMounted, onUnmounted, watch } from 'vue';
import { listen, UnlistenFn } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { getVersion } from '@tauri-apps/api/app';
import { isPermissionGranted, requestPermission } from '@tauri-apps/plugin-notification';
import { gt } from 'semver';

import { useAppStore } from '../../vue_lib/stores/useAppStore';
import { EndpointInfo } from '@martichou/core_lib/bindings/EndpointInfo';
import { ChannelMessage } from '@martichou/core_lib/bindings/ChannelMessage';
import ToastNotification from '../../vue_lib/components/organisms/ToastNotification.vue';

import Header from './Header.vue';
import DropZone from './DropZone.vue';
import DiscoveryRadar from './DiscoveryRadar.vue';
import TransferHistoryView from './TransferHistoryView.vue';
import NetworkDiagnosticsView from './NetworkDiagnosticsView.vue';
import SettingsView from './SettingsView.vue';
import IncomingConsentModal from './IncomingConsentModal.vue';
import TransferModal from './TransferModal.vue';

const store = useAppStore();
const unlisteners: UnlistenFn[] = [];

onMounted(async () => {
	// 1. Load persisted settings
	await store.loadSettings();

	// 2. Fetch app version
	try {
		store.appVersion = await getVersion();
	} catch (e) {
		console.warn('Could not read app version:', e);
	}

	// 3. Request desktop notification permissions
	try {
		let granted = await isPermissionGranted();
		if (!granted) {
			const permission = await requestPermission();
			granted = permission === 'granted';
		}
	} catch (e) {
		console.warn('Notification permission check error:', e);
	}

	// 4. Setup Tauri IPC event listeners
	try {
		// Endpoint discovery events
		unlisteners.push(
			await listen<EndpointInfo>('rs2js_endpointinfo', (event) => {
				store.handleEndpointInfo(event.payload);
			})
		);

		// Transfer messages & progress
		unlisteners.push(
			await listen<ChannelMessage>('rs2js_channelmessage', (event) => {
				store.handleChannelMessage(event.payload);
			})
		);

		// Visibility updates from backend
		unlisteners.push(
			await listen('visibility_updated', () => {
				store.loadSettings();
			})
		);

		// Window drag-and-drop listener
		const currentWin = getCurrentWindow();
		unlisteners.push(
			await currentWin.onDragDropEvent((event) => {
				if (event.payload.type === 'over') {
					store.isDragHovering = true;
				} else if (event.payload.type === 'drop') {
					store.isDragHovering = false;
					store.addFilePaths(event.payload.paths);
				} else {
					store.isDragHovering = false;
				}
			})
		);
	} catch (e) {
		console.error('Error establishing Tauri listeners:', e);
	}

	// 5. Automatically initiate local device discovery
	await store.startDiscovery();

	// 6. Check for latest version quietly in background
	checkLatestVersion();
});

onUnmounted(() => {
	unlisteners.forEach((fn) => fn());
	store.stopDiscovery();
});

// Sync Reduced Motion class to HTML document element
watch(
	() => store.settings.reduceMotion,
	(reduce) => {
		if (reduce) {
			document.documentElement.classList.add('reduce-motion');
		} else {
			document.documentElement.classList.remove('reduce-motion');
		}
	},
	{ immediate: true }
);

async function checkLatestVersion() {
	try {
		const res = await fetch('https://api.github.com/repos/martichou/rquickshare/releases/latest');
		if (!res.ok) return;
		const data = await res.json();
		const tag = data.tag_name?.startsWith('v') ? data.tag_name.substring(1) : data.tag_name;
		if (tag && store.appVersion && gt(tag, store.appVersion)) {
			store.newVersionAvailable = tag;
		}
	} catch {
		// Ignore network check errors
	}
}
</script>

<template>
	<div class="flex flex-col w-full h-full bg-m3-surface text-m3-on-surface overflow-hidden relative select-none">
		<!-- Toast Feedback Overlay -->
		<ToastNotification />

		<!-- Application Header -->
		<Header />

		<!-- Main Content Area -->
		<main class="flex-1 flex overflow-hidden min-h-0">
			<!-- Home / Share View -->
			<div
				v-if="store.activeTab === 'home'"
				class="flex-1 flex flex-col md:flex-row p-6 gap-6 overflow-hidden bg-m3-surface-container-low/60">
				<!-- Left Hero: Drop Zone & Selected Files -->
				<div class="flex-1 flex flex-col min-w-0 h-full">
					<DropZone />
				</div>

				<!-- Right Panel: Discovery Radar & Devices List -->
				<div class="w-full md:w-80 lg:w-96 flex flex-col min-w-0 h-full">
					<DiscoveryRadar />
				</div>
			</div>

			<!-- Transfer History / Center View -->
			<TransferHistoryView v-else-if="store.activeTab === 'history'" />

			<!-- Network Diagnostics View -->
			<NetworkDiagnosticsView v-else-if="store.activeTab === 'diagnostics'" />

			<!-- Tabbed Settings View -->
			<SettingsView v-else-if="store.activeTab === 'settings'" />
		</main>

		<!-- Modals -->
		<IncomingConsentModal />
		<TransferModal />
	</div>
</template>
