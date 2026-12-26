const words = (list: string) => new Set(list.normalize("NFC").split(/\s+/).filter(Boolean));

/** A message with only digits and these words is about nothing else. */
export const FILLERS = words(`
  hai h hain he is the my mera meri ye yeh ya and aur or phir fir then ok okay haan han yes ji
  ka ke ki ko se it its this that likho likh lo do note karo kar please pls sir bhai to bhi sorry save oh no add uska uski iska iski
  है और फिर हाँ हां जी का के की मेरा मेरी यह ये लिखो
`);

/** Words for "the number continues". */
export const CONTINUES = words(`
  baki baaki bacha bache aage agla agle rest remaining next last first pehla pehle pahle second
  third digit digits ank half part continue starts start ends end shuru
  बाकी आगे अगला पहले अंक
`);

export const MENTIONS_PHONE =
  /(?<!\p{L})(?:number|num|nambar|mobile|mob|phone|contact|call|reach|whatsapp|नंबर|नम्बर|मोबाइल|फोन|फ़ोन)(?!\p{L})/iu;

/** Right before a number, these say that it is something else: "loan 90000". */
export const OTHER_NUMBERS = words(`
  loan amount salary income price cost rate emi balance budget rent fee fees total paisa paise
  rupees rupaye rs inr age umar year saal pin pincode code zip otp order ticket invoice bill
  reference ref tracking application roll item sector flat house room page chapter score marks
  लोन वेतन सैलरी कीमत उम्र साल पिन पिनकोड ओटीपी ऑर्डर
`);

/** Right after a number, these say what it counts: "90000 rupaye". */
export const COUNTED_THINGS = words(`
  rupees rupaye rupee rs inr k l lakh lakhs lac crore cr hazaar hazar thousand percent saal year
  years month months mahine din days hours ghante min mins minute minutes km kg gm gram ml people
  log times baar baje am pm th st nd rd items pieces
  रुपये रुपए लाख करोड़ हजार हज़ार साल महीने दिन
`);

/** A question like this asks for an amount. */
export const ASKS_OTHER = /(?<!\p{L})(?:how (?:much|many|old)|kitn[aei]|कितन[ाेी])(?!\p{L})/iu;
