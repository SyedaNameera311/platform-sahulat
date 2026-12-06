import { TRPCError } from "@trpc/server";
import { nanoid } from "nanoid";
import { z } from "zod";
import { COOKIE_NAME } from "@shared/const";
import { starterServices } from "../shared/catalog";
import { getSessionCookieOptions } from "./_core/cookies";
import {
  createBooking, createListing, findListingByKey, getApplication, getApprovedApplicationByUserId,
  getCustomerBookings, getProviderBookings, listApplications, listBookings,
  listListings, providerTransitionBooking, reviewBooking, setApplicationStatus, setPaymentStatus,
  submitProviderApplication, toggleListing,
} from "./db";
import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, protectedProcedure, publicProcedure, router } from "./_core/trpc";

const applicationInput = z.object({
  name: z.string().trim().min(2).max(160), email: z.string().trim().email().max(320),
  phone: z.string().trim().min(7).max(40), city: z.string().trim().min(2).max(100),
  category: z.string().trim().min(2).max(120), experience: z.string().trim().min(1).max(60),
  about: z.string().trim().min(20).max(2500),
});

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      ctx.res.clearCookie(COOKIE_NAME, { ...getSessionCookieOptions(ctx.req), maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  marketplace: router({
    listings: publicProcedure.query(async () => {
      const rows = await listListings(false);
      return [...starterServices, ...rows];
    }),
    myBookings: protectedProcedure.query(({ ctx }) => getCustomerBookings(ctx.user.id)),
    myApplication: protectedProcedure.query(({ ctx }) => getApplication(ctx.user.id)),
    providerBookings: protectedProcedure.query(async ({ ctx }) => {
      const app = await getApplication(ctx.user.id);
      if (!app || app.status !== "approved") return [];
      return getProviderBookings(ctx.user.id);
    }),
    createBooking: protectedProcedure.input(z.object({
      serviceKey: z.string().min(1).max(80), scheduledFor: z.string().min(8).max(40),
      address: z.string().trim().min(8).max(1000), notes: z.string().trim().max(2000).default(""),
      paymentMethod: z.enum(["cash", "online"]).default("cash"),
    })).mutation(async ({ ctx, input }) => {
      if (input.paymentMethod === "online") throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Online payments are not connected yet. Choose cash after service." });
      const dynamic = await findListingByKey(input.serviceKey);
      const service = dynamic ?? starterServices.find(item => item.id === input.serviceKey);
      if (!service) throw new TRPCError({ code: "NOT_FOUND", message: "That service is no longer available." });
      const booking = await createBooking({
        reference: `SH-${nanoid(8).toUpperCase()}`, userId: ctx.user.id,
        serviceKey: input.serviceKey, serviceName: service.title, category: service.category,
        providerName: service.provider, providerUserId: dynamic?.providerUserId ?? null, city: service.city, amount: service.price,
        scheduledFor: input.scheduledFor, address: input.address, notes: input.notes,
        status: "pending", paymentMethod: "cash", paymentStatus: "due",
      });
      return booking;
    }),
    applyAsProvider: protectedProcedure.input(applicationInput).mutation(({ ctx, input }) => submitProviderApplication({ ...input, userId: ctx.user.id, status: "pending" })),
    acceptBooking: protectedProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ ctx, input }) => {
      const app = await getApplication(ctx.user.id);
      if (!app || app.status !== "approved") throw new TRPCError({ code: "FORBIDDEN", message: "Only approved providers can manage bookings." });
      return providerTransitionBooking(input.id, ctx.user.id, "accepted");
    }),
    completeBooking: protectedProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ ctx, input }) => {
      const app = await getApplication(ctx.user.id);
      if (!app || app.status !== "approved") throw new TRPCError({ code: "FORBIDDEN", message: "Only approved providers can manage bookings." });
      return providerTransitionBooking(input.id, ctx.user.id, "completed");
    }),
  }),
  admin: router({
    applications: adminProcedure.query(() => listApplications()),
    bookings: adminProcedure.query(() => listBookings()),
    listings: adminProcedure.query(() => listListings(true)),
    reviewApplication: adminProcedure.input(z.object({ id: z.number().int().positive(), decision: z.enum(["approved", "rejected"]) })).mutation(({ input }) => setApplicationStatus(input.id, input.decision)),
    reviewBooking: adminProcedure.input(z.object({ id: z.number().int().positive(), decision: z.enum(["accepted", "rejected"]) })).mutation(({ input }) => reviewBooking(input.id, input.decision)),
    recordPayment: adminProcedure.input(z.object({ id: z.number().int().positive(), status: z.enum(["paid", "refunded"]) })).mutation(({ input }) => setPaymentStatus(input.id, input.status)),
    createListing: adminProcedure.input(z.object({
      title: z.string().trim().min(2).max(180), category: z.string().trim().min(2).max(120),
      providerUserId: z.number().int().positive(), city: z.string().trim().min(2).max(100),
      price: z.number().int().min(200).max(1_000_000), duration: z.string().trim().min(2).max(60),
      description: z.string().trim().min(10).max(2000),
    })).mutation(async ({ input }) => {
      const provider = await getApprovedApplicationByUserId(input.providerUserId);
      if (!provider) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Choose an approved provider before creating a listing." });
      const key = `listing-${nanoid(10)}`;
      return createListing({ ...input, provider: provider.name, serviceKey: key, active: true, rating: "5.0", reviews: 0 });
    }),
    toggleListing: adminProcedure.input(z.object({ id: z.number().int().positive(), active: z.boolean() })).mutation(({ input }) => toggleListing(input.id, input.active)),
  }),
});

export type AppRouter = typeof appRouter;
