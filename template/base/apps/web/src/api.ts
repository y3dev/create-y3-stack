import { hc } from "hono/client";
import type { AppType } from "@{{APP_NAME}}/api";

export const api = hc<AppType>(window.location.origin).api;
