// Network guard for the render check. Import it first.
// It blocks fetch and raw TCP connects, and counts each attempt.
// The check then proves that the render path makes no call to Thesys or to any other host.
import net from "node:net";

export const networkAttempts: string[] = [];

globalThis.fetch = (input: string | URL | Request) => {
  networkAttempts.push(`fetch ${String(input)}`);
  return Promise.reject(new Error("network blocked by spike guard"));
};

const originalConnect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function blockedConnect(this: net.Socket, ...args: unknown[]) {
  networkAttempts.push(`socket ${JSON.stringify(args[0])}`);
  this.destroy(new Error("network blocked by spike guard"));
  return this;
} as typeof originalConnect;
