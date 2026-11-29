/**
 * Word lists for Hinglish voice commands. Every entry is the lowercase Roman
 * form a token has after `tokenize` (Devanagari is converted first, so
 * को → "ko", भेजो → "bhejo", कॉल → "kol").
 */

const words = (s: string) => new Set(s.trim().split(/\s+/));

/** Words that are never part of a name: particles, verbs, money, numbers. */
export const COMMAND_WORDS = words(`
  ko koh ke kii ki ka kaa se ne me mein men main mai hai hain he ho hoon hu tha thi
  bhi toh aur ya na nahi ab abhi jaldi zara jara thoda please plz pls
  wala wale wali waala waale waali vala vale vali
  bhejo bhej bhejna bhejdo bhejde bhejiye bhejiyega bhejdena dedo de do dena dijiye
  karo kar karna kardo karde kariye kijiye karwao
  lagao laga lagado lagana milao mila milado
  call phone fone kol dial ring
  message msg messej maisej mesej sms text whatsapp watsapp ping chat
  bolo bol bata batao bta likh likho likhdo
  send pay transfer tell ask remind say voice video
  rupaye rupay rupaiye rupiya rupee rupees rs inr paise paisa payment amount
  ek teen char chaar paanch panch chhe che saat aath nau gyarah barah bees pachaas pachas
  sau so hazaar hazar hajar lakh dedh dhai dhaai sava saadhe sadhe paune
  one two three four five six seven eight nine ten hundred thousand
  to the a an for my me him her them now and of on at is i am im will be can you
`);

/** Words that open the message text in a messaging command. */
export const MESSAGE_VERBS = words(`
  message msg messej maisej mesej sms text whatsapp watsapp ping
  bolo bol bata batao likho likh tell say remind
`);

/** After a message verb, these words start the message itself. */
export const MESSAGE_START = words(`ki kii that saying`);

/**
 * Titles and kinship words that go with a name ("Sharma ji", "Raju bhaiya").
 * They can be part of a saved contact, but people add or drop them freely.
 * "g" is how Wispr sometimes writes "ji".
 */
export const HONORIFICS = words(`
  ji jee jii g bhai bhaai bhaiya bhaiyya bhaiyaa bhaia bhayya bhaiyu
  didi dii di behen behan sir sar madam maidam mam maam mem
  uncle ankal aunty auntie anti aunti sahab saab sahib saheb seth sethji babu
  bhabhi bhabi chacha chachi mama mami tau tauji dada dadi nana nani bua mausi jiju jija
`);

/**
 * Words with several forms that a sound match can't connect, mapped to one
 * form: words for the same relation, and abbreviations of names.
 */
const SAME_WORD: Record<string, string> = {};
for (const [canonical, forms] of [
  ["mummy", "mummy mumma mummi mammi mammii mom mommy mamma maa ma mother ammi amma aai mata"],
  ["papa", "papa pappa paapaa dad daddy father pitaji pita abbu abba baba"],
  ["mohammad", "mohd md"],
] as const) {
  for (const form of forms.split(" ")) SAME_WORD[form] = canonical;
}

export function canonicalWord(word: string): string {
  return SAME_WORD[word] ?? word;
}

export function isHonorific(word: string): boolean {
  return HONORIFICS.has(word);
}
