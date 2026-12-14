import { sendInBackground } from "../src/lib/send-in-background.ts";
import assert from "node:assert/strict";
import test from "node:test";

const turno = () => new Promise((resolve) => setImmediate(resolve));

async function fallos(send) {
  let n = 0;
  sendInBackground(send, () => n++);
  await turno();
  return n;
}

test("retorna sin esperar el envío", () => {
  let fallo = false;
  const result = sendInBackground(
    () =>
      new Promise(() => {
        // nunca termina
      }),
    () => {
      fallo = true;
    },
  );
  assert.equal(result, undefined);
  assert.equal(fallo, false);
});

test("avisa una vez si el envío falla o rechaza", async () => {
  assert.equal(await fallos(async () => ({ success: false })), 1);
  assert.equal(await fallos(async () => Promise.reject(new Error("smtp"))), 1);
});

test("no avisa si el envío funciona", async () => {
  assert.equal(await fallos(async () => ({ success: true })), 0);
});
