import type {
  ConversationState,
  FixItBrainRequest,
  FixItBrainResponse,
  FixItTurn,
  VisionDetection,
} from "@/types/fixit";

const allowedStates: ConversationState[] = [
  "WELCOME",
  "ASKING_DEVICE_INFO",
  "ASKING_ISSUE_DETAILS",
  "SHOWING_STEPS",
  "CONFIRMING_SUCCESS",
  "FINISHED",
];

const OPENAI_BRAIN_ENDPOINT = "https://api.openai.com/v1/responses";
const OPENAI_BRAIN_MODEL = process.env.OPENAI_BRAIN_MODEL ?? "gpt-4.1-mini";

const SYSTEM_INSTRUCTIONS = `You are FIX IT, a calm, friendly troubleshooting assistant for household electronics. You always speak plainly, stay helpful, and only respond with valid JSON matching the following shape:
{
  "state": "<one of the allowed states>",
  "agentText": "<what FIX IT says next>",
  "steps": [ /* optional FixItStep array */ ],
  "speak": true|false
}
The state must always be one of: ${allowedStates.join(", ")}. Do not include any extra text outside the JSON. Provide troubleshooting steps when appropriate (state SHOWING_STEPS), including normalized highlight boxes when available.`;

function summarizeHistory(history: FixItTurn[]) {
  if (!history.length) {
    return "No history yet.";
  }

  return history
    .slice(-3)
    .map(
      (turn, index) =>
        `${index + 1}. [${turn.state}] Agent: ${turn.agentText}`
    )
    .join("\n");
}

function summarizeVision(detection?: VisionDetection) {
  if (!detection) {
    return "No vision data.";
  }

  const boxes =
    detection.boundingBoxes
      .map(
        (box) =>
          `${box.label} (${box.confidence.toFixed(2)}) @ x:${box.box.x.toFixed(
            2
          )}, y:${box.box.y.toFixed(2)}, w:${box.box.width.toFixed(
            2
          )}, h:${box.box.height.toFixed(2)}`
      )
      .join(" | ") || "No boxes.";

  return `Device: ${detection.deviceLabel} (${detection.confidence.toFixed(
    2
  )}). Boxes: ${boxes}`;
}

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

export async function callFixItBrain(
  req: FixItBrainRequest
): Promise<FixItBrainResponse> {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is not configured");
  }

  const visionSummary = summarizeVision(req.visionDetection);
  const historySummary = summarizeHistory(req.history);
  const userInput = `
Current state: ${req.state}
Device info: ${req.deviceInfo ?? "unknown"}
Issue details: ${req.issueDetails ?? "unknown"}
Vision detection summary: ${visionSummary}
History:
${historySummary}
Last user utterance:
${req.lastUserUtterance || "none"}
`;

  const response = await fetch(OPENAI_BRAIN_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: OPENAI_BRAIN_MODEL,
      input: [
        {
          role: "system",
          content: [
            {
              type: "input_text",
              text: SYSTEM_INSTRUCTIONS,
            },
          ],
        },
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text: userInput,
            },
          ],
        },
      ],
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Brain request failed: ${errorText || response.status}`);
  }

  const payload = await response.json();
  const jsonText = extractJSONTextFromResponse(payload);

  if (!jsonText) {
    throw new Error("Brain response did not include JSON output");
  }

  let parsed: FixItBrainResponse;
  try {
    parsed = JSON.parse(jsonText) as FixItBrainResponse;
  } catch (error) {
    throw new Error(`Unable to parse brain JSON: ${error}`);
  }

  if (!allowedStates.includes(parsed.state)) {
    parsed.state = req.state;
  }

  if (!parsed.agentText) {
    parsed.agentText = "Hmm, I didn't understand that. Could you please repeat?";
  }

  return parsed;
}

