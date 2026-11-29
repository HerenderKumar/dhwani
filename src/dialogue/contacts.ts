/**
 * Demo contacts: the three users' phone books plus the names the test
 * sentences need. Phone numbers are fake.
 */

import type { Contact } from "../names/matcher";

export interface AppContact extends Contact {
  phone?: string;
}

const NAMES: [string, string[]?][] = [
  ["Sourabh"], ["Shriya"], ["Mohd Imran"], ["Sharma Ji"], ["Raju Bhaiya"], ["Maa"], ["Papa"], ["Gupta Uncle"],
  ["Dnyaneshwar Patil"], ["Subbu", ["Subramanian", "Subramaniam"]], ["Chaitanya"], ["Bhattacharya Sir"],
  ["Gurpreet Singh"], ["Harsh"], ["Rahul Verma"], ["Rahul Office"], ["Priya"], ["Ankit"], ["Kamal"], ["Pooja"],
  ["Sunny"], ["Zeeshan Khan"], ["Vikas"],
];

export const DEMO_CONTACTS: AppContact[] = NAMES.map(([name, aliases], i) => ({
  id: `c${i + 1}`,
  name,
  ...(aliases ? { aliases } : {}),
  phone: `+91 90000 000${String(i + 1).padStart(2, "0")}`,
}));
