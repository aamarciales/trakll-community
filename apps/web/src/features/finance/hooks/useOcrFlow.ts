import { useRef, useState } from "react";
import { useAuth } from "@clerk/react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { processReceiptOCR, type OcrResult } from "@finance/lib/ocr";
import { getFinanceMessages } from "../../../lib/i18n";
import { financeKeys } from "@finance/lib/query-keys";

export function useOcrFlow() {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [ocrResult, setOcrResult] = useState<OcrResult | null>(null);
  const fileRef = useRef<File | null>(null);

  function handleFileAccepted(file: File) {
    fileRef.current = file;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
    setOcrResult(null);
  }

  function clearImage() {
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    fileRef.current = null;
    setImageFile(null);
    setImagePreview(null);
    setOcrResult(null);
  }

  async function processOCR() {
    const file = fileRef.current;
    if (!file) return;

    setProcessing(true);
    try {
      const token = await getToken();
      if (!token) {
        toast.error(getFinanceMessages().toasts.ocrSessionError);
        return;
      }
      const result = await processReceiptOCR(file, token);
      setOcrResult(result);
      void queryClient.invalidateQueries({ queryKey: financeKeys.ocrQuota });
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : getFinanceMessages().toasts.ocrError,
      );
    } finally {
      setProcessing(false);
    }
  }

  function reset() {
    clearImage();
    setProcessing(false);
  }

  return {
    imageFile,
    imagePreview,
    processing,
    ocrResult,
    handleFileAccepted,
    clearImage,
    processOCR,
    reset,
  };
}
