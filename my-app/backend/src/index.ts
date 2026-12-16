import http from "http";
import express from "express";
import { ApolloServer } from "@apollo/server";
import "dotenv/config";
import cors from "cors";
import { typeDefs } from "./routes/typeDefs";
import { resolvers } from "./controllers/resolvers";
import { WebSocket, WebSocketServer } from "ws";
import { useServer } from "graphql-ws/use/ws";
import { makeExecutableSchema } from "@graphql-tools/schema";
import { JwtToken } from "./utils/JwtToken";
import { presenceService } from "./services/presenceService";
import { expressMiddleware } from "@as-integrations/express5";
import bodyParser from "body-parser";
import cookieParser from "cookie-parser";
import { getContext } from "./config/context";
import { appServices } from "./config/container";
import { Mailer } from "./config/mailConfig";
import { ApolloServerPluginLandingPageLocalDefault } from "@apollo/server/plugin/landingPage/default";
import { redisClient } from "./config/redisConfig";
import { GraphQLError } from "graphql";

async function main() {
  // Start Express + Apollo
  const app = express();

  const schema = makeExecutableSchema({ typeDefs, resolvers });

  const server = new ApolloServer({
    schema,
    plugins: [
      ApolloServerPluginLandingPageLocalDefault({
        embed: {
          endpointIsEditable: true,
        },
      }),
    ],
  });

  // Verify the nodemailer connection
  try {
    await new Mailer().serverStart();
  } catch (err) {
    console.log("Mailer startup warning:", err);
  }

  redisClient.on("error", (err) => {
    console.log("Redis connection error:", err);
  });

  redisClient.on("connect", () => {
    console.log("Redis is connected successfully");
  });

  app.get("/health", (req, res) => {
    res.status(200).json({ status: "ok" });
  });

  await server.start();
  app.use(
    "/graphql",
    cors({
      origin: [process.env.CLIENT_URL],
      credentials: true,
      allowedHeaders: [
        "Content-Type",
        "Authorization",
        "apollographql-client-name",
        "apollographql-client-version",
      ],
      methods: ["POST", "OPTIONS", "GET"],
    }),
    express.json({ limit: "10mb" }),
    bodyParser.json(),
    cookieParser(),
    express.urlencoded({ limit: "10mb", extended: true }),
    expressMiddleware(server, {
      context: async ({ req, res }) => {
        // 1. Run your existing base HTTP JWT verification logic
        const baseContext = await getContext(req, res);

        // 2. Merge the authenticated user state with your app services container
        return {
          ...baseContext,
          services: appServices, // 👈 Resolvers can now access context.services.user
        };
      },
    }),
  );

  // Create HTTP server
  const httpServer = http.createServer(app);

  // Set up WebSocket server for subscriptions
  const wsServer = new WebSocketServer({
    server: httpServer,
    path: "/graphql",
  });

  useServer(
    {
      schema,
      onConnect: async (ctx) => {
        const token =
          (ctx.connectionParams?.Authorization as string) ||
          (ctx.connectionParams?.authorization as string);

        if (!token) return false;

        try {
          const jwtToken = new JwtToken();
          const user = jwtToken.verify(token);
          if (!user) return false;

          const socketId = crypto.randomUUID();

          Object.assign(ctx.extra, {
            user,
            socketId,
            token,
          });

          await presenceService.setUserOnline(user.id, socketId);

          return true;
        } catch {
          throw new Error("UNAUTHENTICATED");
        }
      },
      onPong: async (ctx) => {
        const extra = ctx.extra as { user?: { id: string }; socketId?: string };
        if (extra.user?.id && extra.socketId) {
          await presenceService.refreshHeartbeat(extra.user.id, extra.socketId);
        }
      },
      onSubscribe: (ctx) => {
        const extra = ctx.extra as {
          user?: { id: string };
          token?: string;
          socket?: WebSocket;
        };

        if (!extra?.user || !extra?.token) {
          return [
            new GraphQLError("Unauthorized", {
              extensions: { code: "UNAUTHENTICATED" },
            }),
          ];
        }

        try {
          const jwtToken = new JwtToken();
          jwtToken.verify(extra.token);
        } catch {
          extra.socket?.close(4401, "Token expired");
          return [
            new GraphQLError("Invalid or expired token", {
              extensions: { code: "UNAUTHENTICATED" },
            }),
          ];
        }
      },
      context: async (ctx) => {
        return {
          user: ctx.extra?.user,
          socketId: ctx.extra?.socketId,
          services: appServices,
        };
      },
      onDisconnect: async (ctx) => {
        const extra = ctx.extra as { user?: { id: string }; socketId?: string };
        const userId = extra.user?.id;
        const socketId = extra.socketId;

        if (userId && socketId) {
          // 3. Execute via the class instance
          await presenceService.setUserOffline(userId, socketId);
        }
      },
    },
    wsServer,
    10_000,
  );

  // Start the server
  httpServer.listen(process.env.PORT, () => {
    console.log(
      `Server is running on http://localhost:${process.env.PORT}/graphql`,
    );
    console.log(
      `Subscriptions are running on ws://localhost:${process.env.PORT}/graphql`,
    );
  });
}

main().catch((err) => {
  console.error("Server failed to start", err);
});
