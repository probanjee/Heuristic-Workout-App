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

// Keep references alive so Chromium does not garbage-collect active utterances mid-speech.
let activeUtterance: SpeechSynthesisUtterance | null = null;
let pendingTimer: number | null = null;
let speechSeq = 0;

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
    if (hints.some(hint => label.includes(hint))) value += 12;
    if (oppositeHints.some(hint => label.includes(hint))) value -= 10;
    // Prefer local OS voices to avoid network buffering/flickering in cloud voices.
    if (voice.localService) {
      value += 8;
    } else {
      value -= 2;
    }
    if (label.includes("google") || label.includes("microsoft")) value += 2;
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

export function splitIntoSpeechChunks(text: string, maxLen = 180): string[] {
  const cleaned = text.trim();
  if (!cleaned) return [];
  if (cleaned.length <= maxLen) return [cleaned];

  const sentences = cleaned.match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? [cleaned];
  const chunks: string[] = [];
  let buffer = "";

  for (const rawSentence of sentences) {
    const sentence = rawSentence.trim();
    if (!sentence) continue;
    if ((buffer ? `${buffer} ${sentence}` : sentence).length <= maxLen) {
      buffer = buffer ? `${buffer} ${sentence}` : sentence;
    } else {
      if (buffer) chunks.push(buffer);
      if (sentence.length <= maxLen) {
        buffer = sentence;
      } else {
        const words = sentence.split(/\s+/);
        let piece = "";
        for (const word of words) {
          const candidate = piece ? `${piece} ${word}` : word;
          if (candidate.length <= maxLen) {
            piece = candidate;
          } else {
            if (piece) chunks.push(piece);
            piece = word;
          }
        }
        buffer = piece;
      }
    }
  }
  if (buffer) chunks.push(buffer);
  return chunks;
}

function clearPendingTimer() {
  if (pendingTimer !== null && typeof window !== "undefined") {
    window.clearTimeout(pendingTimer);
    pendingTimer = null;
  }
}

export function stopCoachSpeech(): void {
  speechSeq += 1;
  clearPendingTimer();
  activeUtterance = null;
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    const synth = window.speechSynthesis;
    if (synth.speaking || synth.pending) {
      synth.cancel();
    }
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

function speakSequence(
  synth: SpeechSynthesis,
  chunks: string[],
  index: number,
  gender: CoachVoiceGender,
  seq: number,
  options?: { rate?: number; pitch?: number }
) {
  if (seq !== speechSeq || index >= chunks.length) {
    if (seq === speechSeq) activeUtterance = null;
    return;
  }

  const chunk = chunks[index];
  const utterance = new SpeechSynthesisUtterance(chunk);
  const voices = synth.getVoices?.() ?? [];
  const chosen = pickCoachVoice(voices, gender);
  if (chosen) {
    utterance.voice = chosen;
    utterance.lang = chosen.lang;
  } else {
    utterance.lang = "en-US";
  }

  // Keep pitch shift gentle when using matched voices so audio stays natural and smooth.
  const defaultPitch = gender === "female" ? 1.02 : 0.9;
  const defaultRate = chunk.length <= 4 ? 1.04 : 0.99;
  utterance.rate = options?.rate ?? defaultRate;
  utterance.pitch = options?.pitch ?? defaultPitch;
  utterance.volume = 1;

  utterance.onend = () => {
    if (seq !== speechSeq) return;
    if (index + 1 < chunks.length) {
      speakSequence(synth, chunks, index + 1, gender, seq, options);
    } else {
      activeUtterance = null;
    }
  };
  utterance.onerror = () => {
    if (seq === speechSeq) {
      activeUtterance = null;
    }
  };

  activeUtterance = utterance;
  if (synth.paused) {
    synth.resume();
  }
  synth.speak(utterance);
}

export function speakCoachLine(
  rawText: string,
  gender: CoachVoiceGender,
  options?: { interrupt?: boolean; rate?: number; pitch?: number }
): boolean {
  if (!isSpeechSupported()) return false;
  const text = stripMarkdownForSpeech(rawText);
  if (!text) return false;
  const chunks = splitIntoSpeechChunks(text);
  if (!chunks.length) return false;

  try {
    const synth = window.speechSynthesis;
    const interrupt = options?.interrupt !== false;
    if (interrupt) {
      speechSeq += 1;
      clearPendingTimer();
      activeUtterance = null;
      const seq = speechSeq;
      const needsCancel = synth.speaking || synth.pending;
      if (needsCancel) {
        synth.cancel();
        // Wait briefly after cancel() so Chromium/Edge do not stutter or drop the next utterance.
        pendingTimer = window.setTimeout(() => {
          pendingTimer = null;
          speakSequence(synth, chunks, 0, gender, seq, options);
        }, 80);
      } else {
        speakSequence(synth, chunks, 0, gender, seq, options);
      }
      return true;
    }

    const seq = speechSeq;
    speakSequence(synth, chunks, 0, gender, seq, options);
    return true;
  } catch {
    return false;
  }
}
