// Tarefas pesadas em paralelo: `runAll(url, tarefas)` importa o módulo `url` em várias threads e chama as funções
// que ele exporta. Cada tarefa é [nome da função, ...argumentos]; os resultados voltam na ordem da lista.
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';

if (!isMainThread && workerData?.jobs) {
  const jobs = await import(workerData.jobs);
  parentPort.on('message', ({ i, task: [name, ...args] }) => {
    try {
      parentPort.postMessage({ i, out: jobs[name](...args) });
    } catch (e) {
      parentPort.postMessage({ i, error: `${name}(${args.join(', ')}): ${e.stack}` });
    }
  });
  parentPort.postMessage({ ready: true });
}

/** Deixa dois núcleos livres para o resto do computador */
const THREADS = Math.max(1, availableParallelism() - 2);

export function runAll(url, tasks) {
  return new Promise((resolve, reject) => {
    const results = Array(tasks.length);
    const errors = [];
    let [next, done] = [0, 0];
    const workers = Array.from(
      { length: Math.min(THREADS, tasks.length) },
      () => new Worker(new URL(import.meta.url), { workerData: { jobs: String(url) } }),
    );
    const stop = () => workers.forEach((w) => w.terminate());
    const feed = (w) => next < tasks.length && w.postMessage({ i: next, task: tasks[next++] });
    for (const w of workers) {
      w.on('error', (e) => (stop(), reject(e)));
      w.on('message', ({ ready, i, out, error }) => {
        if (!ready) {
          results[i] = out;
          if (error) errors.push(error);
          if (++done === tasks.length) return (stop(), errors.length ? reject(new Error(errors.join('\n'))) : resolve(results));
        }
        feed(w);
      });
    }
  });
}
