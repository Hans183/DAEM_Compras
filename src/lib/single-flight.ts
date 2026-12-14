/** Ignora una acción si la anterior no ha terminado (el segundo clic de un doble clic). */
export function singleFlight(): (action: () => Promise<void>) => Promise<void> {
  let busy = false;
  return async (action) => {
    if (busy) return;
    busy = true;
    try {
      await action();
    } finally {
      busy = false;
    }
  };
}
