# Dhwani: prompt for an AI app builder

Build a mobile web app, **Dhwani**, for paying, calling or messaging a contact by saying one sentence in Hindi, English or both. Wispr Flow does the speech-to-text by typing into the focused text field. Don't build speech recognition. The app finds the contact by how the name sounds, says back what it will do, and waits for a yes. Payments, calls and WhatsApp are mocked.

## Users

- **Sunita, 58, Lucknow:** Hindi speaker who types slowly. Contacts: "Sharma Ji", "Raju Bhaiya", "Maa".
- **Ravi, 34, Pune:** Marathi speaker who pays suppliers by UPI from a noisy shop. Contacts: "Dnyaneshwar Patil", "Rahul Verma", "Rahul Office".
- **Ananya, 26, Bengaluru:** Bengali speaker who mixes English and Hindi. Contacts: "Subbu", "Harsh", "Zeeshan Khan".

They speak Hinglish ("Sharma ji ko 500 send karo"), Hindi, which Wispr may type in Devanagari ("शर्मा जी को पाँच सौ भेजो"), and Indian English ("Send 2000 to Harsh"). Accents show up as spellings: Gyaneshwar for Dnyaneshwar, Bikash for Vikas, Jeeshan for Zeeshan, Sreya for Shreya, and Subbu for Subramanian.

## Voice flow

Home shows "Bolo, kya karna hai?" above the focused field. Process the text 800 ms after typing stops. Replies appear on a bottom sheet and are spoken, in Hinglish, or in English if the user spoke English.

1. User: "Sharma ji ko paanch sau bhej do."
2. The sheet shows Sharma Ji, a large ₹500, "paanch sau", a green "₹500 bhejo" button and Cancel. App: "Sharma Ji ko paanch sau rupaye bhejun?"
3. User: "haan". App: "Bhejne ke liye hara button dabaiye." A spoken yes never sends money.
4. User taps. Mock UPI success screen. App: "Sharma Ji ko ₹500 bhej diye."

Calls and messages need only a spoken yes:
- "Raju bhaiya ko call karo" → "Raju Bhaiya ko call karun?" → "haan" → calling screen.
- "Shreya ko message karo ki main late aaunga" → "Shriya ko bhejun: 'main late aaunga'?" → WhatsApp bubble. Text after "ki" or "that" is the message, never a name.

Yes: haan, ji, yes, ok, theek hai. No: nahi, no. "Nahi, teen sau" or "nahi, Priya ko" changes the amount or the name and asks again.

## When things go wrong

- **Two contacts match** ("Rahul ko call karo"): "Kaun sa Rahul? Rahul Verma ya Rahul Office?" The user says "doosra" or "office wala", or taps.
- **Close but unsure** ("Send 2000 to Harshvardhan"): "Did you mean Harsh?"
- **No match** ("Bablu ko call karo"): "'Bablu' naam ka koi contact nahi mila." Show a searchable list, closest names first.
- **Wrong contact:** "nahi" on the sheet → "Toh kaun?" plus the list.
- **Noise (empty or fillers only):** "Samajh nahi aaya. Ek baar phir boliye." After two failures, show Pay, Call and Message buttons.
- **Stray words** ("haan Sharma ji ko 500 bhejo TV band karo"): ignore anything that isn't a name, action, amount or message.
- **Self-correction** ("Rahul ko, nahi nahi, Priya ko 200 bhejo"): the name or amount after nahi, no or sorry wins.
- **Name only** ("Sharma ji"): "Call, message, ya paise?"
- **No amount:** "Kitne rupaye bhejne hain?"
- **Misheard amounts** (tees vs teen sau, fifteen vs fifty): show digits and words. Over ₹2,000, confirm twice.
- **"kal":** "call", unless another action word or an amount appears; then it means "tomorrow": "Abhi bhejun?"
- **Mixed scripts:** convert Devanagari words to Roman letters first.

## Build details

React and TypeScript, no backend, contacts in localStorage.

**Amounts:** digits, English words, and Hindi words for 1 to 99 with sau, hazaar and lakh. Dedh = 1.5×, dhai = 2.5×, saadhe = +0.5, sava = +0.25, paune = −0.25.

**Name matching** goes in `src/names/` (`buildIndex`, `findCandidates`, `decide`):
1. Try runs of 1 to 4 words, skipping command words, numbers and titles (ji, bhaiya, sir, uncle). Treat maa/mummy/aai/amma as one word.
2. Sound key: dny→gy, sh→s, ph→f, z→j, w→v. Drop an h after a consonant, make doubled letters single, reduce vowels to a/i/u, and drop a final a.
3. Similarity = 1 − edit distance ÷ the longer key's length.
4. 0.85 or more → match, unless a rival is within 0.08, which means ask which. 0.65 to 0.85 → "did you mean". Below 0.65 → no match.

**Aliases:** when a contact is added, an LLM generates other spellings, the Devanagari form and nicknames. The LLM never picks the contact.

**Demo:** seed the users' contacts plus Sourabh, Shriya, Priya and Vikas (Subbu's alias: Subramanian). Expected results:
- Gyaneshwar ko call karo → Dnyaneshwar Patil
- Bikash ko 300 bhejo → Vikas
- सौरभ को 500 रुपये भेजो → Sourabh
- Rahul ko 500 bhejo → ask which Rahul
- Subramanian ko 300 bhejo → Subbu
