import { Loader2 } from 'lucide-react'

interface OcrProcessingOverlayProps {
  message: string
}

/** Full-screen blocking overlay while OCR runs — matches Trak modal backdrop. */
export function OcrProcessingOverlay({ message }: OcrProcessingOverlayProps) {
  return (
    <div className="finance-overlay-backdrop fixed inset-0 z-50 flex items-center justify-center">
      <div className="finance-overlay-card flex flex-col items-center gap-3 rounded-xl px-8 py-6">
        <Loader2 className="h-8 w-8 animate-spin text-brand" />
        <p className="text-[14px] font-medium">{message}</p>
      </div>
    </div>
  )
}
