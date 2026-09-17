use serde::{Deserialize, Serialize};
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::broadcast::Sender;
use tokio::sync::mpsc::Receiver;
use tokio_util::sync::CancellationToken;
use ts_rs::TS;

use crate::channel::{ChannelDirection, ChannelMessage};
use crate::errors::AppError;
use crate::hdl::{InboundRequest, OutboundPayload, OutboundRequest, State};
use crate::utils::RemoteDeviceInfo;

const INNER_NAME: &str = "TcpServer";

#[derive(Debug, Deserialize, Serialize, TS)]
#[ts(export)]
pub struct SendInfo {
    pub id: String,
    pub name: String,
    pub addr: String,
    pub ob: OutboundPayload,
}

pub struct TcpServer {
    endpoint_id: [u8; 4],
    tcp_listener: TcpListener,
    sender: Sender<ChannelMessage>,
    connect_receiver: Receiver<SendInfo>,
    device_name: String,
}

impl TcpServer {
    pub fn new(
        endpoint_id: [u8; 4],
        tcp_listener: TcpListener,
        sender: Sender<ChannelMessage>,
        connect_receiver: Receiver<SendInfo>,
        device_name: String,
    ) -> Result<Self, anyhow::Error> {
        Ok(Self {
            endpoint_id,
            tcp_listener,
            sender,
            connect_receiver,
            device_name,
        })
    }

    pub async fn run(&mut self, ctk: CancellationToken) -> Result<(), anyhow::Error> {
        info!("{INNER_NAME}: service starting");

        loop {
            let cctk = ctk.clone();

            tokio::select! {
                _ = ctk.cancelled() => {
                    info!("{INNER_NAME}: tracker cancelled, breaking");
                    break;
                }
                Some(i) = self.connect_receiver.recv() => {
                    info!("{INNER_NAME}: connect_receiver: got {:?}", i);
                    let endpoint_id = self.endpoint_id;
                    let sender = self.sender.clone();
                    let device_name = self.device_name.clone();

                    // Spawn outbound transfer in its own task so tcp_listener.accept() is never blocked
                    tokio::spawn(async move {
                        if let Err(e) = Self::do_connect(cctk, i, endpoint_id, sender, device_name).await {
                            error!("{INNER_NAME}: error sending: {}", e.to_string());
                        }
                    });
                }
                r = self.tcp_listener.accept() => {
                    match r {
                        Ok((socket, remote_addr)) => {
                            trace!("{INNER_NAME}: new client: {remote_addr}");
                            let esender = self.sender.clone();
                            let csender = self.sender.clone();
                            let in_ctk = ctk.clone();

                            tokio::spawn(async move {
                                let mut ir = InboundRequest::new(socket, remote_addr.to_string(), csender);

                                loop {
                                    tokio::select! {
                                        _ = in_ctk.cancelled() => {
                                            trace!("{INNER_NAME}: inbound client handler cancelled by shutdown");
                                            break;
                                        }
                                        res = ir.handle() => {
                                            match res {
                                                Ok(_) => {},
                                                Err(e) => match e.downcast_ref() {
                                                    Some(AppError::NotAnError) => break,
                                                    None => {
                                                        if ir.state.state == State::Initial {
                                                            break;
                                                        }

                                                        if ir.state.state != State::Finished {
                                                            let _ = esender.send(ChannelMessage {
                                                                id: remote_addr.to_string(),
                                                                direction: ChannelDirection::LibToFront,
                                                                state: Some(State::Disconnected),
                                                                ..Default::default()
                                                            });
                                                        }
                                                        error!("{INNER_NAME}: error while handling client: {e} ({:?})", ir.state.state);
                                                        break;
                                                    }
                                                },
                                            }
                                        }
                                    }
                                }
                            });
                        },
                        Err(err) => {
                            error!("{INNER_NAME}: transient error accepting: {}", err);
                            // Avoid tight spin on transient errors like ECONNABORTED / EMFILE
                            tokio::time::sleep(std::time::Duration::from_millis(50)).await;
                        }
                    }
                }
            }
        }

        Ok(())
    }

    /// Public connect method for external/test invocation
    #[allow(dead_code)]
    pub async fn connect(&self, ctk: CancellationToken, si: SendInfo) -> Result<(), anyhow::Error> {
        Self::do_connect(
            ctk,
            si,
            self.endpoint_id,
            self.sender.clone(),
            self.device_name.clone(),
        )
        .await
    }

    /// Internal connect implementation
    async fn do_connect(
        ctk: CancellationToken,
        si: SendInfo,
        endpoint_id: [u8; 4],
        sender: tokio::sync::broadcast::Sender<ChannelMessage>,
        device_name: String,
    ) -> Result<(), anyhow::Error> {
        debug!("{INNER_NAME}: Connecting to: {}", si.addr);
        let send_id = si.id.clone();

        let socket = match TcpStream::connect(si.addr.clone()).await {
            Ok(s) => s,
            Err(e) => {
                error!("{INNER_NAME}: Failed to connect to {}: {e}", si.addr);
                let _ = sender.send(ChannelMessage {
                    id: send_id,
                    direction: ChannelDirection::LibToFront,
                    state: Some(State::Disconnected),
                    ..Default::default()
                });
                return Err(e.into());
            }
        };

        let mut or = OutboundRequest::new(
            endpoint_id,
            socket,
            send_id.clone(),
            sender.clone(),
            si.ob,
            RemoteDeviceInfo {
                device_type: crate::DeviceType::Unknown,
                name: si.name,
            },
            device_name,
        );

        // Send connection request
        or.send_connection_request().await?;
        // Send UKEY init
        or.send_ukey2_client_init().await?;

        loop {
            tokio::select! {
                _ = ctk.cancelled() => {
                    info!("{INNER_NAME}: tracker cancelled, breaking");
                    break;
                },
                r = or.handle() => {
                    if let Err(e) = r {
                        match e.downcast_ref() {
                            Some(AppError::NotAnError) => break,
                            None => {
                                if or.state.state == State::Initial {
                                    break;
                                }

                                if or.state.state != State::Finished && or.state.state != State::Cancelled {
                                    let _ = sender.send(ChannelMessage {
                                        id: send_id,
                                        direction: ChannelDirection::LibToFront,
                                        state: Some(State::Disconnected),
                                        ..Default::default()
                                    });
                                }
                                error!("{INNER_NAME}: error while handling client: {e} ({:?})", or.state.state);
                                break;
                            }
                        }
                    }
                }
            }
        }

        Ok(())
    }
}
