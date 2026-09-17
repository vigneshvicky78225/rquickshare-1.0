<script setup lang="ts">
import { onMounted, onUnmounted, watch } from 'vue';
import { UnlistenFn } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { getVersion } from '@tauri-apps/api/app';
import { isPermissionGranted, requestPermission } from '@tauri-apps/plugin-notification';
import { gt } from 'semver';

import { useAppStore } from '../../vue_lib/stores/useAppStore';
import { tauriService } from '../../vue_lib/services/tauriService';
import ToastNotification from '../../vue_lib/components/organisms/ToastNotification.vue';

import Header from './Header.vue';
import DropZone from './DropZone.vue';
import DiscoveryRadar from './DiscoveryRadar.vue';
import TransferHistoryView from './TransferHistoryView.vue';
import NetworkDiagnosticsView from './NetworkDiagnosticsView.vue';
import SettingsView from './SettingsView.vue';
import IncomingConsentModal from './IncomingConsentModal.vue';
import TransferModal from './TransferModal.vue';
import SendConfirmationModal from './SendConfirmationModal.vue';
import DesignSystemPreview from '../ui/DesignSystemPreview.vue';

const store = useAppStore();
const unlisteners: UnlistenFn[] = [];

onMounted(async () => {
	// 1. Load persisted settings and transfer history
	await store.loadSettings();
	await store.loadTransferHistory();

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
			await tauriService.onEndpointInfo((info) => {
				store.handleEndpointInfo(info);
			})
		);

		// Transfer messages & progress
		unlisteners.push(
			await tauriService.onChannelMessage((msg) => {
				store.handleChannelMessage(msg);
			})
		);

		// Visibility updates from backend
		unlisteners.push(
			await tauriService.onVisibilityUpdated(() => {
				store.loadSettings();
			})
		);

		// Window drag-and-drop listener
		try {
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
		} catch {
			// Running in browser preview
		}
	} catch (e) {
		console.error('Error establishing Tauri listeners:', e);
	}

	// 5. Automatically initiate local device discovery
	try {
		await store.startDiscovery();
	} catch {
		// Browser preview fallback
	}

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
				class="flex-1 flex flex-col sm:flex-row p-3 sm:p-4 md:p-6 gap-3 sm:gap-4 md:gap-6 overflow-y-auto sm:overflow-hidden bg-m3-surface-container-low/60">
				<!-- Left Hero: Drop Zone & Selected Files -->
				<div class="flex-1 flex flex-col min-w-0 min-h-[260px] sm:min-h-0 sm:h-full">
					<DropZone />
				</div>

				<!-- Right Panel: Discovery Radar & Devices List -->
				<div class="w-full sm:w-72 md:w-80 lg:w-96 flex flex-col min-w-0 min-h-[240px] sm:min-h-0 sm:h-full shrink-0">
					<DiscoveryRadar />
				</div>
			</div>

			<!-- Transfer History / Center View -->
			<TransferHistoryView v-else-if="store.activeTab === 'history'" />

			<!-- Network Diagnostics View -->
			<NetworkDiagnosticsView v-else-if="store.activeTab === 'diagnostics'" />

			<!-- Tabbed Settings View -->
			<SettingsView v-else-if="store.activeTab === 'settings'" />

			<!-- Design System Showcase View -->
			<DesignSystemPreview v-else-if="store.activeTab === 'design-system'" />
		</main>

		<!-- Modals -->
		<IncomingConsentModal />
		<TransferModal />
		<SendConfirmationModal />
	</div>
</template>
