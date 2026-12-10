import { createApp } from "./app";
import { authRoutes } from "./routes/auth";
import { adminRoutes } from "./routes/admin";
import { adminCommerceRoutes } from "./routes/admin-commerce";
import { adminUserRoutes } from "./routes/admin-users";
import { adminReconciliationRoutes, adminReconciliationReviewRoutes } from "./routes/admin-reconciliation";
import { adminEnotRoutes } from "./routes/admin-enot";
import { adminPaymentProviderRoutes } from "./routes/admin-payment-providers";
import { defaultRateLimitStore } from "./lib/rate-limit";

const rateLimitStore = defaultRateLimitStore;
const app = createApp(undefined, { rateLimitStore });
app.register(authRoutes, { rateLimitStore });
app.register(adminRoutes);
app.register(adminCommerceRoutes, { rateLimitStore });
app.register(adminUserRoutes);
app.register(adminReconciliationRoutes);
app.register(adminReconciliationReviewRoutes);
app.register(adminEnotRoutes);
app.register(adminPaymentProviderRoutes);

const port = Number(process.env.API_PORT) || 3001;
app.listen({ port, host: "127.0.0.1" }).then(() => console.log(`API listening on port ${port}`));
