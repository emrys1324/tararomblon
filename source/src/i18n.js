/* ================= English / Filipino for the setup wizard =================
   t('key', {vars}) for the wizard's own words; tx({ en, fil }) for text written in a step config.
   The Filipino text is a first draft: Super Admin reviews it (docs/merchant-onboarding.md lists every string). */
const I18N = {
  en: {
    next: 'Next', back: 'Back', saveExit: 'Save & exit', saved: 'Saved', saving: 'Saving…', savedDevice: 'Saved on this phone. It will sync when you are back online.', offline: 'You are offline',
    preview: 'Preview', submit: 'Submit', required: 'Please answer this to continue.', optional: 'Optional', skip: 'Skip for now', upload: 'Add a photo', replace: 'Replace', remove: 'Remove',
    stepOf: 'Step {n} of {m}', phase: 'Part {n}', review: 'Review', edit: 'Edit', notAnswered: 'Not answered', resume: 'Welcome back! You are on step {n}.', photoOffline: 'Photos need internet. You can add them later.',
    tooShort: 'Please write at least {n} characters.', badMobile: 'Enter an 11-digit mobile number that starts with 09.', badNumber: 'Enter a number.', minVal: 'The lowest is {n}.', maxVal: 'The highest is {n}.',
    lang: 'Language', done: 'Done', previewTitle: 'What travellers will see', close: 'Close', choose: 'Choose one', chooseMany: 'Choose all that apply',
    submitted: 'Sent! We will check it and let you know.', minPhotos: 'Add at least {n} photos.', perNight: 'per night', guests: 'guests', submitFail: 'Not sent yet. Check your connection and try again.'
  },
  fil: {
    next: 'Susunod', back: 'Bumalik', saveExit: 'I-save at lumabas', saved: 'Naka-save', saving: 'Sine-save…', savedDevice: 'Naka-save sa phone na ito. Isi-sync ito kapag may internet na.', offline: 'Walang internet',
    preview: 'Silipin', submit: 'Ipasa', required: 'Pakisagutan ito para makapagpatuloy.', optional: 'Opsyonal', skip: 'Laktawan muna', upload: 'Magdagdag ng larawan', replace: 'Palitan', remove: 'Alisin',
    stepOf: 'Hakbang {n} sa {m}', phase: 'Bahagi {n}', review: 'Suriin', edit: 'Baguhin', notAnswered: 'Wala pang sagot', resume: 'Welcome back! Nasa hakbang {n} ka.', photoOffline: 'Kailangan ng internet para sa mga larawan. Puwede mo itong idagdag mamaya.',
    tooShort: 'Pakisulat ng hindi bababa sa {n} na letra.', badMobile: 'Ilagay ang 11-digit na mobile number na nagsisimula sa 09.', badNumber: 'Maglagay ng numero.', minVal: 'Ang pinakamababa ay {n}.', maxVal: 'Ang pinakamataas ay {n}.',
    lang: 'Wika', done: 'Tapos', previewTitle: 'Ito ang makikita ng mga biyahero', close: 'Isara', choose: 'Pumili ng isa', chooseMany: 'Piliin lahat ng angkop',
    submitted: 'Naipasa na! Susuriin namin ito at sasabihan ka namin.', minPhotos: 'Magdagdag ng hindi bababa sa {n} na larawan.', perNight: 'bawat gabi', guests: 'bisita', submitFail: 'Hindi pa naipasa. Tingnan ang internet mo at subukan ulit.'
  }
};
let LANG = (() => { try { return localStorage.getItem('tr_lang') === 'fil' ? 'fil' : 'en'; } catch (e) { return 'en'; } })();
function setLang(l) { LANG = l === 'fil' ? 'fil' : 'en'; try { localStorage.setItem('tr_lang', LANG); } catch (e) { } }
function t(k, v) { let s = (I18N[LANG] && I18N[LANG][k]) || I18N.en[k] || k; if (v) Object.keys(v).forEach(x => { s = s.split('{' + x + '}').join(v[x]); }); return s; }
function tx(o, v) { let s = o == null ? '' : typeof o === 'string' ? o : (o[LANG] || o.en || ''); if (v) Object.keys(v).forEach(x => { s = s.split('{' + x + '}').join(v[x]); }); return s; }
