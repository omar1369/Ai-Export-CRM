import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/authorization";
import { transcribeVoiceNoteWithGemini } from "@/lib/ai/gemini";

const MAX_AUDIO_BYTES = 10 * 1024 * 1024; // 10MB (~90s voice clip)
const ALLOWED_AUDIO_MIMES = new Set([
  "audio/webm",
  "audio/mp4",
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/ogg",
  "audio/m4a",
  "audio/x-m4a",
]);

export async function POST(req: NextRequest) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json(
        { error: "Unauthorized. An active organization workspace is required." },
        { status: 401 }
      );
    }

    const formData = await req.formData();
    const audioFile = formData.get("audio") as File | null;
    if (!audioFile || audioFile.size === 0) {
      return NextResponse.json({ error: "Missing audio file." }, { status: 400 });
    }
    if (audioFile.size > MAX_AUDIO_BYTES) {
      return NextResponse.json(
        { error: "Voice note exceeds the 10MB limit. Keep recordings under 90 seconds." },
        { status: 413 }
      );
    }

    const baseMime = (audioFile.type || "audio/webm").split(";")[0].trim().toLowerCase();
    if (!ALLOWED_AUDIO_MIMES.has(baseMime)) {
      return NextResponse.json(
        { error: `Unsupported audio type "${baseMime}".` },
        { status: 400 }
      );
    }

    const buffer = new Uint8Array(await audioFile.arrayBuffer());
    const transcript = await transcribeVoiceNoteWithGemini({
      audioBytes: buffer,
      mimeType: baseMime === "audio/mp3" ? "audio/mpeg" : baseMime === "audio/x-m4a" ? "audio/m4a" : baseMime,
    });

    if (!transcript) {
      return NextResponse.json(
        { error: "No speech detected in the recording. Please try again." },
        { status: 422 }
      );
    }

    return NextResponse.json({ data: { transcript } });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to transcribe voice note";
    return NextResponse.json({ error: message }, { status: 422 });
  }
}
