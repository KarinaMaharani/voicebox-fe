// MOCKUP DATA — Replace this module with your real model output.
// The model predicts a whole sentence. Some tokens may be "blanks"
// (the model heard mouth movement but couldn't lock a word). Each
// token carries a list of similar candidate words the user may have
// intended.

export type SentenceToken = {
  // The model's best guess. `null` means the model couldn't decide
  // (render as a fill-in-the-blank that the user can resolve).
  word: string | null;
  // Other words the user may have intended for this slot.
  alternatives: string[];
};

export type SentencePrediction = {
  tokens: SentenceToken[];
};

export const MOCK_SENTENCES: SentencePrediction[] = [
  {
    tokens: [
      { word: "Hello",   alternatives: ["Hey", "Hi", "Helo"] },
      { word: "good",    alternatives: ["great", "fine", "nice"] },
      { word: "morning", alternatives: ["afternoon", "evening", "day"] },
    ],
  },
];

export function getSentenceAt(index: number): SentencePrediction {
  return MOCK_SENTENCES[index % MOCK_SENTENCES.length];
}

// Frequently-used words for the Quick Selection panel.
// Later, derive this from per-user usage counts.
export const QUICK_SELECTION: string[] = [
  "Yes",
  "No",
  "Thanks",
  "Help",
  "Water",
  "More",
  "Please",
  "Stop",
];
