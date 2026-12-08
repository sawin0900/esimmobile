import { createApp } from "./app";
import { authRoutes } from "./routes/auth";

const app = createApp();
app.register(authRoutes);

const port = Number(process.env.API_PORT) || 3001;
app.listen({ port, host: "127.0.0.1" }).then(() => console.log(`API listening on port ${port}`));
