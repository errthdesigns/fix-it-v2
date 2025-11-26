import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { synthesizeElevenlabsSpeech } from "@/lib/elevenlabs";

export async function POST(req: NextRequest) {
  try {
    const { text } = (await req.json()) as { text?: string };
    if (!text) {
      throw new Error("Missing text payload");
    }

    const buffer = await synthesizeElevenlabsSpeech(text);
    return new NextResponse(buffer, {
      status: 200,
      headers: { "Content-Type": "audio/mpeg" },
    });
  } catch (error) {
    console.error("TTS request failed", error);
    return NextResponse.json(
      { message: "Unable to synthesize speech" },
      { status: 400 }
    );
  }
}

