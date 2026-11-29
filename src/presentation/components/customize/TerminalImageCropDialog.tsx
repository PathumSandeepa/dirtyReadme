"use client";

import { useCallback, useState } from "react";
import Cropper, { type Area, type Point } from "react-easy-crop";
import { Check, Crop, ZoomIn } from "lucide-react";
import { cropImageToDataUrl } from "@/infrastructure/browser/terminalMediaEngine";
import { StudioButton } from "../../studio/ui/StudioButton";
import { StudioDialog } from "../../studio/ui/StudioDialog";
import { StudioSliderField } from "../../studio/ui/StudioSliderField";

interface TerminalImageCropDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sourceDataUrl: string | null;
  aspectRatio: number;
  onApplyCrop: (croppedDataUrl: string) => void;
}

/** Focused crop modal matching the exact preview area proportion of the Terminal Card media slot. */
export function TerminalImageCropDialog({
  open,
  onOpenChange,
  sourceDataUrl,
  aspectRatio,
  onApplyCrop,
}: TerminalImageCropDialogProps) {
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  const [busy, setBusy] = useState(false);

  const handleCropComplete = useCallback((_: Area, pixels: Area) => {
    setCroppedAreaPixels(pixels);
  }, []);

  const handleConfirm = async () => {
    if (!sourceDataUrl || !croppedAreaPixels) {
      onOpenChange(false);
      return;
    }
    setBusy(true);
    try {
      const cropped = await cropImageToDataUrl(
        sourceDataUrl,
        croppedAreaPixels
      );
      onApplyCrop(cropped);
      onOpenChange(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <StudioDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          setCrop({ x: 0, y: 0 });
          setZoom(1);
        }
        onOpenChange(nextOpen);
      }}
      title="Select image preview area"
      description="Frame the exact region shown inside the Terminal Card box."
      maxWidthClass="sm:max-w-[540px]"
      footer={
        <div className="flex w-full items-center justify-end gap-2">
          <StudioButton
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </StudioButton>
          <StudioButton
            type="button"
            variant="primary"
            disabled={busy || !sourceDataUrl}
            onClick={() => void handleConfirm()}
          >
            <Check />
            <span>{busy ? "Applying..." : "Apply crop"}</span>
          </StudioButton>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="relative h-[320px] w-full overflow-hidden rounded-[16px] border border-[var(--line)] bg-[#0D1117]">
          {sourceDataUrl && (
            <Cropper
              image={sourceDataUrl}
              crop={crop}
              zoom={zoom}
              aspect={aspectRatio}
              showGrid
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={handleCropComplete}
            />
          )}
        </div>

        <div className="flex items-center gap-3 rounded-[14px] border border-[var(--line)] bg-[var(--surface-2)]/70 px-3.5 py-2.5">
          <ZoomIn className="size-4 shrink-0 text-[var(--text-2)]" />
          <div className="min-w-0 flex-1">
            <StudioSliderField
              label="Zoom"
              value={Math.round(zoom * 100)}
              min={100}
              max={300}
              step={5}
              unit="%"
              onChange={(pct) => setZoom(pct / 100)}
            />
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-2)]">
            <Crop className="size-3" />
            <span>Locked to panel</span>
          </span>
        </div>
      </div>
    </StudioDialog>
  );
}
