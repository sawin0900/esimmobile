import { createApp } from "./app";
import { authRoutes } from "./routes/auth";
import { adminRoutes } from "./routes/admin";
import { adminCommerceRoutes } from "./routes/admin-commerce";

const app = createApp();
app.register(authRoutes);
app.register(adminRoutes);
app.register(adminCommerceRoutes);

const port = Number(process.env.API_PORT) || 3001;
app.listen({ port, host: "127.0.0.1" }).then(() => console.log(`API listening on port ${port}`));
