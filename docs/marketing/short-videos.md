# Short video clips (YouTube Shorts, Instagram Reels, TikTok)

Format: vertical 1080x1920, 30-45 seconds, captions burned in, one idea per clip. The lesson player is the footage:
no face or voice needed (text-to-speech or music + captions both work).

## Recording plan (about 1 hour for 5 clips)

1. Open the lesson in Chrome, press **⤢ Focus**, switch to **Beginner**, set speed **1x**, turn **Predict off**.
2. Make the window phone-shaped: DevTools → device toolbar → 430x932 (or record a phone directly with its screen recorder).
3. Record with OBS (or the phone's recorder). Press Play and let autoplay run through the step.
4. Edit in CapCut (free): trim to 30-45 s, add the hook as a big caption in the first 2 seconds, auto-captions for the voice-over,
   end card "Free at papacode.dev" for 3 seconds.
5. Post with the title as the hook, the lesson URL in the description (or link in bio), 3-5 hashtags:
   #python #coding #learnpython #interviewprep #programming (swap for #sql, #machinelearning, #ai as fits).
6. Post at a steady rhythm (e.g. Mon/Wed/Fri). Track views per clip in each app and make more of what works.

Tip: the **📷 Share** button on any step makes a still image of that frame. Use it for the thumbnail / cover.

## Scripts

### 1. "This Python bug changes a list you never touched" (names are labels)
Lesson: https://papacode.dev/python/names-are-labels/
- 0-2 s hook (caption): "Why did a change?"
- 2-12 s: code `a = [1, 2]; b = a; b.append(3); print(a)`. VO: "We only changed b... but a changed too."
- 12-30 s: memory view arrows. VO: "Because b = a doesn't copy. Both names point at the same list. Python names are labels, not boxes."
- 30-38 s: VO: "Want a copy? Use a.copy() or list(a)."
- End card: "Watch it line by line, free: papacode.dev"

### 2. "The interview trap: def f(items=[])" (mutable default argument)
Lesson: https://papacode.dev/python/mutable-default-argument/
- Hook: "Guess the output." Show `add(1)`, `add(2)` with Predict on; pause 2 s on the Predict card.
- Reveal `[1, 2]`. VO: "The default list is made once, when def runs, and shared by every call."
- Fix (caption): `def add(item, items=None):` then `if items is None: items = []`.
- End: "More interview traps: papacode.dev"

### 3. "is vs == in 30 seconds"
Lesson: https://papacode.dev/python/is-vs-equals/
- Hook: "These are equal... but not the same."
- VO: "== compares values. is compares identity: the same object in memory." Show the two arrows to two lists.
- VO: "Use is only for None."

### 4. "What a SQL JOIN really does"
Lesson: https://papacode.dev/sql/inner-join/
- Hook: "A JOIN starts with every pair of rows."
- Show the pair table appear, then rows fading as ON filters them. VO: "Then it keeps only the pairs where ON is true."
- End: "Every clause animated: papacode.dev/sql"

### 5. "Bias vs variance on one chart"
Lesson: https://papacode.dev/machine-learning/bias-vs-variance/
- Hook: "Is your model too simple or too clever?"
- VO over the plot: "Underfit: wrong everywhere. Overfit: perfect on training, bad on new data."
- VO: "More data fixes variance, not bias."

### 6. "Why AI agents get expensive"
Lesson: https://papacode.dev/ai-agents/the-react-loop-step-by-step/
- Hook: "Every agent step costs more than the last."
- VO over the loop diagram: "Think, call a tool, read the result, repeat, and the whole history is sent again each time."
- VO: "Trim tool outputs. Set a step budget."

### 7. "Daily interview question" (repeatable series)
- Screen-record the hub's "Interview question of the day". Hook: "Can you answer this in 10 seconds?"
- Show the four options, 5-second countdown, then the answer. End: "New question every day at papacode.dev".
- This one can be posted daily with almost no editing.
