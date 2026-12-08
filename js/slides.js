// ============================================================================
//  CONTENT: edit the words here. Each slide has card text, speaker notes (press N),
//  and an `enter(ctx)` function that moves the camera and draws on the map.
//  Bearings are computed live from coordinates, so the numbers on screen are real.
// ============================================================================

const KAABA = [39.82618, 21.42252];
const SITES = {
  provo:     { ll: [-111.6585, 40.2338] },
  qiblatayn: { ll: [39.578865, 24.484215], h: 640 },
  jerusalem: { ll: [35.2354, 31.7781] },
  // Building axes measured from OpenStreetMap footprints (minimum bounding rectangle), ±3°.
  hagia:     { ll: [28.979836, 41.008599], axis: 124, h: 150 },
  suley:     { ll: [28.963643, 41.016392], axis: 138, h: 190 },
  cordoba:   { ll: [-4.779570, 37.878638], axis: 150, h: 190 },
  kaaba:     { ll: KAABA, h: 340 },
  baghdad:   { ll: [44.3661, 33.3152] },
  sinjar:    { ll: [41.87, 36.32] },
  samarkand: { ll: [67.0058, 39.6744], h: 760 },
};

const SECTIONS = ['Hook', 'Law', 'Architecture', 'Mathematics', 'Conclusion'];

// Handwritten flyover notes: show up when the camera passes nearby (below ~3,500 km).
const QUIPS = [
  // ---- from QUIPS.md ----
  { ll: [-111.6510, 40.2486], text: 'BYU JFSB: Mediterranean courtyard detected. 6,000 miles from the Mediterranean.' },
  { ll: [-85.7585, 38.2527],  text: "Muhammad Ali's 2016 funeral: Qur'anic verses stitched into his shroud." },
  { ll: [-1.2470, 51.7520],   text: 'C.S. Lewis, "the most dejected and reluctant convert in all England," 1929. Al-Ghazali sends his regards.' },
  { ll: [-4.7794, 37.8789],   text: 'Mezquita: mosque, then cathedral (1236), still very much both.' },
  { ll: [-3.5881, 37.1761],   text: 'Alhambra: palace walls covered in poetry. Graffiti, but royal.' },
  { ll: [29.8800, 31.2050],   text: 'al-Busiri (Mantle Ode, c. 1280s) rests in Alexandria' },
  { ll: [32.5050, 37.8710],   text: 'Rumi rests here. The whirling continues.' },
  { ll: [36.3064, 33.5117],   text: "After quitting Baghdad, al-Ghazali hid out in this mosque's minaret" },
  { ll: [35.2354, 31.7780],   text: 'Dome of the Rock (691). First qibla city, and one of the most contested acres on Earth.' },
  { ll: [39.6111, 24.4672],   text: 'Caliph Uthman assassinated here, 656 (thanks, Tabari)' },
  { ll: [58.3829, 23.5880],   text: "Celestial Bodies: first Arabic novel to win the International Booker (2019)" },
  { ll: [44.0240, 32.6160],   text: "Karbala, 680: Husayn's death, a defining moment of the Sunni–Shi'a split" },
  { ll: [44.3661, 33.3152],   text: 'Tabari wrote a 40-volume history here. Your 5-page paper is fine.' },
  { ll: [62.2040, 34.3529],   text: 'Babur was here (912 AH / 1506). Mostly talked about the parties.' },
  { ll: [69.1580, 34.5010],   text: "Babur was ALSO here. Permanently. He's buried here, by request." },
  { ll: [77.1855, 28.5245],   text: "Qutb Minar: Qur'an verses carved into a 73 m tower, c. 1200" },
  // ---- more from the semester ----
  { ll: [67.0058, 39.6744],   text: 'Babur was here too (and wrote about this observatory)' },
  { ll: [72.34, 40.78],       text: 'Babur: born in Andijan, 1483' },
  { ll: [44.43, 33.40],       text: 'Abu Nuwas wrote wine poems here' },
  { ll: [59.63, 36.47],       text: 'al-Ghazali: born in Tus' },
  { ll: [52.53, 29.62],       text: 'Hafez: fortune-telling by poetry' },
  { ll: [36.29, 33.45],       text: "Aisha al-Ba'uniyya, Sufi poet of Damascus" },
  { ll: [47.80, 30.51],       text: "Basra: al-Hariri's con man Abu Zayd, 'preaching'" },
  { ll: [49.30, 16.00],       text: "Burdah chanted at the Prophet Hud's tomb" },
  { ll: [35.75, 34.12],       text: 'Where Do We Go Now? (hashish pastries diplomacy)' },
  { ll: [35.62, 33.85],       text: "Shidyaq's monastery misadventures" },
  { ll: [31.24, 30.04],       text: "Egypt's forgotten women Qur'an reciters" },
  { ll: [39.19, -6.16],       text: 'Qanun maker of Zanzibar: apprentice wanted' },
  { ll: [54.38, 24.45],       text: 'Ayyalah: canes up' },
  { ll: [-7.59, 33.57],       text: 'Gad Elmaleh teaches Jimmy Fallon to dance' },
  { ll: [116.84, 38.30],      text: 'Muslim kung fu, Cangzhou' },
  { ll: [28.98, 41.03],       text: 'Hagia Sophia: church → mosque → museum → mosque' },
];

