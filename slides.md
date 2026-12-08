<!--
  ===================================================================
  SLIDES: edit the words here. Save, then reload the browser.
  ===================================================================
  Every slide starts with a header between two --- lines:
      scene:  which map move to play, in slide order: cover question flat globe early
              damascus cordoba sky walls scholars math zayed hagia finale sources
              (each one is defined in src/app.js, SCENES)
      image:  optional photo name from /img, without .jpg (none in use now)
      align:  center   (optional: center this slide's text)
      width:  70       (optional: text box width, as % of the window; none in use now)
      layout: split    (optional: card on the right, globe on the left; the scholars slide)
      layout: wide     (optional: full-width text; the sources slide)
      layout: closing  (optional: text in the left half, its > quote as a gold callout on the right; the finale)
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
# All (Prayers) Lead to (Mecca)

The Geographic Tradition and Computation of Facing God

Notes: Title. Click Begin; the map fades in.

---
scene: question
align: center
---
> "Turn your face toward the Sacred Mosque.<br>
> Wherever you are, turn your faces toward it."
> <cite>Qur'an 2:144</cite>

***

## Which Direction Is It from Provo to Mecca?

Notes: Five times a day, wherever they are, Muslims turn toward the Kaaba in Mecca to pray. That direction is the qibla. So, quick poll: point to Mecca from this room. (Pause.) Most of you are pointing east, a little south. Let's check.

---
scene: flat
---
## On the Map We Grew Up With: East-Southeast

::: stats
98° | Straight line on a flat map | wrong
:::

Notes: On a flat map, the straight line from Provo to Mecca heads east-southeast, 98 degrees. That's what most of us pointed to. But the Earth isn't flat.

---
scene: globe
---
## Mecca Is to the Northeast!

::: stats
98° | Flat map | wrong
29° | True qibla | mecca
:::

In reality, the shortest path runs over Canada and Greenland. Remember, on a sphere, "straight" lines actually curve.

**So how did Muslims find this direction for 1,400 years, with no GPS?**

Notes: Wrap to the globe. The real shortest path, a great circle, leaves Provo heading north-northeast, 29 degrees. Mosques in North America have actually argued about this. Which raises the question: how did anyone get this right before satellites? The answer is a story told in three layers: belief, buildings and math.

---
scene: early
---
## The First Couple Centuries

As Islam spread from Spain to Central Asia, most communities found the qibla by following precedent: *new mosques faced the way the Prophet's Companions had first prayed in that region.* Facing the general direction of Mecca was often enough for the practitioner, and a working knowledge of where the sun and stars rose and set helped keep worshippers grounded in the "right" direction.

---
scene: damascus
---
## Damascus, 715 CE: Face South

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
## Córdoba, 785 CE: South, Again

The last Umayyad prince fled Damascus for Spain and built Córdoba's great mosque. It faces south-southeast, like home. From Spain, Mecca is almost **due east**.

::: stats
150° | Building | axis
100° | Mecca | mecca
50° | Off by | wrong
:::

Notes: Abd al-Rahman, the Umayyad prince who escaped to Spain, built this mosque, and its builders kept the orientation of Syria. A rule that worked in Damascus is 50 degrees off in Córdoba. Copying a direction only works if you don't move very far. By the 800s, scholars had two answers to that problem. (Course: How Islamic Architecture Shaped Europe; Khamseen on the mihrab.)

---
scene: sky
---
## The Kaaba: An Astronomical Compass

Incredibly, the Kaaba's long axis points to where **Canopus**, the brightest star in the southern sky, rises. Its short axis also points to the **sunrise at midsummer**.

Notes: The first answer starts with the building itself. Everything modern disappears; it's just the Kaaba under the night sky. Canopus rises at 149 degrees, right along the Kaaba's long axis. Then the midsummer sun comes up at 65 degrees, along the short axis. Astronomers Gerald Hawkins and David King measured this, but the medieval texts already knew it. For people who crossed deserts by the stars, the building already pointed at the sky they knew.

---
scene: walls
---
## Face Your Wall

By the 9th century, scholars were devised a system that divided the world into sectors based on where the walls of the Kaaba were facing (which were not precisely but roughly facing north, east, south and west). Wherever you were, you faced that wall and used the same star and sunrise to reverse-engineer its general direction.

Notes: Scholars turned that into a map of the world, what historians call "sacred geography." The earliest surviving scheme is Ibn Khurradadhbih's, from the later 800s, and about thirty texts carry the tradition on for centuries. Syria and Egypt face the northwest wall; Iraq and Persia the northeast wall, with the door; Yemen the southeast. If you knew your wall, you knew which rising star or sunrise to face. It's folk astronomy written down, drawing on Arabian star lore far older than Islam. But it's still only as good as the sector you're in. The second answer came out of Baghdad. (King, "The Sacred Geography of Islam"; King and Lorch, History of Cartography.)

---
scene: scholars
layout: split
---
## Then Came the Math

Around 800 CE, Baghdad's **House of Wisdom** translated Greek and Indian astronomy, and scholars across the empire turned the qibla into a problem they could solve.

<div class="tiles">
<div class="tile"><img src="img/khwarizmi.jpg" alt=""><div class="tn">al-Khwarizmi</div><div class="td">c. 780–850 CE · Baghdad</div><p>His book <i>al-jabr</i> gave us <b>algebra</b>; and the term <b>algorithm</b> is derived from his name. Also also wrote astronomical tables.</p></div>
<div class="tile"><img src="img/astrolabe.jpg" alt=""><div class="tn">Habash al-Hasib</div><div class="td">d. c. 870 CE · Baghdad</div><p>Proposed one of the first <b>exact solutions</b> to the qibla problem, and an early use of the <b>tangent</b>.</p></div>
<div class="tile"><img src="img/biruni.jpg" alt=""><div class="tn">al-Biruni</div><div class="td">973–1048 CE · Ghazni</div><p>Measured the Earth and wrote a whole book on finding cities' <b>coordinates</b>, so that the qibla could be computed.</p></div>
<div class="tile"><img src="img/khalili.jpg" alt=""><div class="tn">al-Khalili</div><div class="td">c. 1365 CE · Damascus</div><p>Timekeeper of the Umayyad Mosque. His <b>table</b> gives the qibla for every latitude and longitude: about <b>2,900 answers</b>.</p></div>
</div>

Notes: Even al-Ghazali, who distrusted the philosophers, wrote in Deliverance from Error that mathematics is demonstrative and nothing in it contradicts religion. These four span 600 years. Al-Khwarizmi's name literally became "algorithm." Habash and al-Biruni solved the qibla exactly. And al-Khalili, in the same Damascus mosque we just saw, made a lookup table: find your latitude and longitude, read off your qibla.

---
scene: math
---
## Using Spherical Trig

To do this, you can use your position, Mecca and the North Pole make a type of "triangle" on the sphere. As long as you know the two latitudes and just one longitude difference, you ahve enough to determine the angle towards Mecca, or your qibla.

Notes: Here's the idea in 20 seconds. Draw the line from the North Pole down to you, and from the North Pole down to Mecca. Those sides come from your latitudes. The angle between them at the pole is the difference in longitude. Close the triangle, and the angle at your corner is the qibla. One formula, any city: watch it work for Córdoba, Delhi, Jakarta... and Provo: 29 degrees, the answer from the start. (You can drag the white dot.)

---
scene: zayed
---
## Abu Dhabi, 2007 CE: Built on the Math

The Sheikh Zayed Grand Mosque was laid out with the same spherical trigonometry, now run in software.

::: stats
257° | Building | axis
260° | Mecca | mecca
3° | Off by | plain
:::

Notes: A modern mosque designed from scratch with the math: its axis is within 3 degrees of Mecca. The same idea Habash and al-Biruni worked out over a thousand years ago. But not every mosque got to start from scratch.

---
scene: hagia
---
## Istanbul, 1453 CE: The Church That Was Turned

Hagia Sophia was built as a church, facing east. When it became a mosque, the **mihrab** and the prayer rugs were simply turned toward Mecca, off-center.

::: stats
124° | Building | axis
152° | Mecca | mecca
28° | Off by | wrong
:::

Notes: Go back to 1453. When the Ottomans took Constantinople, they couldn't rotate a 1,000-year-old building. So they rotated the inside: the mihrab sits off-center, and the rows of worshippers stand at an angle to the walls. Architecture adapting to the qibla, instead of the other way around. (Course: From Hagia Sophia to Süleymaniye; DW on Hagia Sophia.)

---
scene: finale
layout: closing
---
## Every Line Ends in a Circle

For over a thousand years, determining how to *face Mecca* went from following tradition to inspiring some of the most brilliant mathematical and astronomical minds to solve this problem.

Al-Ghazali once wrote in *Deliverance from Error* that mathematics is demonstrative and nothing in it contradicts religion. I find it stunning that Muslims not only venerated God in art and architecture, but also in learning science and geography... and that their faith has been foundational for modern science and math.

> Perhaps they were among the best to understand what it means to "seek learning even by study and also by faith"?

Notes: Every line on this globe is a city facing Mecca. The rules that draw them came out of a religious question, and they're in the phone in your pocket. That's what I find beautiful about the Islamic humanities: worship that turned into geometry, architecture and astronomy that the whole world now uses. Thank you.

---
scene: sources
layout: wide
---
## Sources

<div class="cols">
<h3>Course Materials</h3>
<p>Qur'an 2:142–150, with Sells, <i>Approaching the Qur'an</i>.</p>
<p>Afsaruddin, "What Is the Islamic World?"; Voll, "Islam" (historical overview).</p>
<p>Met Museum, "The Five Pillars of Islam"; "Guide to Muslim Prayers"; "The Islamic Pilgrimage to Mecca Explained."</p>
<p>Weiss, <i>The Spirit of Islamic Law</i>, ch. 1.</p>
<p>al-Ghazali, <i>Deliverance from Error</i>.</p>
<p>Milwright, "Islamic Art, Architecture and Glazed Ware" (NCHI 4); Khamseen, "Mihrab" and "Qubba."</p>
<p>"How Islamic Architecture Shaped Europe"; "From Hagia Sophia to Süleymaniye Mosque"; DW, "Turkish court rules Hagia Sophia can revert to a mosque."</p>
<p>TED-Ed, "The Complex Geometry of Islamic Design."</p>
<h3>Other Fascinating Sources to Look At!</h3>
<p>Hawkins & King, "On the Orientation of the Ka'ba," <i>Journal for the History of Astronomy</i> 13 (1982).</p>
<p>King, <i>World-Maps for Finding the Direction and Distance to Mecca</i> (Brill, 1999); King, "The Sacred Geography of Islam."</p>
<p>King, <i>Astronomy in the Service of Islam</i> (Variorum, 1993).</p>
<p>King & Lorch, "Qibla Charts, Qibla Maps, and Related Instruments," <i>History of Cartography</i> 2.1 (Chicago, 1992).</p>
<p>al-Biruni, <i>Tahdid nihayat al-amakin</i>, trans. Ali (1967).</p>
<p>Berggren, <i>Episodes in the Mathematics of Medieval Islam</i> (2nd ed., 2016).</p>
<p>Building axes measured from OpenStreetMap footprints; imagery Esri; portraits from Soviet stamps (1973, 1983); al-Khalili's table, Damascus copy.</p>
</div>

Notes: Flash this at the end.
