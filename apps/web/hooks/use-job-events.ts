"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { API_URL, getToken } from "@/lib/api";

const AFFECTED = ["/jobs", "/campaigns", "/dashboard", "/listings", "/notifications", "/analytics"];

/** Live updates; every screen also polls, so losing the socket only delays refreshes. */
export function useJobEvents(): boolean {
  const client = useQueryClient();
  const [live, setLive] = useState(false);

  useEffect(() => {
    let socket: WebSocket | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let flush: ReturnType<typeof setTimeout> | undefined;
    let delay = 1000;
    let closed = false;

    const refresh = () => {
      flush ??= setTimeout(() => {
        flush = undefined;
        void client.invalidateQueries({
          predicate: (q) => AFFECTED.some((prefix) => String(q.queryKey[0]).startsWith(prefix)),
        });
      }, 300);
    };

    const connect = async () => {
      const token = await getToken().catch(() => null);
      if (closed) return;
      const url = `${(API_URL || window.location.origin).replace(/^http/, "ws")}/ws`;
      socket = new WebSocket(url);
      socket.onopen = () => socket?.send(JSON.stringify({ type: "auth", token }));
      socket.onmessage = (event) => {
        const data = JSON.parse(String(event.data)) as { type: string };
        if (data.type === "ready") {
          delay = 1000;
          setLive(true);
          refresh();
        } else refresh();
      };
      socket.onclose = () => {
        setLive(false);
        if (!closed) retry = setTimeout(connect, (delay = Math.min(delay * 2, 30_000)));
      };
    };

    void connect();
    return () => {
      closed = true;
      clearTimeout(retry);
      clearTimeout(flush);
      socket?.close();
    };
  }, [client]);

  return live;
}
