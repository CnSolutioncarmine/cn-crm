import { useState, useRef, useCallback, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import Peer, { Instance as SimplePeerInstance, SignalData } from 'simple-peer';

export type VideoCallStatus = 
  | 'idle' 
  | 'connecting' 
  | 'waiting' 
  | 'connected' 
  | 'disconnected' 
  | 'error' 
  | 'network_blocked';

export type IceState = 'new' | 'checking' | 'connected' | 'failed' | 'disconnected';

interface UseVideoCallOptions {
  roomId: string;
  isInitiator: boolean;
  onRemoteStream?: (stream: MediaStream) => void;
  onDisconnect?: () => void;
  onError?: (error: Error) => void;
}

interface UseVideoCallReturn {
  status: VideoCallStatus;
  iceState: IceState;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  isAudioEnabled: boolean;
  isVideoEnabled: boolean;
  toggleAudio: () => void;
  toggleVideo: () => void;
  startCall: () => Promise<void>;
  endCall: () => void;
  retryWithAudioOnly: () => Promise<void>;
}

// Open Relay (Metered.ca) - Free TURN servers for WebRTC
// NOTE: The public Open Relay credentials are "free"/"free".
// These help on networks blocking UDP by allowing TCP/TLS over 443.
const ICE_SERVERS: RTCIceServer[] = [
  // Baseline STUN
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },

  // Open Relay STUN
  { urls: 'stun:stun.relay.metered.ca:80' },

  // Open Relay TURN (public)
  { urls: 'turn:global.relay.metered.ca:80', username: 'free', credential: 'free' },
  { urls: 'turn:global.relay.metered.ca:80?transport=tcp', username: 'free', credential: 'free' },
  { urls: 'turn:global.relay.metered.ca:443', username: 'free', credential: 'free' },
  { urls: 'turns:global.relay.metered.ca:443?transport=tcp', username: 'free', credential: 'free' },
];

