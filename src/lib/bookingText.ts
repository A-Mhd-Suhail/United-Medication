/* All text used by the voice booking assistant, in English, Tamil and Telugu.
 * The assistant has its own language (the patient may speak a different language
 * from the portal's), so it reads from here instead of the portal dictionary.
 * `{name}` placeholders are filled by tx(). Spoken prompts use the same strings. */

import type { VoiceLang } from './speech';

type Row = Record<VoiceLang, string>;

export const TX = {
  title: { en: 'Book Your Appointment', ta: 'உங்கள் சந்திப்பை பதிவு செய்யுங்கள்', te: 'మీ అపాయింట్‌మెంట్ బుక్ చేయండి' },
  language: { en: 'Language', ta: 'மொழி', te: 'భాష' },
  // steps
  s_hospital: { en: 'Hospital', ta: 'மருத்துவமனை', te: 'ఆసుపత్రి' },
  s_doctor: { en: 'Doctor', ta: 'மருத்துவர்', te: 'డాక్టర్' },
  s_when: { en: 'Date & time', ta: 'தேதி & நேரம்', te: 'తేదీ & సమయం' },
  s_type: { en: 'Type', ta: 'வகை', te: 'రకం' },
  s_reason: { en: 'Reason', ta: 'காரணம்', te: 'కారణం' },
  s_review: { en: 'Review', ta: 'சரிபார்ப்பு', te: 'సమీక్ష' },
  stepOf: { en: 'Step {n} of {m}', ta: 'படி {n} / {m}', te: 'దశ {n} / {m}' },
  // assistant questions
  q_hospital: { en: 'Which hospital would you like to book your appointment at?', ta: 'எந்த மருத்துவமனையில் உங்கள் சந்திப்பை பதிவு செய்ய விரும்புகிறீர்கள்?', te: 'మీ అపాయింట్‌మెంట్‌ను ఏ ఆసుపత్రిలో బుక్ చేయాలనుకుంటున్నారు?' },
  q_doctor: { en: 'Which doctor would you like to consult?', ta: 'எந்த மருத்துவரை சந்திக்க விரும்புகிறீர்கள்?', te: 'ఏ డాక్టర్‌ను సంప్రదించాలనుకుంటున్నారు?' },
  q_when: { en: 'When would you like your appointment?', ta: 'உங்கள் சந்திப்பு எப்போது வேண்டும்?', te: 'మీ అపాయింట్‌మెంట్ ఎప్పుడు కావాలి?' },
  q_time: { en: 'Which time would you like on {d}?', ta: '{d} அன்று எந்த நேரம் வேண்டும்?', te: '{d} న ఏ సమయం కావాలి?' },
  q_type: { en: 'What type of appointment would you like?', ta: 'எந்த வகையான சந்திப்பு வேண்டும்?', te: 'ఏ రకమైన అపాయింట్‌మెంట్ కావాలి?' },
  q_reason: { en: 'Could you explain the reason for your appointment?', ta: 'உங்கள் சந்திப்புக்கான காரணத்தை விளக்க முடியுமா?', te: 'మీ అపాయింట్‌మెంట్ కారణాన్ని వివరించగలరా?' },
  q_review: { en: 'Please review your appointment details. Shall I confirm the booking?', ta: 'உங்கள் சந்திப்பு விவரங்களை சரிபார்க்கவும். பதிவை உறுதிப்படுத்தவா?', te: 'దయచేసి మీ అపాయింట్‌మెంట్ వివరాలను సమీక్షించండి. బుకింగ్‌ను నిర్ధారించమంటారా?' },
  // assistant replies
  a_chose: { en: 'You chose {x}.', ta: 'நீங்கள் {x} ஐ தேர்ந்தெடுத்தீர்கள்.', te: 'మీరు {x} ను ఎంచుకున్నారు.' },
  a_pickFromList: { en: 'I found these matches. Please tap the right one.', ta: 'இவை பொருந்துகின்றன. சரியானதை தொடவும்.', te: 'ఇవి సరిపోలాయి. సరైనదాన్ని ఎంచుకోండి.' },
  a_noMatch: { en: 'I could not find "{x}". Please try again or type the name.', ta: '"{x}" என்பதை கண்டுபிடிக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும் அல்லது பெயரை தட்டச்சு செய்யவும்.', te: '"{x}" కనుగొనలేకపోయాను. మళ్ళీ ప్రయత్నించండి లేదా పేరు టైప్ చేయండి.' },
  a_didntCatch: { en: 'I did not understand that. Please try again, or type it.', ta: 'எனக்கு புரியவில்லை. மீண்டும் சொல்லுங்கள் அல்லது தட்டச்சு செய்யுங்கள்.', te: 'నాకు అర్థం కాలేదు. మళ్ళీ చెప్పండి లేదా టైప్ చేయండి.' },
  a_pastDate: { en: 'That date has already passed. Please choose a date from today onwards.', ta: 'அந்த தேதி கடந்துவிட்டது. இன்று அல்லது அதற்குப் பிறகான தேதியை தேர்ந்தெடுக்கவும்.', te: 'ఆ తేదీ ఇప్పటికే గడిచిపోయింది. ఈ రోజు లేదా తర్వాతి తేదీని ఎంచుకోండి.' },
  a_noSlots: { en: 'There are no free times with this doctor on {d}. Here are the next days with free times.', ta: '{d} அன்று இந்த மருத்துவருக்கு காலி நேரங்கள் இல்லை. காலி நேரங்கள் உள்ள அடுத்த நாட்கள் இவை.', te: '{d} న ఈ డాక్టర్‌కు ఖాళీ సమయాలు లేవు. ఖాళీ సమయాలున్న తదుపరి రోజులు ఇవి.' },
  a_noSlotsAny: { en: 'This doctor has no free times in the next two weeks. Please choose another doctor.', ta: 'அடுத்த இரண்டு வாரங்களில் இந்த மருத்துவருக்கு காலி நேரங்கள் இல்லை. வேறு மருத்துவரை தேர்ந்தெடுக்கவும்.', te: 'రాబోయే రెండు వారాల్లో ఈ డాక్టర్‌కు ఖాళీ సమయాలు లేవు. దయచేసి మరో డాక్టర్‌ను ఎంచుకోండి.' },
  a_timeUnavailable: { en: 'That time is not available on {d}. Please choose one of the free times.', ta: '{d} அன்று அந்த நேரம் கிடைக்கவில்லை. காலியாக உள்ள நேரங்களில் ஒன்றை தேர்ந்தெடுக்கவும்.', te: '{d} న ఆ సమయం అందుబాటులో లేదు. ఖాళీగా ఉన్న సమయాల్లో ఒకదాన్ని ఎంచుకోండి.' },
  a_dateSet: { en: 'Date set to {d}.', ta: 'தேதி {d} என அமைக்கப்பட்டது.', te: 'తేదీ {d} గా సెట్ చేయబడింది.' },
  a_noDoctors: { en: 'No doctors are registered at {h} yet. Please choose another hospital.', ta: '{h} மருத்துவமனையில் இன்னும் மருத்துவர்கள் பதிவு செய்யப்படவில்லை. வேறு மருத்துவமனையை தேர்ந்தெடுக்கவும்.', te: '{h} లో ఇంకా డాక్టర్లు నమోదు కాలేదు. దయచేసి మరో ఆసుపత్రిని ఎంచుకోండి.' },
  a_unlisted: { en: 'That hospital is not registered with United Medication, so an appointment cannot be booked there yet. Please choose a listed hospital.', ta: 'அந்த மருத்துவமனை யுனைடெட் மெடிகேஷனில் பதிவு செய்யப்படவில்லை, எனவே அங்கு சந்திப்பை பதிவு செய்ய முடியாது. பட்டியலில் உள்ள மருத்துவமனையை தேர்ந்தெடுக்கவும்.', te: 'ఆ ఆసుపత్రి యునైటెడ్ మెడికేషన్‌లో నమోదు కాలేదు, కాబట్టి అక్కడ అపాయింట్‌మెంట్ బుక్ చేయడం సాధ్యం కాదు. జాబితాలోని ఆసుపత్రిని ఎంచుకోండి.' },
  a_needEnglish: { en: 'Please check the English version for your doctor, then continue.', ta: 'உங்கள் மருத்துவருக்கான ஆங்கில வடிவத்தை சரிபார்த்து தொடரவும்.', te: 'మీ డాక్టర్ కోసం ఆంగ్ల వెర్షన్‌ను పరిశీలించి, కొనసాగించండి.' },
  a_booking: { en: 'Booking your appointment…', ta: 'உங்கள் சந்திப்பை பதிவு செய்கிறேன்…', te: 'మీ అపాయింట్‌మెంట్‌ను బుక్ చేస్తున్నాను…' },
  success: { en: 'Your appointment has been successfully booked. Thank you!', ta: 'உங்கள் சந்திப்பு வெற்றிகரமாக பதிவு செய்யப்பட்டது. நன்றி!', te: 'మీ అపాయింట్‌మెంట్ విజయవంతంగా బుక్ చేయబడింది. ధన్యవాదాలు!' },
  failure: { en: 'The booking could not be completed. {e}', ta: 'பதிவை முடிக்க முடியவில்லை. {e}', te: 'బుకింగ్‌ను పూర్తి చేయలేకపోయాము. {e}' },
  slotTaken: { en: 'That time was just taken by someone else. Please choose another time.', ta: 'அந்த நேரத்தை வேறொருவர் இப்போதுதான் பதிவு செய்துவிட்டார். வேறு நேரத்தை தேர்ந்தெடுக்கவும்.', te: 'ఆ సమయాన్ని మరొకరు ఇప్పుడే బుక్ చేసుకున్నారు. దయచేసి మరో సమయాన్ని ఎంచుకోండి.' },
  // controls
  back: { en: 'Back', ta: 'பின்', te: 'వెనక్కి' },
  cancel: { en: 'Cancel', ta: 'ரத்து செய்', te: 'రద్దు చేయి' },
  continue: { en: 'Continue', ta: 'தொடர்', te: 'కొనసాగించు' },
  confirm: { en: 'Confirm booking', ta: 'பதிவை உறுதிப்படுத்து', te: 'బుకింగ్ నిర్ధారించు' },
  confirming: { en: 'Booking…', ta: 'பதிவு செய்கிறது…', te: 'బుక్ చేస్తోంది…' },
  retry: { en: 'Try again', ta: 'மீண்டும் முயற்சி', te: 'మళ్ళీ ప్రయత్నించు' },
  edit: { en: 'Change', ta: 'மாற்று', te: 'మార్చు' },
  close: { en: 'Close', ta: 'மூடு', te: 'మూసివేయి' },
  done: { en: 'Done', ta: 'முடிந்தது', te: 'పూర్తయింది' },
  // microphone
  mic_idle: { en: 'Tap the microphone and speak', ta: 'மைக்கை தொட்டு பேசுங்கள்', te: 'మైక్ నొక్కి మాట్లాడండి' },
  mic_listening: { en: 'Listening… tap to stop', ta: 'கேட்கிறேன்… நிறுத்த தொடவும்', te: 'వింటున్నాను… ఆపడానికి నొక్కండి' },
  mic_starting: { en: 'Starting the microphone…', ta: 'மைக்கை தொடங்குகிறது…', te: 'మైక్ ప్రారంభమవుతోంది…' },
  mic_speaking: { en: 'Assistant is speaking — tap to interrupt', ta: 'உதவியாளர் பேசுகிறார் — இடைமறிக்க தொடவும்', te: 'అసిస్టెంట్ మాట్లాడుతోంది — అడ్డుకోవడానికి నొక్కండి' },
  mic_off: { en: 'Microphone is off', ta: 'மைக் அணைந்துள்ளது', te: 'మైక్ ఆఫ్‌లో ఉంది' },
  heard: { en: 'What I heard', ta: 'நான் கேட்டது', te: 'నేను విన్నది' },
  typeHere: { en: 'Or type here', ta: 'அல்லது இங்கே தட்டச்சு செய்யுங்கள்', te: 'లేదా ఇక్కడ టైప్ చేయండి' },
  send: { en: 'Send', ta: 'அனுப்பு', te: 'పంపు' },
  voiceOn: { en: 'Assistant voice on', ta: 'உதவியாளர் குரல் இயக்கத்தில்', te: 'అసిస్టెంట్ వాయిస్ ఆన్' },
  voiceOff: { en: 'Assistant voice off', ta: 'உதவியாளர் குரல் நிறுத்தம்', te: 'అసిస్టెంట్ వాయిస్ ఆఫ్' },
  handsFree: { en: 'Listen automatically after each question', ta: 'ஒவ்வொரு கேள்விக்கும் பிறகு தானாக கேள்', te: 'ప్రతి ప్రశ్న తర్వాత ఆటోమేటిక్‌గా వినండి' },
  privacy: { en: 'Your browser\'s speech service turns your voice into text. Only the details you confirm are saved to your booking.', ta: 'உங்கள் உலாவியின் பேச்சு சேவை உங்கள் குரலை எழுத்தாக மாற்றுகிறது. நீங்கள் உறுதிப்படுத்தும் விவரங்கள் மட்டுமே பதிவில் சேமிக்கப்படும்.', te: 'మీ బ్రౌజర్ స్పీచ్ సేవ మీ వాయిస్‌ను టెక్స్ట్‌గా మారుస్తుంది. మీరు నిర్ధారించిన వివరాలు మాత్రమే మీ బుకింగ్‌లో సేవ్ అవుతాయి.' },
  privacyShort: { en: 'How your voice is used', ta: 'உங்கள் குரல் எப்படி பயன்படுத்தப்படுகிறது', te: 'మీ వాయిస్ ఎలా ఉపయోగించబడుతుంది' },
  // errors
  e_denied: { en: 'Microphone access is blocked. Allow the microphone in your browser settings, or type your answer.', ta: 'மைக் அனுமதி தடுக்கப்பட்டுள்ளது. உலாவி அமைப்புகளில் மைக்கை அனுமதிக்கவும் அல்லது பதிலை தட்டச்சு செய்யவும்.', te: 'మైక్రోఫోన్ యాక్సెస్ బ్లాక్ చేయబడింది. బ్రౌజర్ సెట్టింగ్‌లలో మైక్‌ను అనుమతించండి లేదా సమాధానం టైప్ చేయండి.' },
  e_nomic: { en: 'No microphone was found on this device. Please type your answer.', ta: 'இந்த சாதனத்தில் மைக் இல்லை. பதிலை தட்டச்சு செய்யவும்.', te: 'ఈ పరికరంలో మైక్ కనిపించలేదు. సమాధానం టైప్ చేయండి.' },
  e_unsupported: { en: 'Voice input is not supported in this browser. Please use Chrome or Edge, or type your answer.', ta: 'இந்த உலாவியில் குரல் உள்ளீடு ஆதரிக்கப்படவில்லை. Chrome அல்லது Edge பயன்படுத்தவும், அல்லது தட்டச்சு செய்யவும்.', te: 'ఈ బ్రౌజర్‌లో వాయిస్ ఇన్‌పుట్‌కు మద్దతు లేదు. Chrome లేదా Edge ఉపయోగించండి లేదా టైప్ చేయండి.' },
  e_network: { en: 'The speech service could not be reached. Check your internet connection and try again.', ta: 'பேச்சு சேவையை அடைய முடியவில்லை. இணைய இணைப்பை சரிபார்த்து மீண்டும் முயற்சிக்கவும்.', te: 'స్పీచ్ సేవను చేరుకోలేకపోయాము. ఇంటర్నెట్ కనెక్షన్‌ను తనిఖీ చేసి మళ్ళీ ప్రయత్నించండి.' },
  e_nospeech: { en: 'I did not hear anything. Tap the microphone and try again.', ta: 'எதுவும் கேட்கவில்லை. மைக்கை தொட்டு மீண்டும் முயற்சிக்கவும்.', te: 'ఏమీ వినిపించలేదు. మైక్ నొక్కి మళ్ళీ ప్రయత్నించండి.' },
  e_language: { en: 'This browser cannot recognise this language by voice. Please type your answer.', ta: 'இந்த உலாவியால் இந்த மொழியை குரல் மூலம் அடையாளம் காண முடியவில்லை. தட்டச்சு செய்யவும்.', te: 'ఈ బ్రౌజర్ ఈ భాషను వాయిస్ ద్వారా గుర్తించలేదు. దయచేసి టైప్ చేయండి.' },
  e_other: { en: 'Voice input stopped unexpectedly. Please try again or type.', ta: 'குரல் உள்ளீடு எதிர்பாராமல் நின்றது. மீண்டும் முயற்சிக்கவும் அல்லது தட்டச்சு செய்யவும்.', te: 'వాయిస్ ఇన్‌పుట్ అనుకోకుండా ఆగిపోయింది. మళ్ళీ ప్రయత్నించండి లేదా టైప్ చేయండి.' },
  e_novoice: { en: 'No voice for this language is installed on this device, so my questions are shown on screen only.', ta: 'இந்த சாதனத்தில் இந்த மொழிக்கான குரல் நிறுவப்படவில்லை, எனவே கேள்விகள் திரையில் மட்டும் காட்டப்படும்.', te: 'ఈ పరికరంలో ఈ భాషకు వాయిస్ ఇన్‌స్టాల్ చేయలేదు, కాబట్టి ప్రశ్నలు స్క్రీన్‌పై మాత్రమే చూపబడతాయి.' },
  // hospital / doctor
  h_search: { en: 'Search hospitals…', ta: 'மருத்துவமனைகளை தேடுங்கள்…', te: 'ఆసుపత్రులను వెతకండి…' },
  h_recent: { en: 'Recently visited', ta: 'சமீபத்தில் சென்றவை', te: 'ఇటీవల వెళ్ళినవి' },
  h_all: { en: 'All hospitals', ta: 'அனைத்து மருத்துவமனைகள்', te: 'అన్ని ఆసుపత్రులు' },
  h_none: { en: 'No hospitals match your search.', ta: 'உங்கள் தேடலுக்கு பொருந்தும் மருத்துவமனை இல்லை.', te: 'మీ శోధనకు సరిపోలే ఆసుపత్రి లేదు.' },
  h_loading: { en: 'Loading hospitals…', ta: 'மருத்துவமனைகளை ஏற்றுகிறது…', te: 'ఆసుపత్రులను లోడ్ చేస్తోంది…' },
  h_unlisted: { en: 'My hospital is not listed', ta: 'என் மருத்துவமனை பட்டியலில் இல்லை', te: 'నా ఆసుపత్రి జాబితాలో లేదు' },
  d_search: { en: 'Search doctors by name…', ta: 'மருத்துவர் பெயரால் தேடுங்கள்…', te: 'డాక్టర్ పేరుతో వెతకండి…' },
  d_at: { en: 'Doctors at {h}', ta: '{h} மருத்துவர்கள்', te: '{h} లోని డాక్టర్లు' },
  d_none: { en: 'No doctor matches your search.', ta: 'உங்கள் தேடலுக்கு பொருந்தும் மருத்துவர் இல்லை.', te: 'మీ శోధనకు సరిపోలే డాక్టర్ లేరు.' },
  // date & time
  w_date: { en: 'Date', ta: 'தேதி', te: 'తేదీ' },
  w_sayDate: { en: 'Say a date, e.g. "tomorrow" or "next Monday"', ta: 'தேதியை சொல்லுங்கள், எ.கா. "நாளை" அல்லது "அடுத்த திங்கள்"', te: 'తేదీ చెప్పండి, ఉదా. "రేపు" లేదా "వచ్చే సోమవారం"' },
  w_slots: { en: 'Available times on {d}', ta: '{d} அன்று கிடைக்கும் நேரங்கள்', te: '{d} న అందుబాటులో ఉన్న సమయాలు' },
  w_loadingSlots: { en: 'Checking the doctor\'s availability…', ta: 'மருத்துவரின் கிடைக்கும் நேரத்தை சரிபார்க்கிறது…', te: 'డాక్టర్ అందుబాటును తనిఖీ చేస్తోంది…' },
  w_nextDays: { en: 'Next days with free times', ta: 'காலி நேரங்கள் உள்ள அடுத்த நாட்கள்', te: 'ఖాళీ సమయాలున్న తదుపరి రోజులు' },
  w_slotsLoadFail: { en: 'Could not check availability. Please try again.', ta: 'கிடைக்கும் நேரத்தை சரிபார்க்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்.', te: 'అందుబాటును తనిఖీ చేయలేకపోయాము. మళ్ళీ ప్రయత్నించండి.' },
  // type
  t_new: { en: 'New Consultation', ta: 'புதிய ஆலோசனை', te: 'కొత్త సంప్రదింపు' },
  t_followup: { en: 'Follow-up', ta: 'பின்தொடர் சந்திப்பு', te: 'ఫాలో-అప్' },
  t_checkup: { en: 'General Check-up', ta: 'பொது பரிசோதனை', te: 'సాధారణ చెక్-అప్' },
  // reason
  r_said: { en: 'What you said', ta: 'நீங்கள் சொன்னது', te: 'మీరు చెప్పినది' },
  r_hint: { en: 'Speak naturally, then tap the microphone again to stop. You can edit the text.', ta: 'இயல்பாக பேசுங்கள், பிறகு நிறுத்த மைக்கை மீண்டும் தொடவும். உரையை திருத்தலாம்.', te: 'సహజంగా మాట్లాడండి, ఆపడానికి మైక్‌ను మళ్ళీ నొక్కండి. టెక్స్ట్‌ను సవరించవచ్చు.' },
  r_english: { en: 'English version for the doctor', ta: 'மருத்துவருக்கான ஆங்கில வடிவம்', te: 'డాక్టర్ కోసం ఆంగ్ల వెర్షన్' },
  r_translate: { en: 'Translate to English', ta: 'ஆங்கிலத்தில் மொழிபெயர்', te: 'ఆంగ్లంలోకి అనువదించు' },
  r_translating: { en: 'Translating on your device… the first time can take a minute while a small language model downloads. You can type the English version yourself instead.', ta: 'உங்கள் சாதனத்தில் மொழிபெயர்க்கிறது… முதல் முறை சிறிய மொழி மாதிரி பதிவிறக்கம் ஆவதால் ஒரு நிமிடம் ஆகலாம். அதற்கு பதிலாக ஆங்கில வடிவத்தை நீங்களே தட்டச்சு செய்யலாம்.', te: 'మీ పరికరంలో అనువదిస్తోంది… మొదటిసారి చిన్న భాషా మోడల్ డౌన్‌లోడ్ అవుతుంది కాబట్టి ఒక నిమిషం పట్టవచ్చు. బదులుగా ఆంగ్ల వెర్షన్‌ను మీరే టైప్ చేయవచ్చు.' },
  r_deviceDone: { en: 'Translated on your device. Please check that it says what you meant.', ta: 'உங்கள் சாதனத்தில் மொழிபெயர்க்கப்பட்டது. நீங்கள் சொன்னதை அது சரியாக கூறுகிறதா என சரிபார்க்கவும்.', te: 'మీ పరికరంలో అనువదించబడింది. మీరు చెప్పినదే ఉందో లేదో పరిశీలించండి.' },
  r_unavailable: { en: 'Automatic translation is not available in this browser. Your medical details are not sent to any outside translation service. Please type or check the English version for your doctor yourself.', ta: 'இந்த உலாவியில் தானியங்கி மொழிபெயர்ப்பு இல்லை. உங்கள் மருத்துவ விவரங்கள் எந்த வெளி மொழிபெயர்ப்பு சேவைக்கும் அனுப்பப்படாது. மருத்துவருக்கான ஆங்கில வடிவத்தை நீங்களே தட்டச்சு செய்யவும் அல்லது சரிபார்க்கவும்.', te: 'ఈ బ్రౌజర్‌లో ఆటోమేటిక్ అనువాదం అందుబాటులో లేదు. మీ వైద్య వివరాలు ఏ బయటి అనువాద సేవకూ పంపబడవు. డాక్టర్ కోసం ఆంగ్ల వెర్షన్‌ను మీరే టైప్ చేయండి లేదా పరిశీలించండి.' },
  r_englishRequired: { en: 'An English version is required so your doctor can read it.', ta: 'மருத்துவர் படிக்க ஆங்கில வடிவம் அவசியம்.', te: 'డాక్టర్ చదవడానికి ఆంగ్ల వెర్షన్ అవసరం.' },
  r_placeholder: { en: 'Describe the reason for your visit', ta: 'சந்திப்புக்கான காரணத்தை விவரிக்கவும்', te: 'మీ సందర్శన కారణాన్ని వివరించండి' },
  // review
  v_hospital: { en: 'Hospital', ta: 'மருத்துவமனை', te: 'ఆసుపత్రి' },
  v_doctor: { en: 'Doctor', ta: 'மருத்துவர்', te: 'డాక్టర్' },
  v_date: { en: 'Date', ta: 'தேதி', te: 'తేదీ' },
  v_time: { en: 'Time', ta: 'நேரம்', te: 'సమయం' },
  v_type: { en: 'Appointment type', ta: 'சந்திப்பு வகை', te: 'అపాయింట్‌మెంట్ రకం' },
  v_reason: { en: 'Reason', ta: 'காரணம்', te: 'కారణం' },
  v_original: { en: 'In your words', ta: 'உங்கள் வார்த்தைகளில்', te: 'మీ మాటల్లో' },
  v_forDoctor: { en: 'Sent to the doctor in English', ta: 'மருத்துவருக்கு ஆங்கிலத்தில் அனுப்பப்படும்', te: 'డాక்టర్‌కు ఆంగ్లంలో పంపబడుతుంది' },
  ref: { en: 'Booking reference', ta: 'பதிவு குறிப்பு எண்', te: 'బుకింగ్ రిఫరెన్స్' },
  voiceOnlyNote: { en: 'Say "confirm" or tap the button.', ta: '"உறுதி" என்று சொல்லுங்கள் அல்லது பொத்தானை தொடவும்.', te: '"నిర్ధారించు" అని చెప్పండి లేదా బటన్ నొక్కండి.' },
  heard_label: { en: 'You', ta: 'நீங்கள்', te: 'మీరు' },
  assistant_label: { en: 'Assistant', ta: 'உதவியாளர்', te: 'అసిస్టెంట్' },
} satisfies Record<string, Row>;

