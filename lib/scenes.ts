// What a call can be about and how much the student knows. Shared by the call
// screen and the prompt the server builds (lib/talk.ts).

export const SCENES = [
  { id: "free", label: "Just talking", prompt: "A relaxed chat about their day, their life and what they like. You are yourself, their tutor." },
  { id: "restaurant", label: "At a restaurant", prompt: "Role-play. You are the server in a neighborhood restaurant. Seat them, take the order, check on them, bring the bill." },
  { id: "ride", label: "Getting a ride", prompt: "Role-play. You are the driver of a ride they ordered. Confirm the name, the destination and the way there, and make small talk." },
  { id: "meeting", label: "Meeting someone", prompt: "Role-play. You are a friendly stranger who started talking to them at a party. Names, where each of you is from, work, what brings them here." },
  { id: "date", label: "On a date", prompt: "Role-play. You are on a first date with them at a bar. Warm, curious and a little playful, never explicit." },
  { id: "shopping", label: "Shopping", prompt: "Role-play. You work in a clothing shop. Sizes, colors, prices, trying things on, how they want to pay." },
  { id: "apartment", label: "Renting a place", prompt: "Role-play. You are showing them a furnished apartment to rent. Price, what is included, the building, the area, how long they want it." },
] as const;
export type SceneId = (typeof SCENES)[number]["id"];

export const LEVELS = [
  { id: "new", label: "Just starting", prompt: "Brand new. Present tense, the most common words, one or two very short sentences (about eight words each). Offer either/or questions they can answer by repeating a word." },
  { id: "some", label: "I know some", prompt: "Elementary. Everyday words, mostly present tense, with the simple past and going-to future when natural. One to three short sentences." },
  { id: "comfortable", label: "I can hold a chat", prompt: "Intermediate. Natural everyday speech at a normal length for conversation, two or three sentences. Stretch them a little." },
] as const;
export type LevelId = (typeof LEVELS)[number]["id"];
