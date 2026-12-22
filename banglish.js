// বাংলা অক্ষর → Banglish। bangla-banglish অ্যাপ থেকে আনা, নিয়ম একই।
const V={'অ':'o','আ':'a','ই':'i','ঈ':'i','উ':'u','ঊ':'u','ঋ':'ri','এ':'e','ঐ':'oi','ও':'o','ঔ':'ou'};
const VS={'া':'a','ি':'i','ী':'i','ু':'u','ূ':'u','ৃ':'ri','ে':'e','ৈ':'oi','ো':'o','ৌ':'ou'};
const C={'ক':'k','খ':'kh','গ':'g','ঘ':'gh','ঙ':'ng','চ':'ch','ছ':'ch','জ':'j','ঝ':'jh','ঞ':'n','ট':'t','ঠ':'th','ড':'d','ঢ':'dh','ণ':'n','ত':'t','থ':'th','দ':'d','ধ':'dh','ন':'n','প':'p','ফ':'f','ব':'b','ভ':'bh','ম':'m','য':'j','র':'r','ল':'l','শ':'sh','ষ':'sh','স':'s','হ':'h','\u09DC':'r','\u09DD':'rh','\u09DF':'y'};
const MISC={'ং':'ng','ঃ':'h','ৎ':'t','ঁ':'','্':'','\u09BC':'','ৗ':'','।':'.'};
const DIG='০১২৩৪৫৬৭৮৯';
// ড়/ঢ়/য় দুইভাবে লেখা যায়; এক রকম করি
const clean=s=>s.normalize('NFC').replace(/ড\u09BC/g,'\u09DC').replace(/ঢ\u09BC/g,'\u09DD').replace(/য\u09BC/g,'\u09DF').replace(/[\u200C\u200D]/g,'');
const toBanglish=s=>clean(s).replace(/[\u0980-\u09FF।]+/g,oneWord);
// Documents/Banglish টুলের (banglish.cs) একই নিয়ম, তাই বলা আর লেখায় বানান এক হয়
function oneWord(w){
  let out='',vowel=false,silent=false,firstYa=false;
  for(let i=0;i<w.length;i++){
    const ch=w[i];
    if(DIG.includes(ch)){out+=DIG.indexOf(ch);continue}
    if((V[ch]??VS[ch])!==undefined){out+=V[ch]??VS[ch];vowel=true;continue}
    if(C[ch]===undefined){out+=MISC[ch]??ch;continue}
    const r=silent?'':C[ch],ya=silent&&firstYa,joined=w[i-1]==='্',n=w[i+1];
    silent=firstYa=false;
    if(n==='্'){
      const after=w[i+2];
      out+=r;
      if(after==='য'||after==='ব'){ // য-ফলা, ব-ফলা: সত্যি → sotti
        if(vowel)out+=r;
        else firstYa=after==='য';
        silent=true;
      }
      i++;
      continue;
    }
    if(VS[n]!==undefined){out+=r+VS[n];vowel=true;i++;continue}
    const last=/^[ঁ।]*$/.test(w.slice(i+1));
    // অনুচ্চারিত অ: শেষে বা পরের অক্ষরে স্বর থাকলে বাদ (করছি → korchi)
    const o=ya?'e':last?(joined||!vowel?'o':''):!vowel||joined?'o':C[n]!==undefined&&VS[w[i+2]]!==undefined?'':'o';
    out+=r+o;
    if(o)vowel=true;
  }
  return out.replace(/chch/g,'cch');
}

