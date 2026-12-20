import MetadataFormCard from "@/ui/components/MetadataFormCard";
import RecordingControlsCard from "@/ui/components/RecordingControlsCard";
import RecordingPageLayout from "@/ui/components/RecordingPageLayout";
import useRecordingState from "../../hooks/useRecordingState";
import { useFormTransfer } from "../../hooks/useFormTransfer";

const MACROSCOPIC_FIELDS = ["description"] as const;
const MACROSCOPIC_FIELD_LABELS = { description: "Opis makroskopowy" };

export default function MacroscopicRecorder() {
  const {
    timer,
    connectionState,
    recordingState,
    metadata,
    handleConnect,
    handleDisconnect,
    startRecording,
    finalizeTranscription,
    handleFieldUpdate
  } = useRecordingState(MACROSCOPIC_FIELDS);

  const { pending: transferPending, transfer } = useFormTransfer({
    fields: MACROSCOPIC_FIELDS,
    labels: MACROSCOPIC_FIELD_LABELS,
  });

  const time = timer.timerState;

  return (
    <RecordingPageLayout
      connectionState={connectionState}
      recordingState={recordingState}
      onConnect={handleConnect}
      onDisconnect={handleDisconnect}
    >
      <RecordingControlsCard
        time={time}
        connectionState={connectionState}
        recordingState={recordingState}
        onStart={startRecording}
        onStop={finalizeTranscription}
      />

      <MetadataFormCard
        recordingState={recordingState}
        connectionState={connectionState}
        transferPending={transferPending}
        onClearDescription={() => handleFieldUpdate("description", "")}
        onTransfer={() => {
          transfer(metadata).catch(() => {});
        }}
      >
        <div>
          <label className="block text-base font-semibold text-gray-800 mb-1">
            Opis makroskopowy
          </label>
          <textarea
            value={metadata.description}
            onChange={(e) => handleFieldUpdate("description", e.target.value)}
            className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
            rows={6}
            placeholder="Transkrypcja pojawi się tutaj automatycznie po zakończeniu nagrywania..."
          />
        </div>
      </MetadataFormCard>
    </RecordingPageLayout>
  );
}
