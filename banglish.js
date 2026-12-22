// বাংলা অক্ষর → Banglish। bangla-banglish অ্যাপ থেকে আনা, নিয়ম একই।
const IV={'অ':'o','আ':'a','ই':'i','ঈ':'i','উ':'u','ঊ':'u','ঋ':'ri','এ':'e','ঐ':'oi','ও':'o','ঔ':'ou'};
const VS={'া':'a','ি':'i','ী':'i','ু':'u','ূ':'u','ৃ':'ri','ে':'e','ৈ':'oi','ো':'o','ৌ':'ou'};
const C={'ক':'k','খ':'kh','গ':'g','ঘ':'gh','ঙ':'ng','চ':'ch','ছ':'chh','জ':'j','ঝ':'jh','ঞ':'n','ট':'t','ঠ':'th','ড':'d','ঢ':'dh','ণ':'n','ত':'t','থ':'th','দ':'d','ধ':'dh','ন':'n','প':'p','ফ':'f','ব':'b','ভ':'bh','ম':'m','য':'j','র':'r','ল':'l','শ':'sh','ষ':'sh','স':'s','হ':'h','ড়':'r','ঢ়':'rh','য়':'y','ৎ':'t'};
const NUKTA={'ড':'r','ঢ':'rh','য':'y'};
const MISC={'ং':'ng','ঃ':'h','ঁ':'','।':'.'};
const DIG='০১২৩৪৫৬৭৮৯';
const isB=ch=>ch&&ch>='\u0980'&&ch<='\u09FF';
function toBanglish(s){
  let out='',yf=false; // yf: আগের ব্যঞ্জনের পরে য-ফলা এলে য=y
  for(let i=0;i<s.length;i++){
    let ch=s[i];
    if(DIG.includes(ch)){out+=DIG.indexOf(ch);continue}
    if(IV[ch]!==undefined){out+=IV[ch];continue}
    if(MISC[ch]!==undefined){out+=MISC[ch];continue}
    if(C[ch]!==undefined){
      let r=(yf&&ch==='য')?'y':C[ch];yf=false;
      if(s[i+1]==='\u09BC'&&NUKTA[ch]){r=NUKTA[ch];i++}
      const n=s[i+1];
      if(n==='্'){out+=r;i++;yf=s[i+1]==='য'}
      else if(VS[n]!==undefined){out+=r+VS[n];i++}
      else if(!isB(n)||n==='ং'||n==='ঃ'||n==='ঁ'){out+=r+(n&&isB(n)?'o':'')}
      else out+=r+'o';
      continue;
    }
    out+=ch;
  }
  return out;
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
// বড় তালিকা (words.js, ৪৮০ KB) শুধু ভয়েস ট্যাব খুললে নামে
async function loadWords(){await import('./words.js');addWords(window.WORDS);addWords(BUILTIN)}
function lookup(d,k){
  if(d(k))return d(k);
  for(const s of SUF)if(k.endsWith(s)&&d(k.slice(0,-s.length)))return d(k.slice(0,-s.length))+'-'+(SUFEN[s]||toBanglish(s));
  return null;
}
// বাংলা লেখা → Banglish; ২-৩ শব্দের জোড়া (ওপেন এআই) আগে মেলাই
function convert(text){
  const U={};for(const k in own)U[skel(k)]=own[k];
  const d=k=>{k=skel(k);return U[k]||BASE[k]},w=text.split(/\s+/).filter(Boolean),out=[];let i=0;
  while(i<w.length){
    let hit=false;
    for(let L=Math.min(3,w.length-i);L>=1&&!hit;L--){
      const en=lookup(d,w.slice(i,i+L).map(norm).join(' '));
      if(en){out.push(en);i+=L;hit=true}
    }
    if(!hit){out.push(toBanglish(w[i]));i++}
  }
  return out.join(' ');
}

export { toBanglish, convert, norm, setOwnWords, loadWords };
