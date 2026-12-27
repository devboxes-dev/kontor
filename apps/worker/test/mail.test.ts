import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { expect, it, vi } from "vitest";
import { httpMailSender } from "../src/mail.ts";

it("waits longer than 10 seconds for the mail API by default", async () => {
  // A slow mail API must not time out as early as it did on 2026-12-27.
  const timeout = vi.spyOn(AbortSignal, "timeout");
  const silent = createServer(() => {});
  await new Promise<void>((resolve) => silent.listen(0, "127.0.0.1", resolve));
  const { port } = silent.address() as AddressInfo;
  const mail = httpMailSender({ url: `http://127.0.0.1:${port}`, token: "test" });

  const send = mail.send({ to: "test@kontor.example", subject: "Test", text: "Test" });
  expect(timeout).toHaveBeenCalledWith(expect.any(Number));
  expect(timeout.mock.calls[0]![0]).toBeGreaterThan(10_000);

  silent.closeAllConnections();
  silent.close();
  await send.catch(() => {});
  timeout.mockRestore();
});

it("gives up when the mail API does not answer in time", async () => {
  const silent = createServer(() => {});
  await new Promise<void>((resolve) => silent.listen(0, "127.0.0.1", resolve));
  const { port } = silent.address() as AddressInfo;
  const mail = httpMailSender({ url: `http://127.0.0.1:${port}`, token: "test", timeoutMs: 50 });

  await expect(mail.send({ to: "test@kontor.example", subject: "Test", text: "Test" })).rejects.toThrow(/timeout/);

  silent.closeAllConnections();
  silent.close();
});
