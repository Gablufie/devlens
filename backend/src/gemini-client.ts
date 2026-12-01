export async function geminiFetch(url: string, init: RequestInit, timeout: number) {
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(url, {...init, signal: AbortSignal.timeout(timeout)});
      if (attempt === 0 && [500, 502, 503, 504].includes(response.status) && !response.headers.has('retry-after')) {
        await response.body?.cancel();
        await new Promise(resolve => setTimeout(resolve, 750));
        continue;
      }
      return response;
    } catch (error) {
      if (attempt !== 0 || !(error instanceof TypeError)) throw error;
      await new Promise(resolve => setTimeout(resolve, 750));
    }
  }
}
