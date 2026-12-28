import type { Lang } from "@/data/projects";

export interface CompanyService {
  title: string;
  description: string;
}

export interface CompanyContent {
  home: {
    eyebrow: string;
    title: string;
    body: string;
    experience: string;
    experienceLabel: string;
    cta: string;
    secondary: string;
  };
  hero: {
    eyebrow: string;
    title: string;
    body: string;
  };
  overview: {
    eyebrow: string;
    title: string;
    paragraphs: string[];
    stat: string;
    statLabel: string;
    landmarkTitle: string;
    landmarkBody: string;
  };
  goals: {
    eyebrow: string;
    title: string;
    body: string;
    items: CompanyService[];
  };
  values: {
    eyebrow: string;
    title: string;
    body: string;
    items: CompanyService[];
  };
  services: {
    eyebrow: string;
    title: string;
    body: string;
    items: CompanyService[];
  };
  legacy: {
    eyebrow: string;
    title: string;
    body: string;
    points: string[];
  };
  vision: {
    eyebrow: string;
    title: string;
    body: string;
  };
  cta: {
    title: string;
    body: string;
    primary: string;
    secondary: string;
  };
}

const en: CompanyContent = {
  home: {
    eyebrow: "About Kabul Plaza",
    title: "A legacy of trust, built into every address",
    body: "For more than 15 years, Kabul Plaza has brought together thoughtful development, quality construction, and transparent management. We create residential, commercial, and office destinations designed to hold their value and serve their communities.",
    experience: "15+",
    experienceLabel: "Years in Afghan real estate and construction",
    cta: "Discover our story",
    secondary: "Explore our services",
  },
  hero: {
    eyebrow: "Our company",
    title: "Built on trust. Designed for lasting value.",
    body: "Kabul Plaza Construction & Development is a Kabul-rooted real estate and construction company. Our experience, professional discipline, and long-term perspective guide every project from the first study to the final handover.",
  },
  overview: {
    eyebrow: "Who we are",
    title: "Professionalism with a long-term view",
    paragraphs: [
      "For more than 15 years, Kabul Plaza has been active in Afghanistan’s real estate and construction sector. We develop residential, commercial, and office projects with a clear focus on construction quality, transparent management, and sustainable value.",
      "Our team connects development, construction, investment, and property expertise. That integrated approach helps us make careful decisions, manage each stage responsibly, and build enduring relationships with clients, partners, and the wider community.",
    ],
    stat: "15+",
    statLabel: "Years of professional experience",
    landmarkTitle: "Landmark by intention",
    landmarkBody:
      "We aim to create addresses that remain useful, desirable, and valuable long after completion.",
  },
  goals: {
    eyebrow: "Our goals",
    title: "Value that continues after handover",
    body: "Our goals keep commercial performance and social responsibility connected.",
    items: [
      {
        title: "Create lasting market value",
        description:
          "Develop properties whose quality, location, and usefulness support value over the long term.",
      },
      {
        title: "Build modern communities",
        description:
          "Deliver high-quality residential, commercial, and office environments with people at their center.",
      },
      {
        title: "Earn trust transparently",
        description:
          "Make honesty, clear communication, and accountable management part of every relationship.",
      },
      {
        title: "Support economic growth",
        description:
          "Contribute constructively to Afghanistan’s economy through responsible development and opportunity.",
      },
    ],
  },
  values: {
    eyebrow: "Our values",
    title: "The principles behind our work",
    body: "These values shape how we plan, build, communicate, and follow through.",
    items: [
      {
        title: "Integrity & transparency",
        description:
          "We communicate clearly, keep our commitments, and make trust the foundation of every agreement.",
      },
      {
        title: "Quality excellence",
        description:
          "We pursue durable materials, disciplined execution, and careful attention at every stage.",
      },
      {
        title: "Customer commitment",
        description:
          "We listen carefully and keep client needs central before, during, and after delivery.",
      },
      {
        title: "Innovation",
        description:
          "We improve our methods and adopt practical ideas that create better places and experiences.",
      },
      {
        title: "Sustainability",
        description:
          "We consider the long-term environmental, social, and economic life of what we build.",
      },
    ],
  },
  services: {
    eyebrow: "What we do",
    title: "Expertise across the property lifecycle",
    body: "From development and construction to investment and advisory, our services connect each stage of a property decision.",
    items: [
      {
        title: "Residential development",
        description:
          "Planning and delivering homes and residential communities focused on comfort, quality, and everyday life.",
      },
      {
        title: "Commercial & office projects",
        description:
          "Developing practical, well-managed business environments designed for productivity and long-term use.",
      },
      {
        title: "End-to-end project management",
        description:
          "Coordinating studies, execution, quality, timelines, and delivery with clear accountability.",
      },
      {
        title: "Real-estate investment",
        description:
          "Identifying and developing property opportunities with a disciplined, sustainable view of value.",
      },
      {
        title: "Buying, selling & renting consultancy",
        description:
          "Providing informed guidance for property transactions, leasing decisions, and market opportunities.",
      },
    ],
  },
  legacy: {
    eyebrow: "Experience & legacy",
    title: "A record written in lasting relationships",
    body: "Our landmark Kabul projects and the trust of clients, partners, and society form the foundation of our legacy. We measure experience not only by years, but by the confidence people place in us and the value our projects continue to provide.",
    points: [
      "More than 15 years of sector experience",
      "Residential, commercial, and office expertise",
      "Long-term client and partner relationships",
    ],
  },
  vision: {
    eyebrow: "Future vision",
    title: "Helping shape a modern, livable Kabul",
    body: "We intend to expand our operations and support thoughtful urban development. Our ambition is to help make Kabul more modern and livable through enduring projects that serve people today and remain valuable for the future.",
  },
  cta: {
    title: "Let’s discuss your next step",
    body: "Speak with our team about a residence, a development opportunity, or a property requirement.",
    primary: "Contact our team",
    secondary: "Call +93 70 777 7677",
  },
};

