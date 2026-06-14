import { io, Socket } from "socket.io-client";

let socket: Socket | null = null;

const SOCKET_URL =
  process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:4000";

export const getSocket = (): Socket => {
  if (!socket) {
    // Use polling everywhere (dev + prod) for reliability behind proxies.
    const transports = ["polling"] as const;

    socket = io(SOCKET_URL, {
      path: "/socket.io",
      transports: [...transports],
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
      timeout: 20000,
    });

    socket.on("connect", () => {
      const transport = socket!.io.engine.transport.name;
    });

    socket.on("disconnect", (reason) => {});

    socket.on("connect_error", (err) => {
      console.error("❌ Socket connection error:", err.message);
    });

    socket.on("reconnect_attempt", (attempt) => {
      console.log("🔄 Reconnect attempt:", attempt);
    });

    socket.on("reconnect_failed", () => {
      console.error("🚨 Socket reconnect failed");
    });
  }

  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};
