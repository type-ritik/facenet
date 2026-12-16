import { Request, Response } from "express";
import { appServices } from "../config/container";

export interface GraphQLContext {
  user: {
    id: string;
    admin: boolean;
  };
  req: Request;
  res: Response;
  services: typeof appServices
}
