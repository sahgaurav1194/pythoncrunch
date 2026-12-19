// "Explain my error": common Python and SQL error messages, explained in plain words.
// Used by the paste-and-explain tool on /errors/ (matched in the browser, no server) and by one SEO page per error at /errors/<slug>/.
// `re` is tested case-insensitively against the pasted text, in list order, so put specific patterns before general ones.
// Text uses `backticks` for code (rendered by md() in sheets.ts). Original writing; lessons linked are our own.

export interface ErrorDoc {
  slug: string;
  lang: 'python' | 'sql';
  /** The message as people see it (and search for it). */
  name: string;
  re: string;
  /** One sentence: what it means. */
  short: string;
  why: string;
  causes: string[];
  bad: string;
  good: string;
  lessons: [string, string][];
}

export const ERRORS: ErrorDoc[] = [
  // ---------- Python ----------
  {
    slug: 'nameerror-name-is-not-defined', lang: 'python', name: "NameError: name 'x' is not defined", re: "NameError: name '?([^' ]+)'? is not defined",
    short: 'Python reached a name it has never been given a value for, so it has nothing to look up.',
    why: 'A name only exists after something assigns it: `x = ...`, `def x`, `import x` or a `for x in`. Python searches the local scope, then enclosing functions, then the module, then built-ins. If none has the name, you get a NameError on the exact line that used it.',
    causes: ['A typo or wrong capital letter: `Print` instead of `print`, `count` vs `Count`.', 'Using a variable before the line that creates it, or inside a branch that did not run.', 'Forgetting quotes, so `hello` is read as a name instead of the string `"hello"`.', 'Forgetting an import such as `import math` before `math.sqrt`.'],
    bad: 'print(total)\ntotal = 10', good: 'total = 10\nprint(total)',
    lessons: [['/python/variables-and-values/', 'Variables and values'], ['/python/legb-scope/', 'LEGB scope'], ['/python/reading-errors/', 'Reading errors']],
  },
  {
    slug: 'unboundlocalerror-local-variable-referenced-before-assignment', lang: 'python', name: "UnboundLocalError: cannot access local variable 'x' where it is not associated with a value", re: "UnboundLocalError|local variable '?[^' ]+'? referenced before assignment",
    short: 'A function assigns to a name somewhere, so Python treats it as local everywhere in that function, and you read it before the assignment.',
    why: 'Python decides which names are local when it compiles the function, not line by line. One `x += 1` or `x = ...` anywhere in the body makes `x` local for the whole function, even the lines above it. Reading it before it gets a value raises this error. (Older Pythons say "local variable referenced before assignment".)',
    causes: ['Updating a global counter inside a function without `global count`.', 'Updating a variable from an outer function without `nonlocal`.', 'Assigning the variable only inside an `if` that did not run.'],
    bad: 'count = 0\ndef add():\n    count += 1', good: 'count = 0\ndef add():\n    global count\n    count += 1',
    lessons: [['/python/unbound-local-error/', 'UnboundLocalError'], ['/python/global-and-nonlocal/', 'global and nonlocal']],
  },
  {
    slug: 'typeerror-can-only-concatenate-str-not-int-to-str', lang: 'python', name: 'TypeError: can only concatenate str (not "int") to str', re: 'can only concatenate (str|list|tuple)|unsupported operand type\\(s\\)',
    short: 'You used `+` (or another operator) between two kinds of values that do not combine, like text and a number.',
    why: 'Python never guesses a conversion for you. `"Age: " + 5` could mean text or maths, so it refuses. Each type decides what `+`, `-` and `*` mean for it; "unsupported operand type(s)" is the same problem with other operators or types, such as `None + 1`.',
    causes: ['Gluing text and a number: `"Total: " + total`.', 'A value you expected to be a number is still text, for example from `input()` or a CSV file.', 'A function returned `None` and you added to it.'],
    bad: 'age = 30\nprint("Age: " + age)', good: 'age = 30\nprint(f"Age: {age}")',
    lessons: [['/python/f-strings/', 'f-strings'], ['/python/dynamic-and-duck-typing/', 'Dynamic and duck typing'], ['/python/strings/', 'Strings']],
  },
  {
    slug: 'typeerror-nonetype-object-is-not-subscriptable', lang: 'python', name: "TypeError: 'NoneType' object is not subscriptable", re: "'NoneType' object is not (subscriptable|iterable)",
    short: 'You used `[...]` or a loop on something that is `None`, usually the result of a function that returns nothing.',
    why: 'A function without `return` gives back `None`. So do in-place methods like `list.sort()`, `list.append()` and `dict.update()`. Store that result and then index or loop over it, and Python finds `None` where you expected a list or dict.',
    causes: ['`items = items.sort()` (sort changes the list and returns `None`).', 'A function that prints its result instead of returning it.', 'A lookup such as `re.match` or `dict.get` that found nothing and returned `None`.'],
    bad: 'nums = [3, 1, 2]\nnums = nums.sort()\nprint(nums[0])', good: 'nums = [3, 1, 2]\nnums.sort()          # or: nums = sorted(nums)\nprint(nums[0])',
    lessons: [['/python/none-the-null-object/', 'None, the null object'], ['/python/print-vs-return/', 'print vs return']],
  },
  {
    slug: 'attributeerror-nonetype-object-has-no-attribute', lang: 'python', name: "AttributeError: 'NoneType' object has no attribute 'x'", re: "'NoneType' object has no attribute",
    short: 'The value before the dot is `None`, so it has none of the methods you are calling.',
    why: 'Same root as most `None` errors: something you expected to return an object returned `None` instead. Find where the variable got its value and check that call.',
    causes: ['Chaining after an in-place method: `text.split().sort().reverse()`.', '`re.match(...)` found no match, then you called `.group()`.', 'A function forgot its `return`.'],
    bad: 'import re\nm = re.match(r"\\d+", "abc")\nprint(m.group())', good: 'import re\nm = re.match(r"\\d+", "abc")\nif m:\n    print(m.group())',
    lessons: [['/python/none-the-null-object/', 'None, the null object'], ['/python/regular-expressions/', 'Regular expressions']],
  },
  {
    slug: 'attributeerror-object-has-no-attribute', lang: 'python', name: "AttributeError: 'list' object has no attribute 'x'", re: "AttributeError: .*has no attribute",
    short: 'You asked an object for a method or field it does not have.',
    why: 'Each type has its own set of attributes. Lists have `append` but not `add`; strings have `upper` but not `push`. Python looks the name up on the object, then its class and parent classes, and raises this when none has it.',
    causes: ['A method from another type or language: `list.push`, `dict.has_key`, `str.length`.', 'A typo in an attribute name.', 'The variable holds a different type than you think, so print `type(x)`.', 'An instance attribute set only in a method that never ran.'],
    bad: 'nums = [1, 2]\nnums.push(3)', good: 'nums = [1, 2]\nnums.append(3)',
    lessons: [['/python/attribute-lookup/', 'Attribute lookup'], ['/python/lists/', 'Lists'], ['/python/classes-and-instances/', 'Classes and instances']],
  },
  {
    slug: 'typeerror-object-is-not-callable', lang: 'python', name: "TypeError: 'int' object is not callable", re: "object is not callable",
    short: 'You put `( )` after something that is not a function, often because a variable hid a built-in.',
    why: 'Parentheses mean "call this". If the name now points at a number, string or list, there is nothing to call. A common trap is naming a variable `list`, `str`, `sum` or `max`, which hides the built-in for the rest of the scope.',
    causes: ['Shadowing a built-in: `sum = 0` and later `sum(nums)`.', 'Missing operator: `2(3 + 4)` instead of `2 * (3 + 4)`.', 'Calling a property or attribute that is a value, not a method.'],
    bad: 'sum = 0\ntotal = sum([1, 2, 3])', good: 'total_so_far = 0\ntotal = sum([1, 2, 3])',
    lessons: [['/python/names-are-labels/', 'Names are labels'], ['/python/first-class-functions/', 'First-class functions']],
  },
  {
    slug: 'typeerror-missing-required-positional-argument', lang: 'python', name: "TypeError: f() missing 1 required positional argument: 'x'", re: "missing \\d+ required (positional|keyword-only) argument",
    short: 'You called a function with fewer arguments than it needs.',
    why: 'Every parameter without a default must get a value. With methods, `self` is filled in for you only when you call through an instance, so calling `MyClass.method()` directly also triggers this.',
    causes: ['Leaving out an argument.', 'Calling a method on the class instead of an instance: `Dog.bark()` vs `Dog().bark()`.', 'Forgetting `self` handling: defining `def bark():` inside a class.'],
    bad: 'def greet(name, greeting):\n    return f"{greeting}, {name}"\ngreet("Asha")', good: 'def greet(name, greeting="Hello"):\n    return f"{greeting}, {name}"\ngreet("Asha")',
    lessons: [['/python/functions/', 'Functions'], ['/python/args-and-kwargs/', '*args and **kwargs'], ['/python/keyword-and-positional-only/', 'Keyword and positional-only']],
  },
  {
    slug: 'typeerror-takes-positional-arguments-but-were-given', lang: 'python', name: 'TypeError: f() takes 1 positional argument but 2 were given', re: "takes (from )?\\d+ (to \\d+ )?positional arguments? but \\d+ (was|were) given",
    short: 'You passed more arguments than the function accepts. Inside classes, the extra one is usually `self`.',
    why: 'When you call `obj.method(x)`, Python passes `obj` as the first argument. If the method was written `def method(x):`, it gets two arguments for one slot.',
    causes: ['A method missing `self` in its definition.', 'Passing a tuple\'s items separately when the function wants the tuple, or the other way round.', 'Calling the wrong function with a similar name.'],
    bad: 'class Dog:\n    def bark(times):\n        return "woof" * times\nDog().bark(2)', good: 'class Dog:\n    def bark(self, times):\n        return "woof" * times\nDog().bark(2)',
    lessons: [['/python/classes-and-instances/', 'Classes and instances'], ['/python/functions/', 'Functions']],
  },
  {
    slug: 'typeerror-unhashable-type-list', lang: 'python', name: "TypeError: unhashable type: 'list'", re: "unhashable type",
    short: 'You used a list, dict or set as a dictionary key or set item, but keys must never change.',
    why: 'Dicts and sets find items by hash. If a key could change after it was stored, its hash would change and the item would be lost. So mutable types refuse to be hashed. Use a tuple (or frozenset) instead.',
    causes: ['`{[1, 2]: "a"}` or `set([[1], [2]])`.', 'Grouping by a list value, such as `counts[row] += 1` where `row` is a list.', 'pandas: putting a list in a column you then group by.'],
    bad: 'seen = set()\nseen.add([1, 2])', good: 'seen = set()\nseen.add((1, 2))',
    lessons: [['/python/sets-and-hashability/', 'Sets and hashability'], ['/python/dicts-are-hash-tables/', 'Dicts are hash tables'], ['/python/mutable-vs-immutable/', 'Mutable vs immutable']],
  },
  {
    slug: 'typeerror-object-is-not-iterable', lang: 'python', name: "TypeError: 'int' object is not iterable", re: "object is not iterable|cannot unpack non-iterable",
    short: 'You looped over, unpacked or passed to `list()` a single value that is not a collection.',
    why: '`for`, unpacking, `sum()`, `list()` and `in` all need something they can walk through item by item. A plain number or `None` is one value, not a sequence.',
    causes: ['`for i in len(items)` instead of `for i in range(len(items))`.', 'Unpacking a function result that returned one value or `None`.', 'Passing a number where a list was expected.'],
    bad: 'items = ["a", "b"]\nfor i in len(items):\n    print(i)', good: 'items = ["a", "b"]\nfor i, item in enumerate(items):\n    print(i, item)',
    lessons: [['/python/iterables-and-for/', 'Iterables and for'], ['/python/enumerate-zip-range/', 'enumerate, zip and range']],
  },
  {
    slug: 'indexerror-list-index-out-of-range', lang: 'python', name: 'IndexError: list index out of range', re: "IndexError|index out of range",
    short: 'You asked for a position the list (or string, or tuple) does not have.',
    why: 'Indexes start at 0, so a list of 3 items has positions 0, 1 and 2. `nums[3]` or `nums[len(nums)]` is one past the end. An empty list has no index 0 either.',
    causes: ['Off by one: `range(len(x) + 1)` or `x[len(x)]`.', 'Reading `x[0]` from an empty list.', 'Changing a list while looping over its indexes.', 'Assuming two lists have the same length.'],
    bad: 'nums = [10, 20, 30]\nprint(nums[3])', good: 'nums = [10, 20, 30]\nprint(nums[-1])      # last item\nif nums:\n    print(nums[0])',
    lessons: [['/python/lists/', 'Lists'], ['/python/slicing/', 'Slicing']],
  },
  {
    slug: 'keyerror', lang: 'python', name: "KeyError: 'x'", re: "KeyError",
    short: 'You looked up a dictionary key (or pandas column) that is not there.',
    why: '`d[key]` insists the key exists. Use `d.get(key, default)` when it may be missing, `in` to check first, or `collections.defaultdict` when you are counting or grouping. In pandas, a KeyError usually means a column name is spelled differently, has spaces, or a different case.',
    causes: ['A typo or different case: `"Name"` vs `"name"`.', 'Extra spaces in CSV headers, such as `" price"`.', 'Counting with `d[k] += 1` before setting `d[k]`.', 'JSON from an API that leaves out a field.'],
    bad: 'counts = {}\nfor w in ["a", "b", "a"]:\n    counts[w] += 1', good: 'counts = {}\nfor w in ["a", "b", "a"]:\n    counts[w] = counts.get(w, 0) + 1',
    lessons: [['/python/dictionaries/', 'Dictionaries'], ['/python/counter-and-defaultdict/', 'Counter and defaultdict'], ['/python/eafp-vs-lbyl/', 'EAFP vs LBYL']],
  },
  {
    slug: 'valueerror-invalid-literal-for-int-with-base-10', lang: 'python', name: "ValueError: invalid literal for int() with base 10: 'x'", re: "invalid literal for int\\(\\)|could not convert string to float",
    short: 'You turned text into a number, but the text is not a clean whole number.',
    why: '`int()` accepts only digits with an optional sign and surrounding spaces. `"3.5"`, `"1,000"`, `""` and `"12abc"` all fail. `float()` gives a similar "could not convert string to float" error.',
    causes: ['Decimal text into `int()`: use `int(float("3.5"))` or `float()`.', 'Commas, currency signs or units: `"₹1,200"`.', 'An empty string from a blank line or empty form field.', 'Reading a header row as data.'],
    bad: 'price = int("1,200")', good: 'price = int("1,200".replace(",", ""))',
    lessons: [['/python/numbers-and-math/', 'Numbers and math'], ['/python/try-except-else-finally/', 'try, except, else, finally']],
  },
  {
    slug: 'valueerror-too-many-values-to-unpack', lang: 'python', name: 'ValueError: too many values to unpack (expected 2)', re: "too many values to unpack|not enough values to unpack",
    short: 'The number of names on the left does not match the number of items on the right.',
    why: '`a, b = thing` needs `thing` to have exactly two items. Looping over a dict gives keys only, so `for k, v in d:` fails; use `d.items()`. Use `first, *rest = ...` when the count varies.',
    causes: ['`for k, v in my_dict:` without `.items()`.', 'Splitting a line that has more (or fewer) separators than expected.', 'A function that returns three values unpacked into two names.'],
    bad: 'ages = {"asha": 30}\nfor name, age in ages:\n    print(name, age)', good: 'ages = {"asha": 30}\nfor name, age in ages.items():\n    print(name, age)',
    lessons: [['/python/tuples-packing-unpacking/', 'Tuples, packing and unpacking'], ['/python/unpacking-tricks/', 'Unpacking tricks']],
  },
  {
    slug: 'zerodivisionerror-division-by-zero', lang: 'python', name: 'ZeroDivisionError: division by zero', re: "ZeroDivisionError",
    short: 'You divided by zero (or took a remainder `% 0`), which has no answer.',
    why: 'Python stops instead of returning infinity. The usual real bug is an average over an empty list, or a count that ended up 0. Check the divisor first, or decide what an empty case should return.',
    causes: ['Average of an empty list: `sum(x) / len(x)`.', 'A rate like `clicks / views` where views is 0.', 'A loop counter that never increased.'],
    bad: 'scores = []\navg = sum(scores) / len(scores)', good: 'scores = []\navg = sum(scores) / len(scores) if scores else 0',
    lessons: [['/python/numbers-and-math/', 'Numbers and math'], ['/python/truthiness/', 'Truthiness']],
  },
  {
    slug: 'indentationerror-expected-an-indented-block', lang: 'python', name: 'IndentationError: expected an indented block', re: "IndentationError|TabError|unindent does not match",
    short: 'The spaces at the start of a line do not match the block structure Python expects.',
    why: 'In Python, indentation is the block. After a line ending in `:` (`if`, `for`, `def`, `class`), the next line must be indented, and every line in that block must use the same amount. Mixing tabs and spaces makes lines look aligned when they are not.',
    causes: ['An empty `if` or `def` body: put `pass` there for now.', 'One line with 3 spaces among lines with 4.', 'Tabs and spaces mixed (set your editor to insert 4 spaces).', 'Pasting code from a web page or chat.'],
    bad: 'def todo():\n# fill in later\nprint("next")', good: 'def todo():\n    pass  # fill in later\nprint("next")',
    lessons: [['/python/if-elif-else/', 'if, elif, else'], ['/python/how-python-runs/', 'How Python runs']],
  },
  {
    slug: 'syntaxerror-invalid-syntax', lang: 'python', name: 'SyntaxError: invalid syntax', re: "SyntaxError",
    short: 'Python could not even read the code, so nothing ran. The real mistake is often on the line before the one shown.',
    why: 'Python parses the whole file before running it. A missing `:` , quote, bracket or comma confuses the parser, and it reports where it gave up. Newer versions add hints such as "\'(\' was never closed" or "Perhaps you forgot a comma?".',
    causes: ['Missing `:` after `if`, `for`, `def` or `class`.', 'An unclosed `(`, `[`, `{` or quote on an earlier line.', '`=` instead of `==` in a condition.', 'Python 2 code such as `print "hi"`.'],
    bad: 'if x == 1\n    print("one")', good: 'if x == 1:\n    print("one")',
    lessons: [['/python/reading-errors/', 'Reading errors'], ['/python/how-python-runs/', 'How Python runs'], ['/python/first-program/', 'Your first program']],
  },
  {
    slug: 'modulenotfounderror-no-module-named', lang: 'python', name: "ModuleNotFoundError: No module named 'x'", re: "ModuleNotFoundError|No module named|ImportError",
    short: 'Python could not find the package or file you imported in the environment that is running your code.',
    why: 'Each Python install and each virtual environment has its own packages. Installing with one `pip` and running with another `python` is the classic cause. Run `python -m pip install name` with the same `python` you run the script with.',
    causes: ['The package is not installed, or installed in a different environment.', 'The import name differs from the pip name: `import sklearn` comes from `pip install scikit-learn`, `import cv2` from `opencv-python`.', 'Your own file is named like the package (`pandas.py`, `random.py`) and hides it.', 'Running from a folder where your module is not on the path.'],
    bad: '$ pip install requests\n$ python3.12 app.py   # a different Python', good: '$ python -m venv .venv && source .venv/bin/activate\n$ python -m pip install requests\n$ python app.py',
    lessons: [['/python/import-system-and-module-cache/', 'The import system'], ['/python/modules-and-packages/', 'Modules and packages'], ['/dev-tools/virtual-environments/', 'Virtual environments']],
  },
  {
    slug: 'recursionerror-maximum-recursion-depth-exceeded', lang: 'python', name: 'RecursionError: maximum recursion depth exceeded', re: "RecursionError|maximum recursion depth",
    short: 'A function kept calling itself and never reached a stopping case.',
    why: 'Each call adds a frame to the call stack. Python stops at about 1,000 frames to protect memory. Either the base case is missing or never reached, or the input really is that deep and a loop fits better.',
    causes: ['No base case, or a base case the input skips (for example checking `n == 0` when `n` goes negative).', 'Not making the problem smaller on each call.', 'A property or `__getattr__` that calls itself.'],
    bad: 'def countdown(n):\n    print(n)\n    countdown(n - 1)', good: 'def countdown(n):\n    if n < 0:\n        return\n    print(n)\n    countdown(n - 1)',
    lessons: [['/python/recursion-and-call-stack/', 'Recursion and the call stack'], ['/python/lru-cache-memoization/', 'lru_cache memoization']],
  },
  {
    slug: 'filenotfounderror-no-such-file-or-directory', lang: 'python', name: "FileNotFoundError: [Errno 2] No such file or directory", re: "FileNotFoundError|No such file or directory",
    short: 'The path you opened does not exist from where your program is running.',
    why: 'Relative paths like `"data.csv"` are looked up from the current working directory, which is where you started Python, not where the script lives. Build the path from the script\'s own folder with `pathlib`.',
    causes: ['Running the script from a different folder.', 'A typo or wrong case in the file name (Linux and Mac servers care about case).', 'Backslashes in Windows paths without a raw string: use `r"C:\\data\\x.csv"` or forward slashes.'],
    bad: 'open("data.csv")', good: 'from pathlib import Path\nhere = Path(__file__).parent\nopen(here / "data.csv")',
    lessons: [['/python/files-and-pathlib/', 'Files and pathlib']],
  },
  {
    slug: 'runtimeerror-dictionary-changed-size-during-iteration', lang: 'python', name: 'RuntimeError: dictionary changed size during iteration', re: "changed size during iteration",
    short: 'You added or removed dictionary (or set) items while looping over it.',
    why: 'A dict loop walks the internal table in order. Adding or deleting entries can reshuffle that table, so Python stops rather than skip or repeat items. Loop over a copy of the keys, or build a new dict.',
    causes: ['Deleting matching keys inside `for k in d:`.', 'Adding new keys while looping.'],
    bad: 'stock = {"a": 0, "b": 3}\nfor k in stock:\n    if stock[k] == 0:\n        del stock[k]', good: 'stock = {"a": 0, "b": 3}\nstock = {k: v for k, v in stock.items() if v != 0}',
    lessons: [['/python/dict-and-set-internals/', 'Dict and set internals'], ['/python/comprehensions/', 'Comprehensions']],
  },
  {
    slug: 'jsondecodeerror-expecting-value', lang: 'python', name: 'json.decoder.JSONDecodeError: Expecting value: line 1 column 1 (char 0)', re: "JSONDecodeError|Expecting value: line \\d+",
    short: 'The text you parsed as JSON is not JSON, very often an empty string or an HTML error page.',
    why: '"line 1 column 1 (char 0)" means the very first character was wrong. That usually means you got nothing back, or an HTML page (`<html>...`) instead of JSON. Print the raw text before parsing it.',
    causes: ['An API returned an error page or empty body: check the status code first.', 'Reading an empty file.', 'Single quotes or trailing commas, which JSON does not allow.'],
    bad: 'import json\ndata = json.loads("")', good: 'import json\ntext = ""\ndata = json.loads(text) if text.strip() else {}',
    lessons: [['/python/json-and-csv/', 'JSON and CSV'], ['/ai-apps/calling-a-rest-api-with-httpx/', 'Calling a REST API']],
  },
  // ---------- SQL ----------
  {
    slug: 'sql-no-such-table', lang: 'sql', name: 'no such table / relation "x" does not exist', re: "no such table|relation \"?[\\w.]+\"? does not exist|Table '[^']+' doesn't exist|Invalid object name",
    short: 'The database cannot find a table with that name in the place it is looking.',
    why: 'SQLite says "no such table", PostgreSQL "relation does not exist", MySQL "Table doesn\'t exist", SQL Server "Invalid object name". Check spelling and plural vs singular, which schema or database you are connected to, and whether the table was created in this connection.',
    causes: ['A typo or singular/plural mix-up: `order` vs `orders`.', 'The table lives in another schema: `sales.orders`.', 'PostgreSQL folds unquoted names to lower case, so a table created as `"Orders"` must be queried as `"Orders"`.', 'Connected to a different (or new, empty) database file.'],
    bad: 'SELECT * FROM order;', good: 'SELECT * FROM orders;',
    lessons: [['/sql/tables-rows-columns/', 'Tables, rows and columns'], ['/sql/select-and-from/', 'SELECT and FROM']],
  },
  {
    slug: 'sql-no-such-column', lang: 'sql', name: 'no such column / column "x" does not exist', re: "no such column|column \"?[\\w.]+\"? does not exist|Unknown column|Invalid column name",
    short: 'A column name in your query is not in any table in the FROM clause, or it is an alias used too early.',
    why: 'Besides typos, the classic cause is using a SELECT alias in WHERE. The database runs FROM and WHERE before SELECT, so the alias does not exist yet. Repeat the expression, or wrap the query in a CTE.',
    causes: ['Using a SELECT alias in WHERE or GROUP BY (some databases allow it in GROUP BY, none in WHERE).', 'Double quotes around text: `WHERE city = "Pune"` reads `"Pune"` as a column in PostgreSQL. Use single quotes.', 'The column belongs to a table you did not join.'],
    bad: "SELECT price * qty AS total\nFROM orders\nWHERE total > 100;", good: "SELECT price * qty AS total\nFROM orders\nWHERE price * qty > 100;",
    lessons: [['/sql/logical-query-order/', 'The order a query really runs in'], ['/sql/where-filters/', 'WHERE filters rows']],
  },
  {
    slug: 'sql-must-appear-in-group-by', lang: 'sql', name: 'column must appear in the GROUP BY clause or be used in an aggregate function', re: "must appear in the GROUP BY|not in GROUP BY|isn't in GROUP BY|not contained in either an aggregate function or the GROUP BY",
    short: 'You grouped rows but also selected a column that has many values per group, so the database cannot pick one.',
    why: 'After `GROUP BY dept`, each output row stands for a whole group. A column like `name` has many values in that group. Either add it to GROUP BY, wrap it in an aggregate such as `MAX(name)`, or use a window function if you want detail rows. (SQLite quietly picks a value instead of failing, which hides the bug.)',
    causes: ['Selecting a detail column next to `COUNT(*)` or `SUM(...)`.', 'Wanting "the row with the top value per group": use `ROW_NUMBER()` instead.'],
    bad: 'SELECT dept, name, MAX(salary)\nFROM emp\nGROUP BY dept;', good: 'SELECT dept, MAX(salary) AS top_pay\nFROM emp\nGROUP BY dept;',
    lessons: [['/sql/group-by/', 'GROUP BY'], ['/sql/top-n-per-group/', 'Top N per group'], ['/sql/over-and-partition-by/', 'OVER and PARTITION BY']],
  },
  {
    slug: 'sql-aggregate-not-allowed-in-where', lang: 'sql', name: 'aggregate functions are not allowed in WHERE / misuse of aggregate', re: "aggregate functions are not allowed in WHERE|misuse of aggregate|Invalid use of group function|An aggregate may not appear in the WHERE clause",
    short: 'You filtered on `COUNT`, `SUM` or `AVG` in WHERE, but WHERE runs before groups exist. Use HAVING.',
    why: 'WHERE filters single rows before grouping. Totals per group only exist after GROUP BY, and HAVING is the filter that runs then.',
    causes: ['`WHERE COUNT(*) > 5` instead of `HAVING COUNT(*) > 5`.', 'Comparing each row to an overall average: use a subquery `WHERE salary > (SELECT AVG(salary) FROM emp)`.'],
    bad: 'SELECT dept, COUNT(*)\nFROM emp\nWHERE COUNT(*) > 5\nGROUP BY dept;', good: 'SELECT dept, COUNT(*)\nFROM emp\nGROUP BY dept\nHAVING COUNT(*) > 5;',
    lessons: [['/sql/having-vs-where/', 'HAVING vs WHERE'], ['/sql/scalar-and-in-subqueries/', 'Scalar and IN subqueries']],
  },
  {
    slug: 'sql-ambiguous-column-name', lang: 'sql', name: 'ambiguous column name / column reference "x" is ambiguous', re: "ambiguous column|is ambiguous|Ambiguous column name",
    short: 'Two joined tables both have a column with that name, and you did not say which one you mean.',
    why: 'After a join, `id` could mean `orders.id` or `customers.id`. Prefix columns with the table name or a short alias whenever you join.',
    causes: ['Selecting `id`, `name` or `created_at` after a join without a prefix.', 'Joining a table to itself without two different aliases.'],
    bad: 'SELECT id, name\nFROM orders\nJOIN customers ON orders.customer_id = customers.id;', good: 'SELECT o.id, c.name\nFROM orders AS o\nJOIN customers AS c ON o.customer_id = c.id;',
    lessons: [['/sql/inner-join/', 'INNER JOIN'], ['/sql/self-joins/', 'Self joins']],
  },
  {
    slug: 'sql-syntax-error', lang: 'sql', name: 'syntax error at or near "x"', re: "syntax error|near \"[^\"]*\": syntax|You have an error in your SQL syntax|Incorrect syntax near",
    short: 'The database could not parse the statement. Look at the word it names and the one just before it.',
    why: 'Clauses must come in a fixed order: SELECT, FROM, JOIN, WHERE, GROUP BY, HAVING, ORDER BY, LIMIT. A stray or missing comma, a reserved word used as a name, or a clause out of order all break parsing.',
    causes: ['A trailing comma before FROM: `SELECT a, b, FROM t`.', 'Clauses out of order, such as WHERE after GROUP BY.', 'A reserved word as a name (`order`, `user`, `group`): quote it or rename it.', 'Double quotes for text values instead of single quotes.'],
    bad: 'SELECT name, city,\nFROM users\nORDER BY city\nWHERE city = \'Pune\';', good: "SELECT name, city\nFROM users\nWHERE city = 'Pune'\nORDER BY city;",
    lessons: [['/sql/logical-query-order/', 'The order a query really runs in'], ['/sql/order-by-and-limit/', 'ORDER BY and LIMIT']],
  },
  {
    slug: 'sql-unique-constraint-failed', lang: 'sql', name: 'UNIQUE constraint failed / duplicate key value violates unique constraint', re: "UNIQUE constraint failed|duplicate key value violates unique|Duplicate entry|Violation of (PRIMARY KEY|UNIQUE KEY)",
    short: 'You inserted or updated a row with a key value that another row already has.',
    why: 'Primary keys and UNIQUE columns guarantee no repeats. The database rejects the whole statement. If you meant "insert or update", use an upsert: `INSERT ... ON CONFLICT (...) DO UPDATE` (SQLite, PostgreSQL) or `ON DUPLICATE KEY UPDATE` (MySQL).',
    causes: ['Re-running a load script that inserts the same rows again.', 'Hard-coding ids instead of letting the database generate them.', 'Duplicates inside the source data itself: dedupe first.'],
    bad: "INSERT INTO users (id, email) VALUES (1, 'a@x.com');\nINSERT INTO users (id, email) VALUES (1, 'b@x.com');", good: "INSERT INTO users (id, email) VALUES (1, 'b@x.com')\nON CONFLICT (id) DO UPDATE SET email = excluded.email;",
    lessons: [['/sql/keys-and-constraints/', 'Keys and constraints'], ['/sql/incremental-loads-with-upsert/', 'Incremental loads with upsert'], ['/sql/duplicates-and-dedupe/', 'Duplicates and dedupe']],
  },
  {
    slug: 'sql-not-null-constraint-failed', lang: 'sql', name: 'NOT NULL constraint failed / null value in column violates not-null constraint', re: "NOT NULL constraint failed|violates not-null constraint|cannot be null|Cannot insert the value NULL",
    short: 'A required column got no value (NULL).',
    why: 'Columns marked NOT NULL must always have a value. Leaving one out of an INSERT column list gives it NULL unless the column has a DEFAULT.',
    causes: ['Leaving a required column out of the INSERT.', 'A LEFT JOIN in an `INSERT ... SELECT` producing NULLs.', 'An UPDATE that sets a column from a subquery that found nothing.'],
    bad: "INSERT INTO users (email) VALUES ('a@x.com');  -- name is NOT NULL", good: "INSERT INTO users (email, name) VALUES ('a@x.com', 'Asha');",
    lessons: [['/sql/keys-and-constraints/', 'Keys and constraints'], ['/sql/null-three-valued-logic/', 'NULL and three-valued logic']],
  },
  {
    slug: 'sql-foreign-key-constraint-failed', lang: 'sql', name: 'FOREIGN KEY constraint failed / violates foreign key constraint', re: "FOREIGN KEY constraint failed|violates foreign key constraint|a foreign key constraint fails|conflicted with the FOREIGN KEY",
    short: 'A row points to a parent row that does not exist, or you deleted a parent that still has children.',
    why: 'A foreign key promises that, say, every `orders.customer_id` matches a real `customers.id`. Inserting an order for a missing customer, or deleting a customer who still has orders, would break that promise.',
    causes: ['Inserting child rows before their parent rows.', 'Deleting a parent row: delete the children first, or use `ON DELETE CASCADE` if that is truly wanted.', 'A typo in the referenced id.'],
    bad: 'DELETE FROM customers WHERE id = 7;  -- orders still use 7', good: 'DELETE FROM orders WHERE customer_id = 7;\nDELETE FROM customers WHERE id = 7;',
    lessons: [['/sql/keys-and-constraints/', 'Keys and constraints'], ['/sql/transactions-and-acid/', 'Transactions and ACID']],
  },
  {
    slug: 'sql-subquery-returns-more-than-one-row', lang: 'sql', name: 'more than one row returned by a subquery used as an expression', re: "more than one row returned by a subquery|Subquery returns more than 1 row|Subquery returned more than 1 value",
    short: 'A subquery used where one value belongs (after `=` or in SELECT) returned several rows.',
    why: '`WHERE dept_id = (SELECT ...)` needs exactly one value. If the subquery can return many, compare with `IN (SELECT ...)`, or make it return one row with an aggregate or `LIMIT 1` plus ORDER BY. (SQLite silently uses the first row instead of failing.)',
    causes: ['`=` where `IN` is needed.', 'A lookup that is not unique, such as finding a customer by name.'],
    bad: "SELECT * FROM emp\nWHERE dept_id = (SELECT id FROM dept WHERE city = 'Pune');", good: "SELECT * FROM emp\nWHERE dept_id IN (SELECT id FROM dept WHERE city = 'Pune');",
    lessons: [['/sql/scalar-and-in-subqueries/', 'Scalar and IN subqueries'], ['/sql/correlated-subqueries-exists/', 'Correlated subqueries and EXISTS']],
  },
  {
    slug: 'sql-division-by-zero', lang: 'sql', name: 'division by zero', re: "division by zero|Divide by zero error",
    short: 'A row has 0 in the column you divide by. PostgreSQL and SQL Server stop; SQLite and MySQL return NULL.',
    why: 'Use `NULLIF(divisor, 0)` so a zero becomes NULL and the result is NULL instead of an error. Also watch integer division: in many databases `1 / 2` is `0`, so multiply by `1.0` first.',
    causes: ['A rate where the denominator can be 0: clicks / views.', 'Growth % over a month with no sales.'],
    bad: 'SELECT clicks / views AS ctr FROM ads;', good: 'SELECT clicks * 1.0 / NULLIF(views, 0) AS ctr FROM ads;',
    lessons: [['/sql/case-expressions/', 'CASE expressions'], ['/sql/month-over-month-growth/', 'Month-over-month growth']],
  },
];

export const errorHref = (e: ErrorDoc) => `/errors/${e.slug}/`;
