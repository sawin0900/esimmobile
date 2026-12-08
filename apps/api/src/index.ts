import { createApp } from "./app";
import { authRoutes } from "./routes/auth";
import { pallyWebhookRoutes } from "./routes/pally-webhooks";

const app = createApp();
app.register(authRoutes);
app.register(pallyWebhookRoutes);

const port = Number(process.env.API_PORT) || 3001;
app.listen({ port, host: "0.0.0.0" }).then(() => console.log(`API listening on port ${port}`));
