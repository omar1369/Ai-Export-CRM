"use client";

import * as React from "react";
import { Mic, Square, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

const MAX_RECORDING_SECONDS = 90;

interface VoiceNoteRecorderProps {
  onTranscriptReady: (transcript: string) => void;
  disabled?: boolean;
}

export function VoiceNoteRecorder({
  onTranscriptReady,
  disabled = false,
}: VoiceNoteRecorderProps) {
  const [isRecording, setIsRecording] = React.useState(false);
  const [isTranscribing, setIsTranscribing] = React.useState(false);
  const [seconds, setSeconds] = React.useState(0);
  const [error, setError] = React.useState<string | null>(null);

  const mediaRecorderRef = React.useRef<MediaRecorder | null>(null);
  const chunksRef = React.useRef<Blob[]>([]);
  const timerRef = React.useRef<ReturnType<typeof setInterval> | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);

  const cleanupMedia = React.useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  React.useEffect(() => cleanupMedia, [cleanupMedia]);

  const stopRecording = React.useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
    cleanupMedia();
  }, [cleanupMedia]);

  async function startRecording() {
    setError(null);
    if (
      typeof window === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setError("Voice recording is not supported in this browser. Type notes directly instead.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      setSeconds(0);

      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        const mimeType = recorder.mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: mimeType });
        chunksRef.current = [];
        if (blob.size === 0) return;

        setIsTranscribing(true);
        try {
          const fd = new FormData();
          fd.append("audio", blob, "voice-note.webm");
          const res = await fetch("/api/ai/transcribe-note", {
            method: "POST",
            body: fd,
          });
          const json = await res.json();
          if (!res.ok) {
            setError(json.error || "Could not transcribe voice note.");
            return;
          }
          if (json.data?.transcript) {
            onTranscriptReady(String(json.data.transcript));
          }
        } catch {
          setError("Network error while transcribing voice note.");
        } finally {
          setIsTranscribing(false);
        }
      };

      recorder.start();
      setIsRecording(true);
      timerRef.current = setInterval(() => {
        setSeconds((prev) => {
          if (prev + 1 >= MAX_RECORDING_SECONDS) {
            stopRecording();
            return MAX_RECORDING_SECONDS;
          }
          return prev + 1;
        });
      }, 1000);
    } catch {
      setError("Microphone permission denied. Allow mic access or type notes directly.");
      cleanupMedia();
    }
  }

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        {isRecording ? (
          <Button
            type="button"
            variant="danger"
            size="sm"
            onClick={stopRecording}
            className="gap-1.5"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
            Stop ({seconds}s / {MAX_RECORDING_SECONDS}s)
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled || isTranscribing}
            onClick={startRecording}
            className="gap-1.5"
          >
            {isTranscribing ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Transcribing...
              </>
            ) : (
              <>
                <Mic className="h-3.5 w-3.5 text-primary" />
                Record Voice Note (EN/AR)
              </>
            )}
          </Button>
        )}
        <span className="text-[11px] text-text-muted">
          Appends transcript to your notes — never overwrites.
        </span>
      </div>
      {error && (
        <p className="text-[11px] text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
