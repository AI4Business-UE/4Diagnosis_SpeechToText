import { Button } from "@/ui/components/button";
import { Card } from "@/ui/components/card";
import SpinnerLoader from "@/ui/components/SpinnerLoader";
import type { ConnectionState, RecordingState } from "@/types/recordingState";

type MetadataFormCardProps = React.PropsWithChildren<{
  recordingState: RecordingState;
  connectionState: ConnectionState;
  transferPending: boolean;
  onClearDescription: () => void;
  onTransfer: () => void;
}>;

export default function MetadataFormCard({
  recordingState,
  connectionState,
  transferPending,
  onClearDescription,
  onTransfer,
  children,
}: MetadataFormCardProps) {
  return (
    <Card className="relative flex-1 p-6 bg-white/90 shadow-xl">
      {recordingState === 'finalizing' && connectionState === 'connected' ?
        <div className="absolute inset-0 bg-black/50 rounded-xl transition-opacity duration-300">
          <div className="flex flex-col items-center justify-center h-full gap-4">
            <SpinnerLoader />
            <p className="text-white text-lg">Poprawianie transkrypcji...</p>
          </div>
        </div> : null}
      <div className="space-y-4">
        {children}
        <div className="flex gap-2 justify-end">
          <Button onClick={onClearDescription} variant="outline">
            Wyczyść opis
          </Button>
          <Button
            className="bg-blue-500 hover:bg-blue-600"
            disabled={transferPending}
            onClick={onTransfer}
          >
            {transferPending ? "Przenoszenie..." : "Przenieś do formularza"}
          </Button>
        </div>
      </div>
    </Card>
  );
}
