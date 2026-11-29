# Dhwani: prototype brief

Build a mobile-first web app called **Dhwani** ("sound"). People in India say one sentence, in Hindi, English or a mix of both, to send money to, call or message someone in their contacts. The app finds the right contact even when the name comes out spelled differently from how it's saved. It says back what it's about to do and waits for a yes.

**Speech-to-text comes from Wispr Flow, not from this app.** Wispr Flow runs on the device and types what the user says into whichever text field has the cursor. So the app's voice input is a text field that Wispr types into. Do not build speech recognition, a wake word or audio recording. The app does everything after that: it works out the command, finds the contact, replies, gets a confirmation and runs the action (mocked).

---

## 1. Users

### Who they are

| Persona | Who they are | Their contacts (all in the demo data) | What they say |
|---|---|---|---|
| **Sunita**, 58, Lucknow | Homemaker. Hindi is her first language. She reads Devanagari slowly and types with one finger. Her son saved her contacts. | Sharma Ji (neighbour), Raju Bhaiya (vegetable seller), Pooja (daughter), Maa | "Raju bhaiya ko call lagao", "Pooja ko message karo ki khana kha liya" |
| **Ravi**, 34, Pune | Runs a kirana shop. Marathi first, then Hindi and some English. Pays suppliers by UPI many times a day while serving customers in a noisy shop. | Dnyaneshwar Patil (supplier), Gupta Uncle, Rahul Verma, Rahul Office | "Gyaneshwar ko dedh hazaar bhejo", "Rahul ko call karo" |
| **Ananya**, 26, Bengaluru | Software tester from Kolkata. Bengali first. Switches between English and Hindi mid-sentence. Her colleagues come from all over India. | Subbu, Harsh, Bhattacharya Sir, Mohd Imran, Zeeshan Khan | "Send 2000 to Harshvardhan", "Imran ko message karo ki I'm running late" |

All three think of a contact by how the name sounds, not how it's spelled. Many of their contacts are saved with a title or a relation ("Ji", "Bhaiya", "Uncle", "Maa"). They are often somewhere noisy with their hands busy.

### The languages they speak

- **Hinglish:** Hindi grammar with English words, e.g. "Sharma ji ko 500 send karo". This is the most common case.
- **Hindi:** "शर्मा जी को पाँच सौ भेज दो". Wispr may type it in Devanagari, in Roman letters, or in both within one sentence.
- **Indian English:** "Send 2000 to Harsh", "Call Raju bhaiya" (English with Hindi titles).
- **Regional words inside Hindi or English:** "Aai" (Marathi for mother), "Amma" (Tamil for mother), "Paaji" (Punjabi for elder brother).
- **Numbers in four forms:** digits (500), Hindi words (paanch sau, dedh hazaar), English words (five hundred) and Devanagari digits (५००).

### Their accents, and what accents do to the transcript

The app never hears audio. It only sees what Wispr typed. An accent shows up as a different spelling of the same name:

| First language of the speaker | What often shows up in the transcript | Example |
|---|---|---|
| Hindi (UP, Bihar, MP, Delhi) | sh and s swapped, z typed as j, ph for f | Shreya → Sreya, Zeeshan → Jeeshan |
| Marathi | ज्ञ said as "dnya" or "gya" | Dnyaneshwar ↔ Gyaneshwar |
| Bengali | v said as b, a said as o | Vikas → Bikash, Saurabh → Sourav |
| Tamil, Telugu, Kannada, Malayalam | Long names said as nicknames, more English in the sentence | Subramanian → Subbu, Venkatesh → Venky |
| Punjabi | Titles such as Paaji and Veerji | "Gurpreet paaji" |
| Urdu | Several spellings of Arabic-origin names | Mohammad / Muhammad / Mohd, Qureshi / Kureshi |

The app replies in **Hinglish (Roman script)** or **English**, following the rule in section 4.

---

## 2. The voice flow, step by step

### How the states work

Home → (a transcript arrives) → one of **Confirm**, **Choose**, **Check name**, **Pick contact**, **Ask amount** or **Ask action** → **Done** → Home.

The text field stays focused in every state, so whatever the user says next lands there and is read according to the current state. If what they say is a whole new command (it has an action and a name), start over with it. A Cancel button is always visible.

### Journey A: send money (Sunita)