const fmt = (b) => `${Math.round(b)}°`;

// Camera distances (meters). Bigger = further out.
const R = { site: 1700, kaaba: 2600, globe: 30e6, region: 4.6e6 };

const SLIDES = [
  // ───────────────────────────── I. HOOK ─────────────────────────────
  {
    // Title slide: text lives in index.html (#cover). The map loads hidden behind it,
    // already framed exactly where slide 2 starts, so "Begin" reveals it with no jump.
    section: 0,
    cover: true,
    title: 'Which Way Is Mecca?',
    notes: 'Title. Smile, then click Begin: the flat map fades in and the question starts.',
    quips: false,
    enter: async (ctx) => {
      await ctx.mode2D();
      ctx.view2D([-40, 30], 4.4e7, 0);
    },
  },
  {
    section: 0,
    kicker: 'A Question',
    title: "You're in Provo. It's time to pray.",
    at: SITES.provo.ll,
    body: () => `<p>A Muslim prays five times a day, and every prayer faces one place: the Kaaba in Mecca.</p>
      <p><b>So, quick: point toward Mecca.</b></p>`,
    stats: () => [{ v: '?', l: 'Your Guess', cls: 'gold' }],
    image: 'compass',
    notes: '<b>Get them to point.</b> Most people point east or southeast. "Hold that thought." Hint at the thesis: this one question kept judges, architects and astronomers busy for 1,400 years.',
    enter: async (ctx) => {
      await ctx.mode2D();
      ctx.view2D([-40, 30], 4.4e7, 1.2);
      ctx.pin(SITES.provo.ll, 'white');
      ctx.pin(KAABA, 'gold');
      ctx.tag(SITES.provo.ll, '<b>Provo</b>', 'white', { dx: -12, dy: -18, anchor: 'br', delay: 300 });
      ctx.tag(KAABA, '<b>Mecca</b>', 'gold', { dx: 12, dy: 12, anchor: 'tl', delay: 500 });
      await ctx.wait(900);
      await ctx.arrow({ from: SITES.provo.ll, to: KAABA, rhumb: true, color: 'white', width: 16, grow: 1600 });
      const rb = Geo.rhumbBearing(SITES.provo.ll, KAABA);
      ctx.tag([-40, 35.5], `<span class="big">${fmt(rb)}</span><small>"Straight" on a Flat Map · ${Geo.compass(rb)}</small>`, 'white', { anchor: 'c' });
    },
  },
  {
    section: 0,
    kicker: 'The Earth Is Round',
    title: 'Mecca is to the northeast.',
    at: 'Orthographic · WGS84',
    body: () => `<p>The shortest path from Provo to Mecca crosses <b>Canada and Greenland</b>. The flat map was off by about 70°.</p>
      <p>Facing Mecca means picturing <em>the whole round Earth.</em> How did Muslims manage that for 1,400 years?</p>`,
    stats: () => [
      { v: fmt(Geo.rhumbBearing(SITES.provo.ll, KAABA)), l: 'Flat-Map Guess', cls: 'muted' },
      { v: fmt(Geo.bearing(SITES.provo.ll, KAABA)), l: 'True Qibla', cls: 'gold' },
    ],
    image: null,
    notes: 'The globe "wraps" here. Let the arrow finish before talking. Line: "Today I want to show how answering that question shaped Islamic law, buildings, and science." Don\'t state the thesis outright yet.',
    enter: async (ctx) => {
      ctx.pin(SITES.provo.ll, 'white');
      ctx.pin(KAABA, 'gold');
      ctx.line({ from: SITES.provo.ll, to: KAABA, rhumb: true, color: 'white', alpha: 0.35, width: 3, dash: true });
      await ctx.mode3D();
      await ctx.travel({ ll: [-38, 47], range: 26e6 });
      await ctx.arrow({ from: SITES.provo.ll, to: KAABA, color: 'gold', width: 20, grow: 2600, lift: 0.04 });
      const tb = Geo.bearing(SITES.provo.ll, KAABA);
      ctx.tag(SITES.provo.ll, `<span class="big">${fmt(tb)}</span><small>True Qibla from Provo · ${Geo.compass(tb)}</small>`, 'gold', { dx: 0, dy: 18, anchor: 't' });
    },
  },

  // ───────────────────────────── II. LAW ─────────────────────────────
  {
    section: 1,
    kicker: 'II · The Law as Worship',
    title: 'The Command',
    at: KAABA,
    quote: '“Turn your face toward the Sacred Mosque. Wherever you are, turn your faces toward it.”<cite>Qur’an 2:144</cite>',
    body: () => `<p>Prayer (<em>salat</em>) is the second pillar: <b>five times a day, at fixed times</b> (Qur'an 4:103), <b>facing the qibla</b>.</p>`,
    sources: ['Five Pillars (Met)', 'Guide to Muslim Prayers', 'Hajj Explained'],
    image: 'kaaba',
    notes: 'One-liners only. Pillar #2, five times a day, facing Mecca. Qur\'an 2:144 is the qibla verse; 4:103 sets fixed prayer times. (The <i>five</i> times come from the Prophet\'s practice, the Sunnah.) Over a billion people turn toward this one point every day.',
    enter: async (ctx) => {
      await ctx.mode3D();
      ctx.photoreal(true);
      ctx.beacon(true);
      const hp = ctx.surface([KAABA], ctx.H(SITES.kaaba.h));
      await ctx.travel({ ll: KAABA, h: ctx.H(SITES.kaaba.h), range: R.kaaba, pitch: -38, orbit: true });
      ctx.tag(KAABA, '<b>The Kaaba</b><small>Mecca · The Qibla</small>', 'gold', { h: await hp, dx: 14, dy: -10, anchor: 'l' });
    },
  },
  {
    section: 1,
    kicker: 'II · The Law as Worship',
    title: 'The Turn, 624 CE',
    at: SITES.qiblatayn.ll,
    body: () => `<p>For about 16 months in Medina, Muslims prayed toward <b>Jerusalem</b>. Then the qibla changed to <b>Mecca</b>: from Medina, <em>nearly a U-turn.</em></p>`,
    stats: () => [
      { v: fmt(Geo.bearing(SITES.qiblatayn.ll, SITES.jerusalem.ll)), l: 'Before: Jerusalem', cls: 'lapis' },
      { v: fmt(Geo.bearing(SITES.qiblatayn.ll, KAABA)), l: 'After: Mecca', cls: 'gold' },
    ],
    sources: ['Voll, Islam (Overview)', 'Qur’an 2:142–150'],
    image: 'qiblatayn',
    quips: false,
    notes: 'Medina is <i>between</i> Jerusalem and Mecca, so the change meant physically turning around in the middle of a prayer. The mosque is still called the Mosque of the Two Qiblas. Point: direction is identity.',
    enter: async (ctx) => {
      await ctx.mode3D();
      ctx.photoreal(false);
      await ctx.travel({ ll: [37.4, 26.6], range: R.region });
      const m = SITES.qiblatayn.ll;
      ctx.tag(m, '<b>Medina</b><small>Mosque of the Two Qiblas</small>', 'white', { dx: 14, dy: 0, anchor: 'l' });
      await ctx.arrow({ from: m, to: SITES.jerusalem.ll, color: 'lapis', width: 18, grow: 1200 });
      ctx.tag(SITES.jerusalem.ll, `<b>Jerusalem</b><small>First Qibla · ${fmt(Geo.bearing(m, SITES.jerusalem.ll))}</small>`, 'lapis', { dx: 12, dy: -6, anchor: 'l' });
      await ctx.wait(900);
      await ctx.arrow({ from: m, to: KAABA, color: 'gold', width: 18, grow: 900 });
      ctx.tag(KAABA, `<b>Mecca</b><small>New Qibla · ${fmt(Geo.bearing(m, KAABA))}</small>`, 'gold', { dx: 12, dy: 6, anchor: 'l' });
    },
  },

  // ───────────────────────── III. ARCHITECTURE ─────────────────────────
  {
    section: 2,
    kicker: 'III · Architecture as Worship',
    title: 'A Church, Re-Aimed',
    at: SITES.hagia.ll,
    body: () => `<p>A church faces east; a mosque faces Mecca. When Hagia Sophia became a mosque in 1453, its <b>mihrab was set off-center</b>, turned toward Mecca. The mihrab exists for one reason: <em>to show which way to pray.</em></p>`,
    stats: () => buildingStats(SITES.hagia),
    sources: ['Hagia Sophia → Süleymaniye', 'DW: Hagia Sophia Ruling (2020)', 'Khamseen: Mihrab'],
    image: 'hagia_mihrab',
    notes: 'White arrow = the way the building points. Gold arrow = Mecca. The gap is the story. Mention the 2020 reconversion: buildings carry politics <i>and</i> direction.',
    enter: async (ctx) => {
      await ctx.mode3D();
      ctx.photoreal(true);
      await buildingScene(ctx, SITES.hagia, 'Hagia Sophia');
    },
  },
  {
    section: 2,
    kicker: 'III · Architecture as Worship',
    title: 'Built for Mecca',
    at: SITES.suley.ll,
    body: () => `<p>In 1557 the architect <b>Sinan</b> built the Süleymaniye from scratch: courtyard, prayer hall, dome and mihrab on <em>one axis aimed at Mecca.</em> Close, but not perfect. With naked-eye methods, close was the standard.</p>`,
    stats: () => buildingStats(SITES.suley),
    sources: ['Milwright, Islamic Art & Architecture', 'Khamseen: Qubba / Minaret'],
    image: 'suleymaniye',
    notes: 'Same city, 1.5 km away. The whole complex is a giant compass needle. Our footprint measurement says ~14° off, about as good as tables and instruments allowed.',
    enter: async (ctx) => {
      await ctx.mode3D();
      ctx.photoreal(true);
      await buildingScene(ctx, SITES.suley, 'Süleymaniye');
    },
  },
  {
    section: 2,
    kicker: 'III · Architecture as Worship',
    title: 'The Mosque That Faces the Wrong Way',
    at: SITES.cordoba.ll,
    body: () => `<p>Córdoba's Great Mosque (785) faces almost <b>south</b>; Mecca is <b>east-southeast</b>. One theory: its builders copied the qibla of <em>Damascus</em>, where Mecca really is south.</p>
      <p><b>So how did anyone get it right?</b></p>`,
    stats: () => buildingStats(SITES.cordoba),
    sources: ['How Islamic Architecture Shaped Europe', 'Khamseen: Mihrab'],
    image: 'cordoba_mihrab',
    notes: 'Muslims prayed here for 450 years, ~50° off (until it became a cathedral in 1236). This is the "controversy" beat. End on the question that opens Section IV.',
    enter: async (ctx) => {
      await ctx.mode3D();
      ctx.photoreal(true);
      await buildingScene(ctx, SITES.cordoba, 'Mezquita of Córdoba');
      ctx.line({ from: SITES.cordoba.ll, bearing: 180, length: 3200000, color: 'wrong', alpha: 0.35, width: 2, dash: true });
    },
  },

  // ───────────────────────── IV. MATHEMATICS ─────────────────────────
  {
    section: 3,
    kicker: 'IV · Mathematics as Worship',
    title: 'First, the Sky',
    at: KAABA,
    body: () => `<p>The Kaaba itself is aligned with the sky: its long axis toward the rising of the star <b>Canopus</b>, its short axis toward <b>midsummer sunrise</b>. Early Muslims found the qibla by watching the sky.</p>
      <p>Twice a year the sun stands directly over Mecca: <em>every shadow on Earth points away from the Kaaba.</em></p>`,
    sources: ['Five Pillars (Met)', 'Hajj Explained', 'Hawkins & King (1982)'],
    image: 'astrolabe',
    notes: 'This is "folk astronomy": observation, no equations. The overhead-sun days are around May 27 and July 15; mosques still use them to check their qibla.',
    enter: async (ctx) => {
      await ctx.mode3D();
      ctx.photoreal(true);
      ctx.beacon(true);
      const canopus = 149, summerSunrise = 65, winterSunset = 245, L = 380;
      const tip = (b) => Geo.destination(KAABA, b, L);
      const hp = ctx.surface([KAABA, tip(canopus), tip(summerSunrise), tip(winterSunset)], ctx.H(SITES.kaaba.h));
      await ctx.travel({ ll: KAABA, h: ctx.H(SITES.kaaba.h), range: R.kaaba, pitch: -55, sway: { at: 0, amp: 35 } });
      const h = await hp;
      await ctx.arrow({ from: KAABA, bearing: canopus, length: L, color: 'lapis', width: 14, h, grow: 900 });
      ctx.tag(tip(canopus), '<b>Canopus Rises</b><small>149° · The Long Axis</small>', 'lapis', { h, away: KAABA });
      await ctx.arrow({ from: KAABA, bearing: summerSunrise, length: L, color: 'gold', width: 14, h, grow: 900 });
      ctx.tag(tip(summerSunrise), '<b>Midsummer Sunrise</b><small>65° · The Short Axis</small>', 'gold', { h, away: KAABA });
      await ctx.arrow({ from: KAABA, bearing: winterSunset, length: L, color: 'gold', width: 10, h, grow: 700, alpha: 0.7 });
      ctx.tag(tip(winterSunset), '<b>Midwinter Sunset</b><small>245°</small>', 'gold', { h, away: KAABA });
    },
  },
  {
    section: 3,
    kicker: 'IV · Mathematics as Worship',
    title: 'Then, the Math',
    at: SITES.baghdad.ll,
    body: () => `<p>In 9th-century Baghdad, the House of Wisdom turned the qibla into a <b>triangle on a sphere</b>: you, Mecca, the North Pole. Solving it took <em>spherical trigonometry</em>, which Muslim astronomers pushed further than anyone before. Out came <b>qibla tables</b> for whole cities.</p>`,
    stats: () => [{ v: fmt(Geo.bearing(SITES.baghdad.ll, KAABA)), l: 'Qibla from Baghdad', cls: 'gold' }],
    sources: ['al-Ghazali, Deliverance from Error', 'al-Hariri, Impostures (Image: 1237 Copy)'],
    image: 'library',
    quips: false,
    notes: 'Medieval GIS: coordinates + a spherical model = a bearing. al-Ma\'mun\'s astronomers even measured the Earth on the plain of Sinjar (c. 830). al-Ghazali taught in Baghdad and called mathematics certain and no threat to faith. The image is a library scene from a 1237 copy of al-Hariri\'s Maqamat, the Impostures we read!',
    enter: async (ctx) => {
      await ctx.mode3D();
      ctx.photoreal(false);
      await ctx.travel({ ll: [44, 54], range: R.globe });
      const b = SITES.baghdad.ll, pole = [b[0], 89.9], poleM = [KAABA[0], 89.9];
      ctx.pin(b, 'white');
      ctx.tag(b, '<b>Baghdad</b><small>House of Wisdom</small>', 'white', { dx: 12, anchor: 'l' });
      await ctx.arrow({ from: b, to: pole, color: 'white', width: 3, grow: 900, head: false, alpha: 0.85 });
      await ctx.arrow({ from: KAABA, to: poleM, color: 'white', width: 3, grow: 900, head: false, alpha: 0.85 });
      ctx.tag([42, 88.5], '<b>North Pole</b>', 'white', { anchor: 'c' });
      await ctx.arrow({ from: b, to: KAABA, color: 'gold', width: 16, grow: 900 });
      ctx.tag(KAABA, `<b>Mecca</b><small>Qibla ${fmt(Geo.bearing(b, KAABA))}</small>`, 'gold', { dx: 12, anchor: 'l' });
      ctx.tag([58, 62], 'You · Mecca · The Pole', 'plain huge', { anchor: 'l', delay: 300 });
      ctx.tag(SITES.sinjar.ll, '<b>Plain of Sinjar</b><small>c. 830: Measuring the Earth</small>', 'lapis', { dx: -12, anchor: 'r', delay: 700 });
    },
  },
  {
    section: 3,
    kicker: 'IV · Mathematics as Worship',
    title: 'Precision as Devotion',
    at: SITES.samarkand.ll,
    body: () => `<p>In the 1420s, Ulugh Beg cut a sextant with a <b>40-meter radius</b> into a Samarkand hillside to measure the sky. His tables fixed the coordinates of cities, and so their qibla, all the way down to <em>ordinary prayer rugs.</em></p>`,
    stats: () => [{ v: fmt(Geo.bearing(SITES.samarkand.ll, KAABA)), l: 'Qibla from Samarkand', cls: 'gold' }],
    sources: ['Baburnama', 'TED-Ed: Geometry of Islamic Design'],
    image: 'ulughbeg',
    notes: 'Babur conquered Samarkand and described this observatory in the Baburnama (check whether it\'s in our 912 excerpt). Same mathematical culture as the geometric patterns we studied. Big idea: they did all this science <i>because</i> of worship.',
    enter: async (ctx) => {
      await ctx.mode3D();
      ctx.photoreal(true);
      const s = SITES.samarkand, q = Geo.bearing(s.ll, KAABA), tip = Geo.destination(s.ll, q, 420);
      const hp = ctx.surface([s.ll, tip], ctx.H(s.h) + 20);
      await ctx.travel({ ll: s.ll, h: ctx.H(s.h), range: R.site * 1.2, pitch: -40, sway: { at: q - 70, amp: 30 } });
      const h = await hp;
      await ctx.arrow({ from: s.ll, bearing: q, length: 420, color: 'gold', width: 16, h, grow: 900 });
      ctx.line({ from: s.ll, to: KAABA, color: 'gold', alpha: 0.5, width: 2 });
      ctx.tag(tip, `<b>Mecca</b><small>${fmt(q)} · ${Math.round(Geo.distance(s.ll, KAABA) / 1000).toLocaleString('en-US')} km</small>`, 'gold', { h, away: s.ll });
    },
  },

  // ───────────────────────────── V. CONCLUSION ─────────────────────────────
  {
    section: 4,
    kicker: 'V · Conclusion',
    title: 'Every Line Ends in a Circle',
    at: '1,251 Cities → 21.4225° N',
    body: () => `<p>Facing Mecca was never a technicality. A civilization bent <b>its law, its buildings and its science</b> toward one point.</p>`,
    points: [
      '<b>Worship has a direction.</b> Belief becomes geography.',
      '<b>Faith drove science.</b> Devotion asked a question only math could answer.',
      '<b>Intention outweighs precision.</b> When the math failed, sincere effort still counted.',
    ],
    sources: ['Weiss, Spirit of Islamic Law', 'Afsaruddin: The Ummah'],
    image: 'hajj',
    notes: '30 seconds. Lines streak in from 1,250 cities. Point 3: classical jurists ruled that if you honestly worked out the qibla (<i>ijtihad</i>) and were wrong, your prayer still counts. That\'s Weiss\'s "law as ethics". Close on the Hajj image: all those lines become one circle around the Kaaba.',
    enter: async (ctx) => {
      await ctx.mode3D();
      ctx.photoreal(false);
      ctx.beacon(true);
      await ctx.travel({ ll: [40, 18], range: R.globe });
      ctx.fireworks(true);
      await ctx.wait(3600);
      ctx.spin(true);
    },
  },
];

