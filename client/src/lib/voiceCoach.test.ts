import { describe, expect, it } from "vitest";
import {
  pickCoachVoice,
  stripMarkdownForSpeech,
} from "./voiceCoach";

function fakeVoice(name: string, lang = "en-US"): SpeechSynthesisVoice {
  return {
    name,
    lang,
    voiceURI: name,
    default: false,
    localService: true,
  } as SpeechSynthesisVoice;
}

describe("voiceCoach helpers", () => {
  it("prefers matching female and male English voices", () => {
    const voices = [
      fakeVoice("Microsoft David - English (United States)"),
      fakeVoice("Microsoft Aria Online (Natural) - English (United States)"),
      fakeVoice("Google Deutsch", "de-DE"),
    ];

    expect(pickCoachVoice(voices, "female")?.name).toContain("Aria");
    expect(pickCoachVoice(voices, "male")?.name).toContain("David");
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
