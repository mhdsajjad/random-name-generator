// ===== সিরিজ, ব্যান্ড আর গানের তালিকা =====
// প্রতিটা নাম দুই রূপে হাতে লেখা: [English অক্ষরে, বাংলা অক্ষরে]
// গানে সাথে শিল্পীও থাকে: [গান EN, গান বাংলা, শিল্পী EN, শিল্পী বাংলা]
// সাজানো: জনরা → bangla / english (জিনিসটা কোন ভাষার)

// h = জনরার নিজের রং (hue, ০ থেকে ৩৬০)
const GENRES = {
  series: {
    crime: { bn: "ক্রাইম ও থ্রিলার", en: "Crime & thriller", h: 250 },
    comedy: { bn: "কমেডি", en: "Comedy", h: 85 },
    drama: { bn: "ড্রামা", en: "Drama", h: 195 },
    romance: { bn: "রোমান্স", en: "Romance", h: 5 },
    horror: { bn: "হরর", en: "Horror", h: 305 },
    fantasy: { bn: "ফ্যান্টাসি ও সাই-ফাই", en: "Fantasy & sci-fi", h: 280 },
    animation: { bn: "অ্যানিমেশন", en: "Animation", h: 150 },
  },
  music: {
    rock: { bn: "রক", en: "Rock", h: 30 },
    metal: { bn: "মেটাল", en: "Metal", h: 265 },
    indie: { bn: "ইন্ডি ও অল্টারনেটিভ", en: "Indie & alternative", h: 215 },
    pop: { bn: "পপ", en: "Pop", h: 350 },
    folk: { bn: "ফোক", en: "Folk", h: 140 },
    hiphop: { bn: "হিপ-হপ", en: "Hip-hop", h: 75 },
  },
};

