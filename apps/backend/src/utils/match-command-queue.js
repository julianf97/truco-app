const queues = new Map();

/**
 * Runs commands for the same match in arrival order within this backend process.
 * Database row locks remain the cross-process guarantee.
 */
export function enqueueMatchCommand(matchId, operation) {
  const previous = queues.get(matchId) ?? Promise.resolve();
  const current = previous.catch(() => undefined).then(operation);
  const tracked = current
    .catch(() => undefined)
    .finally(() => {
      if (queues.get(matchId) === tracked) {
        queues.delete(matchId);
      }
    });

  queues.set(matchId, tracked);

  return current;
}
