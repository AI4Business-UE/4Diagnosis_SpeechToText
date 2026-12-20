import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import useTimer from "./useTimer";
import usePatientMetadata from "./usePatientMetadata";
import { MetadataKey } from "../types/metadata";

import { recrodingMessageController } from "@/lib/controllers/RecordingMessageController";
import { WebSocketFormData } from "@/types/websocket";

export default function useRecordingState<K extends MetadataKey = MetadataKey>(
    fields?: readonly K[]
) {
    const state = useSyncExternalStore(
        recrodingMessageController.subscribe, 
        recrodingMessageController.getSnapshot
    );

    const { timerState, startTimer, stopTimer } = useTimer();
    const { metadata, fields: scope, updateField, getSyncMetadata } = usePatientMetadata(fields);

    const finalizeTranscription = useCallback(async () => {
        stopTimer();
        await recrodingMessageController.finalizeTranscription();
    }, [stopTimer]);

    const startRecording = useCallback(() => {
        recrodingMessageController.startRecording(getSyncMetadata());
    }, [getSyncMetadata]);

    const handleDisconnect = useCallback(() => {
        stopTimer();
        recrodingMessageController.disconnectFromServer();
    }, [stopTimer]);
    const handleConnect = useCallback(recrodingMessageController.connectToServer, []);

    const handleFieldUpdate = useCallback((fieldName: MetadataKey, value: string) => {
        updateField(fieldName, value);
    }, [updateField]); 
    const handleFieldRef = useRef(handleFieldUpdate);
    handleFieldRef.current = handleFieldUpdate;

    useEffect(() => {
        if (state.recordingState === 'recording') {
            startTimer();
        }

        return () => stopTimer();
    }, [state.recordingState, stopTimer, startTimer]);

    useEffect(() => {
        const handleFormData = (e: CustomEventInit<{ data: WebSocketFormData | undefined; callback: () => void }>) => {
            if (!e.detail?.data) {
                throw new Error('Received corrupted form data from the server');
            }

            const updateCallback = e.detail.callback;
            const formData = e.detail.data;

            for (const field of scope) {
                const value = formData[field];
                if (value !== undefined) {
                    handleFieldRef.current(field, value);
                }
            }

            updateCallback();
        };

        recrodingMessageController.addEventListener('form_data', handleFormData);
        return () => recrodingMessageController.removeEventListener('form_data', handleFormData);
    }, [scope]);

    return { 
        timer: {
            startTimer,
            stopTimer,
            timerState
        }, 
        connectionState: state.connectionState,
        recordingState: state.recordingState,
        metadata,
        handleConnect,
        handleDisconnect,
        startRecording, 
        finalizeTranscription,
        handleFieldUpdate
    };
}
