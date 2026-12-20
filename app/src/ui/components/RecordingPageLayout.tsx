import { Book } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

import ConnectionControl from "@/ui/components/ConnectionControl";
import {
  isDictionaryNavigationLocked,
  type ConnectionState,
  type RecordingState,
} from "@/types/recordingState";

type RecordingPageLayoutProps = React.PropsWithChildren<{
  connectionState: ConnectionState;
  recordingState: RecordingState;
  onConnect: () => void;
  onDisconnect: () => void;
}>;

const dictionaryControlClassName =
  "md:col-start-3 row-start-2 md:row-start-1 justify-self-center md:justify-self-end inline-flex h-10 items-center justify-center gap-2 rounded-md border px-6 text-sm font-medium shadow-sm";

export default function RecordingPageLayout({
  connectionState,
  recordingState,
  onConnect,
  onDisconnect,
  children,
}: RecordingPageLayoutProps) {
  const location = useLocation();
  const dictionaryDisabled = isDictionaryNavigationLocked(recordingState);
  const dictionaryContent = (
    <>
      <Book size={18} />
      Słownik
    </>
  );

  return (
    <div className="bg-gradient-to-br from-blue-50 to-indigo-100 flex flex-col items-center justify-center p-4 min-h-screen w-full">
      <div className="mb-6 grid w-full max-w-6xl grid-rows-2 md:grid-rows-1 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 p-4 bg-white/90 rounded-lg shadow-md">
        <div className="md:col-start-2 row-start-1 justify-self-center flex gap-3 items-center">
          <ConnectionControl
            connectionState={connectionState}
            onConnect={onConnect}
            onDisconnect={onDisconnect}
          />
        </div>
        {dictionaryDisabled ? (
          <span
            aria-disabled="true"
            className={`${dictionaryControlClassName} border-slate-200 bg-slate-100 text-slate-400 opacity-60 cursor-not-allowed`}
          >
            {dictionaryContent}
          </span>
        ) : (
          <Link
            to="/keywords"
            state={{ from: location.pathname }}
            className={`${dictionaryControlClassName} border-slate-300 bg-white hover:bg-slate-50`}
          >
            {dictionaryContent}
          </Link>
        )}
      </div>

      <div className="flex flex-col lg:flex-row gap-8 w-full max-w-6xl">
        {children}
      </div>
    </div>
  );
}
