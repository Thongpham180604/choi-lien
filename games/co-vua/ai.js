// Web Worker: máy tính nước đi ở luồng riêng để giao diện không bị đứng.
import { bestMove } from './logic.js';
self.onmessage = (e) => {
  const { state, level, id } = e.data;
  self.postMessage({ id, move: bestMove(state, level) });
};
