import { Request, Response } from "express";
import { JwtToken } from "../utils/JwtToken";
import { GraphQLError } from "graphql/error";

const jwtToken = new JwtToken();

// Context function to provide context to resolvers

export const getContext = async (req: Request, res: Response) => {
  const token = req.headers.authorization || null;

  if (!token) {
    return { user: null, req, res };
  }

  try {
    const user = jwtToken.verify(token);

    return {
      user, // Current authenticated user
      req,
      res,
    };
  } catch {
    throw new GraphQLError("Invalid or expired token", {
      extensions: {
        code: "UNAUTHENTICATED",
        http: { status: 401 },
      },
    });
  }
};
