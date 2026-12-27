// Runs one learner program inside a loaded Pyodide. Used by the worker, and by the
// tests, which load the same Pyodide in Node.

const HARNESS = `
import ast, builtins, io, json, linecache, math, os, random, re, shutil, sys, traceback, types

FILE = "program.py"
HOME = "/home/learner"
MAX_OUTPUT = 20000


class NeedsAnswer(BaseException):
    pass


class TooMuchOutput(BaseException):
    pass


class Screen(io.TextIOBase):
    encoding = "utf-8"

    def __init__(self, show):
        self.show, self.size, self.full = show, 0, False

    def writable(self):
        return True

    def write(self, text):
        if not isinstance(text, str):
            raise TypeError(f"write() argument must be str, not {type(text).__name__}")
        room = MAX_OUTPUT - self.size
        if text and room > 0:
            self.show(text[:room])
        self.size += len(text)
        if self.size > MAX_OUTPUT:
            self.full = True
            raise TooMuchOutput
        return len(text)


first_modules, first_environ = set(sys.modules), dict(os.environ)
real = {name: getattr(sys, name) for name in ("stdin", "stdout", "stderr", "argv", "path")}
real_builtins = dict(vars(builtins))


def tidy():
    for name in set(sys.modules) - first_modules:
        if (getattr(sys.modules[name], "__file__", None) or "").startswith(HOME):
            del sys.modules[name]
    os.environ.clear()
    os.environ.update(first_environ)
    vars(builtins).update(real_builtins)
    os.chdir("/")
    shutil.rmtree(HOME, ignore_errors=True)
    os.makedirs(HOME)
    os.chdir(HOME)


def show_error(error, screen):
    vars(builtins).update(real_builtins)
    # Leave out this file's own steps, so the message matches the one on a computer.
    steps = error.__traceback__
    while steps and steps.tb_frame.f_code.co_filename != FILE:
        steps = steps.tb_next
    screen.size, screen.full = 0, False
    traceback.print_exception(type(error), error.with_traceback(steps), steps, file=screen)


def run(code, answers, seed, show, after=None, tree=None):
    answers, asked, screen = list(answers), [], Screen(show)

    def ask(prompt=""):
        screen.write(str(prompt))
        if len(asked) == len(answers):
            raise NeedsAnswer
        asked.append(answers[len(asked)])
        screen.write(asked[-1] + "\\n")
        return asked[-1]

    tidy()
    random.seed(seed)
    main = types.ModuleType("__main__")
    main.__file__ = FILE
    earlier_main = sys.modules.get("__main__")
    sys.modules["__main__"] = main
    sys.argv, sys.path = [FILE], [HOME, *real["path"]]
    sys.stdin, sys.stdout, sys.stderr = io.StringIO(), screen, screen
    builtins.input = ask
    linecache.cache[FILE] = (len(code), None, code.splitlines(True), FILE)
    try:
        exec(compile(tree or code, FILE, "exec", dont_inherit=True), main.__dict__)
        result = "done"
        if after:
            after(main.__dict__)
    except NeedsAnswer:
        result = "asking"
    except TooMuchOutput:
        result = "too-much"
    except SystemExit as stop:
        if isinstance(stop.code, str):
            screen.write(stop.code + "\\n")
        result = "done"
    except BaseException as error:
        show_error(error, screen)
        missing = isinstance(error, ModuleNotFoundError)
        offline = isinstance(error, (OSError, RuntimeError)) and any(
            step.filename.endswith(("/urllib/request.py", "/http/client.py", "/socket.py", "/ssl.py"))
            for step in traceback.extract_tb(error.__traceback__)
        )
        result = "no-module" if missing else "offline" if offline else "error"
    finally:
        for name, value in real.items():
            setattr(sys, name, value)
        sys.modules["__main__"] = earlier_main
        tidy()
    # A program with a bare "except:" can swallow the stop signals.
    return "too-much" if screen.full else result


def lines_of(text):
    lines = [line.rstrip() for line in text.splitlines()]
    while lines and not lines[-1]:
        lines.pop()
    return lines


def same(got, want):
    if isinstance(got, bool) or isinstance(want, bool):
        return got is want
    if isinstance(got, (int, float)) and isinstance(want, (int, float)):
        return math.isclose(got, want, rel_tol=1e-9, abs_tol=1e-9)
    if isinstance(got, (list, tuple)) and type(got) is type(want):
        return len(got) == len(want) and all(map(same, got, want))
    if isinstance(got, dict) and isinstance(want, dict):
        return got.keys() == want.keys() and all(same(got[key], want[key]) for key in want)
    return type(got) is type(want) and got == want


PARTS = {
    "for": (ast.For, ast.comprehension), "while": (ast.While,), "if": (ast.If, ast.IfExp), "def": (ast.FunctionDef,),
    "return": (ast.Return,), "f-string": (ast.JoinedStr,), "with": (ast.With,), "try": (ast.Try,),
    "import": (ast.Import, ast.ImportFrom), "class": (ast.ClassDef,), "break": (ast.Break,), "continue": (ast.Continue,),
}


def uses(code, part):
    try:
        tree = ast.parse(code)
    except SyntaxError:
        return False
    if part == "comment":
        import tokenize
        return any(token.type == tokenize.COMMENT for token in tokenize.generate_tokens(io.StringIO(code).readline))
    if part in PARTS:
        return any(isinstance(node, PARTS[part]) for node in ast.walk(tree))
    return any(getattr(node, "id", getattr(node, "attr", None)) == part for node in ast.walk(tree))


def last_line(text):
    lines = lines_of(text)
    return lines[-1] if lines else ""


# Changes the example data in a program, to see that the answer is worked out and not just printed.
def swapped(code, pairs):
    tree, found = ast.parse(code), set()
    for node in ast.walk(tree):
        if not isinstance(node, ast.Constant):
            continue
        for i, (old, new) in enumerate(pairs):
            if isinstance(old, str) and isinstance(node.value, (str, bytes)):
                if isinstance(node.value, bytes):
                    old, new = old.encode(), new.encode()
                if old in node.value:
                    node.value = node.value.replace(old, new)
                    found.add(i)
                    break
            elif type(node.value) in (int, float) and not isinstance(old, str) and node.value == old:
                node.value = new
                found.add(i)
                break
            elif node.value == str(old):
                node.value = str(new)
                found.add(i)
                break
    return tree if len(found) == len(pairs) else None


# "12.5" is in "£12.50" but not in "£12.55", and "Cat" is not in "Cats".
def has_piece(piece, text):
    end = ""
    if piece[-1:].isalpha():
        end = r"(?![^\\W\\d_])"
    elif piece[-1:].isdigit():
        end = r"(?!\\d*[1-9])" if re.search(r"\\.\\d+$", piece) else r"(?!\\d|\\.\\d*[1-9])"
    return re.search(re.escape(piece) + end, text) is not None


# Runs the learner's program afresh for each check, so one check cannot upset the next.
def check(code, checks):
    results = []
    for wanted in json.loads(checks):
        if "uses" in wanted:
            results.append({"ok": any(uses(code, part) for part in wanted["uses"].split("|"))})
            continue
        shown, answer, tree = [], {}, None
        if "swap" in wanted:
            try:
                tree = swapped(code, wanted["swap"])
            except SyntaxError:
                pass
            else:
                if tree is None:
                    results.append({"ok": False, "why": "no-value"})
                    continue

        def after(names):
            before = len("".join(shown))
            if "expr" not in wanted:
                return
            got = eval(compile(wanted["expr"], "check", "eval"), names)
            answer.update(ok=same(got, eval(wanted["value"], {})), got=repr(got)[:300], printed="".join(shown)[before:][:300])

        result = run(code, wanted.get("inputs", []), 1, shown.append, after, tree)
        text = "".join(shown)
        if result == "asking":
            results.append({"ok": False, "why": "asks"})
        elif result == "too-much":
            results.append({"ok": False, "why": "too-much"})
        elif result != "done":
            results.append({"ok": False, "why": "error", "got": last_line(text)[:300]})
        elif "expr" in wanted:
            results.append(answer)
        elif "prints" in wanted:
            got, want = lines_of(text), lines_of(wanted["prints"])
            squash = lambda lines: "".join("".join(lines).split()).lower()
            results.append({"ok": got == want, "got": "\\n".join(got)[:600], "close": got != want and squash(got) == squash(want)})
        else:
            missing = [piece for piece in wanted["shows"] if not has_piece(piece, text)]
            extra = [piece for piece in wanted.get("hides", []) if has_piece(piece, text)]
            results.append({"ok": not missing and not extra, "got": "\\n".join(lines_of(text))[:600], "missing": missing, **({"why": "extra", "extra": extra} if extra and not missing else {})})
    return json.dumps(results)


(run, check)
`

