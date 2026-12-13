// Static content: conditions, environments, sounds and educational notes.
window.SVContent = {
  conditions: {
    cataract: {
      name: "Cataract", category: "Visual", icon: "👁️",
      short: "Cloudy lens: blur, glare, faded colours",
      usesScene: true, options: ["severity"],
      activities: {
        find: { name: "Find and mark objects", short: "Locate real objects in an AI photo", icon: "🔎" },
      },
    },
    hearing: {
      name: "Age-related Hearing Loss", category: "Auditory", icon: "👂",
      short: "High-pitched sounds and speech become hard to hear",
      usesScene: true, options: ["severity"],
      activities: {
        sounds: { name: "Recognise everyday sounds", short: "Sounds of the place you chose", icon: "🔔" },
        announce: { name: "Understand announcements", short: "Spoken messages in background noise", icon: "📢" },
      },
    },
    tremor: {
      name: "Essential Tremor", category: "Motor", icon: "✍️",
      short: "Involuntary rhythmic shaking during action",
      usesScene: false, options: ["severity"],
      activities: {
        line: { name: "Draw a straight line", short: "Follow a straight guide line", icon: "📏" },
        spiral: { name: "Trace a spiral", short: "The classic clinical drawing task", icon: "🌀" },
        write: { name: "Write a word", short: "Write over a dotted word", icon: "✒️" },
      },
    },
    hemianopia: {
      name: "Homonymous Hemianopia", category: "Neurological / Visual field", icon: "🧠",
      short: "Loss of the same half of the visual field in both eyes",
      usesScene: true, options: ["side", "gaze"],
      activities: {
        find: { name: "Find all listed objects", short: "Search a real AI photo for several items", icon: "🔎" },
      },
    },
  },

  environments: {
    supermarket: { name: "Supermarket", icon: "🛒", short: "Shelves, checkout, announcements" },
    cafe: { name: "Café", icon: "☕", short: "Tables, counter, coffee machine" },
    classroom: { name: "Classroom", icon: "🏫", short: "Desks, board, school bell" },
    street: { name: "Street", icon: "🚦", short: "Traffic, crossing, pavement" },
  },

  // Sound effects per environment (synthesised in js/sounds.js). pitch = where most of the energy is.
  sounds: {
    supermarket: [
      { id: "scanner", name: "Barcode scanner beep", icon: "📟", pitch: "high (≈ 2,900 Hz)" },
      { id: "register", name: "Cash register bell", icon: "💰", pitch: "high (2,000–4,000 Hz)" },
      { id: "chime", name: "Announcement chime", icon: "🔔", pitch: "middle (520–780 Hz)" },
      { id: "trolley", name: "Shopping trolley rattle", icon: "🛒", pitch: "mixed noise (1–3 kHz)" },
      { id: "freezer", name: "Freezer hum", icon: "🧊", pitch: "low (≈ 100–300 Hz)" },
    ],
    cafe: [
      { id: "espresso", name: "Coffee machine (grinder + steam)", icon: "☕", pitch: "low grinder, very high steam" },
      { id: "music", name: "Background music", icon: "🎵", pitch: "low to middle (130–1,000 Hz)" },
      { id: "cups", name: "Cups clinking", icon: "🍽️", pitch: "high (3,000–4,500 Hz)" },
      { id: "deskbell", name: "Counter service bell", icon: "🛎️", pitch: "high (≈ 2,800 Hz)" },
      { id: "doorchime", name: "Door chime", icon: "🚪", pitch: "very high (2–5 kHz)" },
    ],
    classroom: [
      { id: "bell", name: "School bell", icon: "🔔", pitch: "middle (≈ 1,000 Hz)" },
      { id: "notify", name: "Phone notification", icon: "📱", pitch: "middle-high (1,600–2,100 Hz)" },
      { id: "chair", name: "Chair scraping", icon: "🪑", pitch: "low to middle (300–1,200 Hz)" },
      { id: "clock", name: "Clock ticking", icon: "🕰️", pitch: "high clicks (≈ 3,000 Hz)" },
      { id: "typing", name: "Keyboard typing", icon: "⌨️", pitch: "high clicks (2–5 kHz)" },
    ],
    street: [
      { id: "bark", name: "Dog barking", icon: "🐕", pitch: "low to middle (350–1,000 Hz)" },
      { id: "birds", name: "Birds singing", icon: "🐦", pitch: "very high (4–6.5 kHz)" },
      { id: "horn", name: "Car horn", icon: "🚗", pitch: "low (≈ 400–500 Hz)" },
      { id: "bikebell", name: "Bicycle bell", icon: "🚲", pitch: "high (3–5 kHz)" },
      { id: "siren", name: "Ambulance siren", icon: "🚑", pitch: "middle-high (700–1,600 Hz)" },
    ],
  },

  tremorWords: ["Health", "Thank you", "Pharmacy", "Signature", "Hello"],

  education: {
    cataract: {
      what: "A cataract is a clouding of the eye's natural lens. It usually develops slowly with age and is one of the leading causes of vision impairment worldwide.",
      signs: ["Blurry, cloudy or hazy vision", "Colours that look faded or yellowish", "Glare and halos around lights; difficulty with bright light", "Reduced contrast and poorer vision at night"],
      daily: ["Finding products on shelves and reading labels, prices and expiry dates", "Recognising faces and objects across a room, especially in bright or dim light", "Driving, especially at night"],
      support: ["Bright, even lighting without direct glare", "High-contrast, large-print labels and documents", "Magnifiers and accessible digital text", "Cataract surgery, which replaces the cloudy lens, is a common and effective treatment decided with an eye doctor"],
      limit: "The blur, glare and yellow tint here are a simplified filter applied to a realistic photo. Real cataracts vary in type and severity, can differ between the two eyes, and change gradually over time.",
      sources: [["National Eye Institute (NEI) – Cataracts", "https://www.nei.nih.gov/learn-about-eye-health/eye-conditions-and-diseases/cataracts"], ["World Health Organization – World report on vision", "https://www.who.int/publications/i/item/9789241516570"], ["American Academy of Ophthalmology – EyeWiki: Cataract", "https://eyewiki.aao.org/Cataract"], ["MedlinePlus – Cataract", "https://medlineplus.gov/cataract.html"]],
    },
    hearing: {
      what: "Age-related hearing loss (presbycusis) develops gradually as people get older. It usually affects both ears equally and affects high-pitched sounds most. Because it develops slowly, people may not notice it at first. Worldwide, more than 1.5 billion people live with some degree of hearing loss.",
      signs: ["Speech sounds mumbled or unclear, especially consonants such as s, f and th", "Great difficulty following conversations in noisy places", "Missing high-pitched sounds such as beeps, alarms and birdsong", "Asking people to repeat themselves; turning the TV up; sometimes ringing in the ears (tinnitus)"],
      daily: ["Hearing doorbells, phones, microwave beeps and smoke alarms", "Understanding announcements at stations, shops and in class", "Talking with family and friends, which can lead to isolation if hearing loss is not addressed"],
      support: ["Face the person, speak clearly and a little slower, without shouting", "Reduce background noise and choose quieter seating", "Captions, written notes and visual or vibrating alarms", "Hearing tests and hearing aids or other assistive devices, chosen with an audiologist or ENT specialist"],
      limit: "All sounds and announcements pass through an audio filter that removes high frequencies and lowers loudness, which is close to how this hearing loss affects pitch. Sound effects are synthesised, so they are simpler than real recordings. If the speech service is unavailable, the browser's own voice is used; it cannot be filtered, so it is only made quieter. Real hearing loss differs between people and between the two ears.",
      sources: [["NIDCD – Age-Related Hearing Loss (Presbycusis)", "https://www.nidcd.nih.gov/health/age-related-hearing-loss"], ["WHO – Deafness and hearing loss (fact sheet, 2026)", "https://www.who.int/news-room/fact-sheets/detail/deafness-and-hearing-loss"], ["WHO – World report on hearing (2021)", "https://www.who.int/news/item/02-03-2021-who-1-in-4-people-projected-to-have-hearing-problems-by-2050"], ["MedlinePlus Genetics – Age-related hearing loss", "https://medlineplus.gov/genetics/condition/age-related-hearing-loss/"]],
    },
    tremor: {
      what: "Essential tremor is a neurological condition that causes involuntary, rhythmic shaking. It most often affects the hands and arms during action, such as writing or drinking, and it is one of the most common movement disorders.",
      signs: ["Shaking that appears when holding a posture or moving", "Usually affects both hands, sometimes the head or voice", "Often gets worse with stress, fatigue or caffeine", "Usually progresses slowly over years"],
      daily: ["Writing, signing forms and filling in documents", "Eating, drinking, buttoning clothes", "Using touchscreens and a computer mouse precisely"],
      support: ["Weighted utensils, cups with lids and wide-grip pens", "Digital or typed forms instead of handwriting", "Allowing extra time without pressure", "Medication or, in some cases, surgical options managed by a neurologist"],
      limit: "Our tremor is a single, steady oscillation (around 6 Hz) added to your pointer. Real tremor varies in frequency, amplitude and direction, and people adapt their movements in ways a simulation cannot reproduce.",
      sources: [["NINDS – Essential Tremor", "https://www.ninds.nih.gov/health-information/disorders/essential-tremor"], ["Mayo Clinic – Essential tremor: symptoms and causes", "https://www.mayoclinic.org/diseases-conditions/essential-tremor/symptoms-causes/syc-20350534"]],
    },
    hemianopia: {
      what: "Homonymous hemianopia is the loss of the same half (left or right) of the visual field in both eyes. It is caused by damage to the visual pathways in the brain behind the optic chiasm, most often after a stroke, and also after head injury or tumours.",
      signs: ["Not noticing objects or people on one side", "Bumping into things on the affected side", "Losing one's place when reading", "Often the person is not aware of a 'dark area' — that part of the world is simply missing"],
      daily: ["Finding items on shelves or a table", "Reading: with left-sided loss it is hard to find the start of the next line; with right-sided loss it is hard to see the upcoming words", "Crossing streets and moving through crowded places safely; driving may be restricted"],
      support: ["Scanning training: deliberate head and eye movements toward the blind side", "Reading aids such as a ruler or a bright line marker at the start of lines", "Arranging home and workspace so important items are on the seeing side", "Assessment and rehabilitation by neuro-ophthalmology and vision-rehabilitation specialists"],
      limit: "The shaded area is a teaching device. In real life, people usually do not see a grey or black region, and the boundary depends on where the eyes are pointing — which is why 'follows gaze' mode uses your pointer as the fixation point.",
      sources: [["StatPearls – Homonymous Hemianopsia (NCBI Bookshelf)", "https://www.ncbi.nlm.nih.gov/books/NBK558929/"], ["Cleveland Clinic – Homonymous Hemianopia", "https://my.clevelandclinic.org/health/diseases/15766-homonymous-hemianopsia"], ["North American Neuro-Ophthalmology Society – Homonymous Hemianopia", "https://www.nanosweb.org/homonymoushemianopia/"], ["Zhang et al. (2006) – Homonymous hemianopias: 904 cases, Neurology", "https://pubmed.ncbi.nlm.nih.gov/16567710/"]],
    },
  },
};
