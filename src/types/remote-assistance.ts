// Types for Remote Assistance feature

export interface RemotePointerEvent {
  type: 'pointer';
  x: number; // 0-1 percentage
  y: number;
  action?: 'move' | 'click' | 'highlight';
}

export interface AnnotationPoint {
  x: number;
  y: number;
}

export interface Annotation {
  id: string;
  shape: 'circle' | 'arrow' | 'freehand' | 'rectangle';
  points: AnnotationPoint[];
  color: string;
  createdAt: number;
  duration?: number; // auto-fade after ms
}

export interface AnnotationEvent {
  type: 'annotation';
  action: 'add' | 'clear' | 'remove';
  annotation?: Annotation;
  annotationId?: string;
}

export type RemoteAssistanceMessage = RemotePointerEvent | AnnotationEvent;

export interface RemoteAssistanceSession {
  id: string;
  conversation_id: string | null;
  operator_id: string | null;
  session_code: string | null;
  status: 'pending' | 'connecting' | 'connected' | 'ended';
  mode: 'guided' | 'full';
  started_at: string | null;
  ended_at: string | null;
  created_at: string;
  company_id: string | null;
}

export type RemoteAssistanceRole = 'operator' | 'customer';

export interface UseRemoteAssistanceOptions {
  sessionCode: string;
  role: RemoteAssistanceRole;
  onPointerUpdate?: (event: RemotePointerEvent) => void;
  onAnnotationUpdate?: (annotations: Annotation[]) => void;
  onScreenStream?: (stream: MediaStream) => void;
  onDisconnect?: () => void;
  onError?: (error: Error) => void;
}
