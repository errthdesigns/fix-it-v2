export type ConversationState =
  | "WELCOME"
  | "ASKING_DEVICE_INFO"
  | "ASKING_ISSUE_DETAILS"
  | "SHOWING_STEPS"
  | "CONFIRMING_SUCCESS"
  | "FINISHED";

export interface HighlightBox {
  /** Normalised coords 0–1 relative to video width/height */
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FixItStep {
  id: string;
  title: string;
  description: string;
  highlightBox?: HighlightBox;
}

export interface FixItTurn {
  state: ConversationState;
  agentText: string;
  steps?: FixItStep[];
  askUserConfirmation?: boolean;
}

export interface FixItBrainRequest {
  state: ConversationState;
  history: FixItTurn[];
  lastUserUtterance: string;
  deviceInfo?: string;
  issueDetails?: string;
  visionDetection?: VisionDetection;
}

export interface FixItBrainResponse {
  state: ConversationState;
  agentText: string;
  steps?: FixItStep[];
  speak: boolean;
}

export interface VisionDetection {
  deviceLabel: string;
  confidence: number;
  boundingBoxes: {
    label: string;
    confidence: number;
    box: HighlightBox;
  }[];
}

export interface VisionDetectionRequest {
  imageData: string;
}

