import { accountRoutes } from "./routes-account";
import { orderRoutes } from "./routes-orders";
import { reportRoutes } from "./routes-reports";
import { stockRoutes } from "./routes-stock";

export const routes = [...accountRoutes, ...stockRoutes, ...orderRoutes, ...reportRoutes];
