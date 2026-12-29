import "reflect-metadata";
import { ValidationPipe } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { AppModule } from "./app.module";
import { ProblemDetailsFilter } from "./common/problem-details.filter";
import { requestContextMiddleware } from "./common/request-context.middleware";
import { SafeRequestLoggerInterceptor } from "./common/safe-request-logger.interceptor";
import { parseOrigins } from "./infrastructure/config/environment";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  const config = app.get(ConfigService);
  const origins = parseOrigins(config.getOrThrow<string>("PUBLIC_WEB_ORIGINS"));

  if (config.get<boolean>("TRUST_PROXY")) {
    app.getHttpAdapter().getInstance().set("trust proxy", 1);
  }

  app.setGlobalPrefix("v1");
  app.enableShutdownHooks();
  app.use(requestContextMiddleware);
  app.use(cookieParser());
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: "same-site" },
    })
  );
  app.enableCors({
    origin: origins,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  });
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      stopAtFirstError: false,
    })
  );
  app.useGlobalFilters(new ProblemDetailsFilter());
  app.useGlobalInterceptors(new SafeRequestLoggerInterceptor());

  const openApiConfig = new DocumentBuilder()
    .setTitle("VenuePilot API")
    .setDescription("Public booking and venue operations for bookable experiences")
    .setVersion("1.0")
    .addCookieAuth(config.getOrThrow<string>("SESSION_COOKIE_NAME"))
    .build();
  SwaggerModule.setup("docs", app, SwaggerModule.createDocument(app, openApiConfig));

  await app.listen(config.get<number>("PORT") ?? 4000, "0.0.0.0");
}

void bootstrap();