| # | User says or does | Screen shows | App says (voice) |
|---|---|---|---|
| 1 | Opens the app | Home: "Bolo, kya karna hai?" above an empty field with the cursor in it | (nothing) |
| 2 | Holds the Wispr key and says "Sharma ji ko paanch sau bhej do" | The transcript in grey at the top | (nothing) |
| 3 | (nothing) | Confirm sheet: initials "SJ", **Sharma Ji**, **₹500**, "paanch sau" in grey, a green "₹500 bhejo" button and a grey "Cancel" button | R1: "Sharma Ji ko paanch sau rupaye bhejun?" |
| 4 | "haan" | The same sheet, with the green button pulsing | R2: "Bhejne ke liye hara button dabaiye." |
| 5 | Taps "₹500 bhejo" | A green tick, "₹500 bhej diye", "Sharma Ji" and "UPI Ref: SN4820193746" | R19: "Sharma Ji ko ₹500 bhej diye." |
| 6 | (4 seconds pass) | Home, with the field focused | (nothing) |

### Journey B: a call when two contacts share a name (Ravi)

| # | User says or does | Screen shows | App says |
|---|---|---|---|
| 1 | "Rahul ko call karo" | Choose sheet: buttons "1  Rahul Verma" and "2  Rahul Office", then "Koi aur" and "Cancel" | R5: "Kaun sa Rahul? Rahul Verma ya Rahul Office?" |
| 2 | "office wala" (or "doosra", or taps 2) | Confirm sheet: **Rahul Office** and a blue "Call karo" button | R3: "Rahul Office ko call karun?" |
| 3 | "haan" | Calling screen: avatar, "Rahul Office", "Calling…", a timer from 00:00 and a red "End" button | R20: "Rahul Office ko call lag raha hai." |
| 4 | Taps End | Home | (nothing) |

### Journey C: a message when the name is spelled differently (Ravi)

| # | User says or does | Screen shows | App says |
|---|---|---|---|
| 1 | "Gyaneshwar ko message karo ki maal kal aayega" | Confirm sheet: **Dnyaneshwar Patil**, with "Aapne kaha: Gyaneshwar" in small grey text below it, a grey bubble "maal kal aayega" and a blue "Message bhejo" button | R4: "Dnyaneshwar Patil ko bhejun: maal kal aayega?" |
| 2 | "haan" | A WhatsApp-style bubble and an "Open in WhatsApp" link | R21: "Dnyaneshwar Patil ko message bhej diya." |

### Journey D: in English, when the app isn't sure of the name (Ananya)

| # | User says or does | Screen shows | App says |
|---|---|---|---|
| 1 | "Send 2000 to Harshvardhan" | Check-name sheet: **Harsh**, with "Yes" and "Someone else" buttons | R6: "Did you mean Harsh?" |
| 2 | "yes" | Confirm sheet: **Harsh**, **₹2,000**, "two thousand" and a green "Send ₹2,000" button | R1: "Send two thousand rupees to Harsh?" |
| 3 | Taps "Send ₹2,000" | Done screen | R19: "Sent ₹2,000 to Harsh." |

### Every reply the app can give

The text on the sheet and the spoken reply are the same unless the table shows them separately. Placeholders:
- `{name}`: the contact's name as saved
- `{amt}`: digits with Indian commas (₹1,500, ₹1,00,000)
- `{amtWords}`: the amount in words ("ek hazaar paanch sau" in Hinglish, "one thousand five hundred" in English)
- `{heard}`: the words Wispr typed for the name
- `{text}`: the message text

