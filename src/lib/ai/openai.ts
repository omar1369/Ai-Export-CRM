/**
 * Backward-compatible re-export module.
 * Runtime product AI migrated from OpenAI to Google Gemini API (@google/genai)
 * per approved product owner decision in AGENTS.md.
 */
export {
  CARD_EXTRACTION_SYSTEM_PROMPT,
  MEETING_NOTE_ORGANIZATION_SYSTEM_PROMPT,
  extractBusinessCardFromImage,
  organizeMeetingNotes,
  generateGroundedEmailDraftWithGemini,
  getActiveAiModelIdentifier,
} from "./gemini";