const fa: CompanyContent = {
  home: {
    eyebrow: "درباره کابل پلازا",
    title: "میراث اعتماد، در هر نشانی",
    body: "کابل پلازا بیش از ۱۵ سال است که انکشاف سنجیده، ساخت باکیفیت و مدیریت شفاف را کنار هم قرار می‌دهد. ما مقصدهای مسکونی، تجارتی و اداری می‌سازیم که ارزش ماندگار داشته باشند و به شهرک‌های خود خدمت کنند.",
    experience: "۱۵+",
    experienceLabel: "سال تجربه در سکتور املاک و ساخت افغانستان",
    cta: "آشنایی با داستان ما",
    secondary: "خدمات ما را ببینید",
  },
  hero: {
    eyebrow: "شرکت ما",
    title: "بر پایه اعتماد، برای ارزش ماندگار",
    body: "شرکت ساختمانی و انکشافی کابل پلازا یک شرکت ریشه‌دار املاک و ساخت در کابل است. تجربه، نظم مسلکی و نگاه بلندمدت ما هر پروژه را از نخستین مطالعه تا تحویل نهایی هدایت می‌کند.",
  },
  overview: {
    eyebrow: "ما کی هستیم",
    title: "مسلکیت با نگاه بلندمدت",
    paragraphs: [
      "کابل پلازا بیش از ۱۵ سال در سکتور املاک و ساخت افغانستان فعال است. ما پروژه‌های مسکونی، تجارتی و اداری را با تمرکز روشن بر کیفیت ساخت، مدیریت شفاف و ارزش پایدار انکشاف می‌دهیم.",
      "تیم ما انکشاف، ساخت، سرمایه‌گذاری و تخصص املاک را به هم وصل می‌کند. این نگاه یکپارچه کمک می‌کند تا تصمیم‌های سنجیده بگیریم، هر مرحله را مسئولانه مدیریت کنیم و روابط ماندگار با مشتریان، شریکان و جامعه بسازیم.",
    ],
    stat: "۱۵+",
    statLabel: "سال تجربه مسلکی",
    landmarkTitle: "نشانه‌ای با هدف",
    landmarkBody:
      "ما می‌کوشیم نشانی‌هایی بسازیم که سال‌ها پس از تکمیل، همچنان مفید، مطلوب و باارزش باقی بمانند.",
  },
  goals: {
    eyebrow: "اهداف ما",
    title: "ارزشی که پس از تحویل ادامه دارد",
    body: "اهداف ما عملکرد تجارتی و مسئولیت اجتماعی را به هم پیوند می‌دهد.",
    items: [
      {
        title: "ایجاد ارزش ماندگار در بازار",
        description:
          "انکشاف املاکی که کیفیت، موقعیت و کاربرد آن‌ها از ارزش بلندمدت پشتیبانی کند.",
      },
      {
        title: "ساخت شهرک‌های مدرن",
        description:
          "ارائه محیط‌های مسکونی، تجارتی و اداری باکیفیت با انسان در مرکز توجه.",
      },
      {
        title: "کسب اعتماد با شفافیت",
        description:
          "قراردادن صداقت، ارتباط روشن و مدیریت پاسخ‌گو در مرکز هر رابطه.",
      },
      {
        title: "همکاری در رشد اقتصاد",
        description:
          "سهم‌گیری سازنده در رشد اقتصاد افغانستان از طریق انکشاف مسئولانه و ایجاد فرصت.",
      },
    ],
  },
  values: {
    eyebrow: "ارزش‌های ما",
    title: "اصولی که کار ما را شکل می‌دهد",
    body: "این ارزش‌ها روش پلان‌گذاری، ساخت، ارتباط و پیگیری ما را تعیین می‌کند.",
    items: [
      {
        title: "صداقت و شفافیت",
        description:
          "روشن ارتباط برقرار می‌کنیم، به تعهدات خود عمل می‌کنیم و اعتماد را پایه هر توافق می‌دانیم.",
      },
      {
        title: "برتری در کیفیت",
        description:
          "در هر مرحله، مواد بادوام، اجرای منظم و توجه دقیق به جزئیات را دنبال می‌کنیم.",
      },
      {
        title: "تعهد به مشتری",
        description:
          "با دقت گوش می‌دهیم و نیاز مشتریان را پیش از تحویل، در جریان کار و پس از آن در مرکز توجه نگه می‌داریم.",
      },
      {
        title: "نوآوری",
        description:
          "روش‌های خود را بهتر می‌کنیم و ایده‌های عملی را برای ساخت مکان‌ها و تجربه‌های بهتر به کار می‌بریم.",
      },
      {
        title: "پایداری",
        description:
          "به عمر بلندمدت محیطی، اجتماعی و اقتصادی آنچه می‌سازیم توجه داریم.",
      },
    ],
  },
  services: {
    eyebrow: "خدمات ما",
    title: "تخصص در تمام مراحل ملک",
    body: "از انکشاف و ساخت تا سرمایه‌گذاری و مشاوره، خدمات ما هر مرحله تصمیم ملکی را به هم وصل می‌کند.",
    items: [
      {
        title: "انکشاف مسکونی",
        description:
          "پلان‌گذاری و اجرای منازل و شهرک‌های مسکونی با تمرکز بر آرامی، کیفیت و زندگی روزمره.",
      },
      {
        title: "پروژه‌های تجارتی و اداری",
        description:
          "انکشاف محیط‌های کاری عملی و منظم برای بهره‌وری و استفاده بلندمدت.",
      },
      {
        title: "مدیریت کامل پروژه",
        description:
          "هماهنگی مطالعات، اجرا، کیفیت، زمان‌بندی و تحویل با مسئولیت روشن.",
      },
      {
        title: "سرمایه‌گذاری در املاک",
        description:
          "شناسایی و انکشاف فرصت‌های ملکی با نگاه منظم و پایدار به ارزش.",
      },
      {
        title: "مشاوره خرید، فروش و کرایه",
        description:
          "ارائه رهنمایی آگاهانه برای معاملات ملکی، تصمیم‌های کرایی و فرصت‌های بازار.",
      },
    ],
  },
  legacy: {
    eyebrow: "تجربه و میراث",
    title: "سابقه‌ای که با روابط ماندگار نوشته شده",
    body: "پروژه‌های شاخص کابل و اعتماد مشتریان، شریکان و جامعه، پایه میراث ما را می‌سازد. ما تجربه را تنها با سال‌ها نمی‌سنجیم؛ با اعتمادی که مردم به ما دارند و ارزشی که پروژه‌های ما ادامه می‌دهد، می‌سنجیم.",
    points: [
      "بیش از ۱۵ سال تجربه در سکتور",
      "تخصص در پروژه‌های مسکونی، تجارتی و اداری",
      "روابط بلندمدت با مشتریان و شریکان",
    ],
  },
  vision: {
    eyebrow: "چشم‌انداز آینده",
    title: "کمک به شکل‌گیری کابلی مدرن و قابل زندگی",
    body: "ما قصد داریم عملیات خود را گسترش دهیم و از انکشاف شهری سنجیده پشتیبانی کنیم. هدف ما کمک به مدرن‌تر و قابل‌زندگی‌تر شدن کابل از طریق پروژه‌های ماندگاری است که امروز به مردم خدمت کنند و برای آینده باارزش باقی بمانند.",
  },
  cta: {
    title: "درباره قدم بعدی شما گفتگو کنیم",
    body: "با تیم ما درباره یک اقامتگاه، فرصت انکشافی یا نیاز ملکی خود صحبت کنید.",
    primary: "تماس با تیم ما",
    secondary: "تماس +93 70 777 7677",
  },
};