const SERIES = {
  crime: {
    bangla: [
      ["Taqdeer", "তাকদীর"], ["Mohanagar", "মহানগর"], ["Karagar", "কারাগার"],
      ["Kaiser", "কাইজার"], ["Morichika", "মরীচিকা"], ["Syndicate", "সিন্ডিকেট"],
      ["Myself Allen Swapan", "মাইশেলফ অ্যালেন স্বপন"], ["Guti", "গুটি"],
      ["Byomkesh", "ব্যোমকেশ"], ["Eken Babu", "একেন বাবু"], ["Feluda Pherot", "ফেলুদা ফেরত"],
    ],
    english: [
      ["Breaking Bad", "ব্রেকিং ব্যাড"], ["Better Call Saul", "বেটার কল সল"], ["Sherlock", "শার্লক"],
      ["Peaky Blinders", "পিকি ব্লাইন্ডার্স"], ["True Detective", "ট্রু ডিটেকটিভ"], ["Narcos", "নার্কোস"],
      ["Mindhunter", "মাইন্ডহান্টার"], ["Dexter", "ডেক্সটার"], ["Prison Break", "প্রিজন ব্রেক"],
      ["Ozark", "ওজার্ক"], ["Fargo", "ফার্গো"], ["The Wire", "দ্য ওয়্যার"], ["Mr. Robot", "মিস্টার রোবট"],
    ],
  },
  comedy: {
    bangla: [
      ["Bohubrihi", "বহুব্রীহি"], ["Aaj Robibar", "আজ রবিবার"], ["Bachelor Point", "ব্যাচেলর পয়েন্ট"],
      ["Harkipte", "হাড়কিপটে"], ["Sakin Sarisuri", "সাকিন সারিসুরি"], ["Houseful", "হাউসফুল"],
      ["Family Crisis", "ফ্যামিলি ক্রাইসিস"], ["Bhober Haat", "ভবের হাট"], ["Ronger Manush", "রঙের মানুষ"],
    ],
    english: [
      ["Friends", "ফ্রেন্ডস"], ["The Office", "দ্য অফিস"], ["Brooklyn Nine-Nine", "ব্রুকলিন নাইন-নাইন"],
      ["The Big Bang Theory", "দ্য বিগ ব্যাং থিওরি"], ["How I Met Your Mother", "হাউ আই মেট ইয়োর মাদার"],
      ["Modern Family", "মডার্ন ফ্যামিলি"], ["Seinfeld", "সাইনফেল্ড"], ["Ted Lasso", "টেড ল্যাসো"],
      ["Parks and Recreation", "পার্কস অ্যান্ড রিক্রিয়েশন"], ["Community", "কমিউনিটি"],
      ["The Good Place", "দ্য গুড প্লেস"], ["Mr. Bean", "মিস্টার বিন"], ["Young Sheldon", "ইয়াং শেলডন"],
    ],
  },
  drama: {
    bangla: [
      ["Kothao Keu Nei", "কোথাও কেউ নেই"], ["Ei Shob Din Ratri", "এইসব দিনরাত্রি"], ["Ayomoy", "অয়োময়"],
      ["Nokkhotrer Raat", "নক্ষত্রের রাত"], ["Songsoptok", "সংশপ্তক"], ["Ekannoborti", "৫১বর্তী"],
      ["Sabrina", "সাবরিনা"], ["Sreemoyee", "শ্রীময়ী"],
    ],
    english: [
      ["Succession", "সাকসেশন"], ["Mad Men", "ম্যাড মেন"], ["The Crown", "দ্য ক্রাউন"], ["Suits", "স্যুটস"],
      ["House", "হাউস"], ["Grey's Anatomy", "গ্রেস অ্যানাটমি"], ["The Sopranos", "দ্য সোপ্রানোস"],
      ["Downton Abbey", "ডাউনটন অ্যাবি"], ["The Bear", "দ্য বেয়ার"], ["Euphoria", "ইউফোরিয়া"],
      ["This Is Us", "দিস ইজ আস"], ["The Queen's Gambit", "দ্য কুইন্স গ্যাম্বিট"], ["Yellowstone", "ইয়েলোস্টোন"],
    ],
  },
  romance: {
    bangla: [
      ["Mithai", "মিঠাই"], ["Bojhena Se Bojhena", "বোঝে না সে বোঝে না"], ["Gaaner Oparey", "গানের ওপারে"],
      ["Mon Phagun", "মন ফাগুন"], ["Khorkuto", "খড়কুটো"], ["Anurager Chhowa", "অনুরাগের ছোঁয়া"],
    ],
    english: [
      ["Bridgerton", "ব্রিজারটন"], ["Normal People", "নরমাল পিপল"], ["Outlander", "আউটল্যান্ডার"],
      ["Emily in Paris", "এমিলি ইন প্যারিস"], ["Nobody Wants This", "নোবডি ওয়ান্টস দিস"],
      ["The Summer I Turned Pretty", "দ্য সামার আই টার্নড প্রিটি"], ["One Day", "ওয়ান ডে"],
      ["Gossip Girl", "গসিপ গার্ল"], ["Virgin River", "ভার্জিন রিভার"], ["XO, Kitty", "এক্সও, কিটি"],
    ],
  },
  horror: {
    bangla: [
      ["Pett Kata Shaw", "পেট কাটা ষ"], ["Adhunik Bangla Hotel", "আধুনিক বাংলা হোটেল"],
      ["Taranath Tantrik", "তারানাথ তান্ত্রিক"], ["Parnashavarir Shaap", "পর্ণশবরীর শাপ"],
      ["Nikosh Chhaya", "নিকষছায়া"],
    ],
    english: [
      ["Stranger Things", "স্ট্রেঞ্জার থিংস"], ["The Walking Dead", "দ্য ওয়াকিং ডেড"],
      ["American Horror Story", "আমেরিকান হরর স্টোরি"], ["The Haunting of Hill House", "দ্য হন্টিং অফ হিল হাউস"],
      ["Midnight Mass", "মিডনাইট ম্যাস"], ["Wednesday", "ওয়েন্সডে"], ["Supernatural", "সুপারন্যাচারাল"],
      ["Penny Dreadful", "পেনি ড্রেডফুল"], ["Bates Motel", "বেটস মোটেল"],
      ["The Fall of the House of Usher", "দ্য ফল অফ দ্য হাউস অফ আশার"],
    ],
  },
  fantasy: {
    bangla: [
      ["Kiranmala", "কিরণমালা"], ["Saat Bhai Champa", "সাত ভাই চম্পা"], ["Bhutu", "ভুতু"],
    ],
    english: [
      ["Game of Thrones", "গেম অফ থ্রোনস"], ["House of the Dragon", "হাউস অফ দ্য ড্রাগন"],
      ["The Witcher", "দ্য উইচার"], ["The Mandalorian", "দ্য ম্যান্ডালোরিয়ান"], ["Black Mirror", "ব্ল্যাক মিরর"],
      ["Westworld", "ওয়েস্টওয়ার্ল্ড"], ["Doctor Who", "ডক্টর হু"], ["The Last of Us", "দ্য লাস্ট অফ আস"],
      ["Severance", "সেভারেন্স"], ["Lost", "লস্ট"], ["The Boys", "দ্য বয়েজ"], ["Loki", "লোকি"],
      ["The Expanse", "দ্য এক্সপ্যান্স"], ["Shadow and Bone", "শ্যাডো অ্যান্ড বোন"],
    ],
  },
  animation: {
    bangla: [
      ["Meena", "মীনা"], ["Gopal Bhar", "গোপাল ভাঁড়"], ["Nonte Phonte", "নন্টে ফন্টে"],
      ["Thakurmar Jhuli", "ঠাকুরমার ঝুলি"],
    ],
    english: [
      ["Avatar: The Last Airbender", "অ্যাভাটার: দ্য লাস্ট এয়ারবেন্ডার"], ["Rick and Morty", "রিক অ্যান্ড মর্টি"],
      ["The Simpsons", "দ্য সিম্পসনস"], ["Arcane", "আর্কেইন"], ["BoJack Horseman", "বোজ্যাক হর্সম্যান"],
      ["SpongeBob SquarePants", "স্পঞ্জবব স্কয়ারপ্যান্টস"], ["South Park", "সাউথ পার্ক"], ["Family Guy", "ফ্যামিলি গাই"],
      ["Adventure Time", "অ্যাডভেঞ্চার টাইম"], ["Gravity Falls", "গ্র্যাভিটি ফলস"], ["Invincible", "ইনভিন্সিবল"],
      ["Ben 10", "বেন টেন"], ["Phineas and Ferb", "ফিনিয়াস অ্যান্ড ফার্ব"],
    ],
  },
};

