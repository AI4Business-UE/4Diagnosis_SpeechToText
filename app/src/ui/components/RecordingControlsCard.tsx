import { Mic, Play, Square } from "lucide-react";

import { Button } from "@/ui/components/button";
import { Card } from "@/ui/components/card";
import AudioVisualizer from "@/ui/components/AudioVisualizer";
import type { ConnectionState, RecordingState } from "@/types/recordingState";

type RecordingControlsCardProps = {
  time: string;
  connectionState: ConnectionState;
  recordingState: RecordingState;
  onStart: () => void;
  onStop: () => void;
};

export default function RecordingControlsCard({
  time,
  connectionState,
  recordingState,
  onStart,
  onStop,
}: RecordingControlsCardProps) {
  return (
    <Card className="flex-1 p-8 bg-white/90 shadow-xl">
      <div className="flex flex-col items-center gap-6">
        <div
          className={`bg-blue-500 rounded-full p-8 shadow-lg ${
            recordingState === "recording" ? "animate-pulse" : ""
          }`}
        >
          <Mic size={48} className="text-white" />
        </div>

        <div className="text-3xl font-mono text-gray-700 font-bold tracking-wider">
          {time}
        </div>

        <div className="w-full max-w-sm">
          <AudioVisualizer />
        </div>

        <div className="flex gap-4">
          <Button
            onClick={onStart}
            disabled={connectionState !== "connected" || recordingState !== "idle"}
            size="lg"
            className="bg-green-500 hover:bg-green-600"
          >
            <Play size={20} className="mr-2" />
            Start
          </Button>

          <Button
            onClick={onStop}
            disabled={recordingState !== "recording"}
            size="lg"
            variant="destructive"
          >
            <Square size={20} className="mr-2" />
            Stop
          </Button>
        </div>

        {recordingState === "recording" && (
          <div className="flex items-center gap-2 text-red-600">
            <div className="w-3 h-3 bg-red-500 rounded-full animate-pulse"></div>
            <span className="font-medium">Nagrywanie i streaming...</span>
          </div>
        )}
      </div>
    </Card>
  );
}