const ps: CompanyContent = {
  home: {
    eyebrow: "د کابل پلازا په اړه",
    title: "د باور میراث، په هر پته کې",
    body: "کابل پلازا له ۱۵ کلونو راهیسې ښه پراختیا، باکیفیته جوړونه او روڼ مدیریت سره یوځای کوي. موږ د استوګنې، سوداګرۍ او دفترونو ځایونه جوړوو چې پایښتونکی ارزښت ولري او خپلو ټولنو ته خدمت وکړي.",
    experience: "۱۵+",
    experienceLabel: "په افغانستان کې د املاکو او جوړونې کلونه",
    cta: "زموږ کیسه وپېژنئ",
    secondary: "زموږ خدمتونه وګورئ",
  },
  hero: {
    eyebrow: "زموږ شرکت",
    title: "په باور ولاړ، د پایښتونکي ارزښت لپاره",
    body: "د کابل پلازا ساختماني او پراختیايي شرکت په کابل کې ریښې لرونکی د املاکو او جوړونې شرکت دی. زموږ تجربه، مسلکي نظم او اوږدمهاله لید هر پروژه له لومړنۍ مطالعې تر وروستۍ سپارلو پورې پرمخ وړي.",
  },
  overview: {
    eyebrow: "موږ څوک یو",
    title: "مسلکيت او اوږدمهاله لید",
    paragraphs: [
      "کابل پلازا له ۱۵ کلونو راهیسې د افغانستان د املاکو او جوړونې په سکتور کې فعاله ده. موږ د استوګنې، سوداګرۍ او دفترونو پروژې د جوړونې کیفیت، روڼ مدیریت او پایښتونکي ارزښت په روښانه تمرکز سره پراخوو.",
      "زموږ ډله پراختیا، جوړونه، پانګه اچونه او د املاکو تخصص سره نښلوي. دا یوځای لید موږ سره مرسته کوي چې سنجیده پرېکړې وکړو، هر پړاو په مسؤولیت سره اداره کړو او له پیرودونکو، شریکانو او ټولنې سره اوږدمهاله اړیکې جوړې کړو.",
    ],
    stat: "۱۵+",
    statLabel: "د مسلکي تجربې کلونه",
    landmarkTitle: "په موخه جوړه شوې نښه",
    landmarkBody:
      "موږ هڅه کوو هغه پتې جوړې کړو چې له بشپړېدو وروسته هم ګټورې، ښې او ارزښتناکې پاتې شي.",
  },
  goals: {
    eyebrow: "زموږ موخې",
    title: "هغه ارزښت چې له سپارلو وروسته دوام کوي",
    body: "زموږ موخې سوداګریزه ګټه او ټولنیزه مسؤولیت سره نښلوي.",
    items: [
      {
        title: "په بازار کې پایښتونکی ارزښت",
        description:
          "د هغو ملکیتونو پراختیا چې کیفیت، موقعیت او ګټه یې اوږدمهاله ارزښت ملاتړ کوي.",
      },
      {
        title: "عصري ټولنې جوړول",
        description:
          "د استوګنې، سوداګرۍ او دفترونو باکیفیته چاپېریالونه چې انسان یې په مرکز کې وي.",
      },
      {
        title: "په روڼتیا باور ترلاسه کول",
        description:
          "رښتینولي، روڼې اړیکې او مسؤول مدیریت د هرې اړیکې بنسټ ګرځول.",
      },
      {
        title: "د اقتصادي ودې ملاتړ",
        description:
          "د مسؤولې پراختیا او فرصتونو له لارې د افغانستان په اقتصادي وده کې رغنده ونډه.",
      },
    ],
  },
  values: {
    eyebrow: "زموږ ارزښتونه",
    title: "هغه اصول چې زموږ کار شکل ورکوي",
    body: "دا ارزښتونه زموږ پلان جوړونه، جوړونه، اړیکه او تعقیب ټاکي.",
    items: [
      {
        title: "رښتینولي او روڼتیا",
        description:
          "روڼې اړیکې لرو، خپلو ژمنو ته ژمن یو او باور د هرې هوکړې بنسټ ګڼو.",
      },
      {
        title: "په کیفیت کې غوره توب",
        description:
          "په هر پړاو کې پایښتونکي مواد، منظم اجرا او کوچنیو جزئیاتو ته پام لرو.",
      },
      {
        title: "پیرودونکي ته ژمنتیا",
        description:
          "په دقت اورو او د پیرودونکو اړتیاوې د سپارلو مخکې، پر مهال او وروسته په مرکز کې ساتو.",
      },
      {
        title: "نوښت",
        description:
          "خپلې لارې ښه کوو او عملي نظرونه د غوره ځایونو او تجربو لپاره کاروو.",
      },
      {
        title: "پایښت",
        description:
          "د هغه څه چې جوړوو یې اوږدمهاله چاپېریالیز، ټولنیز او اقتصادي ژوند ته پام کوو.",
      },
    ],
  },
  services: {
    eyebrow: "زموږ خدمتونه",
    title: "د ملکیت په ټولو پړاوونو کې تخصص",
    body: "له پراختیا او جوړونې تر پانګې اچونې او مشورې، زموږ خدمتونه د ملکي پرېکړې هر پړاو نښلوي.",
    items: [
      {
        title: "د استوګنې پراختیا",
        description:
          "د کورونو او استوګنیزو ټولنو پلان جوړونه او اجرا چې آرام، کیفیت او ورځنی ژوند یې مرکز وي.",
      },
      {
        title: "سوداګریزې او اداري پروژې",
        description:
          "د سوداګرۍ لپاره عملي او منظم چاپېریالونه چې ګټې او اوږدمهاله کارونې ته جوړ شوي وي.",
      },
      {
        title: "له سره تر پایه د پروژې مدیریت",
        description:
          "د مطالعاتو، اجرا، کیفیت، مهالویش او سپارلو همغږي د روښانه مسؤولیت سره.",
      },
      {
        title: "په املاکو کې پانګه اچونه",
        description:
          "د ملکي فرصتونو پېژندل او پراختیا د ارزښت په اړه د منظم او پایښتونکي لید سره.",
      },
      {
        title: "د پېر، پلور او کرایې مشوره",
        description:
          "د ملکي معاملو، کرایې پرېکړو او بازار فرصتونو لپاره پوهه لرونکې لارښوونه.",
      },
    ],
  },
  legacy: {
    eyebrow: "تجربه او میراث",
    title: "هغه سابقه چې په اوږدمهالو اړیکو لیکل شوې",
    body: "زموږ د کابل نښه لرونکي پروژې او د پیرودونکو، شریکانو او ټولنې باور زموږ د میراث بنسټ جوړوي. موږ تجربه یوازې په کلونو نه، بلکې په هغه باور چې خلک یې پر موږ کوي او هغه ارزښت چې زموږ پروژې یې دوام ورکوي، سنجوو.",
    points: [
      "له ۱۵ کلونو ډېره سکتوري تجربه",
      "د استوګنې، سوداګرۍ او دفترونو تخصص",
      "له پیرودونکو او شریکانو سره اوږدمهاله اړیکې",
    ],
  },
  vision: {
    eyebrow: "راتلونکی لید",
    title: "د عصري او د اوسېدو وړ کابل په جوړولو کې ونډه",
    body: "موږ غواړو خپل عملیات وغځوو او د ښه ښاري پراختیا ملاتړ وکړو. زموږ هیله دا ده چې داسې پایښتونکو پروژو له لارې چې نن خلکو ته خدمت کوي او سبا ته ارزښت لري، کابل لا عصري او د اوسېدو وړ کړو.",
  },
  cta: {
    title: "ستاسو د بل ګام په اړه خبرې وکړو",
    body: "زموږ له ډلې سره د یوې اوسېدونکې، پراختیایي فرصت یا ملکي اړتیا په اړه خبرې وکړئ.",
    primary: "زموږ له ډلې سره اړیکه",
    secondary: "اړیکه +93 70 777 7677",
  },
};

const content: Record<Lang, CompanyContent> = { en, fa, ps };

export function getCompanyContent(lang: Lang): CompanyContent {
  return content[lang] ?? content.en;
}