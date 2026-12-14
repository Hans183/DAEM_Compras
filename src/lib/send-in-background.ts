/** Envía sin hacer esperar a la pantalla; `onFail` se llama si no se pudo entregar. */
export function sendInBackground(send: () => Promise<{ success: boolean }>, onFail: () => void): void {
  void send().then((result) => {
    if (!result.success) onFail();
  }, onFail);
}
