import { describe, expect, it } from "vitest";
import {
  pickCoachVoice,
  splitIntoSpeechChunks,
  stripMarkdownForSpeech,
} from "./voiceCoach";

function fakeVoice(
  name: string,
  lang = "en-US",
  localService = true
): SpeechSynthesisVoice {
  return {
    name,
    lang,
    voiceURI: name,
    default: false,
    localService,
  } as SpeechSynthesisVoice;
}

describe("voiceCoach helpers", () => {
  it("prefers local matching female and male English voices to avoid cloud flicker", () => {
    const voices = [
      fakeVoice("Microsoft David - English (United States)", "en-US", true),
      fakeVoice(
        "Microsoft Aria Online (Natural) - English (United States)",
        "en-US",
        false
      ),
      fakeVoice("Microsoft Zira - English (United States)", "en-US", true),
      fakeVoice("Google Deutsch", "de-DE", true),
    ];

    expect(pickCoachVoice(voices, "female")?.name).toContain("Zira");
    expect(pickCoachVoice(voices, "male")?.name).toContain("David");
  });

  it("splits long coach replies into smooth sentence chunks", () => {
    const longReply =
      "Keep your chest lifted as you descend. Drive evenly through the midfoot on the way up. Pause briefly at the top and reset your breath before starting the next repetition with full control.";
    const chunks = splitIntoSpeechChunks(longReply, 110);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every(chunk => chunk.length <= 110)).toBe(true);
    expect(chunks.join(" ")).toBe(longReply);
  });

  it("falls back safely when no voices match", () => {
    expect(pickCoachVoice([], "female")).toBeNull();
    const onlyOne = [fakeVoice("System Default", "en-GB")];
    expect(pickCoachVoice(onlyOne, "male")?.name).toBe("System Default");
  });

  it("strips markdown syntax before speaking AI coach replies", () => {
    expect(
      stripMarkdownForSpeech(
        "**Keep chest tall** and drive through `both heels` [see cues](https://example.com)."
      )
    ).toBe("Keep chest tall and drive through both heels see cues.");
  });
});