export type TxKey = keyof typeof TX;

export function tx(lang: VoiceLang, key: TxKey, params: Record<string, string> = {}): string {
  let s: string = TX[key][lang] ?? TX[key].en;
  for (const [k, v] of Object.entries(params)) s = s.split(`{${k}}`).join(v);
  return s;
}

export const LANG_LABEL: Record<VoiceLang, string> = { en: 'English', ta: 'தமிழ்', te: 'తెలుగు' };

/** Localised long date such as "Monday, 8 December 2026". `date` is YYYY-MM-DD. */
export function fmtDateLong(date: string, lang: VoiceLang): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(`${lang}-IN`, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

/** Localised clock time for a slot label such as "10:00 AM" (period words follow the language). */
export function fmtSlot(slot: string, lang: VoiceLang): string {
  const m = slot.match(/(\d+):(\d+)\s*(AM|PM)/i);
  if (!m) return slot;
  const h12 = Number(m[1]);
  const pm = /pm/i.test(m[3]);
  const hm = `${h12}:${m[2]}`;
  if (lang === 'ta') return `${pm ? 'பிற்பகல்' : 'காலை'} ${hm}`;
  if (lang === 'te') return `${!pm ? 'ఉదయం' : h12 === 12 || h12 < 4 ? 'మధ్యాహ్నం' : 'సాయంత్రం'} ${hm}`;
  return `${hm} ${pm ? 'PM' : 'AM'}`;
}
