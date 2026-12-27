/** Word lists for finding addresses. All in lowercase. */

const words = (list: string) => new Set(list.normalize("NFC").split(/\s+/).filter(Boolean));

/** Comes before a number: "flat 302", "sector 21", "gali no 5". */
export const UNITS = words(`
  flat house home makan plot shop dukan door room quarter qtr villa building bldg block sector sec
  phase gali street ward floor wing tower unit khasra hno kothi sco
  फ्लैट मकान घर प्लॉट दुकान कमरा ब्लॉक सेक्टर गली वार्ड मंजिल टावर
`);

/** These are units only with "no" after them: "H.No. 45". */
export const SHORT_UNITS = words("h d s p f म");

/** Can stand between the two: "makan number 118". */
export const NUMBER_WORDS = words("no nos number num nambar नंबर नम्बर नं");

/** Comes after a place's own name: "Gandhi Nagar", "MG Road", "Andheri West". */
export const PLACE_ENDINGS = words(`
  road rd street st marg path lane gali nagar colony society apartment apartments apt apts residency
  plaza stand circus mall mandir temple masjid mosque church gurudwara gurdwara
  heights towers villa villas complex estate enclave vihar puram extension extn layout park garden
  gardens bazar bazaar market chowk chauraha circle lines cantt gaon mohalla ganj wadi pura kunj
  puri bagh west east bhawan bhavan niwas nivas sadan kutir block phase tower
  रोड मार्ग पथ लेन गली नगर कॉलोनी सोसाइटी अपार्टमेंट एन्क्लेव विहार पुरम पार्क गार्डन बाजार बाज़ार
  मार्केट चौक चौराहा लाइन लाइंस मोहल्ला गंज कुंज पुरी बाग वेस्ट ईस्ट
`);

/** Comes after a counted word: "5th Block", "2nd Cross". */
export const COUNTED = words("block cross main stage phase floor sector street road lane avenue");

/** One-word places: "Hazratganj". A name like "Koramangala" needs another clue. */
export const PLACE_WORD = /^\p{L}{3,}(?:nagar|ganj|gaon|halli|wadi|guda|pally|palya|palayam|नगर|गंज|गांव)$/u;

/** Comes before a place's own name: "gram Rampur", "jila Maharajganj". */
export const AREA_WORDS = words(`
  gram gaon village vill post tehsil taluka taluk mandal jila zila district dist thana
  ग्राम गांव गाँव पोस्ट तहसील तालुका जिला ज़िला थाना
`);

export const CITIES = words(`
  delhi mumbai bombay kolkata calcutta chennai madras bengaluru bangalore hyderabad secunderabad
  pune ahmedabad surat jaipur lucknow kanpur nagpur indore bhopal patna vadodara baroda ludhiana
  agra nashik faridabad meerut rajkot varanasi banaras srinagar aurangabad dhanbad amritsar
  prayagraj allahabad ranchi howrah coimbatore jabalpur gwalior vijayawada jodhpur madurai raipur
  kota guwahati chandigarh solapur hubli mysuru mysore tiruchirappalli trichy bareilly aligarh
  moradabad gurugram gurgaon noida ghaziabad jalandhar bhubaneswar cuttack salem warangal guntur
  gorakhpur bikaner thane kochi cochin ernakulam thiruvananthapuram trivandrum kozhikode calicut
  thrissur kollam dehradun haridwar rishikesh roorkee jammu shimla udaipur ajmer mathura jhansi
  jamshedpur bokaro siliguri durgapur asansol mangaluru mangalore belagavi tirupati nellore
  visakhapatnam vizag kakinada puducherry pondicherry goa panaji imphal shillong aizawl kohima
  agartala itanagar gangtok panipat sonipat karnal rohtak hisar ambala patiala bathinda mohali
  panchkula zirakpur ayodhya saharanpur muzaffarnagar firozabad rampur gaya muzaffarpur bhagalpur
  darbhanga ujjain
  haryana punjab rajasthan gujarat maharashtra karnataka kerala telangana odisha bihar jharkhand
  assam uttarakhand chhattisgarh bengal tamilnadu up mp hp
  दिल्ली मुंबई कोलकाता चेन्नई बेंगलुरु हैदराबाद पुणे अहमदाबाद सूरत जयपुर लखनऊ कानपुर नागपुर इंदौर
  भोपाल पटना आगरा वाराणसी मेरठ नोएडा गाजियाबाद गुरुग्राम फरीदाबाद प्रयागराज रांची देहरादून
  गोरखपुर बरेली अलीगढ़ मथुरा झांसी ग्वालियर जबलपुर जोधपुर उदयपुर अमृतसर लुधियाना चंडीगढ़
`);

/** An address can't contain these, so it starts after one and ends before the next. */
export const OUTSIDE_WORDS = words(`
  i am is are was at in to from my me mine our we us the a an and or of for on with it its this that
  he she his her they their you your will be can has have do does did not where what which how who
  address live lives living lived stay stays staying reside send deliver delivery courier ship
  please pls plz kindly thanks thank update change shift shifted moved call contact phone mobile
  email mail name pan aadhaar aadhar kyc upi loan emi account bank branch office card statement
  adress addr
  hello hi dear sir madam regards located there here
  t-20 parcel order pickup home ghar interest rate status nominee permanent billing
  mera meri mere main mai mein hum hamara hamari humara tum tumhara aap aapka aapki hai hain hoon hu
  hun ho tha thi the se par pe ka ki ke ko aur ya yeh ye yah woh wo vo bhej bhejo bhejna bhejiye do
  de dena dijiye karo kar kardo karna karke likho likh rehta rahta rehti rahti rehte rahte raha rahi
  rahe pata naam bol kya kab kahan kaha kijiye wala wali bhai ji hi bhi to toh nahi nhi abhi yahan
  wahan aana aao jana paas pass
  मेरा मेरी मेरे मैं में मे हम हमारा है हैं हूँ हूं हो था थी से पर का की के को और या यह ये वह वो भेज
  भेजो भेजें दो दे देना दीजिए करो कर करना लिखो रहता रहती रहते रहा रही पता नाम क्या कब कहाँ कहां पास
`);

/** The message is about someone's address, so fewer clues are needed. */
export const MENTIONS_ADDRESS =
  /(?<!\p{L})(?:address|addr|pata|live|living|lives|stay|staying|reside|deliver|delivery|courier|parcel|ship|ghar|घर|reh?ta|reh?ti|reh?te|raht[aie]|पता|रहता|रहती|रहते)(?!\p{L})/iu;