| ID | When | Hinglish | English |
|---|---|---|---|
| R1 | Confirm a payment | Sheet: "{name} ko {amt} bhejun?" · Voice: "{name} ko {amtWords} rupaye bhejun?" | Sheet: "Send {amt} to {name}?" · Voice: "Send {amtWords} rupees to {name}?" |
| R2 | The user said yes to a payment | "Bhejne ke liye hara button dabaiye." | "Tap the green button to send." |
| R3 | Confirm a call | "{name} ko call karun?" | "Call {name}?" |
| R4 | Confirm a message | "{name} ko bhejun: “{text}”?" | "Send {name}: “{text}”?" |
| R5 | Two or three contacts fit equally well | "Kaun sa {heard}? {opt1} ya {opt2}?" (for three: "{opt1}, {opt2} ya {opt3}?") | "Which {heard}? {opt1} or {opt2}?" |
| R6 | A contact is close, but the app isn't sure | "Kya aapka matlab {name} tha?" | "Did you mean {name}?" |
| R7 | No contact sounds close | "“{heard}” naam ka koi contact nahi mila. Naam dobara boliye ya list se chuniye." | "I couldn't find “{heard}”. Say the name again or pick from the list." |
| R8 | A payment with no amount | "{name} ko kitne rupaye bhejne hain?" | "How much should I send to {name}?" |
| R9 | The amount is over ₹2,000 (second screen, after the tap) | "{amt} bada amount hai. Pakka bhejna hai?" | "{amt} is a large amount. Are you sure?" |
| R10 | The amount is over ₹1,00,000 | "Ek baar mein ₹1,00,000 se zyada nahi bhej sakte." | "You can send up to ₹1,00,000 at a time." |
| R11 | A name but no action | "{name} ko call karun, message karun, ya paise bhejun?" | "Call, message or send money to {name}?" |
| R12 | Empty or unclear input | "Samajh nahi aaya. Ek baar phir boliye." | "Sorry, I didn't catch that. Please say it again." |
| R13 | The second unclear input in a row | "Neeche se bhi chun sakte hain." | "You can also choose below." |
| R14 | Two commands in one sentence | "Ek baar mein ek kaam. Pehla:" followed by R1, R3 or R4 | "One thing at a time. First:" followed by R1, R3 or R4 |
| R15 | A payment with "kal" (tomorrow) | "Kal ke liye abhi set nahi hota. Abhi bhejun?" | "I can't schedule payments yet. Send it now?" |
| R16 | An unclear answer to a yes/no question | "Haan ya nahi?" | "Yes or no?" |
| R17 | Cancelled | "Theek hai, cancel kar diya." | "OK, cancelled." |
| R18 | The user said no on a Confirm sheet | "Toh kaun? Naam dobara boliye ya neeche se chuniye." | "Who, then? Say the name again or pick below." |
| R19 | Payment done | "{name} ko {amt} bhej diye." | "Sent {amt} to {name}." |
| R20 | Call started | "{name} ko call lag raha hai." | "Calling {name}." |
| R21 | Message sent | "{name} ko message bhej diya." | "Message sent to {name}." |

### What the user can say back

| State | Counts as | Words (Roman and Devanagari) |
|---|---|---|
| Confirm, Check name | Yes | haan, haa, han, ha, ji, ji haan, yes, yeah, yep, ok, okay, theek hai, thik hai, sahi hai, kar do, bhej do, हाँ, हां, जी, ठीक है |
| Any question | No | nahi, nahin, na, naa, no, mat karo, galat, wrong, नहीं, ना |
| Any state | Cancel | cancel, ruko, rehne do, chhodo, stop, रुको |
| Choose | Pick by position | pehla / first / 1 / ek · doosra / second / 2 / do · teesra / third / 3 / teen |
| Choose | Pick by name | any word that is in only one option's name ("office", "verma") |
| Confirm (payment) | New amount | "nahi, teen sau" or "make it 300" → use the new amount and show R1 again |
| Confirm | New contact | "nahi, Priya ko" → match the new name and show R1, R3 or R4 again |
| Ask amount | Amount | any amount form from section 4 |
| Ask action | Action | any action word from section 4 |

A spoken "yes" never completes a payment. It only plays R2. A "no" on a Confirm sheet plays R18 and opens the Pick contact sheet.

---

## 3. When things go wrong

