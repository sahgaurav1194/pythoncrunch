// Python visualizer: traces learner code in Pyodide (CPython compiled to WebAssembly), off the main thread.
// tracer.py is the same tracer the lesson build uses. The page restarts this worker if a run takes too long.
const BASE = 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/';
const ready = (async () => {
  const { loadPyodide } = await import(BASE + 'pyodide.mjs');
  const py = await loadPyodide({ indexURL: BASE });
  py.FS.writeFile('/home/pyodide/pics.py', await (await fetch(new URL('./pics.py', import.meta.url))).text());
  py.runPython('import sys; sys.path.insert(0, "/home/pyodide"); import pics');
  const tracer = await (await fetch(new URL('./tracer.py', import.meta.url))).text();
  py.runPython(tracer);
  return py;
})();
ready.then(() => postMessage({ type: 'ready' }), (e) => postMessage({ type: 'fail', error: String(e) }));

onmessage = async (e) => {
  const { id, code } = e.data;
  let py;
  try { py = await ready; } catch (err) { return postMessage({ id, type: 'done', result: { frames: [], error: 'Could not load Python: ' + err } }); }
  try {
    await py.loadPackagesFromImports(code);
    postMessage({ id, type: 'start' });
    py.globals.set('_code', code);
    const out = py.runPython('visualize(_code)');
    postMessage({ id, type: 'done', result: JSON.parse(out) });
  } catch (err) {
    postMessage({ id, type: 'done', result: { frames: [], error: String(err).split('\n').slice(-4).join('\n') } });
  }
};
