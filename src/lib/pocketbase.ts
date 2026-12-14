import PocketBase from "pocketbase";

import { timeoutFor } from "./requests/timeouts";

const pb = new PocketBase(process.env.NEXT_PUBLIC_POCKETBASE_URL || "https://apicompras.daemlu.cl");

// Disable auto cancellation
pb.autoCancellation(false);

// Ninguna petición se queda esperando para siempre
pb.beforeSend = (url, options) => {
  options.signal ??= AbortSignal.timeout(timeoutFor(options.body));
  return { url, options };
};

export default pb;