const BANDS = {
  rock: {
    bangla: [
      ["Shironamhin", "শিরোনামহীন"], ["LRB", "এলআরবি"], ["Nagar Baul", "নগর বাউল"], ["Black", "ব্ল্যাক"],
      ["Aurthohin", "অর্থহীন"], ["Fossils", "ফসিলস"], ["Arbovirus", "আরবোভাইরাস"], ["Ashes", "অ্যাশেজ"], ["Cactus", "ক্যাকটাস"],
    ],
    english: [
      ["Linkin Park", "লিংকিন পার্ক"], ["Coldplay", "কোল্ডপ্লে"], ["Queen", "কুইন"], ["Pink Floyd", "পিংক ফ্লয়েড"],
      ["Led Zeppelin", "লেড জেপেলিন"], ["Nirvana", "নির্ভানা"], ["Oasis", "ওয়েসিস"], ["Green Day", "গ্রিন ডে"],
      ["Eagles", "ঈগলস"], ["The Beatles", "দ্য বিটলস"], ["U2", "ইউ টু"], ["Foo Fighters", "ফু ফাইটার্স"],
    ],
  },
  metal: {
    bangla: [
      ["Artcell", "আর্টসেল"], ["Warfaze", "ওয়ারফেইজ"], ["Cryptic Fate", "ক্রিপটিক ফেইট"],
      ["Mechanix", "মেকানিক্স"], ["Powersurge", "পাওয়ারসার্জ"],
    ],
    english: [
      ["Metallica", "মেটালিকা"], ["Iron Maiden", "আয়রন মেইডেন"], ["Black Sabbath", "ব্ল্যাক সাবাথ"],
      ["System of a Down", "সিস্টেম অফ আ ডাউন"], ["Slipknot", "স্লিপনট"], ["Megadeth", "মেগাডেথ"],
      ["Pantera", "প্যানটেরা"], ["Slayer", "স্লেয়ার"], ["Dream Theater", "ড্রিম থিয়েটার"], ["Judas Priest", "জুডাস প্রিস্ট"],
    ],
  },
  indie: {
    bangla: [
      ["Meghdol", "মেঘদল"], ["Nemesis", "নেমেসিস"], ["Sonar Bangla Circus", "সোনার বাংলা সার্কাস"],
      ["Indalo", "ইন্দালো"], ["Karnival", "কার্নিভাল"], ["Moheener Ghoraguli", "মহীনের ঘোড়াগুলি"],
    ],
    english: [
      ["Arctic Monkeys", "আর্কটিক মাংকিজ"], ["The Neighbourhood", "দ্য নেইবারহুড"],
      ["Cigarettes After Sex", "সিগারেটস আফটার সেক্স"], ["The 1975", "দ্য নাইনটিন সেভেনটি ফাইভ"],
      ["Tame Impala", "টেম ইমপালা"], ["TV Girl", "টিভি গার্ল"], ["Wallows", "ওয়ালোজ"],
      ["Twenty One Pilots", "টোয়েন্টি ওয়ান পাইলটস"], ["Radiohead", "রেডিওহেড"], ["The Strokes", "দ্য স্ট্রোকস"],
      ["Beach House", "বিচ হাউস"], ["Glass Animals", "গ্লাস অ্যানিমেলস"], ["The Killers", "দ্য কিলার্স"],
    ],
  },
  pop: {
    bangla: [
      ["Miles", "মাইলস"], ["Souls", "সোলস"], ["Feedback", "ফিডব্যাক"], ["Renaissance", "রেনেসাঁ"],
      ["Shunno", "শূন্য"], ["Chandrabindoo", "চন্দ্রবিন্দু"],
    ],
    english: [
      ["ABBA", "আবা"], ["Maroon 5", "মেরুন ফাইভ"], ["One Direction", "ওয়ান ডিরেকশন"],
      ["OneRepublic", "ওয়ানরিপাবলিক"], ["Backstreet Boys", "ব্যাকস্ট্রিট বয়েজ"], ["Bee Gees", "বি জিস"],
      ["Jonas Brothers", "জোনাস ব্রাদার্স"], ["Spice Girls", "স্পাইস গার্লস"], ["Westlife", "ওয়েস্টলাইফ"],
    ],
  },
  folk: {
    bangla: [
      ["Joler Gaan", "জলের গান"], ["Lalon", "লালন"], ["Bangla", "বাংলা"], ["Chirkutt", "চিরকুট"],
      ["Bhoomi", "ভূমি"], ["Dohar", "দোহার"],
    ],
    english: [
      ["The Lumineers", "দ্য লুমিনিয়ার্স"], ["Mumford & Sons", "মামফোর্ড অ্যান্ড সন্স"], ["Fleet Foxes", "ফ্লিট ফক্সেস"],
      ["Simon & Garfunkel", "সাইমন অ্যান্ড গারফাঙ্কেল"], ["Bon Iver", "বোন ইভেয়ার"],
      ["Of Monsters and Men", "অফ মনস্টার্স অ্যান্ড মেন"], ["The Paper Kites", "দ্য পেপার কাইটস"],
      ["The Head and the Heart", "দ্য হেড অ্যান্ড দ্য হার্ট"],
    ],
  },
  hiphop: {
    bangla: [
      ["Stoic Bliss", "স্টোয়িক ব্লিস"], ["Deshi MCs", "দেশি এমসিজ"], ["Jalali Set", "জালালি সেট"],
      ["Uptown Lokolz", "আপটাউন লোকলজ"],
    ],
    english: [
      ["Wu-Tang Clan", "উ-ট্যাং ক্ল্যান"], ["Outkast", "আউটকাস্ট"], ["Run-DMC", "রান-ডিএমসি"], ["N.W.A", "এনডব্লিউএ"],
      ["Public Enemy", "পাবলিক এনিমি"], ["A Tribe Called Quest", "আ ট্রাইব কলড কোয়েস্ট"], ["Cypress Hill", "সাইপ্রেস হিল"],
      ["The Roots", "দ্য রুটস"], ["Beastie Boys", "বিস্টি বয়েজ"], ["Migos", "মিগোস"],
    ],
  },
};

