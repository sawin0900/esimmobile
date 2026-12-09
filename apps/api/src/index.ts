import { createApp } from "./app";
import { authRoutes } from "./routes/auth";
import { adminRoutes } from "./routes/admin";
import { adminCommerceRoutes } from "./routes/admin-commerce";
import { adminUserRoutes } from "./routes/admin-users";
import { adminReconciliationRoutes, adminReconciliationReviewRoutes } from "./routes/admin-reconciliation";
import { adminEnotRoutes } from "./routes/admin-enot";
import { adminPaymentProviderRoutes } from "./routes/admin-payment-providers";
import { supportRoutes } from "./routes/support";

const app = createApp();
app.register(authRoutes);
app.register(adminRoutes);
app.register(adminCommerceRoutes);
app.register(adminUserRoutes);
app.register(adminReconciliationRoutes);
app.register(adminReconciliationReviewRoutes);
app.register(adminEnotRoutes);
app.register(adminPaymentProviderRoutes);
app.register(supportRoutes);

const port = Number(process.env.API_PORT) || 3001;
app.listen({ port, host: "127.0.0.1" }).then(() => console.log(`API listening on port ${port}`));
