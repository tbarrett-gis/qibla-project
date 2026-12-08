<!--
  ===================================================================
  SLIDES: edit the words here. Save, then reload the browser.
  ===================================================================
  Every slide starts with a header between two --- lines:
      scene:  which map move to play (see the list at the bottom)
      image:  optional photo name from /img (e.g. hagia_mihrab)
      align:  center   (optional: center this slide's text)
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

Prayer, Stone, and the Mathematics of Facing God

Notes: Title. Click Begin; the map fades in.

---
scene: question
align: center
---
> Turn your face toward the Sacred Mosque. Wherever you are, turn your faces toward it.
> <cite>Qur'an 2:144</cite>

***

## Which direction is it from Provo to Mecca?

Notes: Get them to point. Most people point east or southeast. "Hold that thought."

---
scene: flat
---
## Which direction is it from Provo to Mecca?

On a flat map, the straight line points east-southeast.

::: stats
98° | Flat map | wrong
:::

Notes: Let the arrow finish. "That's what most of you pointed. It's wrong."

---
scene: globe
---
::: stats
98° | Flat map | wrong
29° | True qibla | mecca
:::

## Mecca is to the Northeast!

The shortest path from Provo to Mecca crosses **Canada and Greenland**. The flat map was off by about 70°.

Then how did Muslims manage to know where to pray for 1,400 years?

Notes: The map wraps into a globe. Let the gold arrow finish before talking.

---
scene: hagia
image: hagia_mihrab
---
# A Church, Re-Aimed

A church faces east; a mosque faces Mecca. When Hagia Sophia became a mosque in 1453, its **mihrab was set off-center**, turned toward Mecca.

::: stats
124° | Building | axis
152° | Mecca | mecca
28° | Off by | wrong
:::

Sources: Hagia Sophia → Süleymaniye; Khamseen: Mihrab

Notes: White arrow = the way the building points. Gold arrow = Mecca. The gap is the story.

---
scene: suley
image: suleymaniye
---
# Built for Mecca

In 1557 the architect **Sinan** built the Süleymaniye from scratch, with courtyard, dome and mihrab on *one axis aimed at Mecca.* Close, but not perfect.

::: stats
138° | Building | axis
152° | Mecca | mecca
14° | Off by | plain
:::

Sources: Milwright, Islamic Art & Architecture

Notes: Same city, 1.5 km away. The whole complex is a giant compass needle.

---
scene: cordoba
image: cordoba_mihrab
---
# The Mosque That Faces the Wrong Way

Córdoba's Great Mosque (785) faces almost **south**; Mecca is **east-southeast**. One theory: its builders copied the qibla of *Damascus*, where Mecca really is south.

::: stats
150° | Building | axis
100° | Mecca | mecca
50° | Off by | wrong
:::

**So how did anyone get it right?**

Sources: How Islamic Architecture Shaped Europe

Notes: Muslims prayed here for 450 years, ~50° off. End on the question that opens the math section.

---
scene: sky
image: astrolabe
---
# First, the Sky

The Kaaba is aligned with the sky: its long axis toward the rising of **Canopus**, its short axis toward **midsummer sunrise**. Early Muslims found the qibla by watching the sky.

Sources: Hawkins & King (1982)

Notes: Folk astronomy: observation, no equations.

---
scene: baghdad
image: library
---
# Then, the Math

In 9th-century Baghdad, the House of Wisdom turned the qibla into a **triangle on a sphere**: you, Mecca, the North Pole. Solving it took *spherical trigonometry*.

::: stats
200° | Qibla from Baghdad | mecca
:::

Sources: al-Ghazali, Deliverance from Error

Notes: Medieval GIS: coordinates + a spherical model = a bearing.

---
scene: samarkand
image: ulughbeg
---
# Precision as Devotion

In the 1420s, Ulugh Beg cut a sextant with a **40-meter radius** into a Samarkand hillside. His tables fixed the coordinates of cities, and so their qibla.

::: stats
240° | Qibla from Samarkand | mecca
:::

Sources: Baburnama

Notes: They did this science *because* of worship.

---
scene: finale
image: hajj
---
# Every Line Ends in a Circle

A civilization bent **its law, its buildings and its science** toward one point.

Sources: Weiss, Spirit of Islamic Law

Notes: 30 seconds. Close on the Hajj image.

<!--
  Scenes available: cover, question, flat, globe, hagia, suley, cordoba, sky, baghdad, samarkand, finale
  (the camera moves and arrows for each live in src/app.js → SCENES)
-->
