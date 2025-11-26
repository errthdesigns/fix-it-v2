import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { FixItBrainRequest } from "@/types/fixit";
import { callFixItBrain } from "@/lib/fixitBrain";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    const request = body as FixItBrainRequest;

    const response = await callFixItBrain(request);

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { message: "Invalid request body" },
      { status: 400 }
    );
  }
}

