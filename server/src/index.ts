import "dotenv/config";
import app from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./utils/logger.js";

const port = env.PORT;

app.listen(port, () => {
  logger.info(`🚀 BizFactory API running on http://localhost:${port}`);
  logger.info(`📋 Health check: http://localhost:${port}/health`);
});
