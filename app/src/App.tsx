import { useEffect } from "react";
import { Navigate, Route, Routes, BrowserRouter } from "react-router-dom";
import { removeLegacyPatientMetadata } from "./hooks/usePatientMetadata";
import RecordDescriptionPage from "./ui/pages/Recorder";
import MacroscopicRecorderPage from "./ui/pages/MacroscopicRecorder";
import KeywordCatalogPage from "./ui/pages/KeywordDictionary";

export default function App() {
  useEffect(() => {
    removeLegacyPatientMetadata();
  }, []);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/record-description" element={<RecordDescriptionPage />} />
        <Route path="/record-macroscopic" element={<MacroscopicRecorderPage />} />
        <Route path="/keywords" element={<KeywordCatalogPage />} />
        <Route path="*" element={<Navigate to="/record-macroscopic" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