export function useVideoCall({
  roomId,
  isInitiator,
  onRemoteStream,
  onDisconnect,
  onError,
}: UseVideoCallOptions): UseVideoCallReturn {
  const [status, setStatus] = useState<VideoCallStatus>('idle');
  const [iceState, setIceState] = useState<IceState>('new');
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [isVideoEnabled, setIsVideoEnabled] = useState(true);

  const peerRef = useRef<SimplePeerInstance | null>(null);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const pendingSignalsRef = useRef<SignalData[]>([]);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const iceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  
  // Refs for latest state values (avoid stale closures in intervals)
  const statusRef = useRef<VideoCallStatus>('idle');
  const remoteStreamRef = useRef<MediaStream | null>(null);
  
  // Keep refs in sync with state
  useEffect(() => {
    statusRef.current = status;
  }, [status]);
  
  useEffect(() => {
    remoteStreamRef.current = remoteStream;
  }, [remoteStream]);

  // Cleanup function
  const cleanup = useCallback(() => {
    if (iceTimeoutRef.current) {
      clearTimeout(iceTimeoutRef.current);
      iceTimeoutRef.current = null;
    }
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (peerRef.current) {
      peerRef.current.destroy();
      peerRef.current = null;
    }
    if (channelRef.current) {
      supabase.removeChannel(channelRef.current);
      channelRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(track => track.stop());
      localStreamRef.current = null;
      setLocalStream(null);
    }
    setRemoteStream(null);
    pendingSignalsRef.current = [];
    setIceState('new');
  }, []);

  // Toggle audio
  const toggleAudio = useCallback(() => {
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsAudioEnabled(audioTrack.enabled);
      }
    }
  }, []);

  // Toggle video
  const toggleVideo = useCallback(() => {
    if (localStreamRef.current) {
      const videoTrack = localStreamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsVideoEnabled(videoTrack.enabled);
      }
    }
  }, []);

  // Get media with fallback to audio-only if video fails
  const getMediaWithFallback = useCallback(async (audioOnly = false): Promise<MediaStream> => {
    if (audioOnly) {
      const audioStream = await navigator.mediaDevices.getUserMedia({
        video: false,
        audio: true,
      });
      setIsVideoEnabled(false);
      return audioStream;
    }

    // Try video + audio first
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });
      return stream;
    } catch (videoError) {
      console.warn('[Media] Video failed, trying audio-only:', videoError);
      
      // Fallback: audio only
      try {
        const audioStream = await navigator.mediaDevices.getUserMedia({
          video: false,
          audio: true,
        });
        setIsVideoEnabled(false);
        return audioStream;
      } catch (audioError) {
        console.error('[Media] Audio also failed:', audioError);
        throw new Error('Impossibile accedere a camera e microfono. Verifica le autorizzazioni del browser.');
      }
    }
  }, []);

  // Setup ICE connection state monitoring
  const setupIceMonitoring = useCallback((peer: SimplePeerInstance) => {
    // Access the underlying RTCPeerConnection
    const pc = (peer as any)._pc as RTCPeerConnection | undefined;
    if (!pc) {
      console.warn('[ICE] Cannot access RTCPeerConnection for monitoring');
      return;
    }

    pc.oniceconnectionstatechange = () => {
      const state = pc.iceConnectionState;
      console.log('[ICE] Connection state:', state);

      switch (state) {
        case 'new':
          setIceState('new');
          break;
        case 'checking':
          setIceState('checking');
          break;
        case 'connected':
        case 'completed':
          setIceState('connected');
          // Clear any ICE timeout
          if (iceTimeoutRef.current) {
            clearTimeout(iceTimeoutRef.current);
            iceTimeoutRef.current = null;
          }
          break;
        case 'failed':
          console.error('[ICE] Connection failed - network may be blocking WebRTC');
          setIceState('failed');
          setStatus('network_blocked');
          onError?.(new Error('La rete blocca le videochiamate. Prova da 4G o rete diversa.'));
          break;
        case 'disconnected':
          console.warn('[ICE] Connection disconnected, may recover...');
          setIceState('disconnected');
          // Wait 5 seconds before treating as failed
          iceTimeoutRef.current = setTimeout(() => {
            if (pc.iceConnectionState === 'disconnected') {
              console.error('[ICE] Still disconnected after 5s, treating as failed');
              setIceState('failed');
              setStatus('network_blocked');
            }
          }, 5000);
          break;
        case 'closed':
          setIceState('new');
          break;
      }
    };

    // Also monitor ICE gathering state for debugging
    pc.onicegatheringstatechange = () => {
      console.log('[ICE] Gathering state:', pc.iceGatheringState);
    };

    // Log ICE candidates for debugging
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        const candidateType = event.candidate.type || 'unknown';
        const protocol = event.candidate.protocol || 'unknown';
        console.log(`[ICE] Candidate: ${candidateType} via ${protocol}`);
      } else {
        console.log('[ICE] Gathering complete');
      }
    };
  }, [onError]);

  // Create peer connection
  const createPeer = useCallback((stream: MediaStream, channel: ReturnType<typeof supabase.channel>) => {
    console.log('[Peer] Creating peer connection, isInitiator:', isInitiator);
    console.log('[TURN] Using servers:', ICE_SERVERS.length, '(including TURN relays)');

    const safeBroadcast = async (event: string, payload: any) => {
      // Realtime can intermittently fail to ACK sends (corporate proxies, flaky WS).
      // Instead of hard-failing the whole call on the first miss, retry a few times.
      const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

      const maxAttempts = 4;
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
          const res: any = await channel.send({
            type: 'broadcast',
            event,
            payload,
          });

          const status = res?.status ?? res;
          console.log('[Signal] Sent:', event, 'attempt', attempt, '/', maxAttempts, 'result:', status);

          if (!status || status === 'ok') return;

          // Some statuses are transient, retry.
          if (status === 'timed out' || status === 'rate limited') {
            await wait(250 * attempt);
            continue;
          }

          // Unknown non-ok status: retry once, then give up.
          await wait(150 * attempt);
        } catch (e) {
          console.error('[Signal] Broadcast exception:', event, 'attempt', attempt, e);
          await wait(250 * attempt);
        }
      }

      console.error('[Signal] Broadcast failed after retries:', event);
      setStatus('error');
      onError?.(
        new Error(
          'Connessione realtime instabile o bloccata (WebSocket). Prova a cambiare rete (es. 4G) o disattivare VPN/proxy.'
        )
      );
    };

    const peer = new Peer({
      initiator: isInitiator,
      trickle: true,
      stream,
      config: {
        iceServers: ICE_SERVERS,
        // Force TURN relay on restricted networks (uncomment if needed)
        // iceTransportPolicy: 'relay',
      },
    });

    // Setup ICE monitoring
    setupIceMonitoring(peer);

    // Handle peer signal (send to remote via channel)
    peer.on('signal', (data: SignalData) => {
      let eventType: string;
      if (data.type === 'offer') {
        eventType = 'offer';
      } else if (data.type === 'answer') {
        eventType = 'answer';
      } else {
        eventType = 'ice-candidate';
      }

      console.log('[Signal] Sending:', eventType);
      void safeBroadcast(eventType, { signal: data });
    });

    // Handle incoming stream
    peer.on('stream', (remoteStream: MediaStream) => {
      console.log('[Peer] Received remote stream');
      setRemoteStream(remoteStream);
      setStatus('connected');
      onRemoteStream?.(remoteStream);
    });

    // Handle connection
    peer.on('connect', () => {
      console.log('[Peer] Data channel connected');
      setStatus('connected');
    });

    // Handle close
    peer.on('close', () => {
      console.log('[Peer] Connection closed');
      setStatus('disconnected');
      onDisconnect?.();
    });

    // Handle error
    peer.on('error', (err: Error) => {
      console.error('[Peer] Error:', err);
      // Check if it's a network-related error
      if (err.message?.includes('ICE') || err.message?.includes('connection')) {
        setStatus('network_blocked');
      } else {
        setStatus('error');
      }
      onError?.(err);
    });

    // Apply any pending signals that arrived before peer was created
    for (const signal of pendingSignalsRef.current) {
      console.log('[Signal] Applying pending signal');
      peer.signal(signal);
    }
    pendingSignalsRef.current = [];

    return peer;
  }, [isInitiator, onRemoteStream, onDisconnect, onError, setupIceMonitoring]);

  // Start the call
  const startCall = useCallback(async () => {
    try {
      setStatus('connecting');
      setIceState('new');
      pendingSignalsRef.current = [];

      // Get user media with fallback
      const stream = await getMediaWithFallback();
      localStreamRef.current = stream;
      setLocalStream(stream);

      // Setup Realtime channel for signaling
      const channel = supabase.channel(`video-call-${roomId}`, {
        config: {
          broadcast: { ack: true, self: false },
        },
      });
      channelRef.current = channel;

      // Setup signal handlers for receiving signals
      channel
        .on('broadcast', { event: 'ready' }, (payload) => {
          console.log('[Signal] Received ready:', payload.payload, 'isInitiator:', isInitiator);
          
          // If we're the initiator and receive joiner ready, create peer now
          if (isInitiator && payload.payload?.role === 'joiner' && !peerRef.current) {
            console.log('[Peer] Joiner is ready, creating peer with stream:', !!localStreamRef.current);
            if (localStreamRef.current) {
              peerRef.current = createPeer(localStreamRef.current, channel);
            } else {
              console.error('[Peer] No local stream available for peer creation!');
            }
          }
          
          // If we're the joiner and initiator is ready, that's confirmation
          if (!isInitiator && payload.payload?.role === 'initiator') {
            console.log('[Signal] Initiator confirmed ready, we should receive offer soon');
          }
        })
        .on('broadcast', { event: 'offer' }, (payload) => {
          console.log('[Signal] Received offer, peerRef exists:', !!peerRef.current);
          if (payload.payload?.signal) {
            if (peerRef.current) {
              console.log('[Signal] Applying offer to peer');
              peerRef.current.signal(payload.payload.signal);
            } else {
              console.log('[Signal] No peer yet, buffering offer');
              pendingSignalsRef.current.push(payload.payload.signal);
            }
          }
        })
        .on('broadcast', { event: 'answer' }, (payload) => {
          console.log('[Signal] Received answer');
          if (payload.payload?.signal && peerRef.current) {
            peerRef.current.signal(payload.payload.signal);
          }
        })
        .on('broadcast', { event: 'ice-candidate' }, (payload) => {
          console.log('[Signal] Received ICE candidate');
          if (payload.payload?.signal) {
            if (peerRef.current) {
              peerRef.current.signal(payload.payload.signal);
            } else {
              pendingSignalsRef.current.push(payload.payload.signal);
            }
          }
        });

      // Wait for channel to be subscribed
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(new Error('Timeout connessione al canale'));
        }, 20000);

        channel.subscribe((status) => {
          console.log('[Channel] Subscription status:', status);
          if (status === 'SUBSCRIBED') {
            clearTimeout(timeout);
            resolve();
          } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR') {
            clearTimeout(timeout);
            reject(new Error(`Errore connessione canale: ${status}`));
          }
        });
      });

      console.log('[Channel] Subscribed. isInitiator:', isInitiator);

      if (isInitiator) {
        // Initiator: set status to waiting and broadcast that we're ready
        setStatus('waiting');
        console.log('[Initiator] Ready, waiting for joiner...');
        
        // Send ready signal so late joiners know we're here
        await channel.send({
          type: 'broadcast',
          event: 'ready',
          payload: { role: 'initiator' },
        });
        
        // Re-broadcast ready every 3 seconds while waiting
        const readyInterval = setInterval(() => {
          if (peerRef.current) {
            clearInterval(readyInterval);
            return;
          }
          console.log('[Initiator] Re-broadcasting ready...');
          channel.send({
            type: 'broadcast',
            event: 'ready',
            payload: { role: 'initiator' },
          });
        }, 3000);

        // Stop rebroadcast after 2 minutes
        setTimeout(() => {
          clearInterval(readyInterval);
        }, 120000);
        
      } else {
        // Joiner: create peer immediately and announce readiness
        console.log('[Joiner] Creating peer and announcing ready for room:', roomId);
        peerRef.current = createPeer(stream, channel);

        // Announce that we're ready
        const sendResult = await channel.send({
          type: 'broadcast',
          event: 'ready',
          payload: { role: 'joiner' },
        });
        console.log('[Joiner] Sent ready signal, result:', sendResult);

        // Re-broadcast ready every 2 seconds until we get an offer or connect
        let joinerRetries = 0;
        const maxRetries = 20; // 40 seconds (increased from 30)
        intervalRef.current = setInterval(() => {
          joinerRetries++;
          
          // Stop if connected or we already received remote stream
          if (remoteStreamRef.current || statusRef.current === 'connected') {
            console.log('[Joiner] Connected! Stopping retry interval');
            if (intervalRef.current) clearInterval(intervalRef.current);
            intervalRef.current = null;
            return;
          }
          
          if (joinerRetries >= maxRetries) {
            if (intervalRef.current) clearInterval(intervalRef.current);
            intervalRef.current = null;
            // Timeout – operator never responded
            console.error('[Joiner] Timeout after', maxRetries * 2, 'seconds: no response from initiator');
            setStatus('error');
            onError?.(new Error('L\'operatore non ha risposto. Verifica che sia ancora in attesa e riprova.'));
            return;
          }
          
          console.log('[Joiner] Re-sending ready signal... attempt', joinerRetries, '/', maxRetries);
          channel.send({
            type: 'broadcast',
            event: 'ready',
            payload: { role: 'joiner' },
          });
        }, 2000);
      }
    } catch (error) {
      console.error('[Call] Error starting call:', error);
      setStatus('error');
      cleanup();
      onError?.(error as Error);
    }
  }, [roomId, isInitiator, cleanup, getMediaWithFallback, createPeer, onError]);

  // Retry with audio only (fallback for network issues)
  const retryWithAudioOnly = useCallback(async () => {
    console.log('[Fallback] Retrying with audio only...');
    cleanup();
    setStatus('connecting');
    setIceState('new');
    
    try {
      const stream = await getMediaWithFallback(true);
      localStreamRef.current = stream;
      setLocalStream(stream);
      
      // Re-setup channel and peer
      const channel = supabase.channel(`video-call-${roomId}`, {
        config: {
          broadcast: { ack: true, self: false },
        },
      });
      channelRef.current = channel;

      // Same setup as startCall but with audio-only stream
      channel
        .on('broadcast', { event: 'ready' }, (payload) => {
          if (isInitiator && payload.payload?.role === 'joiner' && !peerRef.current) {
            peerRef.current = createPeer(stream, channel);
          }
        })
        .on('broadcast', { event: 'offer' }, (payload) => {
          if (payload.payload?.signal) {
            if (peerRef.current) {
              peerRef.current.signal(payload.payload.signal);
            } else {
              pendingSignalsRef.current.push(payload.payload.signal);
            }
          }
        })
        .on('broadcast', { event: 'answer' }, (payload) => {
          if (payload.payload?.signal && peerRef.current) {
            peerRef.current.signal(payload.payload.signal);
          }
        })
        .on('broadcast', { event: 'ice-candidate' }, (payload) => {
          if (payload.payload?.signal) {
            if (peerRef.current) {
              peerRef.current.signal(payload.payload.signal);
            } else {
              pendingSignalsRef.current.push(payload.payload.signal);
            }
          }
        });

      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Timeout')), 20000);
        channel.subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            clearTimeout(timeout);
            resolve();
          } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR') {
            clearTimeout(timeout);
            reject(new Error(`Channel error: ${status}`));
          }
        });
      });

      if (isInitiator) {
        setStatus('waiting');
        await channel.send({
          type: 'broadcast',
          event: 'ready',
          payload: { role: 'initiator' },
        });
      } else {
        peerRef.current = createPeer(stream, channel);
        await channel.send({
          type: 'broadcast',
          event: 'ready',
          payload: { role: 'joiner' },
        });
      }
    } catch (error) {
      console.error('[Fallback] Audio-only retry failed:', error);
      setStatus('error');
      onError?.(error as Error);
    }
  }, [roomId, isInitiator, cleanup, getMediaWithFallback, createPeer, onError]);

  // End the call
  const endCall = useCallback(() => {
    cleanup();
    setStatus('disconnected');
    onDisconnect?.();
  }, [cleanup, onDisconnect]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanup();
    };
  }, [cleanup]);

  return {
    status,
    iceState,
    localStream,
    remoteStream,
    isAudioEnabled,
    isVideoEnabled,
    toggleAudio,
    toggleVideo,
    startCall,
    endCall,
    retryWithAudioOnly,
  };
}
