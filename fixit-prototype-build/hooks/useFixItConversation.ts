"use client";

import { useCallback, useMemo, useState } from "react";
import type {
  ConversationState,
  FixItBrainRequest,
  FixItBrainResponse,
  FixItTurn,
  HighlightBox,
  VisionDetection,
} from "@/types/fixit";

type RequestBody = FixItBrainRequest;

export function useFixItConversation() {
  const [state, setState] = useState<ConversationState>("WELCOME");
  const [history, setHistory] = useState<FixItTurn[]>([]);
  const [deviceInfo, setDeviceInfo] = useState<string | undefined>();
  const [issueDetails, setIssueDetails] = useState<string | undefined>();
  const [isLoading, setIsLoading] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);
  const [detectionHighlightBox, setDetectionHighlightBox] =
    useState<HighlightBox | null>(null);
  const [visionDetection, setVisionDetection] =
    useState<VisionDetection | null>(null);
  const [lastUserUtteranceText, setLastUserUtteranceText] =
    useState<string>("");

  const currentTurn = useMemo<FixItTurn | null>(
    () => (history.length ? history[history.length - 1] : null),
    [history]
  );

  const currentSteps = currentTurn?.steps;
  const currentHighlightBox =
    currentSteps?.[0]?.highlightBox ?? null;

  const sendBrainRequest = useCallback(
    async (request: RequestBody) => {
      const response = await fetch("/api/fixit/brain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
      });

      const parsed = (await response.json()) as FixItBrainResponse;

      if (!response.ok) {
        throw new Error("FixIt brain request failed");
      }

      setState(parsed.state);

      setHistory((prev) => [
        ...prev,
        {
          state: parsed.state,
          agentText: parsed.agentText,
          steps: parsed.steps,
        },
      ]);

      return parsed;
    },
    []
  );

  const sendUserUtterance = useCallback(
    async (
      text: string,
      options?: {
        visionDetection?: VisionDetection;
      }
    ) => {
      setIsLoading(true);
      setLastUserUtteranceText(text);

      const previousState = state;

      const request: RequestBody = {
        state,
        history,
        lastUserUtterance: text,
        deviceInfo,
        issueDetails,
        visionDetection:
          options?.visionDetection ?? visionDetection ?? undefined,
      };

      try {
        await sendBrainRequest(request);

        if (previousState === "ASKING_DEVICE_INFO") {
          setDeviceInfo(text);
        } else if (previousState === "ASKING_ISSUE_DETAILS") {
          setIssueDetails(text);
        }
      } finally {
        setIsLoading(false);
      }
    },
    [deviceInfo, history, issueDetails, sendBrainRequest, state, visionDetection]
  );

  const initializeConversation = useCallback(async () => {
    if (isInitialized) {
      return;
    }

    setIsLoading(true);

    try {
      await sendBrainRequest({
        state,
        history,
        lastUserUtterance: "",
        deviceInfo,
        issueDetails,
      });
      setIsInitialized(true);
    } finally {
      setIsLoading(false);
    }
  }, [deviceInfo, history, isInitialized, issueDetails, sendBrainRequest, state]);

  const submitVisionDetection = useCallback(
    async (detection: VisionDetection) => {
      setVisionDetection(detection);

      const highlight = detection.boundingBoxes?.[0]?.box ?? null;
      setDetectionHighlightBox(highlight);
      setDeviceInfo(detection.deviceLabel);

      try {
        await sendBrainRequest({
          state,
          history,
          lastUserUtterance: lastUserUtteranceText,
          deviceInfo: detection.deviceLabel,
          issueDetails,
          visionDetection: detection,
        });
      } catch (error) {
        console.error("Vision detection submission failed", error);
      }
    },
    [deviceInfo, history, issueDetails, lastUserUtteranceText, sendBrainRequest, state]
  );

  return {
    state,
    history,
    currentTurn,
    currentSteps,
    currentHighlightBox,
    deviceInfo,
    issueDetails,
    isLoading,
    sendUserUtterance,
    initializeConversation,
    submitVisionDetection,
    detectionHighlightBox,
    visionDetection,
  };
}

