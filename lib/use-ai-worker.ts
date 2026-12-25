'use client';

import { useEffect, useState } from 'react';
import { createAIWorkerClient } from './ai-worker-client';

export function useAIWorker() {
  const [client] = useState(() => createAIWorkerClient(
    () => new Worker(new URL('./ai.worker.ts', import.meta.url))
  ));

  useEffect(() => {
    client.warmUp();
    return client.dispose;
  }, [client]);

  return client;
}