// ---- shared building choreography ----
function buildingStats(site) {
  const q = Geo.bearing(site.ll, KAABA);
  const off = Math.abs(Geo.diff(site.axis, q));
  return [
    { v: fmt(site.axis), l: 'Building Axis', cls: 'muted' },
    { v: fmt(q), l: 'Mecca', cls: 'gold' },
    { v: `${Math.round(off)}°`, l: 'Off By', cls: off > 20 ? 'wrong' : 'lapis' },
  ];
}

async function buildingScene(ctx, site, name) {
  const q = Geo.bearing(site.ll, KAABA);
  const off = Math.abs(Geo.diff(site.axis, q));
  const L = 230;
  const tipB = Geo.destination(site.ll, site.axis, L), tipQ = Geo.destination(site.ll, q, L);
  const mid = site.axis + Geo.diff(site.axis, q) / 2;
  // Measure the real roofline (while flying in) so the arrows sit on the building, not in the air.
  const hp = ctx.surface([site.ll, tipB, tipQ, Geo.destination(site.ll, mid, L / 2)], ctx.H(site.h));
  // Camera sways around a heading that keeps both arrows side-on, pointing away to the right.
  await ctx.travel({ ll: site.ll, h: ctx.H(site.h) - 40, range: R.site, pitch: -45, sway: { at: mid - 70, amp: 30 } });
  const h = await hp;
  const tone = off > 20 ? 'wrong' : 'lapis';
  // Name sits on the far side of the building from the arrows.
  ctx.tag(site.ll, `<b>${name}</b>`, 'white', { h, away: Geo.destination(site.ll, mid, L), gap: 18 });
  ctx.line({ from: Geo.destination(site.ll, site.axis + 180, L * 0.9), to: Geo.destination(site.ll, site.axis, L * 1.6), color: 'white', alpha: 0.55, width: 2, dash: true, h });
  await ctx.arrow({ from: site.ll, bearing: site.axis, length: L, color: 'white', width: 16, h, grow: 800 });
  ctx.tag(tipB, `<b>Building Axis</b><small>${fmt(site.axis)}</small>`, 'white one', { h, away: site.ll });
  await ctx.wait(300);
  await ctx.arrow({ from: site.ll, bearing: q, length: L, color: 'gold', width: 16, h, grow: 800 });
  ctx.tag(tipQ, `<b>Mecca</b><small>${fmt(q)}</small>`, 'gold one', { h, away: site.ll });
  ctx.wedge(site.ll, site.axis, q, L * 0.62, tone, h);
  ctx.tag(Geo.destination(site.ll, mid, L * 0.62), `<span class="big">${Math.round(off)}°</span>`, `${tone} bare`, { h, away: site.ll, gap: 6, delay: 400 });
  ctx.line({ from: site.ll, to: KAABA, color: 'gold', alpha: 0.4, width: 2, h });
}
