# Weekly emails (Kit broadcasts)

How to send: Kit → Send → Broadcasts → New. Paste the subject, preview text and body. Plain-text style works best
(no images needed). Send on the same day each week (suggestion: Tuesday 9 AM IST). Each email: one concept, one
interview question with the answer one click away, one call to action.

Rotate the call to action: the daily question on the hub, a part quiz, a 30-day path, the timed mock interview.

---

## Issue 1: Python names are labels

**Subject:** Python doesn't copy your list (and interviewers know it)
**Preview:** One picture that fixes a whole class of bugs.

Hi,

Here's the idea that makes the rest of Python click: a variable is a label stuck on an object, not a box holding a value.

    a = [1, 2]
    b = a
    b.append(3)
    print(a)   # [1, 2, 3]

`b = a` didn't copy anything. It stuck a second label on the same list. That's why changing `b` "changed" `a`.

Watch it happen in memory, one line at a time (3 minutes):
https://papacode.dev/python/names-are-labels/

**Interview question of the week:** Is Python pass-by-value or pass-by-reference?
Think about it, then check your answer in the last step of the lesson above.

**Try this:** the Python developer 30-day path, about 20 minutes a day:
https://papacode.dev/paths/python-developer/

Papa Code

---

## Issue 2: The mutable default argument

**Subject:** The one-line Python bug that shows up in every interview
**Preview:** def add(item, items=[]) looks harmless. It isn't.

Hi,

    def add(item, items=[]):
        items.append(item)
        return items

    add(1)   # [1]
    add(2)   # [1, 2]  ... wait, what?

The default list is made once, when Python runs the `def` line, and every call shares it. Fix: default to `None`
and make a new list inside.

See the shared list grow, step by step:
https://papacode.dev/python/mutable-default-argument/

**Interview question:** When are default argument values evaluated in Python?

**Test yourself:** take the Part 3 quiz (Functions), 80% to pass:
https://papacode.dev/python/quiz/3/

---

## Issue 3: is vs ==

**Subject:** is vs == (and why 256 is special)
**Preview:** Same value doesn't mean same object.

Hi,

`==` asks "same value?". `is` asks "same object?". Use `is` only for `None` (and other singletons).
Small ints and short strings are cached by CPython, which is why `is` sometimes "works" by accident.

The animated lesson: https://papacode.dev/python/is-vs-equals/

**Interview question:** Why should you write `x is None` and not `x == None`?

**Your daily habit:** one interview question a day on the home page, two minutes: https://papacode.dev/

---

## Issue 4: INNER JOIN, row by row

**Subject:** What a JOIN really does (it starts with every pair)
**Preview:** Watch the rows survive the ON condition.

Hi,

A join starts from every pair of rows, then keeps only the pairs where the ON condition is true.
Once you see that, LEFT JOIN, duplicate rows and "why did my count double?" all make sense.

Watch it run on a tiny table: https://papacode.dev/sql/inner-join/

**Interview question:** Does the order you write INNER JOINs in matter for the result?

**Practise:** the SQL lessons now have a live editor. Write the query, press Submit, get it checked in your browser.

---

## Issue 5: SQL vs NoSQL in a system design interview

**Subject:** "Why did you pick that database?"
**Preview:** The answer interviewers want isn't "because it scales".

Hi,

Pick storage by access patterns and consistency needs, not by fashion. Say what you read and write, how often,
and what must never be wrong. Then name the database.

The diagram, animated: https://papacode.dev/system-design/sql-vs-nosql/

**Interview question:** How do you justify a database choice in a system design interview?

**Under the clock:** try a 10-question timed mock interview for Backend engineer:
https://papacode.dev/interview-questions/mock/?role=backend-engineer

---

## Issue 6: Bias vs variance

**Subject:** Your model is too simple, or too clever
**Preview:** The one ML trade-off every interviewer asks about.

Hi,

High bias: the model underfits; it's wrong on training data too. High variance: it memorises the training data
and fails on new data. More data helps variance, not bias.

See both on one plot: https://papacode.dev/machine-learning/bias-vs-variance/

**Interview question:** Your model scores 99% on training data and 70% on validation. What's wrong, and what do you try first?

**Plan it:** Machine learning engineer in 30 days: https://papacode.dev/paths/machine-learning-engineer/

---

## Issue 7: Prompting, RAG or fine-tuning?

**Subject:** Prompt, RAG or fine-tune? (they're not rivals)
**Preview:** The Gen AI design question in one picture.

Hi,

Start with prompting. Add RAG when the model needs facts it doesn't have. Fine-tune when it needs a behaviour or
format it can't learn from examples in the prompt. They stack.

Animated: https://papacode.dev/generative-ai/fine-tuning-vs-prompting-vs-rag/

**Interview question:** Can you combine RAG with a fine-tuned model?

**Finish a course, get a certificate:** finish every lesson of a course and make a free certificate to add to LinkedIn.

---

## Issue 8: The ReAct loop

**Subject:** Why AI agents get more expensive every step
**Preview:** Think, act, observe, repeat, and resend everything.

Hi,

An agent loop is: the model thinks, calls a tool, reads the result, and goes again. Every turn resends the whole
history, so long tool outputs make each step slower and pricier. Trim them.

Step through it: https://papacode.dev/ai-agents/the-react-loop-step-by-step/

**Interview question:** Why do agent runs get more expensive over time?

**Path:** Agentic AI engineer in 30 days: https://papacode.dev/paths/agentic-ai-engineer/

---

### Ideas for later issues
Data leakage (/machine-learning/data-leakage/), the GIL (/python/the-gil/), generators (/python/generators-and-yield/),
shallow vs deep copy (/python/shallow-vs-deep-copy/), window functions, caching strategies, attention (/generative-ai/attention-animated/).
