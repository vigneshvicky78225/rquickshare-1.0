<div align="center">
  <h1>RQuickShare v1.0</h1>
  <p>
    <strong>Seamless Nearby Share / Quick Share for Linux</strong>
  </p>
  <p>
    Fast, private, and wireless file sharing between Android devices and Linux desktops.
  </p>
</div>

---

## Overview

**RQuickShare v1.0** is an open-source Linux client for Google's **Quick Share** (formerly Nearby Share) protocol. It enables high-speed local network file and text transfers between Android phones/tablets and Linux computers without requiring cloud services or external cables.

---

## ✨ Features in v1.0

- 🎨 **Material Design 3 (M3) Interface**
  - Polished desktop interface with dynamic Light, Dark, and System theme synchronization.
  - Smooth transitions, responsive window layouts, and customizable reduced-motion mode.

- 📡 **Interactive Discovery Radar**
  - Visual discovery radar displaying nearby Android devices in real-time.
  - Device type identification (Phone, Tablet, Laptop, Desktop) and live connection states.

- 📂 **Multi-File Staging & Drag-and-Drop**
  - Drag and drop files or folders directly into the application window.
  - Multi-file queue with file type indicators, size summaries, and thumbnail previews.
  - Pre-flight send confirmation dialog to verify recipient and payload before transmission.

- 📊 **V2 Transfer Center**
  - Dedicated transfer history with status filtering: **Active**, **Completed**, **Failed**, **Cancelled**, **Sent**, and **Received**.
  - One-click **Retry** for failed or interrupted transfers.
  - Direct file location launcher (`xdg-open`) and history clearing.

- 📋 **Text & Web Link Sharing**
  - Receive URLs, clipboard snippets, and notes seamlessly from Android devices.
  - One-click **Copy to Clipboard** and instant **Open Link** in default browser.

- 🔍 **Real-Time Network Diagnostics**
  - Verifies local IP addresses, active listening TCP ports, Bluetooth/BLE adapter availability, and download directory write permissions.
  - Diagnostic report generator to easily troubleshoot connectivity issues.

- 🖥️ **Native Desktop Integration**
  - System tray icon with transfer activity badges and quick actions.
  - Meaningful desktop notifications for incoming transfers and completions.
  - Minimize-to-tray and start-on-boot support.

- ♿ **Full Accessibility**
  - Complete keyboard navigation with visible focus outlines.
  - Screen-reader ARIA live region announcements for transfer milestones and status updates.

---

## 🚀 Installation

### Fedora / RHEL / openSUSE (RPM)

Download the `.rpm` package from the [Releases](https://github.com/vigneshvicky78225/rquickshare-1.0/releases) tab:

```bash
# Install using dnf (recommended)
sudo dnf install ./RQuickShare-*.rpm

# Or via rpm directly
sudo rpm -Uvh ./RQuickShare-*.rpm
```

### Debian / Ubuntu (.deb)

```bash
sudo dpkg -i r-quick-share_*.deb
sudo apt-get install -f # resolve any missing dependencies if needed
```

### AppImage (Universal Linux)

```bash
chmod +x r-quick-share_*.AppImage
./r-quick-share_*.AppImage
```

---

## 🛠️ Building from Source

### Prerequisites

Ensure the following build tools and libraries are installed on your Linux system:

- **Rust & Cargo** (1.80+)
- **Node.js** (v18+) & **pnpm** (9+)
- **GTK3 & WebKit2GTK**:
  - Fedora: `sudo dnf install gtk3-devel webkit2gtk4.1-devel libappindicator-gtk3-devel`
  - Ubuntu/Debian: `sudo apt install libgtk-3-dev libwebkit2gtk-4.1-dev libayatana-appindicator3-dev`

### Build Steps

```bash
# 1. Clone the repository
git clone https://github.com/vigneshvicky78225/rquickshare-1.0.git
cd rquickshare-1.0/app/main

# 2. Install frontend dependencies
pnpm install

# 3. Run in development mode
pnpm run tauri dev

# 4. Build release package (RPM)
pnpm run tauri build -b rpm
```

The compiled binary and RPM package will be located in:
`app/main/src-tauri/target/release/bundle/rpm/`

---

## 🔧 Troubleshooting & FAQ

### Android device doesn't detect the Linux PC
1. Ensure both devices are connected to the **same Wi-Fi network** or local subnet.
2. Confirm that **mDNS / multicast traffic** is permitted on your router (client isolation must be disabled).
3. If your PC has Bluetooth, make sure it is powered on so that Quick Share BLE beacons can trigger discovery.
4. Check the **Diagnostics** tab in RQuickShare to verify your IP address and bound port.

### Transfers fail or timeout
- If you have a local firewall active (such as `firewalld` or `ufw`), allow the listening port displayed under **Diagnostics** (or configure a fixed port in settings).
- Ensure your download destination folder is accessible and has write permissions.

---

## 📄 License & Terms

This project is currently **unlicensed**. All rights are reserved by the author. You may clone and build the project for personal use, testing, and evaluation. No warranty or formal license terms are granted at this time.