| Problem | Example of what Wispr typed | What the app does | Reply |
|---|---|---|---|
| **Noise:** nothing typed | "" | Stays in the current state, keeps the field focused, counts one failure | R12 |
| **Noise:** only fillers | "umm haan" | Same as above | R12 |
| **Noise:** a second failure in a row | (anything unclear) | Shows buttons "Paise bhejo", "Call" and "Message" above the contact list | R13 |
| **Noise:** stray words from a TV or people nearby | "haan Sharma ji ko 500 bhejo TV band karo" | Ignores words that are not a name, an action, an amount or message text | R1 |
| **Noise:** words repeated while hesitating | "Sharma ji ko, ji ko 500 bhejo" | Merges words repeated back to back | R1 |
| **Noise:** two commands, or two people talking | "Raju ko call karo Priya ko 200 bhejo" | Keeps the first action and its name, drops the rest | R14 + R3 |
| **Noise:** half a command | "Sharma ji" | Goes to Ask action | R11 |
| **Accent:** the name is spelled the way the speaker said it | "Gyaneshwar", "Sreya", "Jeeshan", "Bikash" | Matches by sound (section 4). The sheet shows "Aapne kaha: {heard}" under the saved name | R1 / R3 / R4 |
| **Accent:** a nickname instead of the full name, or the other way round | "Subramanian" for the saved name "Subbu" | Matches through the contact's aliases (section 4) | R1 / R3 / R4 |
| **Accent:** two saved names differ by one vowel | "Kamal" when both Kamal and Komal are saved | The saved name is shown in large text. On "nahi", the Pick sheet lists the other name first | R3, then R18 |
| **Mixed languages:** two scripts in one sentence | "शर्मा जी को five hundred भेजो" | Converts Devanagari to Roman letters word by word before anything else | R1 (Hinglish) |
| **Mixed languages:** the number is in a different language from the sentence | "Priya ko two thousand bhejo", "Send dedh hazaar to Ankit" | Reads every amount form, in any mix | R1 |
| **Mixed languages:** a regional word for a relation | "Aai ko call karo" | Same-word group: Aai = Maa = Mummy | R3 |
| **Misheard:** the name is close, but the app isn't sure | "Send 2000 to Harshvardhan" (saved as Harsh) | Opens the Check name sheet | R6 |
| **Misheard:** no contact sounds close | "Bablu ko call karo" | Opens the Pick contact sheet with the 3 closest names at the top | R7 |
| **Misheard:** the wrong contact was picked | The user says "nahi" on the Confirm sheet | Opens the Pick contact sheet with the 3 closest names, minus the rejected one, at the top | R18 |
| **Misheard:** similar-sounding amounts | "tees" (30) vs "teen sau" (300), "fifteen" vs "fifty" | Shows the digits large with the words below, and speaks the words. The user can correct with "nahi, teen sau" | R1 |
| **Misheard:** no amount | "Sharma ji ko paise bhejo" | Opens the Ask amount sheet | R8 |
| **Misheard:** a large amount | "Sharma ji ko teen hazaar bhejo" | After the tap, shows a second screen with an amber border | R9 |
| **Misheard:** over the limit | "Sharma ji ko do lakh bhejo" | Blocks the payment | R10 |
| **Misheard:** "call" typed as "kal" (Hindi for tomorrow) | "Raju ko kal karo" | Reads "kal" as call only when there is no other action word and no amount | R3 |
| **Misheard:** "kal" really means tomorrow | "Priya ko kal 500 bhejo" | The prototype can't schedule, so it offers to send now | R15 |
| **Misheard:** the user corrects themselves mid-sentence | "Rahul ko, nahi nahi, Priya ko 200 bhejo", "Ankit ko 500, sorry, 600 bhejo" | A correction word followed by a new name or amount replaces the earlier one | R1 (Priya ₹200, Ankit ₹600) |
| **Misheard:** an unclear answer to yes/no | "hmm", "ek minute" | Asks once more, then accepts buttons only | R16 |

**Safety rules**
- Money moves only after a tap on a Confirm sheet. A Check name or Choose sheet never leads straight to a payment.
- The LLM never picks the contact. Only the matcher does, and the user confirms.
- Every spoken reply is also shown as text, because the user may not hear it in a noisy place.

---

## 4. Build details

### Platform
React and TypeScript. A single page with no backend. Contacts and recent actions are stored in localStorage. Mobile-first: one column, at most 420 px wide, centered on desktop.

### Look
- System font. Base text 18 px, names 24 px bold, amounts 40 px bold.
- Colors: background #FFFFFF, text #111827, grey text #6B7280, payment button #15803D, call and message buttons #1D4ED8, secondary buttons #E5E7EB with #111827 text, large-amount warning on #FEF3C7 with a #D97706 border, End-call button #DC2626.
- Buttons fill the width, are 56 px tall and have a 12 px corner radius.
- Result sheets slide up from the bottom and cover the lower 60% of the screen.

### Screens, with elements listed from top to bottom
1. **Home:**
   - "Dhwani" on the left and a Contacts icon and mute toggle on the right
   - the heading "Bolo, kya karna hai?"
   - a 3-line text field with the placeholder "Wispr Flow key dabakar boliye…"
   - a "Demo: Wispr output" dropdown holding the test transcripts below
   - "Recent": the last 3 finished actions, with times
   - a "Why this contact?" toggle
