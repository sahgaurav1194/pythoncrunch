// Papa practice: runs learner Python in Pyodide (CPython compiled to WebAssembly), off the main thread.
// The page kills and restarts this worker if a run takes too long (e.g. an infinite loop).
const BASE = 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/';
const ready = (async () => {
  const { loadPyodide } = await import(BASE + 'pyodide.mjs');
  const py = await loadPyodide({ indexURL: BASE });
  const [harness, mistake] = await Promise.all(['harness.py', 'mistake.py'].map(async (f) => (await fetch(new URL(f, import.meta.url))).text()));
  py.runPython(harness + '\nimport json as _json\n');
  py.runPython(mistake); // "See your own mistake"
  return py;
})();
ready.then(() => postMessage({ type: 'ready' }), (e) => postMessage({ type: 'fail', error: String(e) }));

onmessage = async (e) => {
  const { id, code, tests, solution } = e.data;
  let py;
  try { py = await ready; } catch (err) { return postMessage({ id, type: 'done', result: { stdout: '', error: 'Could not load Python: ' + err, tests: [] } }); }
  try {
    await py.loadPackagesFromImports(solution ? code + '\n' + solution : code);
    postMessage({ id, type: 'start' });
    py.globals.set('_code', code);
    py.globals.set('_tests', JSON.stringify(tests || []));
    if (solution) { // "See your own mistake": compare with a correct run
      py.globals.set('_solution', solution);
      const found = py.runPython('_json.dumps(find_mistake(_code, _solution, _json.loads(_tests)))');
      return postMessage({ id, type: 'done', result: JSON.parse(found) });
    }
    const out = py.runPython("_r = run(_code, _json.loads(_tests))\nfor _t in _r['tests']: _t.pop('value', None)\n_json.dumps(_r)");
    postMessage({ id, type: 'done', result: JSON.parse(out) });
  } catch (err) {
    postMessage({ id, type: 'done', result: { stdout: '', error: String(err).split('\n').slice(-4).join('\n'), tests: [] } });
  }
};
