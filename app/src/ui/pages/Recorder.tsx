import TextareaAutosize from "react-textarea-autosize";

import MetadataFormCard from "@/ui/components/MetadataFormCard";
import RecordingControlsCard from "@/ui/components/RecordingControlsCard";
import RecordingPageLayout from "@/ui/components/RecordingPageLayout";
import useRecordingState from "../../hooks/useRecordingState";
import { useFormTransfer } from "../../hooks/useFormTransfer";

export default function Recorder() {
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
  } = useRecordingState();

  const { pending: transferPending, transfer } = useFormTransfer();

  const time = timer.timerState;
  const patientMetadata = metadata;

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
          transfer(patientMetadata).catch(() => {});
        }}
      >
        <h3 className="text-xl font-semibold text-gray-800 mb-4">
          Dane pacjenta
        </h3>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Badany narząd
          </label>
          <TextareaAutosize
            value={patientMetadata.organ}
            onChange={(e) => handleFieldUpdate("organ", e.target.value)}
            className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
            minRows={1}
            placeholder="Nazwa narządu"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Imię i nazwisko
          </label>
          <input
            type="text"
            value={patientMetadata.name}
            onChange={(e) => handleFieldUpdate("name", e.target.value)}

            className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            placeholder="Imię i nazwisko pacjenta"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Wiek
            </label>
            <input
              type="number"
              value={patientMetadata.age}
              onChange={(e) => handleFieldUpdate("age", e.target.value)}
              className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Wiek"
              min="0"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              PESEL
            </label>
            <input
              type="text"
              value={patientMetadata.pesel}
              onChange={(e) => handleFieldUpdate("pesel", e.target.value)}
              className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="PESEL"
              maxLength={11}
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Opis badania
          </label>
          <textarea
            value={patientMetadata.description}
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
