import PocketBase from "pocketbase";

import { timeoutFor } from "./requests/timeouts";

export const POCKETBASE_URL = process.env.NEXT_PUBLIC_POCKETBASE_URL || "https://apicompras.daemlu.cl";

const pb = new PocketBase(POCKETBASE_URL);

// Disable auto cancellation
pb.autoCancellation(false);

// Ninguna petición se queda esperando para siempre
pb.beforeSend = (url, options) => {
  options.signal ??= AbortSignal.timeout(timeoutFor(options.body));
  return { url, options };
};

export default pb;
