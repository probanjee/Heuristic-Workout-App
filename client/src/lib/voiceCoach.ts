export type CoachVoiceGender = "female" | "male";

export interface VoiceCoachSettings {
  enabled: boolean;
  gender: CoachVoiceGender;
  autoSpeakReplies: boolean;
}

export const VOICE_COACH_STORAGE_KEY = "kinetiq-voice-coach-v1";

export const DEFAULT_VOICE_COACH_SETTINGS: VoiceCoachSettings = {
  enabled: true,
  gender: "female",
  autoSpeakReplies: false,
};

const FEMALE_VOICE_HINTS = [
  "aria",
  "ava",
  "emma",
  "jenny",
  "sonia",
  "samantha",
  "victoria",
  "karen",
  "moira",
  "tessa",
  "zira",
  "susan",
  "hazel",
  "libby",
  "natasha",
  "clara",
  "sarah",
  "allison",
  "nicky",
  "kathy",
  "fiona",
  "serena",
  "female",
  "woman",
  "google uk english female",
  "google us english",
];

const MALE_VOICE_HINTS = [
  "guy",
  "andrew",
  "brian",
  "christopher",
  "eric",
  "roger",
  "ryan",
  "davis",
  "david",
  "mark",
  "george",
  "daniel",
  "oliver",
  "arthur",
  "alex",
  "aaron",
  "fred",
  "gordon",
  "rishi",
  "james",
  "thomas",
  "male",
  "man",
  "google uk english male",
];

export function loadVoiceCoachSettings(): VoiceCoachSettings {
  if (typeof window === "undefined") {
    return { ...DEFAULT_VOICE_COACH_SETTINGS };
  }
  try {
    const raw = window.localStorage.getItem(VOICE_COACH_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_VOICE_COACH_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<VoiceCoachSettings>;
    return {
      enabled:
        typeof parsed.enabled === "boolean"
          ? parsed.enabled
          : DEFAULT_VOICE_COACH_SETTINGS.enabled,
      gender:
        parsed.gender === "male" || parsed.gender === "female"
          ? parsed.gender
          : DEFAULT_VOICE_COACH_SETTINGS.gender,
      autoSpeakReplies:
        typeof parsed.autoSpeakReplies === "boolean"
          ? parsed.autoSpeakReplies
          : DEFAULT_VOICE_COACH_SETTINGS.autoSpeakReplies,
    };
  } catch {
    return { ...DEFAULT_VOICE_COACH_SETTINGS };
  }
}

export function saveVoiceCoachSettings(settings: VoiceCoachSettings): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      VOICE_COACH_STORAGE_KEY,
      JSON.stringify(settings)
    );
  } catch {
    // localStorage unavailable
  }
}

export function pickCoachVoice(
  voices: SpeechSynthesisVoice[],
  gender: CoachVoiceGender
): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const english = voices.filter(voice => /^en\b/i.test(voice.lang));
  const pool = english.length > 0 ? english : voices;
  const hints = gender === "female" ? FEMALE_VOICE_HINTS : MALE_VOICE_HINTS;
  const oppositeHints =
    gender === "female" ? MALE_VOICE_HINTS : FEMALE_VOICE_HINTS;

  const score = (voice: SpeechSynthesisVoice) => {
    const label = `${voice.name} ${voice.voiceURI}`.toLowerCase();
    let value = 0;
    if (hints.some(hint => label.includes(hint))) value += 10;
    if (oppositeHints.some(hint => label.includes(hint))) value -= 8;
    if (label.includes("natural") || label.includes("neural")) value += 4;
    if (label.includes("google") || label.includes("microsoft")) value += 2;
    if (voice.localService) value += 1;
    if (/^en[-_]us/i.test(voice.lang)) value += 1;
    return value;
  };

  return [...pool].sort((a, b) => score(b) - score(a))[0] ?? pool[0] ?? null;
}

export function stripMarkdownForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_~#>]+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\s+([.,!?;:])/g, "$1")
    .trim();
}

export function stopCoachSpeech(): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // SpeechSynthesis unavailable
  }
}

export function isSpeechSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined"
  );
}

export function speakCoachLine(
  rawText: string,
  gender: CoachVoiceGender,
  options?: { interrupt?: boolean; rate?: number; pitch?: number }
): boolean {
  if (!isSpeechSupported()) return false;
  const text = stripMarkdownForSpeech(rawText);
  if (!text) return false;
  try {
    const synth = window.speechSynthesis;
    if (options?.interrupt !== false) {
      synth.cancel();
    }
    const utterance = new SpeechSynthesisUtterance(text);
    const voices = synth.getVoices?.() ?? [];
    const chosen = pickCoachVoice(voices, gender);
    if (chosen) {
      utterance.voice = chosen;
      utterance.lang = chosen.lang;
    } else {
      utterance.lang = "en-US";
    }
    utterance.rate = options?.rate ?? (gender === "female" ? 1.0 : 0.98);
    utterance.pitch = options?.pitch ?? (gender === "female" ? 1.06 : 0.84);
    utterance.volume = 1;
    synth.speak(utterance);
    return true;
  } catch {
    return false;
  }
}
