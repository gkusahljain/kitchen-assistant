"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CameraResultType, CameraSource } from "@capacitor/camera";
import { Capacitor } from "@capacitor/core";

interface UseCameraScannerOptions {
  active: boolean;
  onBarcodeDetected: (barcode: string) => void;
}

export function useCameraScanner({ active, onBarcodeDetected }: UseCameraScannerOptions) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const zxingReaderRef = useRef<import("@zxing/browser").BrowserMultiFormatReader | null>(null);
  const lastDetectedRef = useRef<{ code: string; at: number } | null>(null);

  const [isStreaming, setIsStreaming] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsStreaming(false);
    setTorchOn(false);
    setTorchSupported(false);
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCameraError("Camera access is unavailable in this browser. Upload a photo or enter manually below.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      const [videoTrack] = stream.getVideoTracks();
      if (videoTrack) {
        const caps = videoTrack.getCapabilities?.() as MediaTrackCapabilities & { torch?: boolean };
        setTorchSupported(Boolean(caps?.torch));
      }

      setIsStreaming(true);
    } catch (err) {
      const msg =
        err instanceof DOMException && err.name === "NotAllowedError"
          ? "Camera permission denied. Allow camera access or upload a packaging photo."
          : "No rear camera detected. Use Upload Photo or Manual Entry to test scanning.";
      setCameraError(msg);
      setIsStreaming(false);
    }
  }, []);

  const toggleTorch = useCallback(async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || !torchSupported) return;
    try {
      const next = !torchOn;
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      // Torch toggle not supported on this track
    }
  }, [torchOn, torchSupported]);

  const captureFrameBase64 = useCallback((): string | null => {
    const video = videoRef.current;
    if (!video || video.readyState < 2) return null;

    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;
    const canvas = canvasRef.current || document.createElement("canvas");
    canvasRef.current = canvas;

    // Resize large frames to max 1280px wide for fast Gemini Vision upload
    const scale = width > 1280 ? 1280 / width : 1;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);

    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.86);
  }, []);

  const captureWithNativeCamera = useCallback(async (): Promise<string | null> => {
    try {
      const photo = await Camera.getPhoto({
        quality: 85,
        allowEditing: false,
        resultType: CameraResultType.DataUrl,
        source: CameraSource.Camera,
        correctOrientation: true,
      });
      return photo.dataUrl ?? null;
    } catch {
      return null;
    }
  }, []);

  const isNativePlatform =
    typeof window !== "undefined" && Capacitor.isNativePlatform();

  // Start/stop camera lifecycle when modal opens/closes
  useEffect(() => {
    if (active) {
      startCamera();
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [active, startCamera, stopCamera]);

  // Stage 1: Continuous lightweight UPC/EAN barcode scanning while streaming
  useEffect(() => {
    if (!active || !isStreaming) return;

    let cancelled = false;
    let timerId: ReturnType<typeof setTimeout> | null = null;

    type NativeBarcodeDetector = {
      detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
    };
    const BarcodeDetectorCtor = (
      window as unknown as {
        BarcodeDetector?: new (opts: { formats: string[] }) => NativeBarcodeDetector;
      }
    ).BarcodeDetector;

    const nativeDetector = BarcodeDetectorCtor
      ? new BarcodeDetectorCtor({
          formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "qr_code"],
        })
      : null;

    const emitBarcode = (code: string) => {
      const trimmed = code.trim();
      if (!trimmed) return;
      const now = Date.now();
      if (
        lastDetectedRef.current &&
        lastDetectedRef.current.code === trimmed &&
        now - lastDetectedRef.current.at < 4000
      ) {
        return;
      }
      lastDetectedRef.current = { code: trimmed, at: now };
      onBarcodeDetected(trimmed);
    };

    const tick = async () => {
      if (cancelled) return;
      const video = videoRef.current;

      if (video && video.readyState >= 2) {
        try {
          if (nativeDetector) {
            const barcodes = await nativeDetector.detect(video);
            if (barcodes.length > 0 && barcodes[0].rawValue) {
              emitBarcode(barcodes[0].rawValue);
            }
          } else {
            if (!zxingReaderRef.current) {
              const { BrowserMultiFormatReader } = await import("@zxing/browser");
              zxingReaderRef.current = new BrowserMultiFormatReader();
            }
            const canvas = canvasRef.current || document.createElement("canvas");
            canvasRef.current = canvas;
            const w = Math.min(video.videoWidth || 640, 800);
            const h = Math.round(((video.videoHeight || 480) / (video.videoWidth || 640)) * w);
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext("2d");
            if (ctx) {
              ctx.drawImage(video, 0, 0, w, h);
              try {
                const res = zxingReaderRef.current.decodeFromCanvas(canvas);
                const code = res?.getText();
                if (code) emitBarcode(code);
              } catch {
                // No barcode in this frame
              }
            }
          }
        } catch {
          // Ignore single-frame decode error
        }
      }

      if (!cancelled) {
        timerId = setTimeout(tick, 380);
      }
    };

    timerId = setTimeout(tick, 350);

    return () => {
      cancelled = true;
      if (timerId) clearTimeout(timerId);
    };
  }, [active, isStreaming, onBarcodeDetected]);

  return {
    videoRef,
    isStreaming,
    cameraError,
    torchSupported,
    torchOn,
    toggleTorch,
    startCamera,
    stopCamera,
    captureFrameBase64,
    captureWithNativeCamera,
    isNativePlatform,
  };
}
