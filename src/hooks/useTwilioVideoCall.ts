import { useState, useRef, useCallback, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { 
  connect, 
  Room, 
  LocalTrack, 
  LocalVideoTrack, 
  LocalAudioTrack, 
  RemoteParticipant, 
  RemoteTrack,
  createLocalTracks,
  createLocalAudioTrack,
} from 'twilio-video';

export type VideoCallStatus = 
  | 'idle' 
  | 'connecting' 
  | 'waiting' 
  | 'connected' 
  | 'disconnected' 
  | 'error' 
  | 'network_blocked'
  | 'codec_error'
  | 'permission_denied';

export type IceState = 'new' | 'checking' | 'connected' | 'failed' | 'disconnected';

// Error codes for better debugging
export interface VideoCallError {
  code: string;
  message: string;
  originalError?: Error;
}

interface UseTwilioVideoCallOptions {
  roomId: string;
  isInitiator: boolean;
  onRemoteStream?: (stream: MediaStream) => void;
  onDisconnect?: () => void;
  onError?: (error: Error) => void;
}

interface UseTwilioVideoCallReturn {
  status: VideoCallStatus;
  iceState: IceState;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  isAudioEnabled: boolean;
  isVideoEnabled: boolean;
  errorDetails: VideoCallError | null;
  toggleAudio: () => void;
  toggleVideo: () => void;
  startCall: () => Promise<void>;
  endCall: () => void;
  retryWithAudioOnly: () => Promise<void>;
}

// Platform detection
const isIOS = (): boolean => {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || 
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
};

const isSafari = (): boolean => {
  return /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
};

const getPlatformInfo = () => ({
  isIOS: isIOS(),
  isSafari: isSafari(),
  userAgent: navigator.userAgent,
});

// Parse Twilio error codes for better classification
const classifyTwilioError = (error: any): { status: VideoCallStatus; details: VideoCallError } => {
  const errorCode = error?.code?.toString() || '';
  const errorMessage = error?.message || 'Unknown error';
  const errorName = error?.name || '';
  
  console.log('[Twilio] Classifying error:', { code: errorCode, name: errorName, message: errorMessage });
  
  // Twilio error codes: https://www.twilio.com/docs/video/javascript-client-errors
  // 53000-53499: Signaling errors
  // 53400-53499: Media errors  
  // 53500-53599: Room errors
  
  // Permission denied
  if (errorName === 'NotAllowedError' || errorMessage.includes('Permission denied') || 
      errorMessage.includes('permission') || errorCode === '0') {
    return {
      status: 'permission_denied',
      details: {
        code: 'PERMISSION_DENIED',
        message: 'Accesso a fotocamera/microfono negato. Abilita i permessi nelle impostazioni.',
        originalError: error,
      }
    };
  }
  
  // Codec/media negotiation errors
  if (errorCode.startsWith('534') || errorMessage.includes('codec') || 
      errorMessage.includes('negotiation') || errorMessage.includes('SDP')) {
    return {
      status: 'codec_error',
      details: {
        code: `CODEC_ERROR_${errorCode}`,
        message: 'Errore negoziazione media. Prova con un altro browser.',
        originalError: error,
      }
    };
  }
  
  // Network/ICE errors
  if (errorMessage.includes('network') || errorMessage.includes('ICE') || 
      errorMessage.includes('connection') || errorCode === '53405' || 
      errorCode === '53402' || errorMessage.includes('timeout')) {
    return {
      status: 'network_blocked',
      details: {
        code: `NETWORK_${errorCode || 'BLOCKED'}`,
        message: 'Connessione bloccata. La rete potrebbe bloccare le videochiamate.',
        originalError: error,
      }
    };
  }
  
  // Token/auth errors
  if (errorCode.startsWith('201') || errorMessage.includes('token') || 
      errorMessage.includes('auth') || errorMessage.includes('expired')) {
    return {
      status: 'error',
      details: {
        code: `AUTH_${errorCode || 'ERROR'}`,
        message: 'Errore autenticazione. Riprova.',
        originalError: error,
      }
    };
  }
  
  // Room errors
  if (errorCode.startsWith('535') || errorMessage.includes('room')) {
    return {
      status: 'error',
      details: {
        code: `ROOM_${errorCode || 'ERROR'}`,
        message: 'Errore stanza video. Riprova.',
        originalError: error,
      }
    };
  }
  
  // Default error
  return {
    status: 'error',
    details: {
      code: errorCode || 'UNKNOWN',
      message: errorMessage,
      originalError: error,
    }
  };
};

export function useTwilioVideoCall({
  roomId,
  isInitiator,
  onRemoteStream,
  onDisconnect,
  onError,
}: UseTwilioVideoCallOptions): UseTwilioVideoCallReturn {
  const [status, setStatus] = useState<VideoCallStatus>('idle');
  const [iceState, setIceState] = useState<IceState>('new');
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [isVideoEnabled, setIsVideoEnabled] = useState(true);
  const [errorDetails, setErrorDetails] = useState<VideoCallError | null>(null);

  const roomRef = useRef<Room | null>(null);
  const localTracksRef = useRef<LocalTrack[]>([]);

  // Cleanup function
  const cleanup = useCallback(() => {
    console.log('[Twilio] Cleaning up...');
    
    // Stop and detach local Twilio tracks
    localTracksRef.current.forEach(track => {
      try {
        if (track.kind === 'audio' || track.kind === 'video') {
          (track as LocalVideoTrack | LocalAudioTrack).stop();
          (track as LocalVideoTrack | LocalAudioTrack).detach();
        }
      } catch (e) {
        console.warn('[Twilio] Error stopping track:', e);
      }
    });
    localTracksRef.current = [];
    
    // Disconnect from room
    if (roomRef.current) {
      try {
        roomRef.current.disconnect();
      } catch (e) {
        console.warn('[Twilio] Error disconnecting room:', e);
      }
      roomRef.current = null;
    }
    
    setLocalStream(null);
    setRemoteStream(null);
    setIceState('new');
  }, []);

  // Toggle audio
  const toggleAudio = useCallback(() => {
    const audioTrack = localTracksRef.current.find(
      track => track.kind === 'audio'
    ) as LocalAudioTrack | undefined;
    
    if (audioTrack) {
      if (audioTrack.isEnabled) {
        audioTrack.disable();
        setIsAudioEnabled(false);
      } else {
        audioTrack.enable();
        setIsAudioEnabled(true);
      }
    }
  }, []);

  // Toggle video
  const toggleVideo = useCallback(() => {
    const videoTrack = localTracksRef.current.find(
      track => track.kind === 'video'
    ) as LocalVideoTrack | undefined;
    
    if (videoTrack) {
      if (videoTrack.isEnabled) {
        videoTrack.disable();
        setIsVideoEnabled(false);
      } else {
        videoTrack.enable();
        setIsVideoEnabled(true);
      }
    }
  }, []);

  // Handle remote participant tracks
  const handleTrackSubscribed = useCallback((track: RemoteTrack, participant: RemoteParticipant) => {
    console.log(`[Twilio] Track subscribed: ${track.kind} from ${participant.identity}`);
    
    // Get or create remote MediaStream
    const existingStream = remoteStream || new MediaStream();
    
    if (track.kind === 'video' || track.kind === 'audio') {
      const mediaTrack = (track as any).mediaStreamTrack as MediaStreamTrack;
      if (mediaTrack) {
        existingStream.addTrack(mediaTrack);
        setRemoteStream(existingStream);
        onRemoteStream?.(existingStream);
      }
    }
  }, [remoteStream, onRemoteStream]);

  const handleTrackUnsubscribed = useCallback((track: RemoteTrack) => {
    console.log(`[Twilio] Track unsubscribed: ${track.kind}`);
  }, []);

  // Get Twilio access token using supabase.functions.invoke for better iOS compatibility
  const getAccessToken = useCallback(async (identity: string): Promise<string> => {
    const platform = getPlatformInfo();
    console.log('[Twilio] Fetching access token...', { platform, identity, roomId });
    
    // Use supabase.functions.invoke instead of manual fetch for better headers/CORS handling
    const { data, error } = await supabase.functions.invoke('twilio-video-token', {
      body: {
        roomName: roomId,
        identity,
      },
    });

    if (error) {
      console.error('[Twilio] Token error:', error);
      throw new Error(`Token request failed: ${error.message}`);
    }

    if (!data?.token) {
      throw new Error('No token in response');
    }

    console.log('[Twilio] ✓ Token received');
    return data.token;
  }, [roomId]);

  // Create local tracks using Twilio API (not navigator.mediaDevices directly)
  const createTwilioLocalTracks = useCallback(async (videoEnabled: boolean): Promise<LocalTrack[]> => {
    const platform = getPlatformInfo();
    console.log('[Twilio] Creating local tracks with Twilio API...', { platform, videoEnabled });
    
    try {
      // Use Twilio's createLocalTracks for proper track format
      const tracks = await createLocalTracks({
        audio: true,
        video: videoEnabled ? {
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 24 },
        } : false,
      });
      
      console.log('[Twilio] ✓ Local tracks created:', tracks.map(t => t.kind));
      return tracks;
    } catch (error) {
      console.error('[Twilio] Failed to create local tracks:', error);
      throw error;
    }
  }, []);

  // Build a MediaStream from Twilio LocalTracks for preview
  const buildPreviewStream = useCallback((tracks: LocalTrack[]): MediaStream => {
    const stream = new MediaStream();
    tracks.forEach(track => {
      if (track.kind === 'audio' || track.kind === 'video') {
        const mediaTrack = (track as LocalVideoTrack | LocalAudioTrack).mediaStreamTrack;
        if (mediaTrack) {
          stream.addTrack(mediaTrack);
        }
      }
    });
    return stream;
  }, []);

  // Get connect options based on platform
  const getConnectOptions = useCallback((tracks: LocalTrack[]) => {
    const platform = getPlatformInfo();
    console.log('[Twilio] Building connect options for platform:', platform);
    
    // Base options
    const options: any = {
      name: roomId,
      tracks,
      dominantSpeaker: true,
      networkQuality: { local: 1, remote: 1 },
    };
    
    // iOS/Safari: prefer H264, no simulcast
    // Other browsers: let Twilio decide (default) or use VP8
    if (platform.isIOS || platform.isSafari) {
      console.log('[Twilio] iOS/Safari detected: using H264 codec');
      options.preferredVideoCodecs = [{ codec: 'H264' }];
    } else {
      // For non-iOS, we can use VP8 but without simulcast to reduce complexity
      console.log('[Twilio] Non-iOS: using VP8 codec');
      options.preferredVideoCodecs = [{ codec: 'VP8' }];
    }
    
    return options;
  }, [roomId]);

  // Setup room event handlers
  const setupRoomHandlers = useCallback((room: Room) => {
    // Handle existing participants
    room.participants.forEach(participant => {
      console.log('[Twilio] Existing participant:', participant.identity);
      setStatus('connected');
      
      participant.tracks.forEach(publication => {
        if (publication.isSubscribed && publication.track) {
          handleTrackSubscribed(publication.track, participant);
        }
      });

      participant.on('trackSubscribed', (track) => handleTrackSubscribed(track, participant));
      participant.on('trackUnsubscribed', handleTrackUnsubscribed);
    });

    // Handle new participants joining
    room.on('participantConnected', (participant) => {
      console.log('[Twilio] Participant connected:', participant.identity);
      setStatus('connected');

      participant.on('trackSubscribed', (track) => handleTrackSubscribed(track, participant));
      participant.on('trackUnsubscribed', handleTrackUnsubscribed);

      participant.tracks.forEach(publication => {
        if (publication.isSubscribed && publication.track) {
          handleTrackSubscribed(publication.track, participant);
        }
      });
    });

    // Handle participant disconnecting
    room.on('participantDisconnected', (participant) => {
      console.log('[Twilio] Participant disconnected:', participant.identity);
      if (room.participants.size === 0) {
        setRemoteStream(null);
        if (isInitiator) {
          setStatus('waiting');
        }
      }
    });

    // Handle room disconnection with detailed error logging
    room.on('disconnected', (room, error) => {
      console.log('[Twilio] Disconnected from room:', {
        roomName: room.name,
        error: error ? {
          code: (error as any).code,
          message: error.message,
          name: error.name,
        } : null,
      });
      cleanup();
      setStatus('disconnected');
      onDisconnect?.();
    });

    // Handle reconnection events with details
    room.on('reconnecting', (error) => {
      console.log('[Twilio] Reconnecting...', {
        error: error ? {
          code: (error as any).code,
          message: error.message,
        } : null,
      });
      setIceState('checking');
    });

    room.on('reconnected', () => {
      console.log('[Twilio] ✓ Reconnected');
      setIceState('connected');
    });
  }, [isInitiator, handleTrackSubscribed, handleTrackUnsubscribed, cleanup, onDisconnect]);

  // Start the call
  const startCall = useCallback(async () => {
    const platform = getPlatformInfo();
    console.log('[Twilio] === STARTING CALL ===', { platform, roomId, isInitiator });
    
    try {
      setStatus('connecting');
      setIceState('checking');
      setErrorDetails(null);

      // Step 1: Get user identity
      console.log('[Twilio] Step 1: Getting user identity...');
      const { data: { user } } = await supabase.auth.getUser();
      const identity = user?.id || `guest-${Date.now()}`;
      console.log('[Twilio] ✓ Identity:', identity.substring(0, 8) + '...');

      // Step 2: Get Twilio access token
      console.log('[Twilio] Step 2: Fetching token...');
      const token = await getAccessToken(identity);
      console.log('[Twilio] ✓ Token received');

      // Step 3: Create local tracks using Twilio API
      console.log('[Twilio] Step 3: Creating local tracks...');
      const localTracks = await createTwilioLocalTracks(true);
      localTracksRef.current = localTracks;
      console.log('[Twilio] ✓ Local tracks ready');

      // Step 4: Build preview stream for UI
      console.log('[Twilio] Step 4: Building preview stream...');
      const previewStream = buildPreviewStream(localTracks);
      setLocalStream(previewStream);
      console.log('[Twilio] ✓ Preview stream ready');

      // Step 5: Connect to Twilio room
      console.log('[Twilio] Step 5: Connecting to room...');
      const connectOptions = getConnectOptions(localTracks);
      console.log('[Twilio] Connect options:', {
        name: connectOptions.name,
        tracksCount: connectOptions.tracks.length,
        preferredVideoCodecs: connectOptions.preferredVideoCodecs,
      });

      const room = await connect(token, connectOptions);
      roomRef.current = room;

      console.log('[Twilio] ✓ Connected to room:', room.name);
      console.log('[Twilio] Local participant:', room.localParticipant.identity);
      console.log('[Twilio] Remote participants:', room.participants.size);

      setIceState('connected');

      // Setup event handlers
      setupRoomHandlers(room);

      // Set initial status
      if (room.participants.size > 0) {
        setStatus('connected');
      } else if (isInitiator) {
        setStatus('waiting');
      } else {
        setStatus('connected');
      }

      console.log('[Twilio] === CALL STARTED SUCCESSFULLY ===');

    } catch (error) {
      console.error('[Twilio] === CALL FAILED ===', {
        error,
        code: (error as any)?.code,
        name: (error as any)?.name,
        message: (error as any)?.message,
        platform: getPlatformInfo(),
      });
      
      cleanup();
      
      const classification = classifyTwilioError(error);
      setStatus(classification.status);
      setErrorDetails(classification.details);
      
      onError?.(error instanceof Error ? error : new Error(classification.details.message));
    }
  }, [roomId, isInitiator, getAccessToken, createTwilioLocalTracks, buildPreviewStream, getConnectOptions, setupRoomHandlers, cleanup, onError]);

  // End the call
  const endCall = useCallback(() => {
    console.log('[Twilio] Ending call...');
    cleanup();
    setStatus('disconnected');
  }, [cleanup]);

  // Retry with audio only
  const retryWithAudioOnly = useCallback(async () => {
    const platform = getPlatformInfo();
    console.log('[Twilio] === RETRY AUDIO ONLY ===', { platform, roomId });
    
    try {
      cleanup();
      setStatus('connecting');
      setIceState('checking');
      setErrorDetails(null);

      const { data: { user } } = await supabase.auth.getUser();
      const identity = user?.id || `guest-${Date.now()}`;

      console.log('[Twilio] Getting token...');
      const token = await getAccessToken(identity);

      // Audio only using Twilio API
      console.log('[Twilio] Creating audio-only track...');
      const audioTrack = await createLocalAudioTrack();
      const localTracks = [audioTrack];
      localTracksRef.current = localTracks;

      const previewStream = buildPreviewStream(localTracks);
      setLocalStream(previewStream);
      setIsVideoEnabled(false);

      console.log('[Twilio] Connecting (audio only)...');
      const room = await connect(token, {
        name: roomId,
        tracks: localTracks,
        dominantSpeaker: true,
        networkQuality: { local: 1, remote: 1 },
      });

      roomRef.current = room;
      console.log('[Twilio] ✓ Connected (audio only)');
      
      setIceState('connected');
      setupRoomHandlers(room);

      if (room.participants.size > 0) {
        setStatus('connected');
      } else if (isInitiator) {
        setStatus('waiting');
      } else {
        setStatus('connected');
      }

    } catch (error) {
      console.error('[Twilio] Audio-only retry failed:', error);
      cleanup();
      
      const classification = classifyTwilioError(error);
      setStatus(classification.status);
      setErrorDetails(classification.details);
      
      onError?.(error instanceof Error ? error : new Error('Audio-only connection failed'));
    }
  }, [roomId, isInitiator, getAccessToken, buildPreviewStream, setupRoomHandlers, cleanup, onError]);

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
    errorDetails,
    toggleAudio,
    toggleVideo,
    startCall,
    endCall,
    retryWithAudioOnly,
  };
}
