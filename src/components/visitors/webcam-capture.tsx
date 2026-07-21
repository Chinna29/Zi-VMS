"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Camera, RefreshCw, Video, VideoOff, Loader2 } from "lucide-react";

interface WebcamCaptureProps {
  /** Called with a JPEG data URL when a photo is captured, or null when cleared. */
  onCapture: (dataUrl: string | null) => void;
  value?: string | null;
  /**
   * Which camera to prefer: "user" (front, default) or "environment" (rear —
   * used for capturing govt ID cards on tablets). Falls back to whatever
   * camera exists when the preferred one is unavailable.
   */
  facingMode?: "user" | "environment";
  /** Alt text / label for the captured image. */
  captureLabel?: string;
}

/**
 * Live webcam preview with single-frame capture. Captured frames are returned
 * as JPEG data URLs. Degrades gracefully when no camera / permission is denied.
 *
 * The stream is attached to the <video> element in an effect *after* it mounts
 * (not inside the async getUserMedia handler, where the element does not exist
 * yet) — otherwise the preview and the captured frame come out black.
 */
export function WebcamCapture({
  onCapture,
  value,
  facingMode = "user",
  captureLabel = "Captured visitor",
}: WebcamCaptureProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [active, setActive] = useState(false); // camera turned on
  const [ready, setReady] = useState(false); // video has real dimensions
  const [error, setError] = useState<string | null>(null);

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setActive(false);
    setReady(false);
  }, []);

  const startCamera = useCallback(async () => {
    setError(null);
    // getUserMedia is only available in a secure context (HTTPS or localhost).
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Camera requires a secure (HTTPS) connection.");
      return;
    }
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
      } catch (err: any) {
        // Preferred camera (e.g. rear) not available — fall back to any camera.
        if (err?.name === "OverconstrainedError" || err?.name === "NotFoundError") {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 1280 }, height: { ideal: 720 } },
            audio: false,
          });
        } else {
          throw err;
        }
      }
      streamRef.current = stream;
      // Render the <video> first; the effect below attaches the stream once the
      // element is actually in the DOM.
      setActive(true);
    } catch (err: any) {
      if (err?.name === "NotAllowedError" || err?.name === "SecurityError") {
        setError("Camera permission denied. You can still save without a photo.");
      } else if (err?.name === "NotFoundError" || err?.name === "OverconstrainedError") {
        setError("No camera found on this device.");
      } else {
        setError("Unable to access the camera.");
      }
      setActive(false);
    }
  }, [facingMode]);

  // Attach the stream to the freshly-mounted <video> element and start playback.
  useEffect(() => {
    if (!active) return;
    const video = videoRef.current;
    const stream = streamRef.current;
    if (!video || !stream) return;
    video.srcObject = stream;
    video.muted = true; // set as a property (the React `muted` prop is unreliable)
    video.play().catch(() => {});
  }, [active]);

  // Cleanup on unmount.
  useEffect(() => stopStream, [stopStream]);

  async function capture() {
    const video = videoRef.current;
    if (!video) return;

    // Wait for a decoded frame with real dimensions (up to ~20 animation frames)
    // so we never draw an empty/black frame on slower devices or first paint.
    for (let i = 0; i < 20 && (video.videoWidth === 0 || video.readyState < 2); i++) {
      await new Promise((r) => requestAnimationFrame(() => r(null)));
    }

    const w = video.videoWidth;
    const h = video.videoHeight;
    if (!w || !h) {
      setError("Camera is still starting — please try again.");
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, w, h);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.8);
    onCapture(dataUrl);
    stopStream();
  }

  function retake() {
    onCapture(null);
    startCamera();
  }

  return (
    <div className="space-y-2">
      <div className="relative aspect-[4/3] w-full max-w-sm overflow-hidden rounded-lg border bg-muted">
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt={captureLabel} className="size-full object-cover" />
        ) : active ? (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              onLoadedMetadata={() => setReady(true)}
              className="size-full object-cover"
            />
            {!ready && (
              <div className="absolute inset-0 flex items-center justify-center bg-muted/60 text-muted-foreground">
                <Loader2 className="size-6 animate-spin" />
              </div>
            )}
          </>
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-2 text-muted-foreground">
            <VideoOff className="size-8" />
            <p className="px-4 text-center text-xs">{error || "Camera is off"}</p>
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {value ? (
          <Button type="button" variant="outline" size="sm" onClick={retake}>
            <RefreshCw className="mr-1.5 size-4" /> Retake
          </Button>
        ) : active ? (
          <>
            <Button type="button" size="sm" onClick={capture} disabled={!ready}>
              {ready ? (
                <>
                  <Camera className="mr-1.5 size-4" /> Capture
                </>
              ) : (
                <>
                  <Loader2 className="mr-1.5 size-4 animate-spin" /> Starting…
                </>
              )}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={stopStream}>
              <VideoOff className="mr-1.5 size-4" /> Stop
            </Button>
          </>
        ) : (
          <Button type="button" variant="outline" size="sm" onClick={startCamera}>
            <Video className="mr-1.5 size-4" /> Start Camera
          </Button>
        )}
      </div>
      {error && active === false && value == null && (
        <p className="text-xs text-destructive">{error}</p>
      )}
    </div>
  );
}
