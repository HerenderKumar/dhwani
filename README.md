# Dhwani

Say one sentence in Hindi, English or both, such as *"Sharma ji ko paanch sau bhej do"*. Dhwani finds the right contact, says back what it's about to do, and waits for a yes before it acts.

Made for **India Runs on Voice** (Scaler × Wispr Flow). Wispr Flow does the speech-to-text. Dhwani handles what comes after: working out who you meant, how much, and what to do.

**Live app:** https://herenderkumar.github.io/dhwani/

## The problem

Indian names come out of speech-to-text in many spellings: Saurabh, Sourabh or सौरभ; Dnyaneshwar or Gyaneshwar; Mohammad or Mohd. People also save contacts informally, as "Sharma Ji", "Raju Bhaiya", "Maa" or "Rahul Office". Search by spelling misses these, so voice commands that involve a person's name fail, and that matters most when money is involved.

## How to use it

1. Open the app on a laptop or phone that has [Wispr Flow](https://wisprflow.ai/) installed.
2. Hold your Wispr Flow key and say a command:
   - "Sharma ji ko paanch sau bhej do"
   - "Rahul ko call karo"
   - "Gyaneshwar ko message karo ki maal kal aayega"
   - "Send 2000 to Harshvardhan"
3. Dhwani reads back what it will do, out loud and on screen. Answer by voice: "haan", "nahi", "doosra", "office wala", "nahi, teen sau".
4. Calls and messages go ahead on a spoken yes. A payment always needs a tap, which hands it to your UPI app for your PIN or fingerprint. In this prototype, payments, calls and WhatsApp are mocked.

There is no text box: Wispr Flow types into a hidden input that always has focus. The **Debug** toggle at the bottom shows why a contact was picked, plus test sentences you can tap if you don't have Wispr Flow to hand. Contacts are demo data stored on your device; edit them under **Contacts**.

## Real mode (real phone, real UPI app)

Off by default. Turn it on in **⚙️ Settings → Mode → Real**.

- **Payments:** tapping the green button opens your own UPI app (Google Pay, PhonePe, BHIM, Paytm) through a standard `upi://pay` link. Your UPI app asks for your PIN or fingerprint and moves the money. Dhwani never moves money, never sees your PIN, and asks you afterwards whether the payment went through; it never claims success on its own.
- **Calls and WhatsApp:** open your phone app and WhatsApp. WhatsApp still needs you to tap Send.
- **Contacts:** a payment needs the contact's UPI ID (type it, or **Scan QR** on Android). Calls and messages need a real phone number; Dhwani never calls the made-up demo numbers. **Import from phone** works in Chrome on Android, after you agree. Contacts stay on your phone.
- **Testing cap:** payments above ₹10 are blocked until you raise the limit in Settings. Test with ₹1 between your own accounts first.
- **Where Wispr types:** if Wispr Flow's bubble or keyboard doesn't reach Dhwani on your phone, try the other input styles in Settings.

## Run it locally

Needs [Bun](https://bun.sh).

```sh
bun install
bun run dev         # opens the app at http://localhost:5173
bun test            # 210 tests
bun run typecheck
bun run build       # production build in dist/
```

## What's in this repo

| Path | What it is |
|---|---|
| [`src/names/`](src/names) | Finding the contact: matches names by sound, not spelling |
| [`src/command/`](src/command) | Understanding the command: action, amount in Hindi or English words, message text, corrections like "nahi nahi" |
| [`src/dialogue/`](src/dialogue) | The conversation as a pure state machine, and every reply in Hinglish and English |
| [`src/app/`](src/app) | The voice-first web app (React) |
| [`test/`](test) | 210 tests, including every acceptance case and user journey |

## How finding the contact works

1. **Scripts:** Devanagari is converted to Roman letters, so सौरभ becomes saurabh.
2. **Possible names:** every run of 1 to 4 words could be a name. Command words (ko, karo, bhejo, call), numbers and the message text (the words after "ki") are skipped.
3. **Sound keys:** names are reduced to sound keys, so different spellings of the same name become one key. Saurabh, Sourabh and सौरभ all become `sUrAb`. Titles such as ji, bhaiya and sir are optional, and maa, mummy and aai count as the same word.
4. **Decision:** comparing keys gives one of four results:
   - **match:** one contact is clearly meant, so Dhwani reads it back
   - **ask-which:** two Rahuls fit, so it asks which one
   - **did-you-mean:** a contact is close, but it isn't sure
   - **no-match:** nothing sounds close, so it shows the contact list

Matching takes about 2 ms per command with 1,000 contacts on a laptop, entirely on the device.