// Output reaches the page line by line at first, then in larger pieces.
const EARLY_LINES = 200
const FLUSH_MS = 60

/**
 * @returns {(code: string, answers: string[], seed: number, onOutput: (text: string) => void) => string}
 * 'done', 'error', 'asking' (input() wants another answer), 'too-much' (output was cut),
 * 'no-module' (an import is not part of Python) or 'offline' (it tried to reach the internet).
 */
export function createSession(pyodide) {
    const scope = pyodide.globals.get('dict')()
    const parts = pyodide.runPython(HARNESS, { globals: scope })
    const runProgram = parts.get(0)
    const checkProgram = parts.get(1)

    const session = (code, answers, seed, onOutput) => {
        let waiting = ''
        let lines = 0
        let last = 0
        const flush = () => {
            if (waiting) onOutput(waiting)
            waiting = ''
            last = Date.now()
        }
        const show = (text) => {
            waiting += text
            if (text.includes('\n')) lines += 1
            if ((text.includes('\n') && lines < EARLY_LINES) || Date.now() - last > FLUSH_MS) flush()
        }
        const given = pyodide.toPy(answers)
        try {
            return runProgram(code, given, seed, show)
        } finally {
            given.destroy()
            flush()
        }
    }
    // One result for each check in an exercise: see CodeExercise.jsx.
    session.check = (code, checks) => JSON.parse(checkProgram(code, JSON.stringify(checks)))
    return session
}
