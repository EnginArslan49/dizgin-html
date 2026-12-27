// Güvenli adlandırma işlemleri bu dosyada toplandı.
async function exists(dir, name) {
  try { await dir.getFileHandle(name); return true; }
  catch (e) { if (e.name === 'TypeMismatchError') return true; if (e.name === 'NotFoundError') return false; throw e; }
}
// Adlar iki aşamada değiştirildi; hata veya durdurmada geri alındı.
export async function transact(dir, jobs, signal, onStep) {
  const guard = async () => {
    if (signal.aborted) throw new Error('stopped');
    if (await dir.queryPermission({ mode: 'readwrite' }) !== 'granted') throw new Error('permission');
  };
  const done = [];
  const move = async (job, to) => {
    await guard();
    const current = await dir.getFileHandle(job.at);
    if (!await current.isSameEntry(job.handle)) throw new Error('changed');
    const file = await current.getFile();
    if (file.size !== job.size || file.lastModified !== job.mtime) throw new Error('changed');
    if (await exists(dir, to)) throw new Error('exists');
    await job.handle.move(to);
    done.push({ job, from: job.at }); job.at = to;
    onStep(done.length, jobs.length * 2);
  };
  try {
    for (const j of jobs) { // verify every source before touching anything
      j.at = j.old;
      const f = await (await dir.getFileHandle(j.old)).getFile();
      if (f.size !== j.size || f.lastModified !== j.mtime) throw new Error('changed');
    }
    const tag = Math.random().toString(36).slice(2, 6);
    for (const j of jobs) await move(j, `~dzg-${tag}~${j.old}`);
    for (const j of jobs) await move(j, j.neu);
    return { ok: true, stuck: [] };
  } catch (error) {
    const stuck = [];
    for (const { job, from } of done.reverse()) {
      try {
        if (await exists(dir, from)) throw new Error('exists');
        await job.handle.move(from); job.at = from;
      } catch { if (!stuck.includes(job)) stuck.push(job); }
    }
    return { ok: false, error: error.message, failed: error.name, stuck };
  }
}
