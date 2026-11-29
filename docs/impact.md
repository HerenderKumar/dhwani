# Dhwani: impact

## Who benefits, and roughly how many

Anyone in India who pays, calls or messages people by name on their phone. UPI alone had 55.49 crore registered users by June 2026 and handles about 24 billion payments a month. Three groups gain the most:

- **Small shopkeepers.** There are about 1.3 crore kirana stores, and their owners pay suppliers many times a day with their hands full.
- **Older people.** India had about 15 crore people over 60 in 2022. Many type slowly and ask family to find a contact for them.
- **Anyone whose contacts are saved with other spellings or titles,** such as Sourabh, Sharma Ji or Rahul Office. That describes most Indian phone books.

If Dhwani reached 5% of UPI users, that would be about 2.8 crore people.

## What changes for them

Today, paying Sharma Ji means opening a UPI app, guessing a spelling in search, scrolling, typing the amount and confirming. Voice assistants mishear Indian names, so people don't trust them with money.

With Dhwani it takes one sentence ("Sharma ji ko paanch sau bhej do"), one read-back and one tap. The name can come out in any spelling, amounts can be in Hindi words, and titles like "ji" and "bhaiya" work. Older users can pay without help, shopkeepers can pay while serving customers, and every payment shows the saved name before any money moves.

## How we'd know it worked

- **Accuracy test:** 300 real Wispr transcripts from speakers of six first languages (Hindi, Marathi, Bengali, Tamil, Punjabi, Urdu). Targets:
  - the right contact on the first try at least 90% of the time
  - a wrong contact matched with confidence no more than 1% of the time
- **A two-week pilot with 30 people:** 10 shopkeepers, 10 people over 60 and 10 young people who mix languages. Targets:
  - time from speaking to done is half or less of the time their usual app takes
  - at least 40% of their payments and calls are done by voice in week 2
  - older users finish without help
  - no payments go to the wrong person

## Main risk

The app confidently picks the wrong contact and the user approves it out of habit, for example "Kamal" when a "Komal" is also saved. Money would then go to the wrong person, and faster than before.

Safeguards:
- The saved name is shown large, with what Wispr heard below it.
- Every payment needs a tap, and anything over ₹2,000 needs a second confirmation.
- Close scores trigger "Kaun sa?".
- The LLM never picks the contact.

If the pilot's wrong-match rate goes above 1%, we raise the match threshold so the app asks more often.
