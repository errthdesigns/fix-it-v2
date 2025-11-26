 "use client";

import { useCallback, useEffect, useRef, useState } from "react";
import CameraView, { CameraViewHandle } from "@/components/CameraView";
import { useFixItConversation } from "@/hooks/useFixItConversation";
import { useVoice } from "@/hooks/useVoice";
import type { FixItTurn } from "@/types/fixit";

const AGENT_FALLBACK =
  "Hi, I’m FIX IT. Let’s figure out what needs fixing today.";
const INTRO_TEXT = "Hey, I am FIX IT - how can I help today?";

export default function HomePage() {
  const {
    state,
    currentTurn,
    currentHighlightBox,
    isLoading,
    sendUserUtterance,
    initializeConversation,
    submitVisionDetection,
    visionDetection,
  } = useFixItConversation();

  const {
    isSupported: voiceSupported,
    isListening,
    transcript,
    startListening,
    stopListening,
    resetTranscript,
    speak,
  } = useVoice();

  const cameraRef = useRef<CameraViewHandle | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [subtitleText, setSubtitleText] = useState<string>(INTRO_TEXT);
  const introPlayed = useRef(false);
  const latestSpokenTurn = useRef<FixItTurn | null>(null);
  const [showSubtitle, setShowSubtitle] = useState(false);
  const subtitleTimer = useRef<number | null>(null);

  useEffect(() => {
    initializeConversation();
  }, [initializeConversation]);

  useEffect(() => {
    if (!transcript || isListening) {
      return;
    }

    const sendVoiceUtterance = async () => {
      try {
        await sendUserUtterance(transcript);
      } catch (error) {
        console.error("Voice utterance failed", error);
      } finally {
        resetTranscript();
      }
    };

    sendVoiceUtterance();
  }, [isListening, resetTranscript, sendUserUtterance, transcript]);

  const handleScan = useCallback(async () => {
    const base64 = cameraRef.current?.captureFrame();
    if (!base64) {
      setScanError("Camera feed is not ready yet.");
      return;
    }

    setIsScanning(true);
    setScanError(null);

    try {
      const response = await fetch("/api/fixit/vision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageData: base64 }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(
          errorText || `Vision detection failed (${response.status})`
        );
      }

      const detection = (await response.json());
      await submitVisionDetection(detection);
    } catch (error) {
      console.error("Vision scan failed", error);
      setScanError(
        error instanceof Error ? error.message : "Vision scan failed"
      );
    } finally {
      setIsScanning(false);
    }
  }, [submitVisionDetection]);

  useEffect(() => {
    if (!currentTurn) {
      return;
    }

    if (latestSpokenTurn.current === currentTurn) {
      return;
    }

    latestSpokenTurn.current = currentTurn;
    const speakText = currentTurn.agentText;
    setSubtitleText(speakText);
    setShowSubtitle(true);
    if (subtitleTimer.current) {
      window.clearTimeout(subtitleTimer.current);
    }
    subtitleTimer.current = window.setTimeout(() => setShowSubtitle(false), 2000);
    speak(speakText);
  }, [currentTurn, speak]);

  useEffect(() => {
    if (introPlayed.current) {
      return;
    }

    introPlayed.current = true;
    setSubtitleText(INTRO_TEXT);
    setShowSubtitle(true);
    if (subtitleTimer.current) {
      window.clearTimeout(subtitleTimer.current);
    }
    subtitleTimer.current = window.setTimeout(() => setShowSubtitle(false), 2000);
    speak(INTRO_TEXT);
  }, [speak]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 p-4 text-white">
      <div className="relative flex h-[90vh] w-full max-w-md overflow-hidden rounded-[32px] border border-white/10 bg-slate-950 shadow-2xl shadow-slate-950/70">
        <div className="absolute inset-0">
          <CameraView ref={cameraRef} />
        </div>
        <div className="relative flex flex-1 flex-col justify-end bg-gradient-to-t from-slate-950/90 via-slate-950/60 to-transparent p-6">
          <div className="space-y-3 text-sm leading-relaxed text-white">
            <div className="flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.35em] text-white/60">
              <span>{state}</span>
              {visionDetection && (
                <span>
                  Detected {visionDetection.deviceLabel} (
                  {(visionDetection.confidence * 100).toFixed(0)}%)
                </span>
              )}
            </div>
            <p
              className={`text-lg transition-opacity duration-500 ${
                showSubtitle ? "opacity-100" : "opacity-0"
              }`}
            >
              {subtitleText || AGENT_FALLBACK}
            </p>
          </div>
          <div className="mt-4 flex flex-col gap-3">
            <button
              type="button"
              className="flex w-full items-center justify-center rounded-full border border-white/30 bg-white/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.4em] text-white transition hover:border-white/60"
              onMouseDown={startListening}
              onTouchStart={startListening}
              onMouseUp={stopListening}
              onMouseLeave={stopListening}
              onTouchEnd={stopListening}
            >
              {isListening ? "Listening..." : "Press and hold to talk"}
            </button>
            <button
              type="button"
              className="flex w-full items-center justify-center rounded-full border border-white/30 bg-slate-900/70 px-4 py-2 text-xs font-semibold uppercase tracking-[0.4em] text-white transition hover:border-white/60 disabled:border-white/20 disabled:text-white/40 disabled:cursor-not-allowed"
              onClick={handleScan}
              disabled={isScanning || isLoading}
            >
              {isScanning ? "Scanning…" : "Scan device"}
            </button>
            {scanError && (
              <p className="text-xs text-rose-400">{scanError}</p>
            )}
            {!voiceSupported && (
              <p className="text-xs uppercase tracking-[0.3em] text-white/50">
                Voice input not supported in this browser.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

