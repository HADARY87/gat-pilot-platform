/**
 * Wraps any promise with a deterministic timeout so loading states can never
 * spin forever on stalled network or RPC requests.
 */
export async function withTimeout<T>(
  promise: PromiseLike<T>,
  timeoutMs = 12_000,
  timeoutMessage = 'انتهت مهلة تحميل البيانات؛ يرجى التحقق من الاتصال والمحاولة مجدداً.'
): Promise<T> {
  let timerId: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve(promise),
      new Promise<T>((_, reject) => {
        timerId = setTimeout(() => {
          reject(new Error(timeoutMessage));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timerId !== undefined) {
      clearTimeout(timerId);
    }
  }
}