// ---------- ইংরেজি শব্দ ফিরিয়ে আনা ----------
// Chrome ইংরেজি শব্দ বাংলা অক্ষরে লেখে (ক্লড, আপডেট); এই তালিকা দেখে আসল ইংরেজি বসাই।
const BUILTIN={
'ক্লড':'Claude','ক্লাউড':'cloud','ওপেন এআই':'OpenAI','ওপেনএআই':'OpenAI','ওপেন এ আই':'OpenAI','চ্যাটজিপিটি':'ChatGPT','চ্যাট জিপিটি':'ChatGPT','জিপিটি':'GPT','এআই':'AI','এ আই':'AI','জেমিনি':'Gemini','গুগল':'Google',
'আপডেট':'update','আপগ্রেড':'upgrade','ডাউনলোড':'download','আপলোড':'upload','ইনস্টল':'install','ইন্সটল':'install','আনইনস্টল':'uninstall','সফটওয়্যার':'software','সফটওয়ার':'software','অ্যাপ':'app','এ্যাপ':'app','অ্যাপস':'apps','ওয়েবসাইট':'website','ওয়েব':'web','ফোন':'phone','মোবাইল':'mobile','কম্পিউটার':'computer','ল্যাপটপ':'laptop','পিসি':'PC','ইন্টারনেট':'internet','ওয়াইফাই':'WiFi','ওয়াই ফাই':'WiFi',
'ফেসবুক':'Facebook','ইউটিউব':'YouTube','হোয়াটসঅ্যাপ':'WhatsApp','হোয়াটসএপ':'WhatsApp','ইনস্টাগ্রাম':'Instagram','টেলিগ্রাম':'Telegram','গিটহাব':'GitHub','ক্রোম':'Chrome','ক্যানভা':'Canva','উইন্ডোজ':'Windows','এক্সপো':'Expo',
'মেসেজ':'message','ইমেইল':'email','ইমেল':'email','অফিস':'office','মিটিং':'meeting','প্রজেক্ট':'project','কোড':'code','কোডিং':'coding','ডিজাইন':'design','ভিডিও':'video','অডিও':'audio','ফাইল':'file','ফোল্ডার':'folder','পাসওয়ার্ড':'password','লগইন':'login','সেটিংস':'settings','সেটিং':'setting','অ্যাকাউন্ট':'account','একাউন্ট':'account',
'ফ্রি':'free','প্রিমিয়াম':'premium','সাবস্ক্রিপশন':'subscription','ডলার':'dollar','ওকে':'ok','হ্যালো':'hello','থ্যাঙ্ক ইউ':'thank you','প্লিজ':'please','সরি':'sorry','কপি':'copy','পেস্ট':'paste','টাইপ':'type','ডিলিট':'delete','সেভ':'save','রিস্টার্ট':'restart','ব্রাউজার':'browser','ফিচার':'feature','বাগ':'bug','সার্ভার':'server','ডেটা':'data','ডাটা':'data','মডেল':'model','প্রম্পট':'prompt','এজেন্ট':'agent','টোকেন':'token','পাইথন':'Python','জাভাস্ক্রিপ্ট':'JavaScript',
'এক্সপেরিয়েন্স':'experience','স্মুথ':'smooth','ভিজুয়ালাইজেশন':'visualization','রিরাইট':'rewrite','সেশন':'session','ভয়েস':'voice','টাইপিং':'typing','কিবোর্ড':'keyboard','মাইক':'mic','মাইক্রোফোন':'microphone','স্ক্রিন':'screen','অনলাইন':'online','অফলাইন':'offline','লাইভ':'live','লিংক':'link','সাইট':'site','পেজ':'page','বাটন':'button','ক্লিক':'click','ট্রাই':'try','চেক':'check','ফিক্স':'fix','টেস্ট':'test','রান':'run','স্টার্ট':'start','স্টপ':'stop','ফানি':'funny',
'ইউজ':'use','ইউজার':'user','ইউজড':'used','ভাইরাল':'viral','এডিট':'edit','শেয়ার':'share','লাইক':'like','কমেন্ট':'comment','রেডি':'ready','প্ল্যান':'plan','আইডিয়া':'idea','টাইম':'time','প্রবলেম':'problem','সলিউশন':'solution','ভার্সন':'version','পোস্ট':'post','ক্যাপশন':'caption','মার্কেটিং':'marketing','ডিজিটাল':'digital'};
const SUFEN={'ে':'e','ের':'er','র':'r','তে':'te','ও':'o','ই':'i'}; // একা স্বরচিহ্ন toBanglish-এ ভাঙা আসে, তাই হাতে দিলাম
const SUF=['গুলো','গুলি','টা','টি','কে','ের','তে','র','ে','ও','ই']; // ক্লডকে → Claude-ke
const norm=w=>w.normalize('NFC').replace(/[।,?!.]+$/,'');
// চাবি ধ্বনি-অনুযায়ী মেলাই: ব্যাটারী/ব্যাটারি একই ধরা পড়ে
const skel=s=>s.normalize('NFC').replace(/ী/g,'ি').replace(/ূ/g,'ু').replace(/ণ/g,'ন').replace(/[শষ]/g,'স').replace(/ৎ/g,'ত');
const BASE=Object.create(null);
const addWords=src=>{for(const k in src)BASE[skel(k)]=src[k]};
addWords(BUILTIN);
let own={}; // নিজের শেখানো শব্দ, সবার আগে
const setOwnWords=o=>{own=o};
// নিজের বানান: বাংলা → Banglish (PAIRS), শব্দের শেষ (ENDINGS), ভুল → ঠিক (FIXES); spell-words.js থেকে
let pairs=new Map(),endings=new Map(),fixes=new Map(),english=new Set(),verbs=new Set();
const toMap=text=>new Map(text.split('\n').map(l=>l.split('=')).map(([k,v])=>[clean(k),v]));
// বড় তালিকা দুইটা (৬০০ KB) শুধু বাংলিশ ট্যাব খুললে নামে
async function loadWords(){
  const [L]=await Promise.all([import('./spell-words.js'),import('./words.js')]);
  addWords(window.WORDS);addWords(BUILTIN);
  pairs=toMap(L.PAIRS);endings=toMap(L.ENDINGS);fixes=toMap(L.FIXES);
  fixes.delete('ace'); // আসল ইংরেজি শব্দ
  english=new Set((L.ENGLISH+' '+L.EXTRA).toLowerCase().split(' '));
  verbs=new Set(L.VERBS.split(' ').filter(w=>!english.has(w)));
}
// ভুল বানান → নিজের পছন্দের বানান (kemon → kmon); শুধু জানা ভুলগুলো, আন্দাজে কিছু না
const tidy=text=>text.replace(/[A-Za-z']+/g,w=>{
  const r=fixes.get(w.toLowerCase());
  return !r||r.toLowerCase()===w.toLowerCase()?w:/^[A-Z]/.test(w)?r[0].toUpperCase()+r.slice(1):r;
});
function lookup(d,k,end=s=>SUFEN[s]||toBanglish(s)){
  if(d(k))return d(k);
  for(const s of SUF)if(k.endsWith(s)&&d(k.slice(0,-s.length)))return d(k.slice(0,-s.length))+'-'+end(s);
  return null;
}
const base=k=>BASE[skel(k)];
function mine(k){ // নিজের তালিকা; শেষ জুড়েও: বন্ধুরা → bondhura
  k=clean(k);
  if(pairs.has(k))return pairs.get(k);
  for(let i=k.length-1;i>0;i--){
    const stem=k.slice(0,i),end=endings.get(k.slice(i));
    if(end&&pairs.has(stem)&&!base(stem))return pairs.get(stem)+end;
  }
}
// ১-৩ শব্দের দল ধরে find(কথা, কয় শব্দ) খোঁজে, না পেলে rest(শব্দ); শেষের দাঁড়ি-কমা থাকে
function each(text,find,rest,dot){
  const w=text.split(/\s+/).filter(Boolean),out=[];
  for(let i=0;i<w.length;){
    let L=Math.min(3,w.length-i),hit;
    for(;L>=1;L--)if(hit=find(w.slice(i,i+L).map(norm).join(' '),L))break;
    if(hit){out.push(hit+(w[i+L-1].match(/[।,?!.]+$/)?.[0]??'').replaceAll('।',dot));i+=L}
    else out.push(rest(w[i++]));
  }
  return out.join(' ');
}
function ownWords(){
  const U={};for(const k in own)U[skel(k)]=own[k];
  return k=>U[skel(k)];
}
// বাংলা লেখা → Banglish; ২-৩ শব্দের জোড়া (ওপেন এআই) আগে মেলাই
function convert(text){
  const u=ownWords();
  return each(text,(k,L)=>lookup(u,k)||(L===1&&mine(k))||tidy(lookup(base,k)??''),w=>tidy(toBanglish(w)),'.');
}
// বাংলা লেখা বাংলাতেই থাকে, শুধু ইংরেজি শব্দগুলো ইংরেজি হরফে: অ্যাপটা আপডেট করছি → app-টা update করছি
const BNEND={'ে':'এ','ের':'এর','র':'এর'};
const PLACE=/^(Bangladesh|Dhaka|Chittagong|Chattogram|Sylhet|Khulna|Rajshahi|Barishal|Rangpur|Mymensingh|Comilla|Cumilla)$/;
function toBangla(text){
  const u=ownWords(),real=v=>v&&!PLACE.test(v)&&!v.split(' ').some(w=>verbs.has(w))?v:null;
  const mineEn=k=>{const v=u(k);return v&&(/[A-Z]/.test(v)||english.has(v))?v:null};
  return each(text,k=>lookup(mineEn,k,s=>BNEND[s]||s)||lookup(k=>real(base(k)),k,s=>BNEND[s]||s),w=>w,'।');
}

export { toBanglish, convert, toBangla, tidy, norm, setOwnWords, loadWords };
