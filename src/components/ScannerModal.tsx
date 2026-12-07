"use client";

import React, { useCallback, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Barcode,
  Camera,
  CheckCircle2,
  Flashlight,
  ImageUp,
  Keyboard,
  Loader2,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import { ScanConfirmSheet } from "@/components/ScanConfirmSheet";
import { useKitchen } from "@/context/KitchenContext";
import { useCameraScanner } from "@/hooks/useCameraScanner";
import { apiFetch } from "@/lib/apiClient";
import { addDaysIso, inferDefaultLocation, inferDefaultShelfLifeDays, toLocalIsoDate } from "@/lib/freshness";
import { OpenFoodFactsProduct } from "@/lib/openFoodFacts";
import { ScanResult } from "@/types/kitchen";

export function ScannerModal() {
  const { isScannerOpen, closeScanner, addPantryItem, showToast } = useKitchen();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [autoCapture, setAutoCapture] = useState(false);
  const [lockedBarcode, setLockedBarcode] = useState<string | null>(null);
  const [barcodeProduct, setBarcodeProduct] = useState<OpenFoodFactsProduct | null>(null);
  const [barcodeLookupLoading, setBarcodeLookupLoading] = useState(false);
  const [pulseRing, setPulseRing] = useState(false);

  const [analyzing, setAnalyzing] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [manualBarcodeInput, setManualBarcodeInput] = useState("");
  const [showManualBarcode, setShowManualBarcode] = useState(false);

  const [pendingResult, setPendingResult] = useState<ScanResult | null>(null);

  const runVisionScan = useCallback(
    async (imageBase64?: string, hintOverride?: OpenFoodFactsProduct | null, codeOverride?: string) => {
      setAnalyzing(true);
      setScanError(null);
      try {
        const res = await apiFetch("/api/scan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageBase64,
            mimeType: "image/jpeg",
            barcode: codeOverride ?? lockedBarcode ?? undefined,
            barcodeHint: hintOverride !== undefined ? hintOverride : barcodeProduct,
            todayIso: toLocalIsoDate(),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Vision scan failed");
        }
        setPendingResult(data.result);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Could not analyze image";
        setScanError(msg);
        showToast(msg, "error");
      } finally {
        setAnalyzing(false);
      }
    },
    [barcodeProduct, lockedBarcode, showToast]
  );

  const handleBarcodeDetected = useCallback(
    async (code: string) => {
      setLockedBarcode(code);
      setPulseRing(true);
      setTimeout(() => setPulseRing(false), 900);
      setBarcodeLookupLoading(true);
      setScanError(null);

      try {
        const res = await apiFetch(`/api/barcode?code=${encodeURIComponent(code)}`);
        const data = await res.json();
        const product: OpenFoodFactsProduct | null = data.product ?? null;
        setBarcodeProduct(product);

        if (product) {
          showToast(`Barcode locked: ${product.name}`, "success");
        } else {
          showToast(`Barcode ${code} locked — tap Capture to read label`, "info");
        }

        if (autoCapture && !analyzing) {
          // Wait briefly for camera frame stability then extract expiry via Gemini
          setTimeout(() => {
            const frame = captureFrameBase64();
            if (frame || product) {
              runVisionScan(frame || undefined, product, code);
            }
          }, 550);
        }
      } catch {
        showToast(`Barcode ${code} locked`, "info");
      } finally {
        setBarcodeLookupLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [autoCapture, analyzing, showToast]
  );

  const {
    videoRef,
    isStreaming,
    cameraError,
    torchSupported,
    torchOn,
    toggleTorch,
    captureFrameBase64,
    captureWithNativeCamera,
    isNativePlatform,
  } = useCameraScanner({
    active: isScannerOpen && !pendingResult,
    onBarcodeDetected: handleBarcodeDetected,
  });

  const handleNativeCameraFallback = async () => {
    const dataUrl = await captureWithNativeCamera();
    if (!dataUrl) {
      showToast("Native camera capture cancelled", "info");
      return;
    }
    await runVisionScan(dataUrl);
  };

  const handleShutter = async () => {
    if (analyzing) return;
    const frame = captureFrameBase64();
    if (!frame && !barcodeProduct) {
      setScanError("Camera frame not ready. Upload an image or use Manual Add.");
      return;
    }
    await runVisionScan(frame || undefined);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result as string;
      // Attempt client-side ZXing barcode extraction on the uploaded image first
      let detectedCode: string | undefined;
      let offProduct: OpenFoodFactsProduct | null = barcodeProduct;

      try {
        const { BrowserMultiFormatReader } = await import("@zxing/browser");
        const img = new Image();
        img.src = dataUrl;
        await new Promise((resolve) => {
          img.onload = resolve;
          img.onerror = resolve;
        });
        const zxing = new BrowserMultiFormatReader();
        const res = await zxing.decodeFromImageElement(img);
        detectedCode = res?.getText();
        if (detectedCode) {
          setLockedBarcode(detectedCode);
          const offRes = await apiFetch(`/api/barcode?code=${encodeURIComponent(detectedCode)}`);
          const offData = await offRes.json();
          offProduct = offData.product ?? null;
          setBarcodeProduct(offProduct);
        }
      } catch {
        // No barcode in uploaded photo — Vision AI will handle full extraction
      }

      await runVisionScan(dataUrl, offProduct, detectedCode);
    };
    reader.readAsDataURL(file);
  };

  const handleManualBarcodeLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = manualBarcodeInput.trim();
    if (!code) return;
    await handleBarcodeDetected(code);
    setShowManualBarcode(false);
    setManualBarcodeInput("");
  };

  const openBlankManualEntry = () => {
    setPendingResult({
      productName: barcodeProduct?.name || "",
      brand: barcodeProduct?.brand,
      category: barcodeProduct?.category || "Pantry Staples",
      location: inferDefaultLocation(barcodeProduct?.category || "Pantry Staples"),
      barcode: lockedBarcode || undefined,
      imageUrl: barcodeProduct?.imageUrl,
      expiryDate: addDaysIso(
        inferDefaultShelfLifeDays(barcodeProduct?.category || "Pantry Staples")
      ),
      dateType: "ESTIMATED",
      quantityValue: 1,
      unit: "pack",
      weightLabel: barcodeProduct?.quantityLabel,
      confidence: barcodeProduct ? 0.9 : 1,
      source: barcodeProduct ? "barcode" : "manual",
    });
  };

  const resetScannerState = () => {
    setLockedBarcode(null);
    setBarcodeProduct(null);
    setScanError(null);
    setPendingResult(null);
  };

  const handleCloseAll = () => {
    resetScannerState();
    closeScanner();
  };

  return (
    <AnimatePresence>
      {isScannerOpen && (
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={{ duration: 0.22 }}
          className="fixed inset-0 z-40 bg-zinc-950 text-white flex flex-col h-dvh-safe"
        >
          {/* Top Bar */}
          <div className="relative z-20 flex items-center justify-between px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-3 bg-gradient-to-b from-black/80 to-transparent">
            <button
              type="button"
              onClick={handleCloseAll}
              className="h-10 w-10 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-md flex items-center justify-center transition"
              aria-label="Close scanner"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex flex-col items-center">
              <span className="text-xs font-semibold tracking-wider uppercase text-emerald-400">
                Hybrid AI Scanner
              </span>
              <span className="text-[11px] text-zinc-300">
                Stage 1: Barcode Lock · Stage 2: Vision OCR
              </span>
            </div>

            <div className="flex items-center gap-2">
              {torchSupported && (
                <button
                  type="button"
                  onClick={toggleTorch}
                  className={`h-10 w-10 rounded-full backdrop-blur-md flex items-center justify-center transition ${
                    torchOn ? "bg-amber-500 text-zinc-950" : "bg-white/10 hover:bg-white/20"
                  }`}
                  aria-label="Toggle flashlight"
                >
                  <Flashlight className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setAutoCapture((v) => !v)}
                className={`h-10 px-3 rounded-full text-xs font-semibold backdrop-blur-md inline-flex items-center gap-1.5 transition ${
                  autoCapture
                    ? "bg-emerald-500 text-zinc-950"
                    : "bg-white/10 text-zinc-200 hover:bg-white/20"
                }`}
              >
                <Zap className="h-3.5 w-3.5" />
                Auto
              </button>
            </div>
          </div>

          {/* Live Viewfinder */}
          <div className="relative flex-1 overflow-hidden flex items-center justify-center bg-zinc-900">
            <video
              ref={videoRef}
              playsInline
              muted
              className="absolute inset-0 h-full w-full object-cover"
            />

            {!isStreaming && (
              <div className="relative z-10 mx-6 max-w-sm rounded-3xl border border-zinc-800 bg-zinc-900/90 p-6 text-center backdrop-blur-md">
                <div className="mx-auto mb-3 h-12 w-12 rounded-2xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
                  <Camera className="h-6 w-6" />
                </div>
                <p className="text-sm font-semibold text-zinc-100">
                  {cameraError ? "Camera Unavailable on This Device" : "Starting Rear Camera..."}
                </p>
                <p className="mt-1.5 text-xs text-zinc-400 leading-relaxed">
                  {cameraError ||
                    "Point your camera at the product barcode and expiry label."}
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {isNativePlatform && (
                    <button
                      type="button"
                      onClick={handleNativeCameraFallback}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white transition"
                    >
                      <Camera className="h-4 w-4" />
                      Native Camera
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white transition"
                  >
                    <ImageUp className="h-4 w-4" />
                    Upload Photo
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowManualBarcode((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 px-3.5 py-2 text-xs font-semibold text-zinc-200 transition"
                  >
                    <Barcode className="h-4 w-4" />
                    Test Barcode
                  </button>
                </div>
              </div>
            )}

            {/* Viewfinder Frame Overlay */}
            {isStreaming && (
              <div className="relative z-10 w-[82%] max-w-xs aspect-[4/3] pointer-events-none">
                {/* Corner Brackets */}
                <div className="absolute top-0 left-0 h-8 w-8 border-t-4 border-l-4 border-emerald-400 rounded-tl-2xl" />
                <div className="absolute top-0 right-0 h-8 w-8 border-t-4 border-r-4 border-emerald-400 rounded-tr-2xl" />
                <div className="absolute bottom-0 left-0 h-8 w-8 border-b-4 border-l-4 border-emerald-400 rounded-bl-2xl" />
                <div className="absolute bottom-0 right-0 h-8 w-8 border-b-4 border-r-4 border-emerald-400 rounded-br-2xl" />

                {/* Live Laser Line */}
                <div className="absolute inset-x-3 top-2 bottom-2 overflow-hidden">
                  <div className="h-0.5 w-full bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_12px_2px_rgba(16,185,129,0.7)] animate-scan-laser" />
                </div>

                {/* Haptic-style Pulse Ring on Barcode Lock */}
                <AnimatePresence>
                  {pulseRing && (
                    <motion.div
                      initial={{ scale: 0.85, opacity: 0.9 }}
                      animate={{ scale: 1.12, opacity: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.7 }}
                      className="absolute inset-0 rounded-2xl border-2 border-emerald-400"
                    />
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* Stage 1 Barcode Lock Pill */}
            <AnimatePresence>
              {(lockedBarcode || barcodeLookupLoading) && (
                <motion.div
                  initial={{ opacity: 0, y: -12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  className="absolute top-4 inset-x-4 z-20 mx-auto max-w-sm rounded-2xl bg-zinc-900/90 border border-emerald-500/40 backdrop-blur-md p-3 flex items-center justify-between gap-3 shadow-xl"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {barcodeProduct?.imageUrl ? (
                      <img
                        src={barcodeProduct.imageUrl}
                        alt={barcodeProduct.name}
                        className="h-10 w-10 rounded-lg object-cover bg-white shrink-0"
                      />
                    ) : (
                      <div className="h-10 w-10 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                        {barcodeLookupLoading ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-5 w-5" />
                        )}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-emerald-400 truncate">
                        {barcodeLookupLoading
                          ? "Looking up Open Food Facts..."
                          : barcodeProduct
                          ? `${barcodeProduct.name}`
                          : `Barcode ${lockedBarcode} Locked`}
                      </p>
                      <p className="text-[11px] text-zinc-400 truncate">
                        {barcodeProduct
                          ? `${barcodeProduct.brand || barcodeProduct.category} · Tap Capture for expiry`
                          : "Aim at expiry print & tap Capture & Extract"}
                      </p>
                    </div>
                  </div>
                  {barcodeProduct && (
                    <button
                      type="button"
                      onClick={openBlankManualEntry}
                      className="shrink-0 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 px-2.5 py-1.5 text-[11px] font-semibold"
                    >
                      Quick Add
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Analyzing Overlay */}
            <AnimatePresence>
              {analyzing && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 z-30 bg-black/70 backdrop-blur-sm flex flex-col items-center justify-center gap-3 px-6 text-center"
                >
                  <div className="h-14 w-14 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center">
                    <Sparkles className="h-7 w-7 text-emerald-400 animate-pulse" />
                  </div>
                  <div>
                    <p className="text-base font-semibold">Reading Label with Gemini AI...</p>
                    <p className="text-xs text-zinc-400 mt-1">
                      Extracting product details, dot-matrix expiry dates &amp; weight
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Optional Manual Barcode Drawer */}
          <AnimatePresence>
            {showManualBarcode && (
              <motion.form
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                onSubmit={handleManualBarcodeLookup}
                className="bg-zinc-900 border-t border-zinc-800 px-4 py-3 flex items-center gap-2 overflow-hidden"
              >
                <input
                  type="text"
                  value={manualBarcodeInput}
                  onChange={(e) => setManualBarcodeInput(e.target.value)}
                  placeholder="Enter UPC/EAN (e.g. 7394376616501 or 3017620422003)"
                  className="flex-1 rounded-xl bg-zinc-800 border border-zinc-700 px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white"
                >
                  Lookup
                </button>
              </motion.form>
            )}
          </AnimatePresence>

          {scanError && (
            <div className="bg-red-950/80 border-t border-red-900/60 px-4 py-2 text-xs text-red-200 text-center">
              {scanError}
            </div>
          )}

          {/* Bottom Controls */}
          <div className="bg-zinc-950 border-t border-zinc-900 px-5 pt-4 pb-6 flex items-center justify-between gap-4">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex flex-col items-center gap-1 text-zinc-300 hover:text-white transition"
            >
              <div className="h-11 w-11 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center">
                <ImageUp className="h-5 w-5" />
              </div>
              <span className="text-[11px] font-medium">Upload</span>
            </button>

            <button
              type="button"
              disabled={analyzing}
              onClick={handleShutter}
              className="flex-1 max-w-[210px] h-14 rounded-full bg-emerald-500 hover:bg-emerald-400 active:scale-95 disabled:opacity-60 text-zinc-950 font-bold text-sm inline-flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/25 transition"
            >
              {analyzing ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Sparkles className="h-5 w-5" />
              )}
              Capture &amp; Extract
            </button>

            <button
              type="button"
              onClick={openBlankManualEntry}
              className="flex flex-col items-center gap-1 text-zinc-300 hover:text-white transition"
            >
              <div className="h-11 w-11 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center">
                <Keyboard className="h-5 w-5" />
              </div>
              <span className="text-[11px] font-medium">Manual</span>
            </button>
          </div>

          {/* Quick-Confirm Bottom Sheet */}
          <ScanConfirmSheet
            open={Boolean(pendingResult)}
            scanResult={pendingResult}
            onClose={() => setPendingResult(null)}
            onConfirm={(item) => {
              addPantryItem(item);
              handleCloseAll();
            }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
