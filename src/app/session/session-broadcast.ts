// Portal tabs of the same browser tell each other when a user signs out, so a
// duplicated tab or another tab of that user does not keep showing the portal
// with a session that is gone. The message carries only the user identifier:
// never the token, the e-mail or loaded data.
const channelName = "distrilux-session";

type SignedOutMessage = { type: "signed-out"; userId: string };

function isSignedOutMessage(data: unknown): data is SignedOutMessage {
  return (
    typeof data === "object" &&
    data !== null &&
    (data as { type?: unknown }).type === "signed-out" &&
    typeof (data as { userId?: unknown }).userId === "string"
  );
}

function channelSupported() {
  return typeof BroadcastChannel !== "undefined";
}

export function announceSignOut(userId: string): void {
  if (!channelSupported()) {
    return;
  }
  const channel = new BroadcastChannel(channelName);
  const message: SignedOutMessage = { type: "signed-out", userId };
  channel.postMessage(message);
  channel.close();
}

export function listenForSignOut(
  onSignedOut: (userId: string) => void,
): () => void {
  if (!channelSupported()) {
    return () => undefined;
  }
  const channel = new BroadcastChannel(channelName);
  channel.onmessage = (event: MessageEvent<unknown>) => {
    if (isSignedOutMessage(event.data)) {
      onSignedOut(event.data.userId);
    }
  };
  return () => channel.close();
}
