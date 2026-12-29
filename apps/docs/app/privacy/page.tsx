import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy" };

const HIDDEN = [
  ["Phone", "Indian mobile numbers, including +91, spaces, and numbers said in words."],
  ["PAN", "PAN values, including messy spacing such as ABCDE 1234 F."],
  ["Aadhaar", "12-digit Aadhaar numbers, with a checksum check to reduce false matches."],
  ["Card", "Bank card numbers that pass the card checksum."],
  ["UPI", "UPI IDs, including some written as words."],
  ["Email", "Email addresses, including some written as words."],
  ["Name", "Person names found by a small model that runs on your machine."],
  ["Address", "Addresses found from clues such as a flat number, area, city, and PIN code."],
] as const;

export default function Privacy() {
  return (
    <>
      <p className="kicker">Privacy</p>
      <h1>What Parda hides, and what it does not</h1>
      <p className="lead">
        Parda is built for Indian and Hinglish chat. It looks for the values people actually type,
        including messy spacing and numbers said aloud. Detection is strong, and it is not perfect.
      </p>

      <h2>Hidden by default</h2>
      <p>
        On a new API key, every type below is hidden. On the dashboard Rules page, you can choose
        which types one app hides. A type that is turned off reaches the AI as the user wrote it.
      </p>
      <table>
        <thead>
          <tr>
            <th scope="col">Type</th>
            <th scope="col">What it covers</th>
          </tr>
        </thead>
        <tbody>
          {HIDDEN.map(([type, meaning]) => (
            <tr key={type}>
              <th scope="row">{type}</th>
              <td>{meaning}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Phone numbers</h2>
      <p>
        Parda hides Indian mobile numbers: 10 digits that start with 6, 7, 8, or 9. It also accepts{" "}
        <code>+91</code>, a leading <code>0</code>, spaces, and common separators. A number said in
        Hindi or English words can be hidden too, such as “nau aath saat…”.
      </p>
      <p>
        Landline numbers are not treated as phone numbers. A landline can still be hidden if it sits
        inside an address.
      </p>
      <p>
        If the user sends the first half of a number in one message and the second half in the next,
        Parda joins them and hides both parts. The first half can reach the model before the second
        half arrives. After that, both parts stay hidden.
      </p>

      <h2>What stays on your machine</h2>
      <p>
        Raw messages are checked on your own gateway. Names are found by a local model. In Docker,
        that names service has no internet access. Real values stay in memory for one request, then
        they are gone. Parda saves counts, such as how many PAN values were hidden. It does not save
        the messages.
      </p>

      <h2>If checking fails, nothing is sent</h2>
      <p>
        If detection crashes, or the names service is not ready, the request is blocked. Gemini
        receives nothing. The same is true if an API key cannot be checked. A leak is treated as
        worse than a refused request.
      </p>

      <h2>Limits</h2>
      <p>
        Passwords, OTPs, bank account numbers, IFSC codes, dates of birth, passport numbers, voter
        IDs, driving licences, and vehicle numbers are not hidden today. Some names and addresses
        can still be missed, especially lowercase names and addresses with few clues. Use made-up
        data while you test.
      </p>
    </>
  );
}
