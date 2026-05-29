global.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

global.requestAnimationFrame = (cb: FrameRequestCallback): number => {
  return setTimeout(() => cb(Date.now()), 16) as unknown as number;
};
