export type ConnectionState = 
  'disconnected' |
  'connecting' |
  'connected';

export type RecordingState = 
  'idle' |
  'recording' |
  'finalizing';

export type RecordingControllerState = {
  connectionState: ConnectionState;
  recordingState: RecordingState;
}

export const isDictionaryNavigationLocked = (recordingState: RecordingState): boolean =>
  recordingState === "recording" || recordingState === "finalizing";