import type { FastifyPluginAsyncTypebox } from "@fastify/type-provider-typebox";
import type { WaSendMessageContent } from "zapo-js/message";

import { badRequest, conflict } from "../errors.js";
import { SendMessageBody, SessionParams } from "../schemas.js";
import { normalizeJid, resolveMedia } from "../zapo/util.js";

export const messageRoutes: FastifyPluginAsyncTypebox = async (app) => {
  app.post(
    "/sessions/:id/messages",
    { schema: { params: SessionParams, body: SendMessageBody } },
    async (request) => {
      const session = app.manager.get(request.params.id);
      if (session.status !== "open") throw conflict("session is not connected");

      const { to, text, type, media, mimetype, caption, fileName } =
        request.body;
      const jid = normalizeJid(to);

      if (media || type) {
        if (!media || !type)
          throw badRequest('media messages require both "media" and "type"');
        const resolved = await resolveMedia(media);
        const resolvedMime = mimetype ?? resolved.mimetype;
        if (!resolvedMime)
          throw badRequest("could not determine media mimetype");
        const content = {
          type,
          media: resolved.data,
          mimetype: resolvedMime,
          caption,
          fileName,
        } as unknown as WaSendMessageContent;

        console.log(jid, content);
        const result = await session.client.sendMessage(jid, content);
        return { id: result.id };
      }

      if (!text) throw badRequest('provide "text" or "media" + "type"');
      console.log(jid, text);
      const result = await session.client.sendMessage(jid, text);
      return { id: result.id };
    },
  );
};
