import type { RequestHandler } from 'express';
import { toObjectId } from '../../common/schemas/object-id';
import type { PaginationQuery } from '../../common/schemas/pagination';
import type { Actor } from '../../common/types/auth';
import { sendSuccess } from '../../common/utils/response';
import type {
  ReorderStopsInput,
  ReplaceStopInput,
  SaveItineraryInput,
  SuggestItineraryInput,
} from './itineraries.schema';
import {
  deleteItinerary,
  getItinerary,
  listItineraries,
  optimizeItinerary,
  removeStop,
  reorderStops,
  replaceStop,
  saveItinerary,
  stopDirections,
  suggestItineraries,
  suggestReplacements,
} from './itineraries.service';

/** `resolveActor` corre antes de estos handlers, así que `req.actor` siempre existe. */
const actorOf = (req: { actor?: Actor }): Actor => req.actor as Actor;

type StopParams = { id: string; placeId: string };

export const postItinerary: RequestHandler = async (req, res) => {
  const { itinerary, created } = await saveItinerary(actorOf(req), req.body as SaveItineraryInput);
  sendSuccess(res, itinerary, created ? 201 : 200);
};

/** Sugerencias públicas, efímeras y sin actor: no se persiste ninguna opción. */
export const postItinerarySuggest: RequestHandler = async (req, res) => {
  sendSuccess(res, await suggestItineraries(req.body as SuggestItineraryInput));
};

export const getItineraries: RequestHandler = async (req, res) => {
  const { page, limit } = req.query as unknown as PaginationQuery;
  sendSuccess(res, await listItineraries(actorOf(req), { page, limit }));
};

export const getItineraryById: RequestHandler<{ id: string }> = async (req, res) => {
  sendSuccess(res, await getItinerary(actorOf(req), toObjectId(req.params.id)));
};

export const deleteItineraryById: RequestHandler<{ id: string }> = async (req, res) => {
  await deleteItinerary(actorOf(req), toObjectId(req.params.id));
  res.status(204).send();
};

export const postOptimize: RequestHandler<{ id: string }> = async (req, res) => {
  sendSuccess(res, await optimizeItinerary(actorOf(req), toObjectId(req.params.id)));
};

export const getStopDirections: RequestHandler<StopParams> = async (req, res) => {
  const { id, placeId } = req.params;
  sendSuccess(res, await stopDirections(actorOf(req), toObjectId(id), toObjectId(placeId)));
};

export const putStopsOrder: RequestHandler<{ id: string }> = async (req, res) => {
  sendSuccess(
    res,
    await reorderStops(actorOf(req), toObjectId(req.params.id), req.body as ReorderStopsInput),
  );
};

export const deleteStop: RequestHandler<StopParams> = async (req, res) => {
  const { id, placeId } = req.params;
  sendSuccess(res, await removeStop(actorOf(req), toObjectId(id), toObjectId(placeId)));
};

export const getReplacements: RequestHandler<StopParams> = async (req, res) => {
  const { id, placeId } = req.params;
  sendSuccess(res, await suggestReplacements(actorOf(req), toObjectId(id), toObjectId(placeId)));
};

export const postReplacement: RequestHandler<StopParams> = async (req, res) => {
  const { id, placeId } = req.params;
  const { newPlaceId } = req.body as ReplaceStopInput;
  sendSuccess(
    res,
    await replaceStop(actorOf(req), toObjectId(id), toObjectId(placeId), toObjectId(newPlaceId)),
  );
};
