import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import { authenticateLocalRequest, type LocalAuthenticatedUser } from "./localAuth";

export type TrpcContext = {
  req: CreateExpressContextOptions["req"];
  res: CreateExpressContextOptions["res"];
  user: LocalAuthenticatedUser | null;
};

export async function createContext(
  opts: CreateExpressContextOptions
): Promise<TrpcContext> {
  let user: LocalAuthenticatedUser | null = null;

  try {
    user = (await authenticateLocalRequest(opts.req)) ?? null;
  } catch (error) {
    // Authentication is optional for public procedures.
    user = null;
  }

  return {
    req: opts.req,
    res: opts.res,
    user,
  };
}