2. **Confirm sheet:**
   - the transcript in grey
   - a 56 px initials avatar and the name
   - "Aapne kaha: {heard}" in grey, only when {heard} differs from the name
   - for a payment, `{amt}` and `{amtWords}`; for a message, a grey bubble with `{text}`
   - the main button: "₹500 bhejo" / "Call karo" / "Message bhejo" (in English: "Send ₹500" / "Call" / "Send message")
   - "Cancel"
3. **Choose sheet:** R5 as the heading, one numbered button per option, "Koi aur" (English: "Someone else") and "Cancel".
4. **Check-name sheet:** R6 as the heading, the avatar and name, then "Haan" and "Koi aur" (English: "Yes" and "Someone else").
5. **Pick contact sheet:** R7 or R18 as the heading, a search field, "Milte-julte naam" with the 3 closest names, then the full A–Z list.
6. **Ask amount sheet:** R8 as the heading, the amount shown as it's understood, and quick buttons for ₹100, ₹200, ₹500 and ₹1,000.
7. **Ask action sheet:** R11 as the heading, with "Paise bhejo", "Call" and "Message" buttons.
8. **Done screens:**
   - **Payment:** a green tick, "{amt} bhej diye", the name and "UPI Ref: SN" followed by 10 random digits. Returns to Home after 4 seconds.
   - **Call:** avatar, name, "Calling…", a timer from 00:00 and a red End button.
   - **Message:** a green WhatsApp-style bubble on a beige background and an "Open in WhatsApp" link to `https://wa.me/<phone digits>?text=<text>`. Returns to Home after 4 seconds.
9. **Contacts:** an A–Z list. Tap a contact to edit its name, phone and aliases. Has "Add" and "Import CSV" (columns: name, phone).
10. **"Why this contact?" panel:** when the toggle is on, it appears under every result sheet and shows, in order:
    - the raw transcript
    - the text in Roman letters
    - the text after cleanup
    - the action, amount and message text found
    - the word runs tried
    - the top 3 contacts with their similarity scores
    - the decision

### Input timing
Wispr inserts a whole sentence at once. Process the input 800 ms after the last change, or straight away on Enter, then clear the field.

### Voice output
Use `speechSynthesis`. Hinglish replies use an `hi-IN` voice, falling back to `en-IN`. English replies use `en-IN`. Set the rate to 0.95 and cancel any speech in progress before speaking. Stay silent until the user's first tap or input, because browsers block audio before that.

### Reply language
Reply in English if the transcript has no Devanagari and none of the Hindi words in the lists below. Otherwise reply in Hinglish. Keep that language until the app returns to Home.

### Processing order
1. **Empty input:** if the input is empty or only fillers (umm, um, uh, hmm, haan at the start, accha, arre, yaar, please, plz), reply R12.
2. **Devanagari:** turn Devanagari digits into 0–9 and remove commas inside numbers (1,500 → 1500). Turn each Devanagari word into Roman letters (शर्मा → sharma, भेजो → bhejo, ज्ञानेश्वर → gyaneshwar).
3. **Normalize:** lowercase everything, strip accents, and split into words at anything that isn't a letter or digit. ₹, rs and rupees become the word "rupaye".
4. **Clean up:** drop fillers. Merge a word or pair of words repeated back to back.
5. **Self-corrections:** if a correction word (nahi, nahin, no, sorry, "i mean") is followed by a new name or amount, drop the earlier name or amount. Do this only before the message text starts, because "main nahi aaunga" is a message.
6. **Message text:** once a message word has appeared, everything after "ki", "kii", "that" or "saying" is the message text. Keep it exactly as Wispr typed it.
7. **Action:** the first action word from the left decides the action.
   - **pay:** bhejo, bhej, bhejdo, bhejde, bhejiye, bhejna, dedo, de do, dijiye, send, pay, transfer. Also any sentence with an amount and no call or message word.
   - **call:** call, kol, phone, fone, dial, ring, lagao, milao. "kal" counts as call only if there is no other action word and no amount.
   - **message:** message, msg, messej, mesej, maisej, sms, text, whatsapp, watsapp, ping, bolo, batao, likho, tell. A message word wins over "send" when there is no amount.
   - **Two different actions with two different names:** cut the sentence right after the first action word and any helper word that follows it (karo, kar do, do, lagao). Use only the first part and reply R14.
   - **No action word:** reply R11.
