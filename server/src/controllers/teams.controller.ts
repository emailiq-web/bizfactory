import type { Request, Response, NextFunction } from "express";
import { teamsService } from "../services/teams.service.js";

export const teamsController = {
  async listMembers(req: Request, res: Response, next: NextFunction) {
    try {
      const members = await teamsService.listMembers(req.userId!);
      res.json(members);
    } catch (err) { next(err); }
  },

  async addMember(req: Request, res: Response, next: NextFunction) {
    try {
      const member = await teamsService.addMember(req.userId!, req.body);
      res.status(201).json(member);
    } catch (err) { next(err); }
  },

  async removeMember(req: Request, res: Response, next: NextFunction) {
    try {
      await teamsService.removeMember(req.userId!, req.params.id as string);
      res.status(204).end();
    } catch (err) { next(err); }
  },

  async listInvites(req: Request, res: Response, next: NextFunction) {
    try {
      const invites = await teamsService.listInvites(req.userId!);
      res.json(invites);
    } catch (err) { next(err); }
  },

  async createInvite(req: Request, res: Response, next: NextFunction) {
    try {
      const invite = await teamsService.createInvite(req.userId!, req.body.email);
      res.status(201).json(invite);
    } catch (err) { next(err); }
  },
};
