/** Every bidder holds the same numbered paddle everywhere, worked out from their id. */
export const paddleNumber = (id = '') => {
  let hash = 2166136261; // FNV-1a, so ids that are nearly the same get unrelated numbers
  for (const character of String(id)) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  hash ^= hash >>> 15;
  return 100 + ((hash >>> 0) % 900);
};
