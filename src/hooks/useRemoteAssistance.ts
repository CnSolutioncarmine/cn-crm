import { useState, useRef, useCallback, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import Peer, { Instance as SimplePeerInstance, SignalData } from 'simple-peer';
import type {
  RemotePointerEvent,
  Annotation,
  AnnotationEvent,
  RemoteAssistanceMessage,
  UseRemoteAssistanceOptions,
} from '@/types/remote-assistance';

export type RemoteAssistanceStatus = 'idle' | 'connecting' | 'connected' | 'disconnected' | 'error';

interface UseRemoteAssistanceReturn {
  status: RemoteAssistanceStatus;
  screenStream: MediaStream | null;
  annotations: Annotation[];
  pointerPosition: { x: number; y: number } | null;
  startSession: () => Promise<void>;
  endSession: () => void;
  sendPointerUpdate: (event: RemotePointerEvent) => void;
  addAnnotation: (annotation: Annotation) => void;
  clearAnnotations: () => void;
  removeAnnotation: (id: string) => void;
  shareScreen: () => Promise<void>;
  stopScreenShare: () => void;
  isScreenSharing: boolean;
}

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
];

export function useRemoteAssistance({
  sessionCode,
  role,
  onPointerUpdate,
  onAnnotationUpdate,
  onScreenStream,
  onDisconnect,
  onError,
}: UseRemoteAssistanceOptions): UseRemoteAssistanceReturn {
  const [status, setStatus] = useState<RemoteAssistanceStatus>('idle');
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [pointerPosition, setPointerPosition] = useState<{ x: number; y: number } | null>(null);
  const [isScreenSharing, setIsScreenSharing] = useState(false);

  const peerRef = useRef<SimplePeerInstance | null>(null);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const dataChannelReadyRef = useRef(false);

  const isOperator = role === 'operator';

  // Send message via WebRTC data channel
  const sendDataMessage = useCallback((message: RemoteAssistanceMessage) => {
    if (peerRef.current && dataChannelReadyRef.current) {
      try {
        peerRef.current.send(JSON.stringify(message));
      } catch (err) {
        console.error('Failed to send data message:', err);
      }
    }
  }, []);

  // Handle incoming data messages
  const handleDataMessage = useCallback((data: string) => {
    try {
      const message: RemoteAssistanceMessage = JSON.parse(data);

      if (message.type === 'pointer') {
        setPointerPosition({ x: message.x, y: message.y });
        onPointerUpdate?.(message);
      } else if (message.type === 'annotation') {
        if (message.action === 'add' && message.annotation) {
          setAnnotations(prev => {
            const updated = [...prev, message.annotation!];
            onAnnotationUpdate?.(updated);
            return updated;
          });
        } else if (message.action === 'clear') {
          setAnnotations([]);
          onAnnotationUpdate?.([]);
        } else if (message.action === 'remove' && message.annotationId) {
          setAnnotations(prev => {
            const updated = prev.filter(a => a.id !== message.annotationId);
            onAnnotationUpdate?.(updated);
            return updated;
          });
        }
      }
    } catch (err) {
      console.error('Failed to parse data message:', err);
    }
  }, [onPointerUpdate, onAnnotationUpdate]);

  // Cleanup function
  const cleanup = useCallback(() => {
    dataChannelReadyRef.current = false;
    
    if (peerRef.current) {
      peerRef.current.destroy();
      peerRef.current = null;
    }
    if (channelRef.current) {
      supabase.removeChannel(channelRef.current);
      channelRef.current = null;
    }
    if (screenStream) {
      screenStream.getTracks().forEach(track => track.stop());
      setScreenStream(null);
    }
    setIsScreenSharing(false);
    setPointerPosition(null);
    setAnnotations([]);
    setStatus('disconnected');
  }, [screenStream]);

  // Share screen (customer side)
  const shareScreen = useCallback(async () => {
    if (isOperator) {
      console.warn('Operators cannot share screen');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });

      stream.getVideoTracks()[0].onended = () => {
        setIsScreenSharing(false);
        setScreenStream(null);
      };

      setScreenStream(stream);
      setIsScreenSharing(true);

      // Add stream to existing peer connection
      if (peerRef.current) {
        stream.getTracks().forEach(track => {
          peerRef.current?.addTrack(track, stream);
        });
      }
    } catch (err) {
      console.error('Failed to share screen:', err);
      onError?.(err as Error);
    }
  }, [isOperator, onError]);

  // Stop screen share
  const stopScreenShare = useCallback(() => {
    if (screenStream) {
      screenStream.getTracks().forEach(track => track.stop());
      setScreenStream(null);
    }
    setIsScreenSharing(false);
  }, [screenStream]);

  // Send pointer update (operator side)
  const sendPointerUpdate = useCallback((event: RemotePointerEvent) => {
    if (!isOperator) return;
    sendDataMessage(event);
  }, [isOperator, sendDataMessage]);

  // Add annotation (operator side)
  const addAnnotation = useCallback((annotation: Annotation) => {
    if (!isOperator) return;
    
    setAnnotations(prev => [...prev, annotation]);
    sendDataMessage({
      type: 'annotation',
      action: 'add',
      annotation,
    });
  }, [isOperator, sendDataMessage]);

  // Clear all annotations
  const clearAnnotations = useCallback(() => {
    if (!isOperator) return;
    
    setAnnotations([]);
    sendDataMessage({
      type: 'annotation',
      action: 'clear',
    });
  }, [isOperator, sendDataMessage]);

  // Remove single annotation
  const removeAnnotation = useCallback((id: string) => {
    if (!isOperator) return;
    
    setAnnotations(prev => prev.filter(a => a.id !== id));
    sendDataMessage({
      type: 'annotation',
      action: 'remove',
      annotationId: id,
    });
  }, [isOperator, sendDataMessage]);

  // Start the session
  const startSession = useCallback(async () => {
    try {
      setStatus('connecting');

      // Buffer signals that may arrive before the peer is created (race condition)
      const pendingSignals: SignalData[] = [];

      const subscribeToChannel = async (channel: ReturnType<typeof supabase.channel>) => {
        await new Promise<void>((resolve, reject) => {
          const timeout = setTimeout(
            () => reject(new Error('Channel subscription timeout')),
            30000
          );

          channel.subscribe((st) => {
            console.log('[remote-assist] channel status:', st);

            if (st === 'SUBSCRIBED') {
              clearTimeout(timeout);
              resolve();
              return;
            }

            if (st === 'CLOSED' || st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') {
              clearTimeout(timeout);
              reject(new Error(`Channel subscription failed: ${st}`));
            }
          });
        });
      };

      // Retry once because iOS Safari can be slow establishing the realtime socket.
      for (let attempt = 1; attempt <= 2; attempt++) {
        const channel = supabase.channel(`remote-assist-${sessionCode}`);
        channelRef.current = channel;

        let readyResolver: (() => void) | null = null;
        const readyPromise = new Promise<void>((resolve) => {
          readyResolver = resolve;
        });

        // Setup signal handlers
        channel
          .on('broadcast', { event: 'ready' }, (payload) => {
            if (isOperator && payload.payload?.role === 'customer') {
              console.log('[remote-assist] Customer is ready');
              readyResolver?.();
            }
            if (!isOperator && payload.payload?.role === 'operator') {
              console.log('[remote-assist] Operator is ready');
              readyResolver?.();
            }
          })
          .on('broadcast', { event: 'signal' }, (payload) => {
            const signal = payload.payload?.signal as SignalData | undefined;
            const from = payload.payload?.from as string | undefined;
            if (!signal) return;
            if (from === role) return;

            if (!peerRef.current) {
              pendingSignals.push(signal);
              return;
            }
            peerRef.current.signal(signal);
          });

        try {
          // Subscribe to channel
          await subscribeToChannel(channel);

          // Announce readiness and wait for peer
          if (!isOperator) {
            await channel.send({
              type: 'broadcast',
              event: 'ready',
              payload: { role: 'customer' },
            });
          } else {
            await Promise.race([
              readyPromise,
              new Promise<void>((_, reject) =>
                setTimeout(() => reject(new Error('Customer not ready')), 30000)
              ),
            ]);
            await channel.send({
              type: 'broadcast',
              event: 'ready',
              payload: { role: 'operator' },
            });
          }

          // Create peer connection
          const peer = new Peer({
            initiator: isOperator,
            trickle: true,
            config: { iceServers: ICE_SERVERS },
          });
          peerRef.current = peer;

          // Flush buffered signals
          while (pendingSignals.length > 0) {
            const s = pendingSignals.shift();
            if (s) peer.signal(s);
          }

          peer.on('signal', (data: SignalData) => {
            channel.send({
              type: 'broadcast',
              event: 'signal',
              payload: { signal: data, from: role },
            });
          });

          peer.on('stream', (remoteStream: MediaStream) => {
            console.log('Received remote screen stream');
            setScreenStream(remoteStream);
            onScreenStream?.(remoteStream);
          });

          peer.on('connect', () => {
            console.log('Peer connected, data channel ready');
            dataChannelReadyRef.current = true;
            setStatus('connected');
          });

          peer.on('data', (data: Uint8Array) => {
            handleDataMessage(new TextDecoder().decode(data));
          });

          peer.on('close', () => {
            console.log('Peer closed');
            cleanup();
            onDisconnect?.();
          });

          peer.on('error', (err: Error) => {
            console.error('Peer error:', err);
            setStatus('error');
            onError?.(err);
          });

          return; // success
        } catch (err) {
          console.warn(`[remote-assist] subscribe attempt ${attempt} failed:`, err);
          try {
            supabase.removeChannel(channel);
          } catch {
            // ignore
          }
          if (attempt === 2) throw err;
          await new Promise((r) => setTimeout(r, 750));
        }
      }
    } catch (error) {
      console.error('Error starting session:', error);
      setStatus('error');
      onError?.(error as Error);
    }
  }, [sessionCode, role, isOperator, cleanup, handleDataMessage, onScreenStream, onDisconnect, onError]);

  // End the session
  const endSession = useCallback(() => {
    cleanup();
    onDisconnect?.();
  }, [cleanup, onDisconnect]);

  // Cleanup on unmount
  useEffect(() => {
    return () => cleanup();
  }, [cleanup]);

  // Auto-fade annotations
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      setAnnotations(prev => {
        const updated = prev.filter(a => {
          if (a.duration) {
            return now - a.createdAt < a.duration;
          }
          return true;
        });
        if (updated.length !== prev.length) {
          onAnnotationUpdate?.(updated);
        }
        return updated;
      });
    }, 100);

    return () => clearInterval(interval);
  }, [onAnnotationUpdate]);

  return {
    status,
    screenStream,
    annotations,
    pointerPosition,
    startSession,
    endSession,
    sendPointerUpdate,
    addAnnotation,
    clearAnnotations,
    removeAnnotation,
    shareScreen,
    stopScreenShare,
    isScreenSharing,
  };
}
