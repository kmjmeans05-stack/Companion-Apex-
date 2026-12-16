// Web Worker for asynchronous, non-blocking deep-diff computation
self.onmessage = (e: MessageEvent<{ id: string; current: any; previous: any }>) => {
  const { id, current, previous } = e.data;

  if (current === previous) {
    self.postMessage({ id, delta: null });
    return;
  }

  if (!current && previous) {
    self.postMessage({ id, delta: null });
    return;
  }

  if (!previous) {
    self.postMessage({ id, delta: current });
    return;
  }

  const delta: Record<string, any> = {};
  let hasChanges = false;

  const checkEquality = (val1: any, val2: any) => {
    return JSON.stringify(val1) === JSON.stringify(val2);
  };

  const keys = Object.keys(current || {});
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    if (!checkEquality(current[key], previous ? previous[key] : undefined)) {
      delta[key] = current[key];
      hasChanges = true;
    }
  }

  self.postMessage({ id, delta: hasChanges ? delta : null });
};
