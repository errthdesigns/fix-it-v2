import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { detectDeviceFromFrame } from "@/lib/vision";
import type { VisionDetectionRequest } from "@/types/fixit";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as VisionDetectionRequest;
    if (!body.imageData) {
      throw new Error("Missing imageData");
    }

    const detection = await detectDeviceFromFrame(body.imageData);
    return NextResponse.json(detection, { status: 200 });
  } catch (error) {
    console.error("Vision detection failed", error);
    return NextResponse.json(
      { message: "Invalid vision request" },
      { status: 400 }
    );
  }
}

