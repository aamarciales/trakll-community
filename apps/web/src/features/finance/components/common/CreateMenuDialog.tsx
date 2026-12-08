import { useRef, useState } from "react";
import { Camera, ImagePlus, PenLine } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@finance/components/ui/dialog";
import { shouldUseWebCameraFallback } from "@finance/lib/desktop-mode";
import {
  canUseNativeCamera,
  capturePhotoWithNativeCamera,
} from "@finance/lib/native-camera";
import { CameraCaptureDialog } from "@finance/components/common/CameraCaptureDialog";
import { useT, fmt } from "../../../../lib/i18n";

const ACCEPTED = "image/jpeg,image/png,image/webp,application/pdf";

interface CreateMenuDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImageSelected: (file: File) => void;
  onManual: () => void;
  label: string;
}

export function CreateMenuDialog({
  open,
  onOpenChange,
  onImageSelected,
  onManual,
  label,
}: CreateMenuDialogProps) {
  const f = useT().finance;
  const cameraRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraBusy, setCameraBusy] = useState(false);
  const useWebCameraFallback =
    shouldUseWebCameraFallback() && !canUseNativeCamera();

  function handleFile(file: File) {
    onImageSelected(file);
    onOpenChange(false);
  }

  async function openCamera() {
    if (canUseNativeCamera()) {
      setCameraBusy(true);
      try {
        const file = await capturePhotoWithNativeCamera();
        if (file) handleFile(file);
      } catch {
        toast.error(f.createMenu.cameraError);
      } finally {
        setCameraBusy(false);
      }
      return;
    }

    if (useWebCameraFallback) {
      setCameraOpen(true);
      return;
    }

    cameraRef.current?.click();
  }

  const cards = [
    {
      key: "photo",
      icon: Camera,
      title: f.createMenu.takePhoto,
      description: cameraBusy
        ? f.createMenu.openingCamera
        : f.createMenu.takePhotoDesc,
      onClick: () => void openCamera(),
      disabled: cameraBusy,
    },
    {
      key: "upload",
      icon: ImagePlus,
      title: f.createMenu.uploadImage,
      description: f.createMenu.uploadImageDesc,
      onClick: () => fileRef.current?.click(),
      disabled: false,
    },
    {
      key: "manual",
      icon: PenLine,
      title: f.createMenu.manualEntry,
      description: f.createMenu.manualEntryDesc,
      onClick: () => {
        onManual();
        onOpenChange(false);
      },
      disabled: false,
    },
  ];

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-sm p-0 overflow-hidden">
          <div className="p-6 pb-2">
            <DialogTitle className="font-serif text-lg">
              {fmt(f.createMenu.title, { label })}
            </DialogTitle>
            <p className="text-[13px] text-text-muted mt-1">
              {f.createMenu.subtitle}
            </p>
          </div>
          <div className="px-6 pb-6 space-y-3">
            {cards.map((card) => (
              <button
                key={card.key}
                type="button"
                disabled={card.disabled}
                onClick={card.onClick}
                className="flex w-full items-center gap-4 rounded-lg border border-border px-4 py-3.5 text-left transition-colors hover:bg-surface-2 active:bg-surface-2/60 disabled:opacity-60"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand/10 text-brand">
                  <card.icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-[14px] font-medium">{card.title}</p>
                  <p className="text-[12px] text-text-muted">
                    {card.description}
                  </p>
                </div>
              </button>
            ))}
          </div>

          {!useWebCameraFallback ? (
            <input
              ref={cameraRef}
              type="file"
              accept="image/jpeg,image/png"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFile(file);
                e.target.value = "";
              }}
            />
          ) : null}
          <input
            ref={fileRef}
            type="file"
            accept={ACCEPTED}
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFile(file);
              e.target.value = "";
            }}
          />
        </DialogContent>
      </Dialog>

      {useWebCameraFallback ? (
        <CameraCaptureDialog
          open={cameraOpen}
          onOpenChange={setCameraOpen}
          onCapture={handleFile}
        />
      ) : null}
    </>
  );
}