const SONGS = {
  rock: {
    bangla: [
      ["Hasimukh", "হাসিমুখ", "Shironamhin", "শিরোনামহীন"],
      ["Bondho Janala", "বন্ধ জানালা", "Shironamhin", "শিরোনামহীন"],
      ["Cholo Bodle Jai", "চলো বদলে যাই", "LRB", "এলআরবি"],
      ["Taray Taray", "তারায় তারায়", "Nagar Baul", "নগর বাউল"],
      ["Odbhut Shei Cheleti", "অদ্ভুত সেই ছেলেটি", "Aurthohin", "অর্থহীন"],
      ["Chaite Paro", "চাইতে পারো", "Aurthohin", "অর্থহীন"],
      ["Ekla Ghor", "একলা ঘর", "Fossils", "ফসিলস"],
      ["Haspatale", "হাসপাতালে", "Fossils", "ফসিলস"],
    ],
    english: [
      ["Bohemian Rhapsody", "বোহেমিয়ান র‍্যাপসোডি", "Queen", "কুইন"],
      ["Hotel California", "হোটেল ক্যালিফোর্নিয়া", "Eagles", "ঈগলস"],
      ["Numb", "নাম্ব", "Linkin Park", "লিংকিন পার্ক"],
      ["In the End", "ইন দি এন্ড", "Linkin Park", "লিংকিন পার্ক"],
      ["Yellow", "ইয়েলো", "Coldplay", "কোল্ডপ্লে"],
      ["Smells Like Teen Spirit", "স্মেলস লাইক টিন স্পিরিট", "Nirvana", "নির্ভানা"],
      ["Wonderwall", "ওয়ান্ডারওয়াল", "Oasis", "ওয়েসিস"],
      ["Zombie", "জম্বি", "The Cranberries", "দ্য ক্র্যানবেরিজ"],
      ["Boulevard of Broken Dreams", "বুলেভার্ড অফ ব্রোকেন ড্রিমস", "Green Day", "গ্রিন ডে"],
      ["Stairway to Heaven", "স্টেয়ারওয়ে টু হেভেন", "Led Zeppelin", "লেড জেপেলিন"],
    ],
  },
  metal: {
    bangla: [
      ["Dukkho Bilash", "দুঃখ বিলাস", "Artcell", "আর্টসেল"],
      ["Oniket Prantor", "অনিকেত প্রান্তর", "Artcell", "আর্টসেল"],
      ["Dhushor Shomoy", "ধূসর সময়", "Artcell", "আর্টসেল"],
      ["Poth Chola", "পথচলা", "Artcell", "আর্টসেল"],
      ["Obak Bhalobasha", "অবাক ভালোবাসা", "Warfaze", "ওয়ারফেইজ"],
      ["Purnota", "পূর্ণতা", "Warfaze", "ওয়ারফেইজ"],
      ["Boshe Achi", "বসে আছি", "Warfaze", "ওয়ারফেইজ"],
    ],
    english: [
      ["Enter Sandman", "এন্টার স্যান্ডম্যান", "Metallica", "মেটালিকা"],
      ["Nothing Else Matters", "নাথিং এলস ম্যাটার্স", "Metallica", "মেটালিকা"],
      ["Master of Puppets", "মাস্টার অফ পাপেটস", "Metallica", "মেটালিকা"],
      ["Paranoid", "প্যারানয়েড", "Black Sabbath", "ব্ল্যাক সাবাথ"],
      ["Iron Man", "আয়রন ম্যান", "Black Sabbath", "ব্ল্যাক সাবাথ"],
      ["Chop Suey!", "চপ সুই!", "System of a Down", "সিস্টেম অফ আ ডাউন"],
      ["Toxicity", "টক্সিসিটি", "System of a Down", "সিস্টেম অফ আ ডাউন"],
      ["Duality", "ডুয়ালিটি", "Slipknot", "স্লিপনট"],
      ["Fear of the Dark", "ফিয়ার অফ দ্য ডার্ক", "Iron Maiden", "আয়রন মেইডেন"],
      ["Crazy Train", "ক্রেজি ট্রেন", "Ozzy Osbourne", "অজি অসবোর্ন"],
    ],
  },
  indie: {
    bangla: [
      ["Esho Amar Shohore", "এসো আমার শহরে", "Meghdol", "মেঘদল"],
      ["Kobe", "কবে", "Nemesis", "নেমেসিস"],
      ["Bir", "বীর", "Nemesis", "নেমেসিস"],
      ["Hyena Express", "হায়েনা এক্সপ্রেস", "Sonar Bangla Circus", "সোনার বাংলা সার্কাস"],
      ["Epitaph", "এপিটাফ", "Sonar Bangla Circus", "সোনার বাংলা সার্কাস"],
      ["Tomay Dilam", "তোমায় দিলাম", "Moheener Ghoraguli", "মহীনের ঘোড়াগুলি"],
      ["Ghore Pherar Gaan", "ঘরে ফেরার গান", "Moheener Ghoraguli", "মহীনের ঘোড়াগুলি"],
    ],
    english: [
      ["Do I Wanna Know?", "ডু আই ওয়ানা নো?", "Arctic Monkeys", "আর্কটিক মাংকিজ"],
      ["505", "ফাইভ ও ফাইভ", "Arctic Monkeys", "আর্কটিক মাংকিজ"],
      ["Sweater Weather", "সোয়েটার ওয়েদার", "The Neighbourhood", "দ্য নেইবারহুড"],
      ["Apocalypse", "অ্যাপোক্যালিপ্স", "Cigarettes After Sex", "সিগারেটস আফটার সেক্স"],
      ["The Less I Know the Better", "দ্য লেস আই নো দ্য বেটার", "Tame Impala", "টেম ইমপালা"],
      ["Somebody Else", "সামবডি এলস", "The 1975", "দ্য নাইনটিন সেভেনটি ফাইভ"],
      ["Lovers Rock", "লাভার্স রক", "TV Girl", "টিভি গার্ল"],
      ["Are You Bored Yet?", "আর ইউ বোরড ইয়েট?", "Wallows", "ওয়ালোজ"],
      ["Stressed Out", "স্ট্রেসড আউট", "Twenty One Pilots", "টোয়েন্টি ওয়ান পাইলটস"],
      ["Heat Waves", "হিট ওয়েভস", "Glass Animals", "গ্লাস অ্যানিমেলস"],
      ["Mr. Brightside", "মিস্টার ব্রাইটসাইড", "The Killers", "দ্য কিলার্স"],
      ["Space Song", "স্পেস সং", "Beach House", "বিচ হাউস"],
      ["Creep", "ক্রিপ", "Radiohead", "রেডিওহেড"],
    ],
  },
  pop: {
    bangla: [
      ["Phiriye Dao", "ফিরিয়ে দাও", "Miles", "মাইলস"],
      ["Chand Tara Surjo Nou Tumi", "চাঁদ তারা সূর্য নও তুমি", "Miles", "মাইলস"],
      ["Mon Shudhu Mon Chuyechhe", "মন শুধু মন ছুঁয়েছে", "Souls", "সোলস"],
      ["Mela", "মেলা", "Feedback", "ফিডব্যাক"],
      ["Shoto Asha", "শত আশা", "Shunno", "শূন্য"],
      ["Din Gelo", "দিন গেল", "Habib Wahid", "হাবিব ওয়াহিদ"],
      ["Bhindeshi Tara", "ভিনদেশী তারা", "Chandrabindoo", "চন্দ্রবিন্দু"],
    ],
    english: [
      ["Blinding Lights", "ব্লাইন্ডিং লাইটস", "The Weeknd", "দ্য উইকেন্ড"],
      ["Shape of You", "শেপ অফ ইউ", "Ed Sheeran", "এড শিরান"],
      ["Someone Like You", "সামওয়ান লাইক ইউ", "Adele", "অ্যাডেল"],
      ["Billie Jean", "বিলি জিন", "Michael Jackson", "মাইকেল জ্যাকসন"],
      ["Levitating", "লেভিটেটিং", "Dua Lipa", "ডুয়া লিপা"],
      ["Bad Guy", "ব্যাড গাই", "Billie Eilish", "বিলি আইলিশ"],
      ["Love Story", "লাভ স্টোরি", "Taylor Swift", "টেইলর সুইফট"],
      ["As It Was", "অ্যাজ ইট ওয়াজ", "Harry Styles", "হ্যারি স্টাইলস"],
      ["Dancing Queen", "ড্যান্সিং কুইন", "ABBA", "আবা"],
      ["Sugar", "সুগার", "Maroon 5", "মেরুন ফাইভ"],
      ["Counting Stars", "কাউন্টিং স্টারস", "OneRepublic", "ওয়ানরিপাবলিক"],
    ],
  },
  folk: {
    bangla: [
      ["Bokul Phul", "বকুল ফুল", "Joler Gaan", "জলের গান"],
      ["Emon Jodi Hoto", "এমন যদি হতো", "Joler Gaan", "জলের গান"],
      ["Kanamachi", "কানামাছি", "Chirkutt", "চিরকুট"],
      ["Ahare Jibon", "আহারে জীবন", "Chirkutt", "চিরকুট"],
      ["Barandaye Roddur", "বারান্দায় রোদ্দুর", "Bhoomi", "ভূমি"],
      ["Hok Kolorob", "হোক কলরব", "Arnob", "অর্ণব"],
      ["Khachar Bhitor Ochin Pakhi", "খাঁচার ভিতর অচিন পাখি", "Lalon Shah", "লালন শাহ"],
      ["Milon Hobe Koto Dine", "মিলন হবে কত দিনে", "Lalon Shah", "লালন শাহ"],
    ],
    english: [
      ["Ho Hey", "হো হেই", "The Lumineers", "দ্য লুমিনিয়ার্স"],
      ["Riptide", "রিপটাইড", "Vance Joy", "ভ্যান্স জয়"],
      ["The Sound of Silence", "দ্য সাউন্ড অফ সাইলেন্স", "Simon & Garfunkel", "সাইমন অ্যান্ড গারফাঙ্কেল"],
      ["Blowin' in the Wind", "ব্লোয়িং ইন দ্য উইন্ড", "Bob Dylan", "বব ডিলান"],
      ["Let Her Go", "লেট হার গো", "Passenger", "প্যাসেঞ্জার"],
      ["Skinny Love", "স্কিনি লাভ", "Bon Iver", "বোন ইভেয়ার"],
      ["Little Talks", "লিটল টকস", "Of Monsters and Men", "অফ মনস্টার্স অ্যান্ড মেন"],
      ["Take Me Home, Country Roads", "টেক মি হোম, কান্ট্রি রোডস", "John Denver", "জন ডেনভার"],
      ["I Will Wait", "আই উইল ওয়েট", "Mumford & Sons", "মামফোর্ড অ্যান্ড সন্স"],
      ["Stick Season", "স্টিক সিজন", "Noah Kahan", "নোয়া কান"],
      ["Bloom", "ব্লুম", "The Paper Kites", "দ্য পেপার কাইটস"],
    ],
  },
  hiphop: {
    bangla: [
      ["Abar Jigay", "আবার জিগায়", "Stoic Bliss", "স্টোয়িক ব্লিস"],
      ["Kotha Ko", "কথা ক", "Shezan", "সেজান"],
      ["Awaaz Utha", "আওয়াজ উডা", "Hannan", "হান্নান"],
      ["Bebshar Poristhiti", "ব্যবসার পরিস্থিতি", "Aly Hasan", "আলী হাসান"],
    ],
    english: [
      ["Lose Yourself", "লুজ ইয়োরসেলফ", "Eminem", "এমিনেম"],
      ["HUMBLE.", "হাম্বল", "Kendrick Lamar", "কেনড্রিক লামার"],
      ["Not Like Us", "নট লাইক আস", "Kendrick Lamar", "কেনড্রিক লামার"],
      ["SICKO MODE", "সিকো মোড", "Travis Scott", "ট্র্যাভিস স্কট"],
      ["Juicy", "জুসি", "The Notorious B.I.G.", "দ্য নটোরিয়াস বি.আই.জি."],
      ["Still D.R.E.", "স্টিল ডি.আর.ই.", "Dr. Dre", "ড. ড্রে"],
      ["California Love", "ক্যালিফোর্নিয়া লাভ", "2Pac", "টুপাক"],
      ["Stronger", "স্ট্রংগার", "Kanye West", "কানিয়ে ওয়েস্ট"],
      ["Empire State of Mind", "এম্পায়ার স্টেট অফ মাইন্ড", "Jay-Z", "জে-জি"],
      ["Hey Ya!", "হেই ইয়া!", "Outkast", "আউটকাস্ট"],
      ["Gangsta's Paradise", "গ্যাংস্টাস প্যারাডাইস", "Coolio", "কুলিও"],
    ],
  },
};

// Node দিয়ে পরীক্ষার জন্য (ব্রাউজারে কিছু করে না)
if (typeof module !== "undefined") module.exports = { GENRES, SERIES, BANDS, SONGS };
