use std::time::Duration;

use anyhow::anyhow;
use btleplug::api::{Central, CentralEvent, Manager as _, ScanFilter};
use btleplug::platform::{Adapter, Manager};
use futures::stream::StreamExt;
use tokio::sync::broadcast::Sender;
use tokio_util::sync::CancellationToken;
use uuid::{uuid, Uuid};

const SERVICE_UUID_SHARING: Uuid = uuid!("0000fe2c-0000-1000-8000-00805f9b34fb");

const INNER_NAME: &str = "BleListener";

pub struct BleListener {
    adapter: Adapter,
    sender: Sender<()>,
}

impl BleListener {
    pub async fn new(sender: Sender<()>) -> Result<Self, anyhow::Error> {
        let manager = Manager::new().await?;
        let adapters = manager.adapters().await?;
        if adapters.is_empty() {
            return Err(anyhow!("no bluetooth adapter"));
        }

        Ok(Self {
            adapter: adapters[0].clone(),
            sender,
        })
    }

    pub async fn run(self, ctk: CancellationToken) -> Result<(), anyhow::Error> {
        info!("{INNER_NAME}: service starting");

        let mut events = self.adapter.events().await?;
        // Filter on the NearyShare/QuickShare services UUID
        self.adapter
            .start_scan(ScanFilter {
                services: vec![SERVICE_UUID_SHARING],
            })
            .await?;

        let mut last_alert: Option<tokio::time::Instant> = None;

        loop {
            tokio::select! {
                _ = ctk.cancelled() => {
                    info!("{INNER_NAME}: tracker cancelled, breaking");
                    break;
                }
                Some(e) = events.next() => {
                    match e {
                        CentralEvent::ServiceDataAdvertisement { id, service_data } => {
                            // Sanity check as per: https://github.com/Martichou/rquickshare/issues/74
                            // Seems like the filtering is not enough, so we'll add a check before
                            // proceeding with the service_data.
                            if !service_data.contains_key(&SERVICE_UUID_SHARING) {
                                continue;
                            }

                            let now = tokio::time::Instant::now();
                            // Don't spam, max once per 30s using monotonic clock
                            if let Some(prev) = last_alert {
                                if now.duration_since(prev) <= Duration::from_secs(30) {
                                    continue;
                                }
                            }

                            debug!("{INNER_NAME}: A device ({id}) is sharing ({service_data:?}) nearby");
                            let _ = self.sender.send(());
                            last_alert = Some(now);
                        },
                        // Not interesting for us
                        _ => {}
                    }
                }
            }
        }

        Ok(())
    }
}