8. **Amount:** see "Amounts" below.
9. **Name:** use the words before the message text, minus action words, amount words and these: ko, ke, ki, ka, se, ne, karo, kar, kardo, do, de, wala, wale, wali. Pass what is left to `findCandidates`.

### Amounts
- **Digits:** 500, 1500, "500 rupaye".
- **Hindi words:** include a full table for 1 to 99 with the common spellings: ek, do, teen, char/chaar, paanch/panch, chhe/che, saat, aath, nau, das, gyarah, barah … bees … pachees … tees … chalees … pachaas/pachas … saath … sattar … assi … nabbe … ninyanve. Then sau = 100, hazaar/hazar/hajar = 1,000 and lakh = 1,00,000.
- **"do" means 2** only right before sau, hazaar, lakh or rupaye. Elsewhere it is part of "bhej do".
- **Fractions:** each one applies to the multiplier that follows it.
  - dedh = 1.5 × (dedh hazaar = 1,500)
  - dhai/dhaai = 2.5 × (dhai sau = 250)
  - saadhe X = X + 0.5 (saadhe teen sau = 350)
  - sava X = X + 0.25 (sava do hazaar = 2,250)
  - paune X = X − 0.25 (paune do sau = 175)
- **Mixed forms:** "5 sau" = 500, "2 hazaar 500" = 2,500, "do hazaar paanch sau" = 2,500.
- **English words:** one to ninety-nine, hundred, thousand and lakh ("two thousand five hundred", "one lakh").
- **Display:** show amounts with Indian grouping (₹1,00,000). `{amtWords}` uses the same Hindi table in Hinglish and normal English number words in English.

### Finding the contact
Put this in one module, `src/names/`, with exactly these exports. I have a tested version and will drop it in, so keep the signatures:

```ts
interface Contact { id: string; name: string; aliases?: string[]; phone?: string }
interface Candidate {
  contact: Contact;
  score: number;       // overall rank
  similarity: number;  // 0..1, how close the sound match is
  span: { text: string; start: number; end: number }; // the words that matched
  alias: string;       // which saved form of the contact matched
}
function buildIndex(contacts: Contact[]): ContactIndex;
function findCandidates(transcript: string, index: ContactIndex): Candidate[]; // best first
function decide(candidates: Candidate[]):
  | { status: "match"; candidate: Candidate }
  | { status: "ask-which"; options: Candidate[] }    // at most 3
  | { status: "did-you-mean"; options: Candidate[] } // similarity ≥ 0.65, at most 3
  | { status: "no-match" };
```

Until I drop mine in, build it like this:

1. **Forms per contact.** Each contact has these forms:
   - the name without titles
   - each alias
   - if the name has two or more words without titles, its first word alone and its last word alone

   Titles: ji, jee, bhai, bhaiya, bhaiyya, didi, di, sir, madam, maam, uncle, aunty, sahab, saab, seth, bhabhi, chacha, chachi, mama, mami, dada, dadi, nana, nani, bua, mausi, paaji, veerji.
2. **Same-word groups.** Apply these to both the forms and the transcript:
   - mummy = mummy, mumma, mom, mommy, maa, ma, mother, ammi, amma, aai, mata
   - papa = papa, dad, daddy, father, pitaji, abbu, abba, baba
   - mohammad = mohammad, muhammad, mohd, md
3. **Word runs.** Take every run of 1 to 4 words in a row from the name words, leaving titles out.
4. **Sound key.** Apply these rules in this order:
   - dny, gny, jny, gn or jn at the start, before a vowel → gy
   - ksh → ks, x → ks
   - ck → k, c (not followed by h) → k, chh → c, ch → c
   - sh → s, ph → f
   - drop an h that follows k, g, j, t, d or b
   - q → k, z → j, w → v
   - a y after a consonant that isn't followed by a vowel → i
   - doubled consonants → single
   - each run of vowels → one class: only a's → A; containing o or u → U; anything else → I
   - drop a final A
