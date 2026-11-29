import { useEffect, useState } from "react";
import { prepareDicom } from "../utils/dicom";
export function useObjectUrl(file: File | null) {
  const [source, setSource] = useState<{ file: File; url: string } | null>(null);
  useEffect(() => {
    if (!file) {
      setSource(null);
      return;
    }
    let active = true;
    let url: string | undefined;
    void (async () => {
      try {
        const preview = /\.(dcm|dicom)$/i.test(file.name) ? await prepareDicom(file) : file;
        if (!active) return;
        url = URL.createObjectURL(preview);
        setSource({ file, url });
      } catch { if (active) setSource(null); }
    })();
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [file]);
  return source?.file === file ? (source?.url ?? null) : null;
}
