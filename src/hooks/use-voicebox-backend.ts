import { useCallback, useEffect, useRef, useState } from "react";
import {
  resultToPrediction,
  voiceboxApi,
  type VoiceBoxMode,
  type VoiceBoxPrediction,
  type VoiceBoxStatus,
} from "@/lib/voiceboxApi";

export type VoiceBoxPhase = "idle" | "preparing" | "ready" | "tracking" | "predicting";

type BackendState = {
  phase: VoiceBoxPhase;
  status: VoiceBoxStatus | null;
  prediction: VoiceBoxPrediction | null;
  error: string | null;
  isBackendAvailable: boolean;
};

export function useVoiceBoxBackend() {
  const [state, setState] = useState<BackendState>({
    phase: "idle",
    status: null,
    prediction: null,
    error: null,
    isBackendAvailable: true,
  });
  const generatingRef = useRef(false);

  const refresh = useCallback(async () => {
    try {
      const status = await voiceboxApi.status();
      setState((c) => ({ ...c, status, error: null, isBackendAvailable: true }));
      return status;
    } catch (error) {
      setState((c) => ({
        ...c,
        error: error instanceof Error ? error.message : "VoiceBox backend is unavailable",
        isBackendAvailable: false,
      }));
      return null;
    }
  }, []);

  const prepare = useCallback(
    async (mode: VoiceBoxMode = "Dysphonia") => {
      setState((c) => ({ ...c, phase: "preparing", prediction: null, error: null }));
      try {
        await voiceboxApi.start(mode);
        setState((c) => ({ ...c, phase: "ready", error: null }));
        await refresh();
      } catch (error) {
        setState((c) => ({
          ...c,
          phase: "idle",
          error: error instanceof Error ? error.message : "Preparation failed",
        }));
        throw error;
      }
    },
    [refresh],
  );

  const startRecording = useCallback(async () => {
    setState((c) => ({ ...c, phase: "tracking", prediction: null, error: null }));
    await voiceboxApi.listen();
    await refresh();
  }, [refresh]);

  const generatePrediction = useCallback(async () => {
    if (generatingRef.current) return null;
    generatingRef.current = true;
    setState((c) => ({ ...c, phase: "predicting", error: null }));
    try {
      const result = await voiceboxApi.generate();
      const prediction = resultToPrediction(result);
      setState((c) => ({
        ...c,
        phase: "predicting",
        prediction,
        error: null,
        isBackendAvailable: true,
      }));
      await refresh();
      return prediction;
    } catch (error) {
      setState((c) => ({
        ...c,
        phase: "idle",
        error: error instanceof Error ? error.message : "Prediction failed",
        isBackendAvailable: false,
      }));
      return null;
    } finally {
      generatingRef.current = false;
    }
  }, [refresh]);

  const stop = useCallback(async () => {
    setState((c) => ({ ...c, phase: "idle", prediction: null }));
    await voiceboxApi.stop().catch(() => null);
    await refresh();
  }, [refresh]);

  const speak = useCallback(async (text: string) => {
    return voiceboxApi.speak(text);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (state.isBackendAvailable) return;
    const id = window.setInterval(() => refresh(), 2000);
    return () => window.clearInterval(id);
  }, [refresh, state.isBackendAvailable]);

  useEffect(() => {
    if (state.phase === "idle") return;
    const id = window.setInterval(async () => {
      const status = await refresh();
      if (
        state.phase === "tracking" &&
        status?.listening &&
        Number(status.window_remaining || 0) <= 0.1 &&
        !status.generating
      ) {
        generatePrediction();
      }
    }, 500);
    return () => window.clearInterval(id);
  }, [generatePrediction, refresh, state.phase]);

  return {
    ...state,
    cameraUrl: voiceboxApi.videoUrl,
    // videoRef is always null in local mode; index.tsx falls through to <img>
    videoRef: null as React.RefObject<HTMLVideoElement> | null,
    isCloudMode: false as const,
    prepare,
    startRecording,
    generatePrediction,
    stop,
    speak,
  };
}