5. **Similarity** = 1 − (edit distance ÷ length of the longer key). Swapping b and v costs 0.5. Every other edit costs 1.
6. **Short forms.** If a run's key starts with a form's whole key, and that key has at least 3 letters, the similarity is at least 0.75. So "Harshvardhan" suggests "Harsh" but never picks it automatically.
7. **Ranking.** For each contact, keep its best pair of word run and form. Rank contacts by similarity. When two are equal, the one matched on more words comes first.
8. **Rivals.** A contact matched only on words that sit inside the winner's longer run is not a rival. So "Rahul office" is Rahul Office, not a tie with Rahul Verma.
9. **Decide:**
   - top similarity ≥ 0.85 → `match`, unless a rival is within 0.08 of it, which makes it `ask-which`
   - between 0.65 and 0.85 → `did-you-mean`
   - below 0.65 → `no-match`

**Aliases come from an LLM, once per contact, never per command.** When a contact is added or imported, send one request:
> List up to 8 ways an Indian speaker might say, or a speech-to-text app might spell, the contact name "{name}": other Roman spellings, the Devanagari spelling, and common nicknames or full forms. Reply with JSON only: {"aliases": [...]}.

Save the result in `aliases` and show it on the Contacts screen, where the user can edit it. If the platform has no AI integration, show a manual aliases field instead.

### Demo data
Seed these 23 contacts in this order, with phone numbers +91 90000 00001 to +91 90000 00023:
Sourabh, Shriya, Mohd Imran, Sharma Ji, Raju Bhaiya, Maa, Papa, Gupta Uncle, Dnyaneshwar Patil, Subbu (aliases: Subramanian, Subramaniam), Chaitanya, Bhattacharya Sir, Gurpreet Singh, Harsh, Rahul Verma, Rahul Office, Priya, Ankit, Kamal, Pooja, Sunny, Zeeshan Khan, Vikas.

### Acceptance tests
Put every transcript below in the demo dropdown. Each one must give exactly this result:

| Wispr transcript | Expected sheet | Reply |
|---|---|---|
| Saurabh ko 500 rupaye bhejo | Confirm: Sourabh, ₹500 | R1 |
| सौरभ को 500 रुपये भेजो | Confirm: Sourabh, ₹500 | R1 |
| Sharmaji ko dedh hazaar bhej do | Confirm: Sharma Ji, ₹1,500 | R1 |
| Shreya ko message karo ki main late aaunga | Confirm: Shriya, message "main late aaunga" | R4 |
| Mummy ko message karo ki khana kha liya | Confirm: Maa, message "khana kha liya" | R4 |
| Aai ko call karo | Confirm: Maa, call | R3 |
| Gyaneshwar ko call karo | Confirm: Dnyaneshwar Patil, call | R3 |
| Bhatacharya sir ko call karo | Confirm: Bhattacharya Sir, call | R3 |
| Jeeshan ko call karo | Confirm: Zeeshan Khan, call | R3 |
| Bikash ko 300 bhejo | Confirm: Vikas, ₹300 | R1 |
| Subramanian ko 300 bhejo | Confirm: Subbu, ₹300 | R1 |
| Rahul ko 500 bhejo | Choose: Rahul Verma, Rahul Office | R5 |
| Rahul office wale ko call karo | Confirm: Rahul Office, call | R3 |
| Send 2000 to Harshvardhan | Check name: Harsh | R6 (English) |
| Bablu ko call karo | Pick contact | R7 |
| Pooja ko message karo ki aaj ghar pe pooja hai | Confirm: Pooja, message "aaj ghar pe pooja hai" | R4 |
| Kamal ko call karo | Confirm: Kamal, call | R3 |
| Ankit ko dhai sau rupaye bhejo | Confirm: Ankit, ₹250 | R1 |
| Priya ko two thousand bhejo | Confirm: Priya, ₹2,000 | R1 |
| शर्मा जी को five hundred भेजो | Confirm: Sharma Ji, ₹500 | R1 |
| umm Rahul ko, nahi nahi, Priya ko 200 bhejo | Confirm: Priya, ₹200 | R1 |
| Raju ko call karo Priya ko 200 bhejo | Confirm: Raju Bhaiya, call | R14 + R3 |
| Raju ko kal karo | Confirm: Raju Bhaiya, call | R3 |
| Priya ko kal 500 bhejo | Confirm: Priya, ₹500 | R15 |
| Sharma ji | Ask action | R11 |
| Sharma ji ko paise bhejo | Ask amount | R8 |
| Sharma ji ko teen hazaar bhejo | Confirm, then the large-amount screen after the tap | R1, then R9 |
| (empty) | Home, unchanged | R12 |

### Out of scope
Real payments, real calls, real WhatsApp sending, UPI SDKs, login, contact sync, speech recognition and scheduling.
