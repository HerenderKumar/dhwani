# Dhwani

Say one sentence in Hindi, English or both, such as *"Sharma ji ko paanch sau bhej do"*. Dhwani finds the right contact, says back what it's about to do, and waits for a yes before it acts.

Made for **India Runs on Voice** (Scaler × Wispr Flow). Wispr Flow does the speech-to-text. Dhwani handles what comes after: working out who you meant.

## The problem

Indian names come out of speech-to-text in many spellings: Saurabh, Sourabh or सौरभ; Dnyaneshwar or Gyaneshwar; Mohammad or Mohd. People also save contacts informally, as "Sharma Ji", "Raju Bhaiya", "Maa" or "Rahul Office". Search by spelling misses these, so voice commands that involve a person's name fail, and that matters most when money is involved.

## What's in this repo

| Path | What it is |
|---|---|
| [`docs/prompt.md`](docs/prompt.md) | Prompt for an AI app builder to make the prototype (under 800 words) |
| [`docs/prompt-full.md`](docs/prompt-full.md) | The full spec: every reply, every failure case, screens and acceptance tests |
| [`docs/impact.md`](docs/impact.md) | Who benefits, how many, how we'd measure it, and the main risk |
| [`src/names/`](src/names) | The name matcher, in TypeScript |
| [`test/names/`](test/names) | 102 tests, including 20 real-world Hinglish commands |

## How the matcher works

1. **Scripts:** Devanagari is converted to Roman letters, so सौरभ becomes saurabh.
2. **Possible names:** every run of 1 to 4 words could be a name. Command words (ko, karo, bhejo, call), numbers and the message text (the words after "ki") are skipped.
3. **Sound keys:** names are reduced to sound keys, so different spellings of the same name become one key. Saurabh, Sourabh and सौरभ all become `sUrAb`. Titles such as ji, bhaiya and sir are optional, and maa, mummy and aai count as the same word.
4. **Decision:** comparing keys gives one of four results:
   - **match:** one contact is clearly meant
   - **ask-which:** two Rahuls fit, so it asks which one
   - **did-you-mean:** a contact is close, but it isn't sure
   - **no-match:** nothing sounds close

```ts
import { buildIndex, findCandidates, decide } from "./src/names";

const index = buildIndex([
  { id: "1", name: "Sharma Ji" },
  { id: "2", name: "Rahul Verma" },
  { id: "3", name: "Rahul Office" },
  { id: "4", name: "Dnyaneshwar Patil" },
]);

decide(findCandidates("Sharmaji ko dedh hazaar bhej do", index)); // match: Sharma Ji
decide(findCandidates("Gyaneshwar ko call karo", index));         // match: Dnyaneshwar Patil
decide(findCandidates("Rahul ko 500 bhejo", index));               // ask-which: Rahul Verma / Rahul Office
```

## Run it

Needs [Bun](https://bun.sh).

```sh
bun install
bun test        # 102 tests
bun run typecheck
```

## Status

- **Done:** the name matcher and its tests.
- **Next:**
  - a parser for Hindi amounts ("dedh hazaar" → 1500)
  - the confirm-screen app, built from [`docs/prompt.md`](docs/prompt.md)
  - replacing the guessed spellings in the tests (marked `// guess`) with real Wispr Flow output
