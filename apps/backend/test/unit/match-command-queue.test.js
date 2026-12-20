import { describe, expect, test } from '@jest/globals';
import { enqueueMatchCommand } from '../../src/utils/match-command-queue.js';

function deferred() {
  let resolve;
  const promise = new Promise((resolvePromise) => {
    resolve = resolvePromise;
  });

  return { promise, resolve };
}

describe('match command queue', () => {
  test('serializes commands for the same match in arrival order', async () => {
    const firstGate = deferred();
    const executionOrder = [];

    const first = enqueueMatchCommand(1, async () => {
      executionOrder.push('first-start');
      await firstGate.promise;
      executionOrder.push('first-end');
    });
    const second = enqueueMatchCommand(1, async () => {
      executionOrder.push('second');
    });

    await new Promise((resolve) => setImmediate(resolve));
    expect(executionOrder).toEqual(['first-start']);

    firstGate.resolve();
    await Promise.all([first, second]);

    expect(executionOrder).toEqual(['first-start', 'first-end', 'second']);
  });

  test('allows commands for different matches to run independently', async () => {
    const firstGate = deferred();
    const executionOrder = [];

    const blocked = enqueueMatchCommand(1, async () => {
      executionOrder.push('match-one-start');
      await firstGate.promise;
    });
    const independent = enqueueMatchCommand(2, async () => {
      executionOrder.push('match-two');
    });

    await new Promise((resolve) => setImmediate(resolve));
    await independent;
    expect(executionOrder).toEqual(['match-one-start', 'match-two']);

    firstGate.resolve();
    await blocked;
  });

  test('continues processing after a rejected command', async () => {
    const failed = enqueueMatchCommand(1, async () => {
      throw new Error('Command failed.');
    });
    const recovered = enqueueMatchCommand(1, async () => 'processed');

    await expect(failed).rejects.toThrow('Command failed.');
    await expect(recovered).resolves.toBe('processed');
  });
});
