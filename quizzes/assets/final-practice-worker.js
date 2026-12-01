"use strict";
importScripts('https://cdn.jsdelivr.net/pyodide/v0.29.0/full/pyodide.js');
const runtime = String.raw`
import ast, builtins, contextlib, copy, io, json, tempfile, os
class Output(io.StringIO):
    def write(self, text):
        if self.tell() + len(text) > 10000:
            raise RuntimeError("Output limit exceeded")
        return super().write(text)

def check_policy(tree, task):
    forbidden = (ast.Import, ast.ImportFrom, ast.Break, ast.Continue, ast.ListComp, ast.DictComp, ast.SetComp, ast.GeneratorExp, ast.Lambda, ast.IfExp, ast.ClassDef)
    shortcuts = {"sum", "min", "max", "sorted", "sort", "count", "index", "find", "any", "all", "map", "filter", "reduce", "reversed", "enumerate", "zip", "eval", "exec", "compile", "__import__", "input"}
    for node in ast.walk(tree):
        if isinstance(node, forbidden):
            raise ValueError("Not allowed: " + type(node).__name__)
        if isinstance(node, (ast.For, ast.While)) and any(isinstance(child, ast.Return) for child in ast.walk(node)):
            raise ValueError("Do not use return to leave a loop")
        if isinstance(node, ast.Call):
            name = getattr(node.func, "id", getattr(node.func, "attr", ""))
            if name in shortcuts or (task == 3 and name == "str"):
                raise ValueError("Not allowed: " + name + "()")

def run_case(code, task, case):
    output = Output()
    data = copy.deepcopy(case.get("values"))
    before = copy.deepcopy(data)
    ns = {"__name__": "__main__"}
    if task == 0: ns["n"] = case["n"]
    if task == 1: ns["values"] = data
    expected = case["expected"] if task == 0 else tuple(case["expected"])
    with tempfile.TemporaryDirectory() as folder:
        fixture = os.path.join(folder, "orders.txt")
        if task == 2:
            with open(fixture, "w", encoding="utf-8", newline="") as f: f.write(case["file"])
        def practice_open(name, mode="r", *args, **kwargs):
            if task != 2 or name != "orders.txt" or mode not in ("r", "rt"):
                raise ValueError("Only orders.txt may be opened in read mode")
            return open(fixture, mode, *args, **kwargs)
        ns["__builtins__"] = dict(vars(builtins), open=practice_open)
        try:
            with contextlib.redirect_stdout(output), contextlib.redirect_stderr(output):
                exec(code, ns, ns)
                if task == 3:
                    position = output.tell()
                    digit = ns["digit_sum"](case["n"])
                    if "target" in case:
                        count = ns["count_digit_sum"](data, case["target"])
                    else:
                        count = ns["count_digit_sum"](data)
                    actual = (digit, count)
                    if output.tell() != position: raise ValueError("Return values; do not print inside the functions")
                else:
                    actual = ns["result"]
            def same(a,b):
                if type(a) is not type(b): return False
                if isinstance(b,(list,tuple)):
                    return len(a)==len(b) and all(same(x,y) for x,y in zip(a,b))
                return a==b
            passed = same(actual, expected) and data == before
            if task != 3 and not output.getvalue().strip():
                return {"passed":False,"actual":repr(actual),"error":"Print the result as requested", "output":output.getvalue()}
            return {"passed":passed,"actual":repr(actual)[:500],"expected":repr(expected),"output":output.getvalue()}
        except Exception as e:
            return {"passed":False,"error":(type(e).__name__+": "+str(e))[:500],"output":output.getvalue()}

def run_request(payload):
    req = json.loads(payload)
    try:
        tree = ast.parse(req["code"])
        check_policy(tree, req["task"])
        code = compile(tree,"<practice>","exec")
    except Exception as e:
        return json.dumps({"error":str(e)[:500]})
    return json.dumps({"cases":[run_case(code,req["task"],case) for case in req["cases"]]})
`;
self.onmessage = async ({data}) => {
  try {
    const python = await loadPyodide();
    python.runPython(runtime);
    python.globals.set('practice_payload',JSON.stringify(data));
    self.postMessage({ready:true});
    self.postMessage(JSON.parse(python.runPython('run_request(practice_payload)')));
  } catch(e) { self.postMessage({unavailable:true,error:String(e.message||e)}); }
};
