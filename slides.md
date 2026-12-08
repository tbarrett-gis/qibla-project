<!--
  ===================================================================
  SLIDES: edit the words here. Save, then reload the browser.
  ===================================================================
  Every slide starts with a header between two --- lines:
      scene:  which map move to play (see the list at the bottom)
      image:  optional photo name from /img (e.g. hagia_mihrab)
      align:  center   (optional: center this slide's text)
      layout: wide     (optional: full-width text, for the scholars and sources)
  Below the header, write normal Markdown:
      # Title             **bold**   *gold highlight*
      > quote             <cite>Source</cite> inside a quote
  Big numbers:
      ::: stats
      98° | Flat-map guess | wrong        (colors: mecca, wrong, axis, plain)
      :::
  Footnote:   Sources: Text here
  Speaker notes (press N):  Notes: text here   (must be the last part of the slide)
  Don't use --- inside a slide (use *** for a divider line).
  ===================================================================
-->

---
scene: cover
---
# Which Way Is Mecca?

Prayer, stone and the math of facing God

Notes: Title. Click Begin; the map fades in.

---
scene: question
align: center
---
> Turn your face toward the Sacred Mosque. Wherever you are, turn your faces toward it.
> <cite>Qur'an 2:144</cite>

***

## Which direction is it from Provo to Mecca?

Notes: Five times a day, wherever they are, Muslims turn toward the Kaaba in Mecca to pray. That direction is the qibla. So, quick poll: point to Mecca from this room. (Pause.) Most of you are pointing east, a little south. Let's check.

---
scene: flat
---
## On the map we grew up with: east-southeast

::: stats
98° | Straight line on a flat map | wrong
:::

Notes: On a flat map, the straight line from Provo to Mecca heads east-southeast, 98 degrees. That's what most of us pointed to. But the Earth isn't flat.

---
scene: globe
---
## Mecca is to the northeast!

::: stats
98° | Flat map | wrong
29° | True qibla | mecca
:::

The shortest path runs over Canada and Greenland. On a sphere, "straight" curves.

**So how did Muslims find this direction for 1,400 years, with no GPS?**

Notes: Wrap to the globe. The real shortest path, a great circle, leaves Provo heading north-northeast, 29 degrees. Mosques in North America have actually argued about this. Which raises the question: how did anyone get this right before satellites? The answer is a story told in three layers: belief, buildings and math.

---
scene: early
---
## The first two centuries: close enough

As Islam spread from Spain to Central Asia, Muslims prayed five times a day toward a city most would never see. They found it the way everyone found anything: the **sun, the stars, the winds**, and the direction their teachers had prayed.

The law asked for the *direction* of Mecca, not a surveyed line. Sincere effort counted.

Notes: Each blue beam is a mosque from Islam's first two centuries, pointing the way the building actually faces today, measured from its footprint. The gold needle is true Mecca. Some are close, some are off by 30 or 40 degrees. And that was fine: the jurists taught that if you're far away, facing the general direction, with sincere effort, makes the prayer valid. Function first, precision later. (Course: Five Pillars; Guide to Muslim Prayers; Voll; Weiss on law as an ethical effort.)

---
scene: sky
---
## The Kaaba points at the sky

Its long walls face where **Canopus**, the brightest star of the southern sky, rises. Its short walls face the **sunrise at midsummer**.

The building is a compass written in stone.

Notes: This alignment was noticed by astronomers Gerald Hawkins and David King. Watch: Canopus rises at 149 degrees, right along the Kaaba's long axis. Then the midsummer sun comes up at 65 degrees, along the short axis. For people who navigated deserts by the stars, the Kaaba's walls were already pointing at the sky they knew.

---
scene: walls
---
<svg class="kaaba-key" viewBox="0 0 150 150" aria-hidden="true">
<rect x="40" y="40" width="70" height="70" fill="#111" transform="rotate(45 75 75)"/>
<line x1="75" y1="26" x2="124" y2="75" stroke="#e0a93b" stroke-width="7"/>
<line x1="124" y1="75" x2="75" y2="124" stroke="#79c19a" stroke-width="7"/>
<line x1="75" y1="124" x2="26" y2="75" stroke="#c79be0" stroke-width="7"/>
<line x1="26" y1="75" x2="75" y2="26" stroke="#7fb0ff" stroke-width="7"/>
<text x="75" y="14" fill="#fff" font-size="12" text-anchor="middle">N</text>
</svg>

## Face your wall

Medieval scholars divided the world into sectors around the Kaaba. Whichever wall faced your region, you faced it too, using the same star or sunrise that wall was built toward.

No math needed, and usually within a few dozen degrees.

Notes: This is what historians call "sacred geography." Syria and Egypt face the northwest wall; Iraq and Persia the northeast wall, with the door; Yemen the southeast. If you knew your wall, you knew which rising star or sunrise to face. It's practical, it's local, and it's built into the architecture. Two buildings show how well it worked.

---
scene: damascus
---
## Damascus, 715: face south

The Umayyad caliphs built their great mosque facing **due south**, the direction the Prophet's Companions had prayed in Syria.

::: stats
175° | Building | axis
165° | Mecca | mecca
10° | Off by | plain
:::

Notes: The Umayyad Mosque in Damascus, the capital of the first great Islamic empire. It faces due south, following the Companions who first prayed there. Mecca is really 165 degrees, so it's 10 degrees off. In Syria, "south" works. Now watch what happens when that rule travels.

---
scene: cordoba
---
## Córdoba, 785: south, again

The last Umayyad prince fled Damascus for Spain and built Córdoba's great mosque. It faces south-southeast, like home. From Spain, Mecca is almost **due east**.

::: stats
150° | Building | axis
100° | Mecca | mecca
50° | Off by | wrong
:::

Notes: Abd al-Rahman, the Umayyad prince who escaped to Spain, built this mosque, and its builders kept the orientation of Syria. A rule that worked in Damascus is 50 degrees off in Córdoba. Copying a direction only works if you don't move very far. To get it right from anywhere, you need a different tool: mathematics. (Course: How Islamic Architecture Shaped Europe; Khamseen on the mihrab.)

---
scene: scholars
layout: wide
---
## Then came the math

Around 800, Baghdad's **House of Wisdom** translated Greek and Indian astronomy into Arabic, and scholars across the empire turned the qibla into a problem they could solve.

<div class="tiles">
<div class="tile"><img src="img/khwarizmi.jpg" alt=""><div class="tn">al-Khwarizmi</div><div class="td">c. 780–850 · Baghdad</div><p>His book <i>al-jabr</i> gave us <b>algebra</b>; his name gave us <b>algorithm</b>. He also wrote astronomical tables.</p></div>
<div class="tile"><img src="img/astrolabe.jpg" alt=""><div class="tn">Habash al-Hasib</div><div class="td">d. c. 870 · Baghdad</div><p>One of the first <b>exact solutions</b> to the qibla problem, and an early use of the <b>tangent</b>.</p></div>
<div class="tile"><img src="img/biruni.jpg" alt=""><div class="tn">al-Biruni</div><div class="td">973–1048 · Ghazni</div><p>Measured the Earth and wrote a whole book on finding cities' <b>coordinates</b>, so the qibla could be computed.</p></div>
<div class="tile"><img src="img/khalili.jpg" alt=""><div class="tn">al-Khalili</div><div class="td">c. 1365 · Damascus</div><p>Timekeeper of the Umayyad Mosque. His <b>table</b> gives the qibla for every latitude and longitude: about <b>2,900 answers</b>.</p></div>
</div>

Notes: Even al-Ghazali, who distrusted the philosophers, wrote in Deliverance from Error that mathematics is demonstrative and nothing in it contradicts religion. These four span 600 years. Al-Khwarizmi's name literally became "algorithm." Habash and al-Biruni solved the qibla exactly. And al-Khalili, in the same Damascus mosque we just saw, made a lookup table: find your latitude and longitude, read off your qibla.

---
scene: math
---
## The triangle

You, Mecca and the North Pole make a triangle on the sphere. Know two latitudes and one longitude difference, and **spherical trigonometry** gives you the angle: your qibla.

Notes: Here's the idea in 20 seconds. Draw the line from the North Pole down to you, and from the North Pole down to Mecca. Those sides come from your latitudes. The angle between them at the pole is the difference in longitude. Close the triangle, and the angle at your corner is the qibla. One formula, any city: watch it work for Córdoba, Delhi, Jakarta... and Provo: 29 degrees, the answer from the start. (You can drag the white dot.)

---
scene: hagia
---
## Istanbul, 1453: the church that was turned

Hagia Sophia was built as a church, facing east. When it became a mosque, the walls stayed put. The **mihrab** and the prayer rugs were turned toward Mecca, off-center.

::: stats
124° | Building | axis
152° | Mecca | mecca
28° | Off by | wrong
:::

Notes: When the Ottomans took Constantinople, they couldn't rotate a 1,000-year-old building. So they rotated the inside: the mihrab sits off-center, and the rows of worshippers stand at an angle to the walls. Architecture adapting to the qibla, instead of the other way around. (Course: From Hagia Sophia to Süleymaniye; DW on Hagia Sophia.)

---
scene: zayed
---
## Abu Dhabi, 2007: built on the math

The Sheikh Zayed Grand Mosque was laid out with the same spherical trigonometry, now run in software.

::: stats
257° | Building | axis
260° | Mecca | mecca
3° | Off by | plain
:::

Notes: A modern mosque designed from scratch with the math: its axis is within 3 degrees of Mecca. The same idea Habash and al-Biruni worked out over a thousand years ago.

---
scene: finale
---
## Every line ends in a circle

One instruction, *face Mecca*, kept asking a harder question for a thousand years. Muslims answered it with the sky, then with buildings, then with mathematics.

Faith didn't compete with the math here. It asked the question the math grew up to answer, and that math, algebra and algorithms and the tangent, is now everyone's.

Notes: Every line on this globe is a city facing Mecca. The rules that draw them came out of a religious question, and they're in the phone in your pocket. That's what I find beautiful about the Islamic humanities: worship that turned into geometry, architecture and astronomy that the whole world now uses. Thank you.

---
scene: sources
layout: wide
---
## Sources

<div class="cols">
<h3>Course materials</h3>
<p>Qur'an 2:142–150, with Sells, <i>Approaching the Qur'an</i>.</p>
<p>Afsaruddin, "What Is the Islamic World?"; Voll, "Islam" (historical overview).</p>
<p>Met Museum, "The Five Pillars of Islam"; "Guide to Muslim Prayers"; "The Islamic Pilgrimage to Mecca Explained."</p>
<p>Weiss, <i>The Spirit of Islamic Law</i>, ch. 1.</p>
<p>al-Ghazali, <i>Deliverance from Error</i>.</p>
<p>Milwright, "Islamic Art, Architecture and Glazed Ware" (NCHI 4); Khamseen, "Mihrab" and "Qubba."</p>
<p>"How Islamic Architecture Shaped Europe"; "From Hagia Sophia to Süleymaniye Mosque"; DW, "Turkish court rules Hagia Sophia can revert to a mosque."</p>
<p>TED-Ed, "The Complex Geometry of Islamic Design."</p>
<h3>Beyond the course</h3>
<p>Hawkins & King, "On the Orientation of the Ka'ba," <i>Journal for the History of Astronomy</i> 13 (1982).</p>
<p>King, <i>World-Maps for Finding the Direction and Distance to Mecca</i> (Brill, 1999); King, "The Sacred Geography of Islam."</p>
<p>King, <i>Astronomy in the Service of Islam</i> (Variorum, 1993).</p>
<p>al-Biruni, <i>Tahdid nihayat al-amakin</i>, trans. Ali (1967).</p>
<p>Berggren, <i>Episodes in the Mathematics of Medieval Islam</i> (2nd ed., 2016).</p>
<p>Building axes measured from OpenStreetMap footprints; imagery Esri; portraits from Soviet stamps (1973, 1983); al-Khalili's table, Damascus copy.</p>
</div>

Notes: Flash this at the end.
