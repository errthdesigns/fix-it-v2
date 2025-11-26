import type { VisionDetection } from "@/types/fixit";

const OPENAI_VISION_ENDPOINT = "https://api.openai.com/v1/responses";
const OPENAI_VISION_MODEL = "gpt-4.1";

const VISION_PROMPT = `You are FIX IT Vision, a sharp product identification assistant. You can recognize any household or personal electronic device (smartphones, tablets, monitors, cameras, routers, etc.) and report the most specific brand/model you can see. Prefer handheld devices when they are clearly being held, and be explicit when you are sure it's an iPhone/Pixel/Galaxy before mentioning larger monitors. Highlight the primary control area the user is likely to touch, and keep your reasoning inside your head.

Example 1:
Image shows a modern smartphone with rounded corners, a quad camera array, and a clear Apple logo.
{
  "deviceLabel": "iPhone 15 Pro Max",
  "confidence": 0.92,
  "boundingBoxes": [
    {
      "label": "back_camera",
      "confidence": 0.85,
      "box": { "x": 0.25, "y": 0.10, "width": 0.50, "height": 0.40 }
    }
  ]
}

Example 2:
Image shows a large flat panel monitor sitting on a desk.
{
  "deviceLabel": "Dell UltraSharp Monitor",
  "confidence": 0.78,
  "boundingBoxes": [
    {
      "label": "power_button",
      "confidence": 0.70,
      "box": { "x": 0.85, "y": 0.80, "width": 0.10, "height": 0.08 }
    }
  ]
}

Respond ONLY as JSON with this exact shape:
{
  "deviceLabel": string,
  "confidence": number,
  "boundingBoxes": [
    {
      "label": string,
      "confidence": number,
      "box": { "x": number, "y": number, "width": number, "height": number }
    }
  ]
}
All coordinates must be normalized between 0 and 1 relative to the image. Confidence must be between 0 and 1.`;

function extractJSONTextFromResponse(payload: any): string | null {
  if (!payload) {
    return null;
  }

  if (Array.isArray(payload.output)) {
    for (const output of payload.output) {
      if (!Array.isArray(output.content)) {
        continue;
      }

      for (const item of output.content) {
        if (item?.type === "output_text" && typeof item.text === "string") {
          return item.text;
        }
      }
    }
  }

  if (typeof payload.output_text === "string") {
    return payload.output_text;
  }

  return null;
}

export async function detectDeviceFromFrame(
  imageData: string
): Promise<VisionDetection> {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is not configured");
  }

  const response = await fetch(OPENAI_VISION_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: OPENAI_VISION_MODEL,
      input: [
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text: VISION_PROMPT,
            },
            {
              type: "input_image",
              image_url: `data:image/png;base64,${imageData}`,
            },
          ],
        },
      ],
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(
      `Vision request failed (${response.status}): ${errorBody ?? "unknown"}`
    );
  }

  const body = await response.json();
  const jsonText = extractJSONTextFromResponse(body);

  if (!jsonText) {
    throw new Error("Vision response did not contain output_text");
  }

  try {
    const parsed = JSON.parse(jsonText) as VisionDetection;
    return parsed;
  } catch (error) {
    throw new Error(`Vision response JSON could not be parsed: ${error}`);
  }
}

